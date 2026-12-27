// Canes as they come out of the wood: long limber poles, as thick at one end as at the other.
//
// A cane has a low ring every hand's breadth or two, where a leaf's sheath sat. The dark skin that dried on
// it flakes off in long patches with a thin step at their border, and what is under it is pale and finely
// fibred. A sheaf of them lies in slow bends: each has its own way along the sheaf and sags until another
// or the ground carries it, so they cross at narrow angles and touch, and none cuts through its neighbour.
import { mulberry32, noise3, smoothstep, type Rng } from '../util/noise.ts';
import { type Vec, along, axisThrough, cross, gauss, mix } from '../vegetation/grown/Axis.ts';
import { type GrownMesh, gridNormals } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { evenly } from './Rope.ts';

export interface Cane {
	/** the name of its surface, whose colours run from the pale wood to the darkest skin */
	surface: string;
	/** how thick one is and how thick another, metres of radius; how far it is from round, a share */
	radius: Span;
	oval: number;
	/** its rings: how far apart, and how high one stands, metres */
	joints: { every: Span; high: number };
	/** the skin: how much of it has stayed on, 0 to 1, how long and how wide a patch is, and how thick, metres */
	skin: { share: number; long: number; wide: number; thick: number };
	/** where on the colours the bare wood and the skin lie */
	wood: Span;
	bark: Span;
	/** the mesh: metres between two rows, and the columns round it */
	fine: number;
	columns: number;
}

const ROUND = 2 * Math.PI, clamp = ( x: number ) => Math.max( 0, Math.min( 1, x ) );

/** Grows one along a line. `tapers`: how many times as thick it is at a share of its way: a rod is thick at its butt and thin at its tip. */
export function growCane( mesh: GrownMesh, n: Cane, points: readonly Vec[], radius: number, seed: number, tapers: ( f: number ) => number = () => 1 ): void {

	const rng = mulberry32( seed ), own = rng() * 200, axis = axisThrough( evenly( points, n.fine ), [ 0.2, 0.95, 0.2 ] ), { steps, length } = axis, { columns, skin } = n, out = mesh.surface( n.surface ), first = out.count, m = columns + 1;
	const joints: number[] = [], bare = mix( ...n.wood, rng() ), dark = mix( ...n.bark, rng() ), kept = skin.share + 0.28 * gauss( rng ), flat = rng() * ROUND;
	for ( let s = n.joints.every[ 1 ] * rng(); s < length; s += mix( ...n.joints.every, rng() ) ) joints.push( s );
	const grid: Vec[] = [], ages: number[] = [];
	for ( let i = 0; i <= steps; i ++ ) {

		const s = i / steps * length, thick = radius * tapers( i / steps ), side = cross( axis.t[ i ], axis.n[ i ] ), near = joints.reduce( ( d, j ) => Math.abs( s - j ) < Math.abs( d ) ? s - j : d, 1 ), swell = 1 + 0.035 * noise3( s / 0.35, own, 2.2 );
		for ( let j = 0; j <= columns; j ++ ) {

			const a = ( j % columns ) / columns * ROUND, c = Math.cos( a ), d = Math.sin( a );
			// (a patch ends in long tongues along the cane)
			const on = smoothstep( - 0.06, 0.06, noise3( s / skin.long + own, c * radius / skin.wide, d * radius / skin.wide ) + 0.6 * noise3( s / skin.long * 2.3, c * radius / skin.wide * 3.1 + own, d * radius / skin.wide * 3.1 ) + 0.16 * noise3( s / 0.02, c * 9 + own, d * 9 ) + 1.3 * ( kept - 0.5 ) );
			// (the ring slants a little, sharp toward the tip, where the sheath was torn away)
			const off = near + 0.0022 * Math.cos( a - flat ) + 0.0006 * noise3( c * 3, d * 3, own ), ring = off > 0 ? Math.exp( - ( ( off / 0.0011 ) ** 2 ) ) : Math.exp( off / 0.0055 ), groove = Math.exp( - ( ( ( off - 0.0022 ) / 0.0011 ) ** 2 ) );
			const r = thick * swell * ( 1 + n.oval * Math.cos( 2 * ( a - flat ) ) ) + skin.thick * on + n.joints.high * ( ring - 0.45 * groove ) + 0.00022 * noise3( s / 0.05, c * 6 + own, d * 6 ) + 0.00012 * noise3( s / 0.004, c * 9, d * 9 + own );
			grid.push( along( along( axis.p[ i ], axis.n[ i ], r * c ), side, r * d ) );
			ages.push( clamp( mix( bare, dark, on ) + 0.1 * noise3( s / 0.09, c * 1.4, d * 1.4 + own ) + 0.07 * noise3( s / 0.012, c * 3 + own, d * 3 ) + 0.17 * groove - 0.1 * ring * on ) );

		}

	}
	const normals = gridNormals( grid, steps, columns, true ), around = ROUND * radius, light = 0.88 + 0.24 * rng(), warm = 0.2 * gauss( rng ), id = rng();
	for ( let p = 0; p < grid.length; p ++ ) out.vertex( grid[ p ], normals[ p ], ( p % m ) / columns, Math.floor( p / m ) / steps * length / around + own, [ ages[ p ], light, warm, id ], Math.floor( p / m ) / steps * length, 0, id );
	out.grid( first, steps, columns );
	for ( const e of [ 0, 1 ] as const ) {

		// (cut through with one stroke, a little aslant)
		const c = out.count, i = e * steps, t = axis.t[ i ], back: Vec = e ? t : [ - t[ 0 ], - t[ 1 ], - t[ 2 ] ], tone = ( a: number ): [ number, number, number, number ] => [ clamp( bare + a ), light, warm, id ];
		out.vertex( axis.p[ i ], back, 0.5, 0.5 + own, tone( 0.12 ), 0, 0, id );
		for ( let j = 0; j <= columns; j ++ ) out.vertex( grid[ i * m + j ], back, 0.5 + 0.12 * Math.cos( j / columns * ROUND ), 0.5 + own + 0.12 * Math.sin( j / columns * ROUND ), tone( 0.3 ), 0, 0, id );
		for ( let j = 0; j < columns; j ++ ) if ( e ) out.index.push( c, c + 1 + j, c + 2 + j );
		else out.index.push( c, c + 2 + j, c + 1 + j );

	}

}

/** The ways of `count` limber poles laid down side by side along x, one over another, on the plane y = 0: a line and a radius for each. `wide`: how broad the sheaf lies; `sway`: how far each wanders off its own way, metres. */
export function sheafOf( count: number, long: number, wide: number, radius: Span, sway: number, rng: Rng ): Array<{ points: Vec[]; radius: number }> {

	const K = 48, own = rng() * 100, poles = Array.from( { length: count }, ( _, i ) => {

		const r = mix( ...radius, rng() ), at = wide * ( rng() - 0.5 ), from = 0.12 * long * ( rng() - 0.5 ), slant = 0.5 * sway * gauss( rng );
		return { r, from, home: Float64Array.from( { length: K + 1 }, ( _, k ) => at + slant * ( 2 * k / K - 1 ) + sway * noise3( k / K * 2.1 + own, i * 7.3, 1.9 ) ), y: new Float64Array( K + 1 ).fill( 0.03 + 0.019 * i ), z: new Float64Array( K + 1 ) };

	} );
	for ( const p of poles ) p.z.set( p.home );
	/** Takes the sharp bends out of a pole and leaves its slow ones: what it resists is the change of its bend. */
	const straighten = ( v: Float64Array ) => {

		const bend = v.map( ( y, k ) => k > 0 && k < K ? v[ k - 1 ] - 2 * y + v[ k + 1 ] : 0 );
		for ( let k = 0; k <= K; k ++ ) v[ k ] -= 0.11 * ( ( bend[ k - 1 ] ?? 0 ) - 2 * bend[ k ] + ( bend[ k + 1 ] ?? 0 ) );

	};
	for ( let pass = 0, passes = 900; pass < passes; pass ++ ) {

		const falls = pass < passes - 120 ? 0.0016 : 0.0003;
		for ( let k = 0; k <= K; k ++ ) {

			for ( const p of poles ) {

				p.y[ k ] -= falls;
				p.z[ k ] += 0.012 * ( p.home[ k ] - p.z[ k ] );

			}
			for ( let i = 0; i < count; i ++ ) for ( let j = 0; j < i; j ++ ) {

				const a = poles[ i ], b = poles[ j ], dy = a.y[ k ] - b.y[ k ], dz = a.z[ k ] - b.z[ k ], room = a.r + b.r + 0.0006, d = Math.hypot( dy, dz );
				if ( d >= room || d === 0 ) continue;
				const by = 0.5 * ( room - d ) / d;
				a.y[ k ] += by * dy;
				b.y[ k ] -= by * dy;
				a.z[ k ] += by * dz;
				b.z[ k ] -= by * dz;

			}
			for ( const p of poles ) p.y[ k ] = Math.max( p.r, p.y[ k ] );

		}
		// (the last passes only part what still touches)
		if ( pass < passes - 8 ) for ( const { y, z } of poles ) for ( let turn = 0; turn < 9; turn ++ ) {

			straighten( y );
			straighten( z );

		}

	}
	return poles.map( ( p ) => ( { radius: p.r, points: Array.from( p.y, ( y, k ): Vec => [ p.from + ( k / K - 0.5 ) * long, y, p.z[ k ] ] ) } ) );

}
