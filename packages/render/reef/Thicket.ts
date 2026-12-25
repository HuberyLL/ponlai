// A coral, a sponge or a sea whip that branches in the open water: staghorn, finger coral, tubes.
//
// All its tips grow at once, a step at a time: up toward the light, away from the middle, and off
// whatever has already grown near them, so branches share the room out among themselves and a tip
// that finds none stops. It forks when it has run its length, toward the freest side. A branch is
// as thick as what grew beyond it is long, and lives only so far down from its tips: below that it
// is dead, and what grows on dead rock grows on it.
import { type Rng, mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, gauss, mix, squareTo, turn, unit, vary } from '../vegetation/grown/Axis.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony } from './Colony.ts';
import { type Cup, addCup } from './Cups.ts';
import { type Dress, dress, fallOf } from './Dress.ts';
import { Field } from './Field.ts';

/** How something parts into branches that share the room out among themselves. */
export interface Branching {
	/** the crown it fills: its radius and its height, metres, and how uneven its outline is, 0 to 1; how deep it is from front to back against its width, 1 if not said */
	reach: Span;
	height: Span;
	ragged: number;
	deep?: number;
	/** the mound it rises from */
	foot: { radius: number; height: number };
	/** how many branches rise from the mound, and how far they lean out at its edge, radians */
	stems: Span;
	splay: number;
	/** a branch's radius at its tip and full grown, and over what length it gets there, metres */
	radius: { tip: number; grown: number; over: number };
	/** metres from one fork to the next, the angle between the two, and how many forks lie between the foot and a tip at most */
	between: Span;
	angle: Span;
	orders: number;
	/** how strongly it turns up, and outward, a metre; how far from its middle it must have come, against its reach, before that takes hold ( a tree rises on one trunk first ), 0 if not said */
	rises: number;
	parts: number;
	trunk?: number;
	/** how it swings on its way */
	wander: number;
	/** how far apart branches keep, metres */
	room: number;
}

export interface Thicket extends Branching {
	form: 'thicket';
	surface: string;
	/** the grid its skin is drawn on, and over how much branches flow together, metres */
	cell: number;
	blend: number;
	/** metres from the tip over which it is still pale, and past which it is dead */
	pale: number;
	alive: number;
	/** swellings of the skin: how far apart and how high, metres */
	lumps?: readonly { over: number; high: number }[];
	dress?: Dress[];
	/** the cup that ends each branch, its size against the branch's tip */
	tip?: Cup;
	/** the hole that each branch ends in instead: its radius and how deep it goes, against the branch's radius at its tip */
	bore?: { radius: number; deep: number };
}

export interface Line { points: Vec[]; mother: number; at: number; children: { line: number; at: number }[]; order: number; left: number[] }

/** Grows the lines of its branches. */
export function growLines( t: Branching, reach: number, height: number, seed: number, rng: Rng ): Line[] {

	const lines: Line[] = [], step = t.room * 0.32, grid = new Map<number, number[]>(), all: { p: Vec; line: number; i: number }[] = [], cell = t.room;
	const key = ( i: number, j: number, k: number ) => ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + k + 512;
	const keep = ( p: Vec, line: number, i: number ) => {

		const k = key( Math.floor( p[ 0 ] / cell ), Math.floor( p[ 1 ] / cell ), Math.floor( p[ 2 ] / cell ) ), list = grid.get( k );
		if ( list ) list.push( all.length );
		else grid.set( k, [ all.length ] );
		all.push( { p, line, i } );

	};
	/** what lies near a place and belongs to another branch: the push off it, and how near the nearest is */
	const crowd = ( p: Vec, line: number, fork: Vec | null ): { push: Vec; least: number } => {

		const push: Vec = [ 0, 0, 0 ], i0 = Math.floor( p[ 0 ] / cell ), j0 = Math.floor( p[ 1 ] / cell ), k0 = Math.floor( p[ 2 ] / cell );
		let least = 9;
		for ( let i = i0 - 1; i <= i0 + 1; i ++ ) for ( let j = j0 - 1; j <= j0 + 1; j ++ ) for ( let k = k0 - 1; k <= k0 + 1; k ++ ) for ( const q of grid.get( key( i, j, k ) ) ?? [] ) {

			const o = all[ q ];
			if ( o.line === line ) continue;
			// (near its fork it cannot but be close to what it came from)
			if ( fork && Math.hypot( o.p[ 0 ] - fork[ 0 ], o.p[ 1 ] - fork[ 1 ], o.p[ 2 ] - fork[ 2 ] ) < 1.1 * t.room ) continue;
			const dx = p[ 0 ] - o.p[ 0 ], dy = p[ 1 ] - o.p[ 1 ], dz = p[ 2 ] - o.p[ 2 ], d = Math.hypot( dx, dy, dz ) || 1e-6;
			if ( d < least ) least = d;
			if ( d < t.room ) {

				const w = ( 1 - d / t.room ) / d;
				push[ 0 ] += dx * w;
				push[ 1 ] += dy * w;
				push[ 2 ] += dz * w;

			}

		}
		return { push, least };

	};
	const outside = ( p: Vec ) => {

		const a = Math.hypot( p[ 0 ], p[ 2 ] / ( t.deep ?? 1 ) ) / reach, b = Math.max( 0, p[ 1 ] ) / height;
		return Math.sqrt( a * a + b * b ) * ( 1 + t.ragged * 0.9 * noise3( p[ 0 ] / reach * 2.1 + seed % 97, p[ 1 ] / reach * 2.1, p[ 2 ] / reach * 2.1 ) );

	};
	/** `fork`: where it last parted from another, and how far it has grown since */
	let tips: { line: number; d: Vec; run: number; fork: Vec | null; since: number }[] = [];
	const count = Math.round( mix( t.stems[ 0 ], t.stems[ 1 ], rng() ) ), spin = rng() * 6.283;
	for ( let i = 0; i < count; i ++ ) {

		const q = count === 1 ? 0 : Math.sqrt( ( i + 0.5 ) / count ), a = spin + i * 2.39996 + 0.35 * gauss( rng ), r = q * t.foot.radius, lean = t.splay * q * vary( rng, 0.2 ), y = t.foot.height * ( 1 - q * q ) - t.radius.grown;
		const p: Vec = [ r * Math.cos( a ), y, r * Math.sin( a ) ], d = unit( [ Math.sin( lean ) * Math.cos( a ) + 0.12 * gauss( rng ), Math.cos( lean ), Math.sin( lean ) * Math.sin( a ) + 0.12 * gauss( rng ) ] );
		lines.push( { points: [ p ], mother: - 1, at: 0, children: [], order: 0, left: [] } );
		keep( p, i, 0 );
		tips.push( { line: i, d, run: mix( t.between[ 0 ], t.between[ 1 ], rng() ), fork: p, since: 0 } );

	}
	while ( tips.length ) {

		const next: typeof tips = [];
		for ( const tip of tips ) {

			const line = lines[ tip.line ], p = line.points[ line.points.length - 1 ], out = Math.hypot( p[ 0 ], p[ 2 ] ) || 1;
			const near = tip.since < 1.8 * t.room ? tip.fork : null;
			let fork = tip.fork, since = tip.since + step;
			const parts = t.parts * ( t.trunk ? Math.min( 1, out / ( t.trunk * reach ) ) : 1 );
			let d: Vec = [ tip.d[ 0 ] + step * parts * p[ 0 ] / out, tip.d[ 1 ] + step * t.rises, tip.d[ 2 ] + step * parts * p[ 2 ] / out ];
			const w = t.wander * Math.sqrt( step );
			d = unit( [ d[ 0 ] + w * gauss( rng ), d[ 1 ] + w * gauss( rng ), d[ 2 ] + w * gauss( rng ) ] );
			const { push } = crowd( along( p, d, 0.7 * t.room ), tip.line, near );
			d = unit( along( d, push, 0.2 ) );
			const q = along( p, d, step );
			if ( crowd( q, tip.line, near ).least < 0.55 * t.room || outside( q ) > 1 || ( q[ 1 ] < - 0.02 && d[ 1 ] < 0 ) ) continue;
			line.points.push( q );
			keep( q, tip.line, line.points.length - 1 );
			let run = tip.run - step;
			if ( run <= 0 && line.order < t.orders ) {

				// the freest of several ways round it
				const side = squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], d ), open = mix( t.angle[ 0 ], t.angle[ 1 ], rng() );
				let best: Vec | null = null, most = - 9;
				for ( let k = 0; k < 8; k ++ ) {

					const way = turn( side, d, k * 0.7854 ), e = unit( along( [ d[ 0 ] * Math.cos( open ), d[ 1 ] * Math.cos( open ), d[ 2 ] * Math.cos( open ) ], way, Math.sin( open ) ) ), ahead = along( q, e, 1.25 * t.room );
					const good = Math.min( crowd( ahead, tip.line, q ).least, 2 * t.room ) / t.room + 0.35 * e[ 1 ] + 0.3 * ( e[ 0 ] * p[ 0 ] + e[ 2 ] * p[ 2 ] ) / out - ( outside( ahead ) > 1 ? 1 : 0 ) + 0.25 * rng();
					if ( good > most ) {

						most = good;
						best = e;

					}

				}
				if ( best && most > 0.75 ) {

					const child = lines.push( { points: [ q ], mother: tip.line, at: line.points.length - 1, children: [], order: line.order + 1, left: [] } ) - 1;
					line.children.push( { line: child, at: line.points.length - 1 } );
					next.push( { line: child, d: best, run: mix( t.between[ 0 ], t.between[ 1 ], rng() ), fork: q, since: 0 } );
					d = unit( along( d, best, - 0.12 * Math.sin( open ) ) );
					fork = q;
					since = 0;

				}
				run = mix( t.between[ 0 ], t.between[ 1 ], rng() );

			}
			next.push( { line: tip.line, d, run, fork, since } );

		}
		tips = next;

	}
	// how far each point is from the furthest tip that grew on from it
	for ( let i = lines.length - 1; i >= 0; i -- ) {

		const { points, children } = lines[ i ], left = lines[ i ].left = new Array<number>( points.length ).fill( 0 );
		for ( let k = points.length - 1; k >= 0; k -- ) {

			if ( k < points.length - 1 ) left[ k ] = left[ k + 1 ] + step;
			for ( const c of children ) if ( c.at === k ) left[ k ] = Math.max( left[ k ], lines[ c.line ].left[ 0 ] ?? 0 );

		}

	}
	return lines.filter( ( l ) => l.points.length > 1 );

}

/** A coral's age at a distance from its tips: pale at the tip, then grown, and dead past where it lives. */
export function ageAt( left: number, pale: number, alive: number, edge: number ): number {

	const living = 0.5 * ( 1 - Math.exp( - left / pale ) ) + 0.12 * Math.min( 1, left / alive );
	return living + ( 0.93 - living ) * smoothstep( alive * 0.94, alive * 1.06, left + edge );

}

export function growThicket( t: Thicket, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), reach = mix( t.reach[ 0 ], t.reach[ 1 ], rng() ), height = mix( t.height[ 0 ], t.height[ 1 ], rng() ), own = rng();
	const lines = growLines( t, reach, height, seed, rng ), field = new Field( t.cell, t.blend ), { tip, grown, over } = t.radius;
	const wide = ( left: number ) => mix( tip, grown, 1 - Math.exp( - left / over ) );
	// (the mound: a low dome, dead long since)
	const { radius: R, height: H } = t.foot, sunk = 0.5 * R + 0.02;
	field.body( [ - R * 1.3, - sunk, - R * 1.3 ], [ R * 1.3, H + 0.03, R * 1.3 ], ( x, y, z ) => {

		const a = Math.hypot( x, z ) / R, b = y / ( y > 0 ? H : sunk ), k = Math.hypot( a, b ), g = Math.hypot( a / R, b / ( y > 0 ? H : sunk ) ) || 1e-6;
		return k * ( k - 1 ) / g + 0.012 * noise3( x * 28, y * 28, z * 28 );

	}, 0.02, () => [ t.alive * 1.3, 0.9 ] );
	for ( const l of lines ) {

		const light = vary( rng, 0.07 );
		field.limb( { points: l.points, radii: l.left.map( ( q ) => wide( q ) * vary( rng, 0.025 ) ), ages: l.left, lightness: light } );

	}
	/** the holes at the branches' ends: where each opens, the way in, its radius and its depth, metres */
	const bores = lines.map( ( l ) => {

		const { bore } = t, last = l.points.length - 1, b = l.points[ last ], into = unit( along( l.points[ last - 1 ], b, - 1 ) );
		return { at: along( b, into, - tip ), into, r: tip * ( bore?.radius ?? 0 ) * vary( rng, 0.1 ), deep: tip * ( bore?.deep ?? 0 ) };

	} );
	if ( t.bore ) for ( const { at, into, r, deep } of bores ) for ( let d = 0; d < deep; d += 0.4 * r ) field.hole( along( at, into, d ), r * mix( 1.15, 0.8, d / deep ), 0.12 * r );
	const hull = field.hull().smooth( 1 ), n = own * 80;
	for ( const { over: o, high } of t.lumps ?? [] ) hull.lift( ( _, x, y, z ) => high * noise3( x / o + n, y / o, z / o ) );
	const way = fallOf( hull, hull.age ), { position: p, age, light } = hull;
	for ( let i = 0; i < age.length; i ++ ) {

		const x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], left = age[ i ];
		age[ i ] = ageAt( left, t.pale, t.alive, t.alive * ( 0.45 * noise3( x * 14 + n, y * 14, z * 14 ) + 0.2 * noise3( x * 60, y * 60, z * 60 + n ) ) );
		light[ i ] *= 1 + 0.1 * noise3( x * 35, y * 35 + n, z * 35 );

	}
	if ( t.bore ) for ( const { at, into, r, deep } of bores ) for ( let i = 0; i < age.length; i ++ ) {

		// (pale round the mouth, dark down the hole)
		const x = p[ i * 3 ] - at[ 0 ], y = p[ i * 3 + 1 ] - at[ 1 ], z = p[ i * 3 + 2 ] - at[ 2 ], d = x * into[ 0 ] + y * into[ 1 ] + z * into[ 2 ], off = Math.hypot( x - d * into[ 0 ], y - d * into[ 1 ], z - d * into[ 2 ] );
		if ( d < - r || d > deep + r || off > 1.3 * r ) continue;
		light[ i ] *= mix( 1, 0.16, smoothstep( 1.25 * r, 1.02 * r, off ) * smoothstep( 0.3 * tip, 1.8 * tip, d ) );

	}
	hull.write( colony.mesh.surface( t.surface ), { own } );
	for ( const d of t.dress ?? [] ) dress( colony, hull, way, d, own, rng );
	if ( t.tip ) {

		const cup = t.tip, kinds = colony.kindsOf( cup, 4, ( mesh ) => addCup( mesh, cup, rng ) );
		for ( const l of lines ) {

			const a = l.points[ l.points.length - 2 ], b = l.points[ l.points.length - 1 ], x = unit( along( b, a, - 1 ) ), y = squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], x );
			colony.place( along( b, x, tip * 0.75 ), x, y, tip * vary( rng, 0.1 ), kinds[ Math.floor( rng() * kinds.length ) ], [ 0.04, 1, 0, own ] );

		}

	}
	return colony;

}
