// What creeps over a building: ivy up a wall, a climber along its wires, the roots of a tree down a temple, roots
// led across a stream.
//
// It goes over the steads ( Steads.ts ) from where it is rooted by the cheapest way ( Dijkstra 1959 ), as the pipes of
// a town find theirs ( Leads.ts ): upward costs a climber less than down, a rough and shady wall less than a smooth
// one in the sun, and a way it has taken before less than a new one. How much has grown is how far it has come, so
// with more nothing that was there moves. Every stem is as thick as what it feeds asks for ( Shinozaki's pipes, 1964 ).
import { noise3 } from '../../util/noise.ts';
import { type Vec, along, dot } from '../../vegetation/grown/Axis.ts';
import { type Stead, UPRIGHT, lotAt } from './Steads.ts';

/** A stem or a root where it lies: its line, the way out of what it lies on, how thick it is at each place. */
export interface CreptStrand { of: string; line: Vec[]; out: Vec[]; radius: number[] }
/** One stead that something has crept over: how long ago, 0 the very tip, 1 where it is rooted. */
export interface Crept { stead: number; old: number; /** the way it was going */ way: Vec }

/** The places of a heap, the least of them always at hand. */
class Least {

	private readonly at: number[] = [];
	private readonly cost: number[] = [];
	get size(): number { return this.at.length; }
	push( v: number, c: number ): void {

		const { at, cost } = this;
		let i = at.push( v ) - 1;
		cost.push( c );
		while ( i > 0 ) { const p = ( i - 1 ) >> 1; if ( cost[ p ] <= c ) break; at[ i ] = at[ p ]; cost[ i ] = cost[ p ]; i = p; }
		at[ i ] = v;
		cost[ i ] = c;

	}
	pop(): [ number, number ] {

		const { at, cost } = this, v = at[ 0 ], c = cost[ 0 ], w = at.pop()!, d = cost.pop()!, n = at.length;
		if ( n ) { let i = 0; for ( ;; ) { let k = 2 * i + 1; if ( k >= n ) break; if ( k + 1 < n && cost[ k + 1 ] < cost[ k ] ) k ++; if ( cost[ k ] >= d ) break; at[ i ] = at[ k ]; cost[ i ] = cost[ k ]; i = k; } at[ i ] = w; cost[ i ] = d; }
		return [ v, c ];

	}

}

export interface CreepPlan {
	of: string;
	/** where it is rooted */
	roots: readonly number[];
	/** how far it has come, metres of an easy way */
	far: number;
	/** how much of its time a root has missed, 0 to 1: one is old and another came up last year */
	late?: ( root: number ) => number;
	/** how much easier up is than down: 0 all the same, 0.6 a climber, less than 0 a root */
	rises?: number;
	/** how easy a stead is for it: 1, less where it is harder, 0 where it does not go */
	eases?: ( s: Stead ) => number;
	/** how unlike two ways are, 0 to 1 */
	wanders?: number;
	seed?: number;
	/** how thick a tip is, how much thicker what feeds more of them, and the thickest, metres */
	tip?: number;
	swells?: number;
	most?: number;
	/** the thinnest that is drawn */
	least?: number;
}

/** The cheapest ways from some steads: what each costs to come to, and from where. */
function ways( all: readonly Stead[], from: readonly number[], far: number, step: ( i: number, j: number ) => number, late: ( root: number ) => number = () => 0 ): { cost: Float64Array; back: Int32Array } {

	const cost = new Float64Array( all.length ).fill( Infinity ), back = new Int32Array( all.length ).fill( - 1 ), heap = new Least();
	for ( const r of from ) { cost[ r ] = far * late( r ); heap.push( r, cost[ r ] ); }
	while ( heap.size ) {

		const [ i, c ] = heap.pop();
		if ( c > cost[ i ] || c > far ) continue;
		for ( const j of all[ i ].near ) { const d = c + step( i, j ); if ( d < cost[ j ] && d <= far ) { cost[ j ] = d; back[ j ] = i; heap.push( j, d ); } }

	}
	return { cost, back };

}
const dearness = ( all: readonly Stead[], { rises = 0, eases = () => 1, wanders = 0.6, seed = 1 }: CreepPlan ) => ( i: number, j: number ): number => {

	const a = all[ i ], b = all[ j ], ease = eases( b );
	if ( ease <= 0 ) return Infinity;
	const d: Vec = [ b.at[ 0 ] - a.at[ 0 ], b.at[ 1 ] - a.at[ 1 ], b.at[ 2 ] - a.at[ 2 ] ], l = Math.hypot( ...d ) || 1e-3, n = noise3( 0.9 * b.at[ 0 ] + 7.7 * seed, 0.9 * b.at[ 1 ], 0.9 * b.at[ 2 ] ) + 0.6 * noise3( 2.7 * b.at[ 0 ], 2.7 * b.at[ 1 ] + 3.3 * seed, 2.7 * b.at[ 2 ] );
	return l * ( 1 - rises * d[ 1 ] / l ) * Math.max( 0.15, 1 + wanders * 1.3 * n ) / ease;

};

/** A line without its corners, still where it was at its ends. */
function eased( line: Vec[], rounds: number ): Vec[] {

	let p = line;
	for ( let k = 0; k < rounds; k ++ ) p = p.map( ( q, i ) => i === 0 || i === p.length - 1 ? q : [ 0, 1, 2 ].map( ( e ) => 0.5 * q[ e ] + 0.25 * ( p[ i - 1 ][ e ] + p[ i + 1 ][ e ] ) ) as Vec );
	return p;

}
/** What lies along some ways over the steads, thickest where most of them run together. */
function strandsOf( all: readonly Stead[], paths: ReadonlyArray<readonly number[]>, load: ( i: number ) => number, { of, tip = 0.004, swells = 0.5, most = 0.08, least = 0 }: CreepPlan ): CreptStrand[] {

	const thick = ( i: number ) => Math.min( most, tip * Math.max( 1, load( i ) ) ** swells ), out: CreptStrand[] = [];
	for ( const path of paths ) {

		const radius = path.map( thick ), end = radius.findIndex( ( r ) => r < least ), n = end < 0 ? path.length : end;
		if ( n < 2 ) continue;
		// ( it lies on what it creeps over, half sunk in where it is thick; its own end thins out )
		const some = path.slice( 0, n ), line = eased( some.map( ( i ) => all[ i ].at ), 3 );
		out.push( { of, line: line.map( ( p, k ) => along( p, all[ some[ k ] ].out, 0.45 * radius[ k ] ) ), out: some.map( ( i ) => all[ i ].out ), radius: radius.slice( 0, n ).map( ( r, k ) => k === n - 1 && end < 0 ? 0.6 * r : r ) } );

	}
	return out;

}

/** What a climber has covered, and its stems. */
export function creptOver( all: readonly Stead[], plan: CreepPlan ): { cover: Crept[]; strands: CreptStrand[] } {

	const { cost, back } = ways( all, plan.roots, plan.far, dearness( all, plan ), plan.late ), cover: Crept[] = [], load = new Float64Array( all.length ), heir = new Int32Array( all.length ).fill( - 1 ), order: number[] = [];
	cost.forEach( ( c, i ) => { if ( c < Infinity ) order.push( i ); } );
	order.sort( ( a, b ) => cost[ b ] - cost[ a ] );
	for ( const i of order ) { load[ i ] += 1; const p = back[ i ]; if ( p >= 0 ) { load[ p ] += load[ i ]; if ( heir[ p ] < 0 || load[ i ] > load[ heir[ p ] ] ) heir[ p ] = i; } }
	for ( const i of order ) { const p = back[ i ], a = all[ i ].at, b = p < 0 ? along( a, UPRIGHT, - 1 ) : all[ p ].at; cover.push( { stead: i, old: 1 - cost[ i ] / plan.far, way: [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ] } ); }
	// ( each goes on into the stronger of its shoots, the others begin there )
	const paths: number[][] = [], starts = [ ...plan.roots.filter( ( r ) => back[ r ] < 0 ), ...order.filter( ( i ) => back[ i ] >= 0 && heir[ back[ i ] ] !== i ) ];
	for ( const s of starts ) { const path = back[ s ] >= 0 ? [ back[ s ] ] : []; for ( let i = s; i >= 0; i = heir[ i ] ) path.push( i ); if ( path.length > 1 ) paths.push( path ); }
	return { cover, strands: strandsOf( all, paths, ( i ) => load[ i ], plan ) };

}

/** Roots from where a tree stands to where they come to earth, or from bank to bank: so many, each by the way that is cheapest for it, and those that run where one runs already grow into that one. `ends`: the steads they may end in. */
export function rootedOver( all: readonly Stead[], plan: CreepPlan & { ends: readonly number[]; count: number; /** how much rather they run together than each by itself, 0 to 1 */ joins?: number; /** how far from one another they end, metres */ apart?: number } ): CreptStrand[] {

	const { ends, count, joins = 0.5, apart = 0.5, roots, seed = 1 } = plan, load = new Float64Array( all.length ), paths: number[][] = [], goals = [ ...ends ].sort( ( a, b ) => lotAt( all[ a ].at, seed ) - lotAt( all[ b ].at, seed ) ), taken: Vec[] = [];
	for ( let k = 0, g = 0; k < count && g < goals.length; g ++ ) {

		const to = goals[ g ];
		// ( no two come down in one place while there is room )
		if ( g < 0.8 * goals.length && taken.some( ( p ) => Math.hypot( p[ 0 ] - all[ to ].at[ 0 ], p[ 1 ] - all[ to ].at[ 1 ], p[ 2 ] - all[ to ].at[ 2 ] ) < apart ) ) continue;
		const base = dearness( all, { ...plan, seed: seed + 0.37 * k } ), { back } = ways( all, roots, plan.far, ( i, j ) => base( i, j ) * ( load[ j ] > 0 ? 1 - 0.8 * joins : 1 ) );
		if ( back[ to ] < 0 ) continue;
		const path: number[] = [];
		for ( let i = to; i >= 0; i = back[ i ] ) path.unshift( i );
		for ( const i of path ) load[ i ] ++;
		taken.push( all[ to ].at );
		paths.push( path );
		k ++;

	}
	// ( what two share is drawn once )
	const drawn = new Set<string>(), parts: number[][] = [];
	for ( const path of paths ) { let part: number[] = []; for ( let i = 1; i < path.length; i ++ ) { const key = `${ path[ i - 1 ] } ${ path[ i ] }`; if ( drawn.has( key ) ) { if ( part.length > 1 ) parts.push( part ); part = []; continue; } drawn.add( key ); if ( ! part.length ) part.push( path[ i - 1 ] ); part.push( path[ i ] ); } if ( part.length > 1 ) parts.push( part ); }
	return strandsOf( all, parts, ( i ) => load[ i ], plan );

}
/** The steads near a place, the nearest first. */
export const nearestSteads = ( all: readonly Stead[], at: Readonly<Vec>, count = 1, fits: ( s: Stead ) => boolean = () => true ): number[] => all.map( ( s, i ) => [ i, Math.hypot( s.at[ 0 ] - at[ 0 ], s.at[ 1 ] - at[ 1 ], s.at[ 2 ] - at[ 2 ] ) ] as const ).filter( ( [ i ] ) => fits( all[ i ] ) ).sort( ( a, b ) => a[ 1 ] - b[ 1 ] ).slice( 0, count ).map( ( [ i ] ) => i );
/** How a climber likes a stead: it wants something to hold, some shade and no drought. On a wall it goes up in tongues: along some ways it is quick and beside them slow, so that it leaves whole fields of the wall bare for as long as it lives, more of them where the wall is dry. */
export const clingingTo = ( wild: number, wires = false, seed = 1 ) => ( s: Stead ): number => {

	if ( s.sky < 0.02 && s.on !== 'ground' ) return 0;
	if ( s.gap ) return wild > 0.55 ? 0.35 * wild : 0;
	const steep = Math.abs( s.out[ 1 ] ) < 0.7, level = dot( s.out, UPRIGHT ) > 0.7;
	if ( s.on === 'wires' ) return 1.4;
	if ( wires ) return s.on === 'bed' || s.on === 'ground' ? 0.25 : 0;
	const [ x, y, z ] = s.at, run = noise3( x / 2.7 + 3.7 * seed, y / 11, z / 2.7 ) + 0.3 * noise3( x / 0.8, y / 2.6 + 5.3 * seed, z / 0.8 ), quick = 0.045 + 1.2 * Math.max( 0, Math.min( 1, 0.3 + 3.4 * ( run + 0.25 * ( s.wet - 0.5 ) ) ) );
	return ( steep ? quick : level ? 0.55 : 0.4 ) * ( 0.75 + 0.5 * s.wet ) * ( s.on === 'ground' || s.on === 'floor' ? 0.3 : 1 );

};
