// A basket: rods woven round stakes that stand up out of its foot, on any wall that goes round ( Wall.ts ).
//
// One rod goes out before a stake and in behind the next, turn after turn, so with an odd number of stakes each turn
// passes them on the other side than the turn below. A rod is thick at its butt and thin at its tip, and each turn lies
// on the one under it: how high it comes is not said, it follows from how thick the rods are that lie there. Where a
// rod has come to its end the next one is laid in beside it, both ends inside. In a wale three rods go at once, each
// before two stakes and behind the third, and look like a rope laid round. At the rim every stake is bent down and
// woven away among those beside it.
import { mulberry32, noise3, type Rng } from '../util/noise.ts';
import { type Vec, gauss, mix } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Span } from '../vegetation/grown/Ring.ts';
import { type Cane, growCane } from './Cane.ts';
import { limp } from './Pipe.ts';
import { type Standing, type Wall, wallOf } from './Wall.ts';

/** One stretch of it, all woven in one way. */
export interface Weave {
	/** from where to where along the wall's line, metres */
	from: number;
	to: number;
	/** one rod before one stake and behind the next, or three rods, each before two and behind the third */
	as: 'plain' | 'waled';
	/** what its rods are, how thick one is at its butt and at its tip, metres of radius, and how long, metres */
	rod: Cane;
	thick: Span;
	long: Span;
	/** how close a turn comes to the one it lies on, a share of their thickness: 1 where they only touch */
	close: number;
}

export interface Basket {
	wall: Wall;
	/** the stakes: each group stands along its own stretch of the wall's line: how many round, for one plain rod an odd number, how thick at its foot and its head, metres of radius */
	stakes: readonly { count: number; from: number; to: number; rod: Cane; thick: Span }[];
	/** the stretches; each is woven on the group of stakes with that number */
	weaves: readonly ( Weave & { on: number } )[];
	/** the last group's stakes bent down along the rim, each before and behind so many of those beside it: how high the border stands, in thicknesses of a stake */
	border?: { high: number; past: number };
	/** how far a rod strays from its way, in its own thicknesses */
	loose: number;
}

const ROUND = 2 * Math.PI;

export function weaveBasket( mesh: GrownMesh, n: Basket, seed: number ): Standing {

	const rng = mulberry32( seed ), wall = wallOf( n.wall ), turn = rng() * ROUND;
	const angleOf = ( group: number, j: number ) => turn * ( group + 1 ) + j / n.stakes[ group ].count * ROUND;
	n.stakes.forEach( ( { count, from, to, rod, thick }, g ) => {

		const last = g === n.stakes.length - 1 && n.border;
		for ( let j = 0; j < count; j ++ ) {

			const a = angleOf( g, j ), points: Vec[] = [], own = rng() * 100, K = 16;
			for ( let i = 0; i <= K; i ++ ) {

				const s = mix( from, to, i / K ), { p } = wall.at( s, a + 0.18 * n.loose * thick[ 0 ] / Math.max( 0.02, wall.line( s )[ 0 ] ) * noise3( s / 0.06, own, 0.7 ) );
				points.push( p );

			}
			if ( last ) points.push( ...bordered( wall, to, a, ROUND / count, thick[ 1 ], last.high, last.past ) );
			// (cut off aslant, a little longer or shorter than the next)
			growCane( mesh, rod, limp( points, 6 ), thick[ 0 ], seed + 31 * g + 7 * j + 1, ( f ) => mix( 1, thick[ 1 ] / thick[ 0 ], f ) );

		}

	} );
	n.weaves.forEach( ( w, k ) => w.as === 'plain' ? plain( mesh, n, wall, w, angleOf( w.on, 0 ), seed + 1009 * ( k + 1 ), rng ) : waled( mesh, n, wall, w, angleOf( w.on, 0 ), seed + 1009 * ( k + 1 ), rng ) );
	return wall;

}

/** The way of a stake once it has come over the rim: behind the next, up and out before those after it, and in again. */
function bordered( wall: Standing, top: number, a: number, step: number, r: number, high: number, past: number ): Vec[] {

	const D = 2 * r, WAY: ReadonlyArray<readonly [ on: number, up: number, out: number ]> = [ [ 0.35, 0.55, - 0.35 ], [ 1, 0.95, - 1.1 ], [ 1.55, 1.75, - 0.35 ], [ 2.1, 1.7, 0.75 ], [ 2 + 0.55 * past, 1.05, 1.25 ], [ 2 + past, 0.35, 0.95 ], [ 2.5 + past, 0.05, - 0.2 ], [ 3 + past, 0.1, - 1.15 ] ];
	return WAY.map( ( [ on, up, out ] ) => { const q = wall.at( top, a + on * step ); return [ 0, 1, 2 ].map( ( c ) => q.p[ c ] + q.up[ c ] * up * D * high / 1.6 + q.out[ c ] * out * D ) as Vec; } );

}

/** How thick the rods are along the whole way of a weaver, and where one ends and the next begins. */
function rodsOf( w: Weave, rng: Rng ): ( s: number ) => { i: number; f: number; r: number; from: number; to: number } {

	const starts = [ - rng() * w.long[ 0 ] * 0.5 ], sizes: number[] = [];
	return ( s ) => {

		while ( starts[ starts.length - 1 ] <= s ) {

			starts.push( starts[ starts.length - 1 ] + mix( ...w.long, rng() ) );
			sizes.push( Math.exp( 0.09 * gauss( rng ) ) );

		}
		let i = starts.length - 2;
		while ( starts[ i ] > s ) i --;
		const f = ( s - starts[ i ] ) / ( starts[ i + 1 ] - starts[ i ] );
		return { i, f, r: mix( w.thick[ 0 ], w.thick[ 1 ], f ) * sizes[ i ], from: starts[ i ], to: starts[ i + 1 ] };

	};

}

function plain( mesh: GrownMesh, n: Basket, wall: Standing, w: Weave & { on: number }, turned: number, seed: number, rng: Rng ): void {

	const { count, thick } = n.stakes[ w.on ], EACH = 8, M = count * EACH, rods = rodsOf( w, rng ), stake = mix( thick[ 0 ], thick[ 1 ], 0.5 ), own = rng() * 100;
	const high: number[] = [], radius: number[] = [], which: number[] = [], angle: number[] = [];
	let far = 0;
	for ( let i = 0; ; i ++ ) {

		const a = turned + i / M * ROUND, below = i >= M ? high[ i - M ] + w.close * ( radius[ i - M ] + rods( far ).r ) : w.from + rods( far ).r + ( i / M ) * 2 * rods( far ).r * w.close;
		if ( below > w.to || i > 4e5 ) break;
		const rod = rods( far );
		high.push( below );
		radius.push( rod.r );
		which.push( rod.i );
		angle.push( a );
		far += wall.round( below ) / M;

	}
	// (whoever weaves beats it level at the top: what piled up higher on one side is pressed that much closer)
	const all = high.length - 1, row = 2 * w.close * mix( ...w.thick, 0.5 );
	if ( all > 2 * M ) {

		const press = Array.from( { length: M }, ( _, k ) => { const last = all - ( ( all - k ) % M + M ) % M; return ( w.to - w.from ) / ( high[ last ] + row * ( all - last ) / M + 0.5 * row - w.from ); } );
		for ( let i = 0; i <= all; i ++ ) high[ i ] = w.from + ( high[ i ] - w.from ) * press[ i % M ];

	}
	const place = ( i: number, inward = 0 ): Vec => {

		const j = Math.max( 0, Math.min( high.length - 1, i ) ), r = radius[ j ], q = wall.at( high[ j ] + n.loose * r * 0.35 * noise3( i / 17 + own, high[ j ] * 90, 0.3 ), turned + i / M * ROUND ), out = ( stake + 0.94 * r ) * Math.cos( Math.PI * i / EACH ) * ( 1 + 0.12 * n.loose * noise3( i / 11, own, high[ j ] * 70 ) ) - inward * r;
		return [ 0, 1, 2 ].map( ( c ) => q.p[ c ] + q.out[ c ] * out ) as Vec;

	};
	for ( let i = 0; i < high.length; ) {

		let to = i;
		while ( to < high.length && which[ to ] === which[ i ] ) to ++;
		// (each end lies past the last stake it goes behind, on the inside)
		const inside = ( k: number ) => ( Math.round( k / EACH / 2 - 0.5 ) * 2 + 1 ) * EACH, a = Math.max( 0, inside( i ) - Math.round( EACH * ( 0.6 + 0.7 * rng() ) ) ), b = inside( to ) + Math.round( EACH * ( 0.5 + 0.8 * rng() ) ), points: Vec[] = [];
		for ( let k = a; k <= b; k ++ ) points.push( place( k, Math.max( 0, 1 - ( k - a ) / EACH, 1 - ( b - k ) / EACH ) * 1.1 ) );
		const from = radius[ i ], end = radius[ Math.min( high.length, to ) - 1 ];
		if ( points.length > EACH ) growCane( mesh, w.rod, points, from, seed + 13 * i, ( f ) => mix( 1, end / from, f ) );
		i = to;

	}

}

function waled( mesh: GrownMesh, n: Basket, wall: Standing, w: Weave & { on: number }, turned: number, seed: number, rng: Rng ): void {

	const { count, thick } = n.stakes[ w.on ], EACH = 8, stake = mix( thick[ 0 ], thick[ 1 ], 0.5 ), r = mix( ...w.thick, 0.35 ), rise = 3.3 * r * w.close, turns = Math.max( 1, Math.round( ( w.to - w.from ) / rise ) );
	/** the place of a rod in its round of three stakes: how far out and how high */
	const WAY: ReadonlyArray<readonly [ number, number ]> = [ [ 1, 0.95 ], [ 1.02, - 0.95 ], [ - 1, - 0.1 ] ], read = ( p: number, e: 0 | 1 ): number => {

		const i = Math.floor( p ), t = p - i, at = ( k: number ) => WAY[ ( ( i + k ) % 3 + 3 ) % 3 ][ e ], s = t * t * ( 3 - 2 * t );
		return at( 0 ) + ( at( 1 ) - at( 0 ) ) * s;

	};
	for ( let k = 0; k < 3; k ++ ) {

		const points: Vec[] = [], all = turns * count * EACH, own = rng() * 100;
		for ( let i = 0; i <= all; i ++ ) {

			const p = i / EACH + k, h = w.from + r + rise * ( i / ( count * EACH ) ), q = wall.at( h + r * read( p, 1 ), turned + i / ( count * EACH ) * ROUND ), end = Math.max( 0, 1 - i / EACH / 2, 1 - ( all - i ) / EACH / 2 ), out = ( stake + 0.95 * r ) * read( p, 0 ) * ( 1 + 0.1 * n.loose * noise3( i / 11, own, 2.1 ) ) * ( 1 - end ) - 1.4 * end * ( stake + r );
			points.push( [ 0, 1, 2 ].map( ( c ) => q.p[ c ] + q.out[ c ] * out ) as Vec );

		}
		growCane( mesh, w.rod, points, r, seed + 17 * k );

	}

}

/** Rods wound round a thick one along a line: a basket's handle. `turns`: how often each goes round it; `spread`: how much of its round they take up side by side, 0 to 1. */
export function twistRods( mesh: GrownMesh, n: { rod: Cane; core: number; rods: number; thick: Span; turns: number; spread?: number; from?: number; to?: number }, line: readonly Vec[], way: ( f: number ) => { p: Vec; side: Vec; up: Vec }, seed: number ): void {

	const { from = 0, to = 1, spread = 1 } = n, K = 24 * Math.ceil( n.turns ) + 24;
	growCane( mesh, n.rod, line, n.core, seed );
	for ( let k = 0; k < n.rods; k ++ ) {

		const points: Vec[] = [];
		for ( let i = 0; i <= K; i ++ ) {

			const f = i / K, a = ROUND * ( n.turns * f + k / n.rods * spread ), r = n.core + mix( ...n.thick, f ) * 0.95, { p, side, up } = way( mix( from, to, f ) );
			points.push( [ 0, 1, 2 ].map( ( c ) => p[ c ] + r * ( Math.cos( a ) * side[ c ] + Math.sin( a ) * up[ c ] ) ) as Vec );

		}
		growCane( mesh, n.rod, points, n.thick[ 0 ], seed + 101 * ( k + 1 ), ( f ) => mix( 1, n.thick[ 1 ] / n.thick[ 0 ], f ) );

	}

}
