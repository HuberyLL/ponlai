// The inside of a tree: how old the tree was when the wood at a place in its stem grew.
//
// Everything one sees in cut wood comes from that one number. Its whole years are the rings: where a
// face cuts them square they stand as fine lines, where it runs along them they open into flames, on
// an end they are rings. A stem grows outward by a year's wood and upward by much more, so a ring is a
// long cone; it is thicker on one side, and wavers. A branch began at the middle in the year the stem
// was that tall and has grown thicker since, much slower than the stem; the wood at a place belongs to
// whichever reached it first, and where the two meet the years run into one another, so they bend out
// round every knot by themselves.
//
// The stem stands along x, its foot at 0, and is measured from where the piece cut from it lies.
import { noise3, smax, smoothstep, type Rng } from '../util/noise.ts';
import { gauss, mix, vary } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';

export interface Stem {
	/** its radius at the foot, metres */
	radius: number;
	/** what a year puts on it all round, and how far it rises in one, metres */
	year: number;
	rises: number;
	/** how far its middle strays, metres, and over what length; how much thicker its years are on one side, a share */
	strays: number;
	bends: number;
	uneven: number;
	/** the years at the outside that are still pale sapwood */
	sap: number;
	/** its branches: how many on a metre, how thick one is at the bark, metres, and how steeply they rise */
	knots: { per: number; radius: Span; slope: Span };
}

interface Branch { x: number; c: number; s: number; slope: number; born: number; grows: number; dead: number; own: number }

export interface Wood {
	/** Fills `out` for a place: the tree's age there, how surely it lies in a knot ( 0 to 1 ), how much of heartwood it is ( 0 to 1 ), how dead that knot is ( 0 to 1 ), how far its fibres have been pushed aside by the knots near it, the way the angle grows, metres, and how dark a split of a knot it lies in ( 0 to 1 ). */
	at: ( x: number, y: number, z: number, out: Float64Array ) => void;
	/** How far the stem reaches from its middle at a place along it, the way a point lies from there, metres. */
	reach: ( x: number, y: number, z: number ) => number;
	/** Its middle at a place along it. */
	pith: ( x: number ) => readonly [ number, number ];
}

/** how much faster a branch grows long than the stem grows thick */
const LONG = 7;
/** over how many years the wood of a branch and the stem's run into one another */
const BLEND = 1.6;

/** `heart`: where its middle lies from that of the piece, up and across, metres. */
export function stemOf( n: Stem, heart: readonly [ number, number ], length: number, rng: Rng ): Wood {

	const own = rng() * 200, side = rng() * 6.2832, cu = Math.cos( side ), su = Math.sin( side ), full = n.radius / n.year;
	const pith = ( x: number ): [ number, number ] => [ heart[ 0 ] + n.strays * ( noise3( x / n.bends + own, 1.3, 7.7 ) - noise3( 0.5 * length / n.bends + own, 1.3, 7.7 ) ), heart[ 1 ] + n.strays * ( noise3( x / n.bends + own, 9.1, 3.3 ) - noise3( 0.5 * length / n.bends + own, 9.1, 3.3 ) ) ];
	const breadth = ( x: number, c: number, s: number ) => n.year * ( 1 + n.uneven * ( 0.55 * ( c * cu + s * su ) + 0.55 * noise3( 1.1 * c + own, 1.1 * s, x / 1.4 ) + 0.25 * noise3( 2.6 * c, 2.6 * s + own, x / 0.6 ) ) );
	// (the branches of one year stand round the stem at one height, two or three of them)
	const branches: Branch[] = [], from = - 0.35;
	for ( let x = from + rng() / n.knots.per; x < length + 0.35; ) {

		for ( let k = 1 + Math.floor( rng() * 2.4 ), a = rng() * 6.2832; k > 0; k -- ) {

			a += 1.4 + 1.6 * rng();
			const r = mix( n.knots.radius[ 0 ], n.knots.radius[ 1 ], rng() ** 1.6 ), born = ( x - from ) / n.rises;
			branches.push( { x: x + 0.02 * gauss( rng ), c: Math.cos( a ), s: Math.sin( a ), slope: mix( n.knots.slope[ 0 ], n.knots.slope[ 1 ], rng() ), born, grows: r / ( n.year * Math.max( 4, full * ( 1 - 1 / LONG ) - born ) ), dead: rng() < 0.45 ? 0.4 + 0.6 * rng() : 0, own: rng() * 100 } );

		}
		x += 2 / n.knots.per * vary( rng, 0.45 );

	}
	const reach = ( x: number, y: number, z: number ) => {

		const [ py, pz ] = pith( x ), r = Math.hypot( y - py, z - pz ) || 1e-9;
		return breadth( x, ( y - py ) / r, ( z - pz ) / r ) * ( full - ( x - from ) / n.rises );

	};
	return { pith, reach, at: ( x, y, z, out ) => {

		const [ py, pz ] = pith( x ), dy = y - py, dz = z - pz, r0 = Math.hypot( dy, dz ) || 1e-9, up = ( x - from ) / n.rises, t0 = r0 / breadth( x, dy / r0, dz / r0 ) + up, near = branches.filter( ( b ) => Math.abs( x - b.x ) < 0.3 );
		// (the fibres part before a knot and close again behind it, as a brook does round a stone, and the years with them)
		let my = 0, mz = 0, aside = 0, warm = 0;
		for ( const b of near ) {

			const u = b.c * dy + b.s * dz, w = b.c * dz - b.s * dy, h = ( x - b.x - b.slope * u ) / Math.sqrt( 1 + b.slope * b.slope ), thick = n.year * b.grows * ( t0 - b.born - Math.abs( u ) / ( n.year * LONG ) );
			if ( u < 0.004 || thick <= 0 ) continue;
			const by = - w * thick * thick / Math.max( thick * thick, h * h / 9 + w * w ) * smoothstep( 0.3, 0.16, Math.abs( x - b.x ) );
			my -= b.s * by;
			mz += b.c * by;
			aside += by;
			warm = Math.max( warm, Math.exp( - ( w * w + h * h / 5 ) / ( 5 * thick * thick ) ) );

		}
		const Y = dy + my, Z = dz + mz, r = Math.hypot( Y, Z ) || 1e-9;
		// (no year is quite even: its line wavers by a share of its own breadth)
		const t = r / breadth( x, Y / r, Z / r ) + up + Math.min( 1, r / 0.02 ) * ( 0.55 * noise3( x / 0.21 + own, y / 0.03, z / 0.03 ) + 0.12 * noise3( x / 0.11, y / 0.012 + own, z / 0.012 ) );
		let all = t, knot = 0, dead = 0, split = 0;
		for ( const b of near ) {

			const u = b.c * dy + b.s * dz;
			if ( u < - 0.03 ) continue;
			const w = b.c * dz - b.s * dy, h = ( x - b.x - b.slope * u ) / Math.sqrt( 1 + b.slope * b.slope ), v = Math.hypot( w, h );
			if ( v > 0.12 ) continue;
			const q = Math.max( b.born, up - 3 ) + Math.abs( u ) / ( n.year * LONG ) + v / ( n.year * b.grows ) * ( 1 + 0.16 * noise3( w / 0.008 + b.own, h / 0.008, 3 ) ), before = t0 - q;
			// (inside it its years lie too close to be told apart: they are drawn wider)
			all = Math.min( all, before > 0 ? t - 0.42 * before - 0.25 * BLEND : - smax( - t, - q, BLEND ) );
			if ( before <= 0 ) continue;
			knot = Math.max( knot, smoothstep( 0, 2.5, before ) );
			dead = Math.max( dead, b.dead );
			// (it dries faster than what is round it, and splits from its own middle)
			const rim = v + n.year * b.grows * before, a = Math.atan2( h, w );
			for ( let k = 0; k < 3; k ++ ) {

				const c = a - b.own - 2.1 * k - 0.5 * noise3( v / 0.006, b.own, k );
				if ( Math.cos( c ) > 0 ) split = Math.max( split, smoothstep( 0.0012, 0.0003, v * Math.abs( Math.sin( c ) ) ) * smoothstep( 0.95, 0.7, v / rim ) * smoothstep( 0.005, 0.01, rim ) );

			}

		}
		out[ 0 ] = all;
		out[ 1 ] = knot;
		out[ 2 ] = Math.max( 0.75 * warm, smoothstep( 1.5, - 1.5, t - ( full - n.sap ) ) );
		out[ 3 ] = dead;
		out[ 4 ] = aside;
		out[ 5 ] = split;

	} };

}
