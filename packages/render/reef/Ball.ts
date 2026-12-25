// A coral that grows as one solid lump: brain corals with winding valleys, balls set with rings.
//
// The lump grows a little faster on one side than the other, dies at its foot where sand rubs it, and
// carries its polyps in a pattern: in valleys that wind over it, or in cups packed as close as they go.
import { type Rng, mulberry32, noise3, smoothstep } from '../util/noise.ts';
import { type Vec, along, cross, dot, gauss, mix, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { Colony, LIKE_SKIN, addPart } from './Colony.ts';
import { type Cup, addCup } from './Cups.ts';
import { type Dress, type Fin, addFin, dress, fallOf, putOn } from './Dress.ts';
import { Field } from './Field.ts';
import type { Hull, Spot } from './Hull.ts';
import { fromEdge, windings } from './Pattern.ts';

/** Walls and valleys that wind over it. */
export interface Winding {
	kind: 'winding';
	/** metres from one wall to the next, and how high they stand */
	wave: number;
	high: number;
	/** below 0 the walls break into short pieces, above 0 they run on */
	lean: number;
	/** how much broader than the pattern leaves them the walls swell, metres */
	swell: number;
	/** metres from a wall's side to its crest: a broader one sinks in behind it, by `groove` of its height, and becomes a loop */
	round: number;
	groove: number;
	/** the fine ridges that run down the walls */
	septa?: { fin: Fin; room: number };
}

/** Cups packed over it, large and small, each as wide as its neighbours let it; `gap`: pressed out of round by them, so many metres left between. */
export interface Rings { kind: 'rings'; cup: Cup; kinds: number; room: Span; gap?: number }

export interface Ball {
	form: 'ball';
	surface: string;
	cell: number;
	radius: Span;
	/** its height against its width, and how far it is sunk in what it stands on */
	tall: Span;
	sunk: number;
	/** its unevenness: how far across and how high, metres */
	lumps: readonly { over: number; high: number }[];
	pattern: Winding | Rings;
	/** how high up from the ground it has died, as a share of its height */
	worn: number;
	/** the age of what lies high in the pattern and of what lies in its hollows */
	ages: readonly [ number, number ];
	dress?: Dress[];
}

/** Places for round things of unlike size, packed over a skin: the largest first, the small in what is left between. */
function packed( hull: Hull, room: Span, rng: Rng ): { spot: Spot; r: number }[] {

	const cell = room[ 1 ], key = ( i: number, j: number, k: number ) => ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + k + 512, grid = new Map<number, number[]>(), out: { spot: Spot; r: number }[] = [], p = hull.position, turn = Uint32Array.from( { length: hull.count }, ( _, i ) => i );
	for ( let i = turn.length - 1; i > 0; i -- ) {

		const j = Math.floor( rng() * ( i + 1 ) );
		[ turn[ i ], turn[ j ] ] = [ turn[ j ], turn[ i ] ];

	}
	const sizes = 9;
	for ( let s = 0; s < sizes; s ++ ) {

		// (of each size only so many try, so that the small are not only what fills holes)
		const r = 0.5 * mix( room[ 1 ], room[ 0 ], s / ( sizes - 1 ) ), tries = s === sizes - 1 ? turn.length : Math.ceil( turn.length * 0.04 * ( s + 1 ) );
		for ( let q = 0; q < tries; q ++ ) {

			const i = turn[ ( q + Math.floor( s * turn.length / sizes ) ) % turn.length ], x = p[ i * 3 ], y = p[ i * 3 + 1 ], z = p[ i * 3 + 2 ], a = Math.floor( x / cell ), b = Math.floor( y / cell ), c = Math.floor( z / cell );
			let free = true;
			for ( let di = - 1; di <= 1 && free; di ++ ) for ( let dj = - 1; dj <= 1 && free; dj ++ ) for ( let dk = - 1; dk <= 1 && free; dk ++ ) for ( const o of grid.get( key( a + di, b + dj, c + dk ) ) ?? [] ) {

				const { spot, r: or } = out[ o ];
				if ( Math.hypot( spot.p[ 0 ] - x, spot.p[ 1 ] - y, spot.p[ 2 ] - z ) >= ( r + or ) * 0.94 ) continue;
				free = false;
				break;

			}
			if ( ! free ) continue;
			const k = key( a, b, c ), list = grid.get( k );
			if ( list ) list.push( out.length );
			else grid.set( k, [ out.length ] );
			out.push( { spot: { p: hull.point( i ), n: hull.facing( i ), age: hull.age[ i ], light: hull.light[ i ], at: i }, r } );

		}

	}
	return out;

}

/** Moves places apart over a skin until each has as much room as the next. */
function settle( hull: Hull, spots: Spot[], room: number, rounds: number ): Spot[] {

	const cell = room * 1.6, key = ( i: number, j: number, k: number ) => ( ( i + 512 ) * 1024 + j + 512 ) * 1024 + k + 512;
	// (each stays on the skin: it goes back to the nearest of the skin's points)
	const near = new Map<number, number[]>(), fine = room * 0.35;
	for ( let i = 0; i < hull.count; i ++ ) {

		const p = hull.point( i ), k = key( Math.floor( p[ 0 ] / fine ), Math.floor( p[ 1 ] / fine ), Math.floor( p[ 2 ] / fine ) ), list = near.get( k );
		if ( list ) list.push( i );
		else near.set( k, [ i ] );

	}
	for ( let r = 0; r < rounds; r ++ ) {

		const grid = new Map<number, number[]>();
		spots.forEach( ( s, i ) => {

			const k = key( Math.floor( s.p[ 0 ] / cell ), Math.floor( s.p[ 1 ] / cell ), Math.floor( s.p[ 2 ] / cell ) ), list = grid.get( k );
			if ( list ) list.push( i );
			else grid.set( k, [ i ] );

		} );
		spots = spots.map( ( s, i ) => {

			let x = 0, y = 0, z = 0;
			const a = Math.floor( s.p[ 0 ] / cell ), b = Math.floor( s.p[ 1 ] / cell ), c = Math.floor( s.p[ 2 ] / cell );
			for ( let di = - 1; di <= 1; di ++ ) for ( let dj = - 1; dj <= 1; dj ++ ) for ( let dk = - 1; dk <= 1; dk ++ ) for ( const o of grid.get( key( a + di, b + dj, c + dk ) ) ?? [] ) {

				if ( o === i ) continue;
				const q = spots[ o ].p, dx = s.p[ 0 ] - q[ 0 ], dy = s.p[ 1 ] - q[ 1 ], dz = s.p[ 2 ] - q[ 2 ], d = Math.hypot( dx, dy, dz ) || 1e-6;
				if ( d > cell ) continue;
				const w = ( 1 - d / cell ) ** 2 / d * room * 0.55;
				x += dx * w;
				y += dy * w;
				z += dz * w;

			}
			const px = s.p[ 0 ] + x, py = s.p[ 1 ] + y, pz = s.p[ 2 ] + z, fi = Math.floor( px / fine ), fj = Math.floor( py / fine ), fk = Math.floor( pz / fine );
			let best = - 1, least = 1e9;
			for ( let di = - 1; di <= 1; di ++ ) for ( let dj = - 1; dj <= 1; dj ++ ) for ( let dk = - 1; dk <= 1; dk ++ ) for ( const o of near.get( key( fi + di, fj + dj, fk + dk ) ) ?? [] ) {

				const q = hull.position, d = ( q[ o * 3 ] - px ) ** 2 + ( q[ o * 3 + 1 ] - py ) ** 2 + ( q[ o * 3 + 2 ] - pz ) ** 2;
				if ( d < least ) {

					least = d;
					best = o;

				}

			}
			return best < 0 ? s : { p: hull.point( best ), n: hull.facing( best ), age: hull.age[ best ], light: hull.light[ best ], at: best };

		} );

	}
	return spots;

}

function ringed( colony: Colony, hull: Hull, { cup, kinds, room, gap }: Rings, own: number, rng: Rng, living: ( at: number ) => number ): void {

	if ( gap !== undefined ) {

		const all = packed( hull, room, rng );
		for ( const { spot: s, r } of all ) {

			if ( living( s.at ) < 0.5 ) continue;
			// (none stands quite straight, nor as high as the next)
			const x = unit( [ s.n[ 0 ] + 0.07 * gauss( rng ), s.n[ 1 ] + 0.07 * gauss( rng ), s.n[ 2 ] + 0.07 * gauss( rng ) ] ), y = squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], x ), z = cross( x, y ), near: [ number, number ][] = [];
			for ( const { spot: o, r: or } of all ) {

				const d: Vec = [ o.p[ 0 ] - s.p[ 0 ], o.p[ 1 ] - s.p[ 1 ], o.p[ 2 ] - s.p[ 2 ] ], far = Math.hypot( ...d );
				// (the way to a neighbour is shared by their sizes)
				if ( o !== s && far < 2.2 * room[ 1 ] ) near.push( [ Math.max( 1e-4, ( far - gap ) * r / ( r + or ) ), Math.atan2( dot( d, z ), dot( d, y ) ) ] );

			}
			const one = new GrownMesh(), size = r / cup.radius;
			// (out to its neighbours, the corners between them rounded off)
			addCup( one, cup, rng, ( a ) => near.reduce( ( sum, [ to, at ] ) => sum + ( Math.max( 0.05, Math.cos( a - at ) ) / to ) ** 8, ( 1 / ( 1.14 * r ) ) ** 8 ) ** ( - 1 / 8 ) / r );
			addPart( colony.mesh, one, along( s.p, x, 0.1 * r * gauss( rng ) ), x, y, size, s.age - LIKE_SKIN + 0.05 * gauss( rng ), s.light * vary( rng, 0.08 ) );

		}
		return;

	}
	const middle = ( room[ 0 ] + room[ 1 ] ) / 2, spots = settle( hull, hull.strew( rng, middle * 0.82, () => middle * 0.82, 12 ), middle, 14 );
	const numbers = colony.kindsOf( cup, kinds, ( mesh ) => addCup( mesh, cup, rng ) );
	// each as wide as half the way to its nearest neighbours
	const wide = spots.map( ( s ) => {

		const near = spots.map( ( o ) => Math.hypot( o.p[ 0 ] - s.p[ 0 ], o.p[ 1 ] - s.p[ 1 ], o.p[ 2 ] - s.p[ 2 ] ) ).sort( ( a, b ) => a - b );
		return ( near[ 1 ] + near[ 2 ] + near[ 3 ] ) / 6;

	} );
	let i = 0;
	putOn( colony, numbers, spots, null, 0, ( s ) => {

		const w = Math.max( room[ 0 ] / 2, Math.min( room[ 1 ] / 2, wide[ i ++ ] ) );
		return living( s.at ) > 0.5 ? w / cup.radius * 0.97 : 0;

	}, own, rng, true );

}

export function growBall( t: Ball, seed: number ): Colony {

	const colony = new Colony(), rng = mulberry32( seed ), own = rng(), n = own * 90, radius = mix( t.radius[ 0 ], t.radius[ 1 ], rng() ), high = radius * 2 * mix( t.tall[ 0 ], t.tall[ 1 ], rng() );
	const wide = [ radius * vary( rng, 0.08 ), radius * vary( rng, 0.08 ) ], field = new Field( t.cell, t.cell * 0.6 ), lean = [ 0.12 * gauss( rng ), 0.12 * gauss( rng ) ];
	const up = high * ( 1 - t.sunk ), down = high * t.sunk, slack = t.lumps.reduce( ( sum, l ) => sum + l.high, 0 );
	field.body( [ - radius * 1.4, - down * 1.2 - 0.02, - radius * 1.4 ], [ radius * 1.4, up * 1.25 + 0.02, radius * 1.4 ], ( x, y, z ) => {

		const h = Math.max( 0, y ), a = ( x - lean[ 0 ] * h ) / wide[ 0 ], b = y / ( y > 0 ? up : down ), c = ( z - lean[ 1 ] * h ) / wide[ 1 ];
		const k = Math.sqrt( a * a + b * b + c * c ), g = Math.hypot( a / wide[ 0 ], b / ( y > 0 ? up : down ), c / wide[ 1 ] ) || 1e-6;
		let d = k * ( k - 1 ) / g;
		for ( const l of t.lumps ) d -= l.high * noise3( x / l.over + n, y / l.over, z / l.over );
		return d;

	}, slack );
	let hull = field.hull().smooth( 2 );
	/** 1 where it lives, 0 where it has died */
	const lives = ( of: Hull ) => {

		const out = new Float32Array( of.count ), p = of.position;
		for ( let i = 0; i < of.count; i ++ ) out[ i ] = smoothstep( - 0.03, 0.03, p[ i * 3 + 1 ] / up - t.worn - 0.16 * noise3( p[ i * 3 ] / radius * 2.2 + n, p[ i * 3 + 1 ] / radius * 2.2, p[ i * 3 + 2 ] / radius * 2.2 ) );
		return out;

	};
	const grain = ( of: Hull ) => {

		const p = of.position;
		for ( let i = 0; i < of.count; i ++ ) of.light[ i ] *= 1 + 0.13 * noise3( p[ i * 3 ] * 9 + n, p[ i * 3 + 1 ] * 9, p[ i * 3 + 2 ] * 9 ) + 0.06 * noise3( p[ i * 3 ] * 41, p[ i * 3 + 1 ] * 41 + n, p[ i * 3 + 2 ] * 41 );

	};
	if ( t.pattern.kind === 'winding' ) {

		const w = t.pattern, coarse = windings( hull, w.wave, w.lean, rng ), finer = hull.refined( coarse ), u = finer.carried[ 0 ];
		hull = finer.hull;
		const living = lives( hull ), d = fromEdge( hull, u, 3 * w.round ).map( ( v ) => v + w.swell );
		// (in from its side a wall rounds over to its crest and past it sinks in; the valley falls away to its floor)
		const crest = ( i: number ) => d[ i ] > 0 ? Math.sqrt( Math.max( 0, 1 - ( 1 - Math.min( 1, d[ i ] / w.round ) ) ** 2 ) ) : 0, sunk = ( i: number ) => smoothstep( w.round * 0.95, w.round * 1.9, d[ i ] ), floor = ( i: number ) => Math.sqrt( smoothstep( 0, 0.8 * w.round, - d[ i ] ) );
		hull.lift( ( i ) => living[ i ] * w.high * ( 0.72 * crest( i ) * ( 1 - w.groove * sunk( i ) ) - 0.28 * floor( i ) - 0.3 ) );
		for ( let i = 0; i < hull.count; i ++ ) hull.age[ i ] = mix( 0.93, mix( t.ages[ 1 ], t.ages[ 0 ], smoothstep( 0.25, 1, crest( i ) ) * ( 1 - 0.75 * sunk( i ) ) ), living[ i ] );
		grain( hull );
		for ( let i = 0; i < hull.count; i ++ ) hull.light[ i ] *= mix( 1, 0.62, floor( i ) * living[ i ] );
		hull.write( colony.mesh.surface( t.surface ), { own } );
		const way = fallOf( hull, Float32Array.from( d, ( v ) => Math.abs( Math.max( 0, v ) - w.round ) ) );
		if ( w.septa ) {

			const { fin, room } = w.septa, fins = colony.kindsOf( fin, 6, ( mesh ) => addFin( mesh, fin, rng ) );
			putOn( colony, fins, hull.strew( rng, room, ( i ) => living[ i ] > 0.9 && d[ i ] > 0.05 * w.round && d[ i ] < 1.5 * w.round ? room : 0 ), way, 0, () => vary( rng, 0.18 ), own, rng );

		}
		for ( const d of t.dress ?? [] ) dress( colony, hull, way, d, own, rng );
		return colony;

	}
	const living = lives( hull );
	for ( let i = 0; i < hull.count; i ++ ) hull.age[ i ] = mix( 0.93, t.ages[ 1 ], living[ i ] );
	grain( hull );
	hull.write( colony.mesh.surface( t.surface ), { own } );
	for ( let i = 0; i < hull.count; i ++ ) hull.age[ i ] = mix( 0.93, t.ages[ 0 ], living[ i ] );
	ringed( colony, hull, t.pattern, own, rng, ( at ) => living[ at ] );
	for ( const d of t.dress ?? [] ) dress( colony, hull, null, d, own, rng );
	return colony;

}
