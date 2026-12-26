// Straight stairs that find their own way up: how many steps, how many runs, where they turn.
//
// They are told how high they climb, how wide they are and what room they have, and how high and how deep a
// step may be. The first of these that fits is taken: one run, several in a line with landings between them,
// two side by side that turn back at each end, runs round the four sides of a well. In a room too small for any
// of them the steps grow steeper, and at last the runs narrower.
//
// What comes out are flights, landings and rails of a skeleton, begun at the corner of the room where one steps
// on: the room goes on along x, and away along - z. `moved` puts it where it belongs.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Corner } from './Roof.ts';
import { type Skeleton, bones } from './Skeleton.ts';

export interface StairPlan {
	high: number;
	/** how wide a run is */
	wide: number;
	/** what it may take of the ground: along its first run, and across */
	room: readonly [ long: number, broad: number ];
	/** the highest a step may be, how far one goes on with each, and how many there may be from landing to landing */
	rise?: number;
	tread?: number;
	most?: number;
	/** how deep a landing is, as wide as a run if not said; the gap between two runs side by side */
	landing?: number;
	gap?: number;
	/** how it turns; the first that fits if not said */
	turn?: 'straight' | 'back' | 'round';
	/** how thick its landings are; whether there is air under it */
	thick?: number;
	open?: boolean;
	/** how high its rails are, and where: along the inner side of its runs, or along the outer side too, where no wall stands */
	rail?: { high: number; outer?: boolean };
	of?: string;
}

/** What it came to: the number of its steps, how high and how deep each is, how it turns. */
export interface Climb { count: number; rise: number; tread: number; wide: number; landing: number; turn: 'straight' | 'back' | 'round'; runs: number[] }

/** Shares `n` steps among runs, none longer than its limit, as evenly as they come. */
function shared( n: number, most: ( k: number ) => number, runs: number ): number[] | null {

	const out: number[] = [];
	for ( let k = 0, left = n; k < runs; k ++ ) {

		// (what the later ones cannot take the earlier ones must)
		let later = 0;
		for ( let j = k + 1; j < runs; j ++ ) later += most( j );
		const each = Math.min( most( k ), Math.max( left - later, Math.ceil( left / ( runs - k ) ) ) );
		out.push( each );
		left -= each;
		if ( k === runs - 1 && left > 0 ) return null;

	}
	return out.every( ( c ) => c > 0 ) ? out : null;

}

/** How a stair climbs in the room it has. */
export function climbOf( { high, wide: said, room: [ long, broad ], rise = 0.175, tread = 0.28, most = 16, landing, gap = 0.1, turn }: StairPlan ): Climb {

	for ( let steeper = 0; ; steeper ++ ) {

		const wide = said * Math.min( 1, 1.25 - 0.05 * steeper ), deep = Math.max( 0.18, tread * ( 1 - 0.05 * steeper ) ), n = Math.max( 1, Math.ceil( high / Math.min( 0.24, rise * ( 1 + 0.04 * steeper ) ) - 1e-6 ) ), rest = Math.min( landing ?? wide, 0.4 * long ), fits = ( length: number ) => Math.min( most, Math.floor( length / deep + 1e-6 ) + 1 );
		const found = ( runs: number[] | null, how: Climb[ 'turn' ] ): Climb | null => runs && { count: n, rise: high / n, tread: deep, wide, landing: rest, turn: how, runs };
		let climb: Climb | null = null;
		if ( ( ! turn || turn === 'straight' ) && wide <= broad + 1e-6 ) for ( let m = Math.ceil( n / most ); m <= 12 && ! climb; m ++ ) if ( ( n - m ) * deep + ( m - 1 ) * rest <= long + 1e-6 ) climb = found( shared( n, () => most, m ), 'straight' );
		if ( ! climb ) {

			// (two runs meet at the far end; with more there is a landing at the near end too)
			let back: Climb | null = null, round: Climb | null = null;
			if ( ( ! turn || turn === 'back' ) && 2 * wide + gap <= broad + 1e-6 ) for ( let m = 2; m <= 24 && ! back; m ++ ) { const each = fits( long - ( m > 2 ? 2 : 1 ) * rest ); if ( each > 0 ) back = found( shared( n, () => each, m ), 'back' ); }
			const sides = [ fits( long - 2 * wide ), fits( broad - 2 * wide ) ];
			if ( ( ! turn || turn === 'round' ) && Math.min( ...sides ) > 1 ) for ( let m = 3; m <= 48 && ! round; m ++ ) round = found( shared( n, ( k ) => sides[ k % 2 ], m ), 'round' );
			// (the one with fewer landings; and runs of two steps are no stair while there is another way)
			climb = back && round ? round.runs.length < back.runs.length ? round : back : back ?? round;
			if ( climb && n > 5 && n / climb.runs.length < 3 && steeper < 24 ) climb = null;

		}
		if ( climb ) return climb;
		if ( steeper > 24 ) throw new Error( `no stair ${ high } m high fits a room of ${ long } by ${ broad } m` );

	}

}

export function stairs( plan: StairPlan ): Skeleton {

	const climb = climbOf( plan ), { rise, tread, wide, landing, turn, runs } = climb, { room: [ long, broad ], gap = 0.1, thick = 0.16, open = false, rail, of } = plan, out = bones(), z = - wide / 2;
	const flat = ( x0: number, x1: number, z0: number, z1: number, top: number, way: Vec ) => out.floors.push( { as: 'landing', corners: [ [ x0, z1 ], [ x1, z1 ], [ x1, z0 ], [ x0, z0 ] ] as Corner[], holes: [], top, thick, way, of } );
	// (a rail runs over the edges of the steps: over the first one's it is a step higher than where one stands)
	const inner: Vec[] = [], outer: Vec[] = [], fly = ( from: Vec, way: Vec, count: number, hand: 1 | - 1 ): Vec => {

		const run = ( count - 1 ) * tread, to: Vec = [ from[ 0 ] + way[ 0 ] * run, from[ 1 ] + count * rise, from[ 2 ] + way[ 2 ] * run ], right: Vec = [ - way[ 2 ], 0, way[ 0 ] ];
		out.flights.push( { from, to, wide, count, open, of } );
		for ( const [ line, e ] of [ [ inner, hand ], [ outer, - hand ] ] as const ) for ( const p of [ [ from[ 0 ], from[ 1 ] + rise, from[ 2 ] ], to ] as Vec[] ) line.push( [ p[ 0 ] + right[ 0 ] * e * ( wide / 2 - 0.04 ), p[ 1 ], p[ 2 ] + right[ 2 ] * e * ( wide / 2 - 0.04 ) ] );
		return to;

	};
	let y = 0;
	if ( turn === 'straight' ) {

		let x = 0;
		runs.forEach( ( count, k ) => {

			const to = fly( [ x, y, z ], [ 1, 0, 0 ], count, - 1 );
			[ x, y ] = [ to[ 0 ], to[ 1 ] ];
			if ( k < runs.length - 1 ) flat( x, x += landing, - wide, 0, y, [ 0, 0, 1 ] );

		} );

	} else if ( turn === 'back' ) {

		const near = runs.length > 2 ? landing : 0, far = near + ( Math.max( ...runs ) - 1 ) * tread;
		runs.forEach( ( count, k ) => {

			// (a shorter run starts later, so that both end in one line at the landing they share)
			const on = k % 2 === 0, last = k === runs.length - 1, run = ( count - 1 ) * tread, start = on ? ( last && k ? near : far - run ) : far, from: Vec = [ on ? start : far, y, on ? z : z - wide - gap ], to = fly( from, [ on ? 1 : - 1, 0, 0 ], count, - 1 );
			y = to[ 1 ];
			if ( ! last ) flat( on ? far : near - landing, on ? far + landing : near, - 2 * wide - gap, 0, y, [ 0, 0, 1 ] );

		} );

	} else {

		// (round the well with the open side on the left: along the front, up the right side, back, down the left)
		const ways: Vec[] = [ [ 1, 0, 0 ], [ 0, 0, - 1 ], [ - 1, 0, 0 ], [ 0, 0, 1 ] ], corners: Corner[] = [ [ 0, 0 ], [ long, 0 ], [ long, - broad ], [ 0, - broad ] ];
		runs.forEach( ( count, k ) => {

			const way = ways[ k % 4 ], [ cx, cz ] = corners[ k % 4 ], left: Vec = [ way[ 2 ], 0, - way[ 0 ] ], side = k % 2 ? broad : long, room = side - 2 * wide, run = ( count - 1 ) * tread, start = wide + ( k === 0 ? room - run : k === runs.length - 1 ? 0 : ( room - run ) / 2 ), at = ( a: number, b: number ): Vec => [ cx + way[ 0 ] * a + left[ 0 ] * b, y, cz + way[ 2 ] * a + left[ 2 ] * b ];
			const lay = ( a: number, b: number ) => { if ( b - a < 0.01 ) return; const p = at( a, 0 ), q = at( b, wide ); flat( Math.min( p[ 0 ], q[ 0 ] ), Math.max( p[ 0 ], q[ 0 ] ), Math.min( p[ 2 ], q[ 2 ] ), Math.max( p[ 2 ], q[ 2 ] ), y, left ); };
			if ( k ) lay( 0, start );
			y = fly( at( start, wide / 2 ), way, count, - 1 )[ 1 ];
			if ( k < runs.length - 1 ) lay( start + run, side - wide );

		} );

	}
	if ( rail ) for ( const line of rail.outer ? [ inner, outer ] : [ inner ] ) {

		// (where a run meets a landing the rail goes level over it, as far as the next one)
		const all: Vec[] = [];
		line.forEach( ( p, k ) => {

			if ( k && k % 2 === 0 ) {

				const a = line[ k - 1 ];
				if ( line === outer && turn !== 'straight' ) {

					// (round the outer edge of the landing)
					const b = line[ k ], before = line[ k - 2 ], wayA = Math.sign( a[ 0 ] - before[ 0 ] ), far = a[ 0 ] + wayA * ( landing - 0.08 );
					if ( turn === 'back' ) all.push( [ far, a[ 1 ], a[ 2 ] ], [ far, a[ 1 ], b[ 2 ] ], [ b[ 0 ], a[ 1 ], b[ 2 ] ] );
					else { const c = Math.abs( a[ 0 ] - before[ 0 ] ) > 1e-6; all.push( c ? [ b[ 0 ], a[ 1 ], a[ 2 ] ] : [ a[ 0 ], a[ 1 ], b[ 2 ] ], [ b[ 0 ], a[ 1 ], b[ 2 ] ] ); }

				} else all.push( [ p[ 0 ], a[ 1 ], p[ 2 ] ] );

			}
			all.push( p );

		} );
		out.rails.push( { as: 'rail', line: all.filter( ( p, k ) => ! k || Math.hypot( p[ 0 ] - all[ k - 1 ][ 0 ], p[ 1 ] - all[ k - 1 ][ 1 ], p[ 2 ] - all[ k - 1 ][ 2 ] ) > 0.01 ), high: rail.high, of } );

	}
	return out;

}

export interface RampPlan {
	/** the upright line it winds about, and how high it begins */
	at?: Corner;
	foot?: number;
	/** how far its middle is from that line, how wide it is */
	radius: number;
	wide: number;
	/** how much higher it is after each turn, how many turns, where it begins ( from x toward z, radians ), and whether it goes that way or the other */
	rise: number;
	turns: number;
	from?: number;
	hand?: 1 | - 1;
	/** in so many straight pieces a turn */
	pieces?: number;
	/** what goes along its edges: what each is called, how high its upper edge is, and whether the inner edge has it too */
	edges?: ReadonlyArray<{ of?: string; high: number; inner?: boolean }>;
	of?: string;
}
/** A way up without steps that winds about an upright line, for cars or for those on foot. Each piece lies level across, so the next begins a finger's breadth off it at the edges: the more pieces the less. */
export function woundRamp( { at = [ 0, 0 ], foot = 0, radius, wide, rise, turns, from = 0, hand = 1, pieces = 40, edges = [ { high: 1 } ], of = 'ramp' }: RampPlan ): Skeleton {

	const n = Math.max( 1, Math.round( turns * pieces ) ), turn = hand * 2 * Math.PI * turns / n, on = ( r: number, k: number ): Vec => [ at[ 0 ] + r * Math.cos( from + k * turn ), foot + rise * turns * k / n, at[ 1 ] + r * Math.sin( from + k * turn ) ], line = ( r: number ) => Array.from( { length: n + 1 }, ( _, k ) => on( r, k ) );
	return bones( {
		flights: Array.from( { length: n }, ( _, k ) => ( { from: on( radius, k ), to: on( radius, k + 1 ), wide, count: 1, open: true, ramp: true, turn, of } ) ),
		rails: edges.flatMap( ( { of: name, high, inner } ) => [ radius + wide / 2, ...( inner ? [ radius - wide / 2 ] : [] ) ].map( ( r ) => ( { as: 'rail' as const, line: line( r ), high, of: name } ) ) ),
	} );

}
