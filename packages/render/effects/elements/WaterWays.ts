// Ways for water that winds round somebody. The lines of a body go straight up its skin and leave it for the air, as flames
// do; water comes along the ground, goes up round a leg, round the trunk and out along an arm. Where those are is found from
// the points of the skin alone, whatever the body does: how far each lies from the ground over the skin says which way a limb
// goes, and what lies equally far is one cut through it (the graph of Reeb, as in Lazarus and Verroust, Level Set Diagrams of
// Polyhedral Objects, 1999). Round each cut lies a ring that keeps its distance from the skin and has no hollows; ring after
// ring, each turned on from the last, they are a sleeve whose lines wind.
//
// A sleeve is found once for a shape, as that is first told. Each of its points is kept beside the point of the skin that is
// nearest: where that goes, it goes too (watercoils.wgsl).
import { cross, dot, unit, type Vec } from '../../light/Directions.ts';
import type { Shape } from '../Shape.ts';

/** Lines round a sleeve and points to each of them; and how many sleeves there are: one ends on the arm that reaches out farthest, one at the shoulders, and each begins at a foot of its own. */
export const ROUND = 16, LONG = 128, SLEEVES = 2;
/** Of each sleeve: which point of the skin each of its points lies beside, and where, along that one's line, off it and to the side; or, less than nothing, that it lies on the ground, so far from that point along x and z and so high. After them all, told in the same way, the middle of the head, beside a point at its top. And how long each sleeve's lines are, in the shape's own room. */
export interface Sleeves { points: Float32Array; far: readonly number[] }

const plus = ( a: Vec, b: Vec, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
const mix = ( a: number, b: number, t: number ): number => a + ( b - a ) * t;
const mixed = ( a: Vec, b: Vec, t: number ): Vec => [ mix( a[ 0 ], b[ 0 ], t ), mix( a[ 1 ], b[ 1 ], t ), mix( a[ 2 ], b[ 2 ], t ) ];
const apart = ( a: Vec, b: Vec ): number => Math.sqrt( ( a[ 0 ] - b[ 0 ] ) ** 2 + ( a[ 1 ] - b[ 1 ] ) ** 2 + ( a[ 2 ] - b[ 2 ] ) ** 2 );
const flat = ( a: Vec, n: Vec ): Vec => plus( a, n, - dot( a, n ) );
const soft = ( from: number, to: number, x: number ): number => { const k = Math.min( Math.max( ( x - from ) / ( to - from ), 0 ), 1 ); return k * k * ( 3 - 2 * k ); };

/** The skin in patches as wide as three fingers: where each is, which way is off it, and which of the skin's points stands for it. */
interface Patches { at: Vec[]; off: Vec[]; of: number[]; beside: number[][]; wide: number; low: number; tall: number }

function patchesOf( { at, off, long, moments = 1 }: Shape ): Patches {

	const take = ( from: Float32Array, k: number ): Vec => [ from[ k * 3 ], from[ k * 3 + 1 ], from[ k * 3 + 2 ] ], on: number[] = [];
	let low = 1e6, top = - 1e6;
	for ( let k = 0; k < at.length / 3 / moments; k ++ ) {

		// (a line that goes straight off the skin has left it)
		if ( k % long === long - 1 || Math.abs( dot( unit( plus( take( at, k + 1 ), take( at, k ), - 1 ) ), take( off, k ) ) ) > 0.7 ) continue;
		on.push( k );
		low = Math.min( low, at[ k * 3 + 1 ] );
		top = Math.max( top, at[ k * 3 + 1 ] );

	}
	const wide = 0.03 * ( top - low ), cells = new Map<number, { at: Vec; off: Vec; many: number; of: number; n: number }>(), key = ( [ x, y, z ]: Vec, i = 0, j = 0, k = 0 ) => ( Math.floor( x / wide ) + i + 512 ) * 1048576 + ( Math.floor( y / wide ) + j + 512 ) * 1024 + Math.floor( z / wide ) + k + 512;
	for ( const k of on ) {

		const p = take( at, k ), c = key( p ), there = cells.get( c );
		if ( there ) { there.at = plus( there.at, p ); there.off = plus( there.off, take( off, k ) ); there.many ++; } else cells.set( c, { at: p, off: take( off, k ), many: 1, of: k, n: cells.size } );

	}
	const all = [ ...cells.values() ], places = all.map( ( c ): Vec => [ c.at[ 0 ] / c.many, c.at[ 1 ] / c.many, c.at[ 2 ] / c.many ] ), offs = all.map( ( c ) => unit( plus( c.off, [ 1e-9, 0, 0 ] ) ) );
	const beside = places.map( ( p, n ) => {

		const near: number[] = [];
		for ( let c = 0; c < 125; c ++ ) {

			const there = cells.get( key( p, c % 5 - 2, Math.floor( c / 5 ) % 5 - 2, Math.floor( c / 25 ) - 2 ) );
			// (what faces it lies on another limb)
			if ( there && there.n !== n && apart( places[ there.n ], p ) < 2 * wide && dot( offs[ there.n ], offs[ n ] ) > - 0.4 ) near.push( there.n );

		}
		return near;

	} );
	return { at: places, off: offs, of: all.map( ( c ) => c.of ), beside, wide, low, tall: top - low };

}

/** How far each patch lies from some of them over the skin, and which is the last before it on that way (Dijkstra, A Note on Two Problems in Connexion with Graphs, 1959). */
function overSkin( { at, beside, wide }: Patches, from: readonly number[] ): { far: Float64Array; last: Int32Array } {

	const far = new Float64Array( at.length ).fill( 1e6 ), last = new Int32Array( at.length ).fill( - 1 ), waits: number[][] = [];
	// (they wait in rows by how far they are: a row is not as wide as the least step)
	const wait = ( n: number ) => ( waits[ Math.floor( 4 * far[ n ] / wide ) ] ??= [] ).push( n );
	for ( const n of from ) { far[ n ] = 0; wait( n ); }
	for ( let r = 0; r < waits.length; r ++ ) for ( const n of waits[ r ] ?? [] ) {

		if ( Math.floor( 4 * far[ n ] / wide ) !== r ) continue;
		for ( const m of beside[ n ] ) {

			const d = far[ n ] + apart( at[ n ], at[ m ] );
			if ( d < far[ m ] - 1e-9 ) { far[ m ] = d; last[ m ] = n; wait( m ); }

		}

	}
	return { far, last };

}

/** Which patches of some hang together. */
function groups( { at, wide }: Patches, some: readonly number[] ): number[][] {

	const left = new Set( some ), all: number[][] = [];
	for ( const first of some ) {

		if ( ! left.delete( first ) ) continue;
		const own = [ first ];
		for ( const n of own ) for ( const m of left ) if ( apart( at[ n ], at[ m ] ) < 2.5 * wide ) { left.delete( m ); own.push( m ); }
		all.push( own );

	}
	return all;

}

/** Numbers in a row, each the mean of those round it by how near they are. */
function softened<T>( row: readonly T[], reach: number, sum: ( all: readonly ( readonly [ T, number ] )[] ) => T ): T[] {

	const far = Math.ceil( 2.5 * reach );
	return row.map( ( _, i ) => {

		const near = Array.from( { length: 2 * far + 1 }, ( _, k ) => [ row[ Math.min( Math.max( i + k - far, 0 ), row.length - 1 ) ], Math.exp( - 0.5 * ( ( k - far ) / reach ) ** 2 ) ] as const ), all = near.reduce( ( s, [ , w ] ) => s + w, 0 );
		return sum( near.map( ( [ v, w ] ) => [ v, w / all ] as const ) );

	} );

}
const mean = ( all: readonly ( readonly [ Vec, number ] )[] ): Vec => all.reduce<Vec>( ( s, [ v, w ] ) => plus( s, v, w ), [ 0, 0, 0 ] );
const means = ( all: readonly ( readonly [ number[], number ] )[] ): number[] => all[ 0 ][ 0 ].map( ( _, i ) => all.reduce( ( s, [ v, w ] ) => s + v[ i ] * w, 0 ) );

/** One ring of a sleeve: its points and what is off it there, evenly by the way they face; how far it is from the last, and how far round it is, over a turn of one radian. */
interface Ring { at: Vec[]; near: readonly number[]; on: number; wide: number; low?: boolean }

/** The rings from the ground to the end of a way over the skin. `ends`: how far beyond that it goes on; `gap`: how far off the skin its water runs; `head`: where the middle of the head is, of which it keeps clear. */
function ringsOf( patches: Patches, { far }: { far: Float64Array }, way: readonly number[], { ends, gap, narrows, head }: { ends: number; gap: number; narrows: number; head: Vec } ): Ring[] {

	const { at, tall } = patches, step = 0.014 * tall, SIDES = 48, long = far[ way[ way.length - 1 ] ], cuts: { middle: Vec; wide: number }[] = [], rows: number[][] = [];
	far.forEach( ( d, n ) => { if ( d < 1e6 ) ( rows[ Math.floor( d / step ) ] ??= [] ).push( n ); } );
	// where the middle of the limb is, cut by cut
	for ( let s = 0, i = 0; s <= long; s += step ) {

		while ( i < way.length - 1 && far[ way[ i ] ] < s ) i ++;
		const here = way[ i ], row = Math.max( Math.round( s / step ), 2 ), cut = groups( patches, rows.slice( row - 2, row + 2 ).flat().filter( ( n ) => apart( at[ n ], at[ here ] ) < 0.28 * tall ) ).reduce( ( best, own ) => own.reduce( ( d, n ) => Math.min( d, apart( at[ n ], at[ here ] ) ), 1e6 ) < best.d ? { own, d: own.reduce( ( d, n ) => Math.min( d, apart( at[ n ], at[ here ] ) ), 1e6 ) } : best, { own: [ here ], d: 1e6 } ).own;
		const middle = mean( cut.map( ( n ) => [ at[ n ], 1 / cut.length ] as const ) );
		cuts.push( { middle, wide: cut.reduce( ( d, n ) => Math.max( d, apart( at[ n ], middle ) ), 0.02 * tall ) } );

	}
	const middles = softened( cuts.map( ( { middle } ) => middle ), 0.055 * tall / step, mean );
	const goes = middles.map( ( _, i ) => unit( plus( middles[ Math.min( i + 1, middles.length - 1 ) ], middles[ Math.max( i - 1, 0 ) ], - 1 ) ) );
	// how far it reaches each way there, seen along the limb: of all that is not far off it, so that an arm that hangs beside a trunk is one with that
	const sides: { one: Vec; two: Vec }[] = [], nears: number[][] = [];
	let one: Vec = unit( flat( Math.abs( goes[ 0 ][ 2 ] ) < 0.9 ? [ 0, 0, 1 ] : [ 1, 0, 0 ], goes[ 0 ] ) );
	const reaches = softened( middles.map( ( middle, i ) => {

		one = unit( flat( one, goes[ i ] ) );
		const two = cross( goes[ i ], one ), reach = Math.max( 1.55 * cuts[ i ].wide, 0.05 * tall ), near: number[] = [], [ gx, gy, gz ] = goes[ i ];
		at.forEach( ( [ x, y, z ], n ) => { const dx = x - middle[ 0 ], dy = y - middle[ 1 ], dz = z - middle[ 2 ], on = dx * gx + dy * gy + dz * gz; if ( Math.abs( on ) < 0.022 * tall && dx * dx + dy * dy + dz * dz - on * on < reach * reach && apart( at[ n ], head ) > 0.1 * tall ) near.push( n ); } );
		sides.push( { one, two } );
		nears.push( near.length > 0 ? near : [ way[ Math.min( i, way.length - 1 ) ] ] );
		return Array.from( { length: SIDES }, ( _, k ) => { const a = 2 * Math.PI * k / SIDES, w = plus( [ one[ 0 ] * Math.cos( a ), one[ 1 ] * Math.cos( a ), one[ 2 ] * Math.cos( a ) ], two, Math.sin( a ) ); return near.reduce( ( most, n ) => Math.max( most, dot( plus( at[ n ], middle, - 1 ), w ) ), 0.01 * tall ); } );

	} ), 0.03 * tall / step, means );
	// (a ring as it stands off what is hull there: `reach` each way is all it takes to know it)
	const ring = ( i: number, middle: Vec, more: number, lifts: number ): Ring => {

		const { one, two } = sides[ i ], reach = reaches[ i ].map( ( r ) => r + more ), wide = reach.reduce( ( s, r ) => s + r, 0 ) / SIDES;
		return { near: nears[ i ], on: 0, wide, at: Array.from( { length: SIDES }, ( _, k ) => {

			const a = 2 * Math.PI * k / SIDES, turns = ( reach[ ( k + 1 ) % SIDES ] - reach[ ( k + SIDES - 1 ) % SIDES ] ) / ( 4 * Math.PI / SIDES ), x = reach[ k ] * Math.cos( a ) - turns * Math.sin( a ), y = reach[ k ] * Math.sin( a ) + turns * Math.cos( a );
			return plus( plus( plus( middle, one, x ), two, y ), [ 0, 1, 0 ], lifts );

		} ) };

	};
	const rings: Ring[] = [], floor = patches.low;
	// it comes in over the ground from round about, and turns up at the ankle
	const FLAT = 0.3 * tall, up = 0.09 * tall;
	for ( let k = 0; k < 16; k ++ ) {

		const t = k / 16, r = ring( Math.min( Math.round( up / step ), middles.length - 1 ), middles[ 0 ], gap + FLAT * ( 1 - t ) ** 1.6, 0 );
		rings.push( { ...r, low: true, at: r.at.map( ( p ): Vec => [ p[ 0 ], floor + mix( 0.014 * tall, up, t ** 3 ), p[ 2 ] ] ) } );

	}
	for ( let i = Math.ceil( up / step ) + 1; i < middles.length; i ++ ) rings.push( ring( i, middles[ i ], gap * mix( 1, 0.8, i / middles.length ), 0 ) );
	// and beyond the end it goes on into the air
	const last = middles.length - 1;
	for ( let k = 1; k * step <= ends; k ++ ) rings.push( ring( last, plus( middles[ last ], goes[ last ], k * step ), gap * 0.8 - narrows * soft( 0, ends, k * step ), 0 ) );
	// (a face stays free: what comes near it goes round it)
	const clear = 0.135 * tall, all = rings.map( ( r ) => ( { ...r, at: r.at.map( ( p ) => { const d = apart( p, head ); return d < 1.5 * clear ? plus( head, plus( p, head, - 1 ), Math.max( clear + ( d / clear ) ** 2 * clear * 0.222, d ) / Math.max( d, 1e-6 ) ) : p; } ) } ) );
	return all.map( ( r, i ) => i === 0 ? r : { ...r, on: apart( mean( r.at.map( ( p ) => [ p, 1 / SIDES ] as const ) ), mean( all[ i - 1 ].at.map( ( p ) => [ p, 1 / SIDES ] as const ) ) ) + ( i < 16 ? Math.abs( r.wide - all[ i - 1 ].wide ) : 0 ) } );

}

/** A sleeve of rings whose lines wind round it: `climbs`: how far one goes on along the limb, over how far it goes in all, by how wide that is. */
function wound( rings: readonly Ring[], tall: number, climbs: ( wide: number ) => number ): { at: Vec[]; near: Ring[]; far: number } {

	const SIDES = rings[ 0 ].at.length, turn = [ 0 ], run = [ 0 ];
	for ( let i = 1; i < rings.length; i ++ ) {

		const { on, wide } = rings[ i ], c = climbs( wide / tall ), round = on * Math.sqrt( 1 - c * c ) / c;
		turn.push( turn[ i - 1 ] + round / wide );
		run.push( run[ i - 1 ] + Math.hypot( on, round ) );

	}
	const far = run[ run.length - 1 ], near: Ring[] = [];
	let at: Vec[] = [];
	for ( let line = 0; line < ROUND; line ++ ) for ( let k = 0, i = 1; k < LONG; k ++ ) {

		const to = far * k / ( LONG - 1 );
		while ( i < rings.length - 1 && run[ i ] < to ) i ++;
		const t = Math.min( Math.max( ( to - run[ i - 1 ] ) / Math.max( run[ i ] - run[ i - 1 ], 1e-6 ), 0 ), 1 ), a = ( line / ROUND + mix( turn[ i - 1 ], turn[ i ], t ) / ( 2 * Math.PI ) ) * SIDES, s = Math.floor( a );
		const on = ( { at }: Ring ) => mixed( at[ s % SIDES ], at[ ( s + 1 ) % SIDES ], a - s );
		at.push( mixed( on( rings[ i - 1 ] ), on( rings[ i ] ), t ) );
		near.push( rings[ i ] );

	}
	// (water takes no corners)
	for ( let turns = 0; turns < 6; turns ++ ) at = at.map( ( p, i ) => i % LONG === 0 || i % LONG === LONG - 1 ? p : mixed( p, mixed( at[ i - 1 ], at[ i + 1 ], 0.5 ), 0.5 ) );
	return { at, near, far };

}

const known = new WeakMap<Float32Array, Sleeves>();

/** The sleeves of a shape: always the same for one, whatever happens on it. */
export function sleevesOf( shape: Shape ): Sleeves {

	const there = known.get( shape.at );
	if ( there ) return there;
	const patches = patchesOf( shape ), { at, tall, low } = patches, all = at.map( ( _, n ) => n ), feet = groups( patches, all.filter( ( n ) => at[ n ][ 1 ] < low + 0.04 * tall ) );
	const middle = mean( at.map( ( p ) => [ p, 1 / at.length ] as const ) ), most = ( of: ( n: number ) => number ) => all.reduce( ( best, n ) => of( n ) > of( best ) ? n : best, 0 ), over = ( far: Float64Array, n: number, more: number ) => far[ n ] < 1e6 ? more : - 1;
	const wayTo = ( last: Int32Array, n: number ) => { const way = [ n ]; while ( last[ way[ 0 ] ] >= 0 ) way.unshift( last[ way[ 0 ] ] ); return way; };
	const first = overSkin( patches, feet.flat() ), hand = most( ( n ) => over( first.far, n, first.far[ n ] + 1.5 * Math.hypot( at[ n ][ 0 ] - middle[ 0 ], at[ n ][ 2 ] - middle[ 2 ] ) ) ), arm = wayTo( first.last, hand );
	const others = feet.filter( ( foot ) => ! foot.includes( arm[ 0 ] ) ), second = overSkin( patches, others.length > 0 ? others[ 0 ] : feet.flat() ), top = most( ( n ) => over( second.far, n, at[ n ][ 1 ] ) );
	const face = all.filter( ( n ) => at[ n ][ 1 ] > at[ top ][ 1 ] - 0.13 * tall && Math.hypot( at[ n ][ 0 ] - at[ top ][ 0 ], at[ n ][ 2 ] - at[ top ][ 2 ] ) < 0.12 * tall ), head = mean( face.map( ( n ) => [ at[ n ], 1 / face.length ] as const ) );
	const neck = wayTo( second.last, top ).filter( ( n ) => at[ n ][ 1 ] < at[ top ][ 1 ] - 0.2 * tall ), climbs = ( wide: number ) => mix( 0.43, 0.27, soft( 0.08, 0.16, wide ) );
	const own = [
		wound( ringsOf( patches, first, arm, { ends: 0.05 * tall, gap: 0.055 * tall, narrows: 0.05 * tall, head } ), tall, climbs ),
		wound( ringsOf( patches, second, neck.length > 1 ? neck : arm, { ends: 0.03 * tall, gap: 0.06 * tall, narrows: - 0.02 * tall, head } ), tall, climbs ),
	];
	const points = new Float32Array( ( SLEEVES * ROUND * LONG + 1 ) * 4 ), take = ( from: Float32Array, k: number ): Vec => [ from[ k * 3 ], from[ k * 3 + 1 ], from[ k * 3 + 2 ] ];
	const beside = ( p: Vec, k: number ): number[] => { const from = take( shape.at, k ), along = unit( plus( take( shape.at, k + 1 ), from, - 1 ) ), up = unit( flat( take( shape.off, k ), along ) ), d = plus( p, from, - 1 ); return [ k, dot( d, along ), dot( d, up ), dot( d, cross( along, up ) ) ]; };
	own.forEach( ( { at: places, near }, s ) => places.forEach( ( p, i ) => {

		const { near: own, low: lies } = near[ i ], k = patches.of[ own.reduce( ( best, n ) => apart( at[ n ], p ) < apart( at[ best ], p ) ? n : best, own[ 0 ] ) ], from = take( shape.at, k );
		// (what lies on the ground stays there when the foot is turned or lifted)
		points.set( lies ? [ - 1 - k, p[ 0 ] - from[ 0 ], p[ 1 ], p[ 2 ] - from[ 2 ] ] : beside( p, k ), ( s * ROUND * LONG + i ) * 4 );

	} ) );
	points.set( beside( head, patches.of[ top ] ), SLEEVES * ROUND * LONG * 4 );
	const sleeves = { points, far: own.map( ( { far } ) => far ) };
	known.set( shape.at, sleeves );
	return sleeves;

}
