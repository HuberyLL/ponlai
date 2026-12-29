// What stands between the houses of the first builders: a tower to look out from, a stockade and its gate, a landing
// for boats, racks for fish, a net hung up to dry, a fire under a roof of its own. And two villages put together
// from all of it, one over the water and one along a beach.
import type { MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Bar, type Corner, type Post, type Roof, type Skeleton, bones, moved, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import { BOAT, LAKE, REEF, type TribeHouse } from './Houses.ts';
import { put } from '../Put.ts';
import { DEG, type Hand, decked, door, every, handHouse, ladder, longRoof, lying, placed, upright, wallOf, walk } from './Planning.ts';

/** Four posts that lean to one another, tied across and aslant, a floor with a breast-high wall of staves on them and a roof over it. `gate`: one goes through between them, under the floor. */
export function lookout( { wide = 2.4, deep = 2.4, floor = 4.2, high = 2, lean = 0.05, roof = 1.9, r = 0.09, of = 'breast', gate = false }: { wide?: number; deep?: number; floor?: number; high?: number; lean?: number; roof?: number; r?: number; of?: string; gate?: boolean } = {} ): Skeleton {

	const posts: Post[] = [], bars: Bar[] = [], top = floor + high, at = ( y: number, e: number, f: number, o = 0 ): Vec => { const k = lean * ( floor - y ); return [ e * ( wide / 2 + k + o ), y, f * ( deep / 2 + k + o ) ]; };
	for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) posts.push( upright( at( - 0.4, e, f ), at( top, e, f ), r ) );
	const levels = gate ? [ 0.62 ] : [ 0.32, 0.66 ], q = 0.6 * r;
	for ( const t of levels ) { const y = t * floor; for ( const f of [ - 1, 1 ] ) if ( ! gate || t > 0.5 ) { const a = at( y, - 1, f, r + q ), b = at( y, 1, f, r + q ); bars.push( lying( [ a[ 0 ] - 0.25, y, a[ 2 ] ], [ b[ 0 ] + 0.25, y, b[ 2 ] ], q, 'brace' ) ); } for ( const e of [ - 1, 1 ] ) { const a = at( y + 2 * q, e, - 1, r + q ), b = at( y + 2 * q, e, 1, r + q ); bars.push( lying( [ a[ 0 ], a[ 1 ], a[ 2 ] - 0.25 ], [ b[ 0 ], b[ 1 ], b[ 2 ] + 0.25 ], q, 'brace' ) ); } }
	// ( and aslant on two sides, one way in front and the other behind )
	for ( const e of [ - 1, 1 ] ) { const a = at( 0.34 * floor, e, - e, r + 2.6 * q ), b = at( 0.9 * floor, e, e, r + 2.6 * q ); bars.push( lying( a, b, 0.8 * q, 'brace' ) ); if ( ! gate ) { const c = at( 0.06 * floor, - e, e, r + 2.6 * q ), d = at( 0.62 * floor, e, e, r + 2.6 * q ); bars.push( lying( c, d, 0.8 * q, 'brace' ) ); } }
	const w = wide / 2 + 0.3, d = deep / 2 + 0.3, half = d + 0.45, deck = decked( [ - w, w ], 2 * d, floor, { piles: false, apart: 2 * w - 0.5 } ), y = floor + 0.95;
	const walls = [ [ [ - w, d ], [ w, d ] ], [ [ w, d ], [ w, - d ] ], [ [ w, - d ], [ - w, - d ] ], [ [ - w, - d ], [ - w, d ] ] ].map( ( [ a, b ], k ) => wallOf( of, a as unknown as Corner, b as unknown as Corner, floor, y, 0.06, k || gate ? [] : [ door( w + 0.4, 0.66, 1.4 ) ], 'free' ) );
	bars.push( ...[ - 1, 1 ].map( ( f ) => lying( [ - w - 0.3, top - q, f * deep / 2 ], [ w + 0.3, top - q, f * deep / 2 ], q, 'plate' ) ), ...[ - 1, 1 ].map( ( e ) => lying( [ e * wide / 2, top + q, - d - 0.3 ], [ e * wide / 2, top + q, d + 0.3 ], q, 'plate' ) ) );
	const eave = top - 0.35, cap: Roof = longRoof( { long: wide, out: half - deep / 2, half, rise: [ [ 0, eave ], [ half, eave + roof ] ], front: 'hip', back: 'hip' } );
	return together( bones( { posts, bars, walls, roofs: [ cap ] } ), deck, ...gate ? [] : [ moved( ladder( [ 0.4, 0, d + 0.85 ], [ 0.4, floor, d + 0.12 ] ), [ 0, 0, 0 ] ) ] );

}

/** Stakes in a line that turns where it is told to, higher and lower as they grew. */
export const stockade = ( line: readonly Corner[], high = 2.6 ): Skeleton => bones( { walls: line.slice( 1 ).map( ( b, i ) => wallOf( 'stockade', line[ i ], b, 0, high, 0.16, [], 'free' ) ) } );
/** A way through it: a tower over the gap, two leaves of stakes, one ajar. */
export function stockadeGate( { half = 7, high = 2.7, wide = 2.2 }: { half?: number; high?: number; wide?: number } = {} ): Skeleton {

	const g = wide / 2 + 0.28, leaf = ( e: number, turn: number ) => { const a: Corner = [ e * ( wide / 2 - 0.06 ), 0.25 ], c = Math.cos( turn ), s = Math.sin( turn ), l = wide / 2 - 0.1; return wallOf( 'gate leaf', e < 0 ? a : [ a[ 0 ] - e * l * c, a[ 1 ] - l * s ], e < 0 ? [ a[ 0 ] + l * c, a[ 1 ] - l * s ] : a, 0.06, 2.1, 0.06, [], 'free' ); };
	return together( stockade( [ [ - half, 1.3 ], [ - 0.62 * half, 0.35 ], [ - g, 0 ] ], high ), stockade( [ [ g, 0 ], [ 0.6 * half, 0.2 ], [ half, 1.1 ] ], high ), lookout( { wide: wide + 0.2, deep: 2, floor: 3, high: 1.85, lean: 0, roof: 2, r: 0.11, gate: true } ), bones( { walls: [ leaf( - 1, 1.15 ), leaf( 1, 0.12 ) ] } ) );

}

/** Poles on two rows of posts, fish hung over them by their tails. `tables`: mats on trestles instead, the fish laid out on them. */
export function fishRack( { long = 4.2, deep = 1.6, high = 1.95, rows = 4, apart = 0.17 }: { long?: number; deep?: number; high?: number; rows?: number; apart?: number } = {} ): Skeleton {

	const posts: Post[] = [], bars: Bar[] = [], r = 0.045, odd = ( k: number, m: number ) => { const v = Math.sin( 12.9898 * k + 78.233 * m ) * 43758.5453; return v - Math.floor( v ) - 0.5; };
	for ( const x of every( - long / 2, long / 2, 2.2 ) ) { for ( const e of [ - 1, 1 ] ) posts.push( upright( [ x, - 0.35, e * deep / 2 ], [ x + 0.04 * odd( x * 7, e ), high + 0.25, e * deep / 2 ], r ) ); bars.push( lying( [ x + 1.7 * r, high - r, - deep / 2 - 0.25 ], [ x + 1.7 * r, high - r, deep / 2 + 0.25 ], 0.7 * r ) ); }
	for ( let j = 0; j < rows; j ++ ) {

		const z = ( ( j + 0.5 ) / rows - 0.5 ) * deep, y = high + 0.4 * r;
		bars.push( lying( [ - long / 2 - 0.3, y, z ], [ long / 2 + 0.3, y, z ], 0.5 * r, 'pole' ) );
		for ( let k = 0, n = Math.round( long / apart ); k < n; k ++ ) if ( odd( k, j + 3 ) < 0.36 ) { const x = - long / 2 + ( k + 0.5 + 0.4 * odd( k, j ) ) * long / n; posts.push( put( 'fish', [ x, y, z ], 0.42 * ( 1 + 0.4 * odd( k, j + 9 ) ), ( 90 + 50 * odd( k, j + 5 ) ) * DEG, [ 0.08 * odd( k, j + 6 ), 0.1 * odd( k, j + 7 ) ] ) ); }

	}
	return bones( { posts, bars } );

}
/** A net thrown over a pole on two forked posts. */
export function hungNet( { long = 3.4, high = 1.9, deep = 0.75 }: { long?: number; high?: number; deep?: number } = {} ): Skeleton {

	const net = longRoof( { long, half: deep, rise: [ [ 0, 0.18 ], [ 0.16, 0.42 ], [ 0.5 * deep, 0.98 ], [ 0.8 * deep, 0.74 * high ], [ deep, high ] ], front: { over: 0 }, back: { over: 0 }, of: 'fish net' } );
	return bones( { posts: [ - 1, 1 ].map( ( e ) => upright( [ e * ( long / 2 + 0.12 ), - 0.4, 0 ], [ e * ( long / 2 + 0.12 ) + 0.05 * e, high + 0.22, 0.02 ], 0.045 ) ), bars: [ lying( [ - long / 2 - 0.35, high - 0.03, 0.075 ], [ long / 2 + 0.35, high - 0.03, 0.075 ], 0.03, 'pole' ) ], roofs: [ net ] } );

}
/** A fire under a roof of its own on six posts, open to all sides: a pot hung over it, trunks to sit on. */
export function fireHouse( { long = 3.6, wide = 3.2 }: { long?: number; wide?: number } = {} ): Skeleton {

	const house = handHouse( { long, wide, wall: 1.75, ridge: 3.5, eave: 0.6, front: 'hip', back: 'hip', bay: 1.8, post: 0.065, middle: 0, sides: null, ends: null } );
	return together( house, bones( { posts: [ put( 'hearth', [ 0, 0, 0 ], 0.32 ), put( 'cooking pot', [ 0.1, 0.16, 0.04 ], 0.34 ), put( 'jar', [ - 0.95, 0, 1.05 ], 0.46, 40 * DEG ), put( 'pointed jar', [ 1.05, - 0.1, - 1.2 ], 0.66, 0, [ 0.12, 0.1 ] ) ], bars: [ lying( [ - 0.75, 0.15, 1.1 ], [ 1, 0.15, 1.18 ], 0.15, 'log' ), lying( [ - 1.25, 0.14, - 0.8 ], [ - 1.2, 0.14, 0.75 ], 0.14, 'log' ) ] } ) );

}
/** A walk out over the water that ends in a floor low enough to step into a boat from; boats tied up at it. */
export function landing( { long = 7, top = 1.1, deep = 1.8 }: { long?: number; top?: number; deep?: number } = {} ): Skeleton {

	const end = long + 0.1, low = 0.42, mooring = ( x: number, z: number ) => upright( [ x, - deep - 0.3, z ], [ x + 0.05, 1.25, z ], 0.07, 'pile' );
	return together( walk( [ [ 0, top, 0 ], [ long, top, 0 ] ], { deep, rails: 1 } ), moved( decked( [ 0, 2.6 ], 3.4, low, { deep, apart: 1.2 } ), [ end, 0, 0 ] ), moved( ladder( [ 0.62, low, 0.25 ], [ 0.02, top, 0.25 ], 0.5 ), [ end, 0, 0 ] ), bones( { posts: [ mooring( end + 0.5, 1.95 ), mooring( end + 2.3, 1.98 ), mooring( end + 2.95, - 0.6 ), put( 'dugout', [ end + 1.2, - 0.2, 2.55 ], 0.46, 4 * DEG ), put( 'dugout', [ end + 3.7, - 0.2, - 0.5 ], 0.42, 97 * DEG ), put( 'jar', [ end + 0.5, low, - 1.2 ], 0.48 ), { of: 'paddle', foot: [ end + 1.2, low + 0.03, 1.2 ], head: [ end + 2.5, low + 0.05, 1.36 ], radius: 0.03, corner: false, way: [ 0, 1, 0 ] } ] } ) );

}

/** A village over the water: the same two houses with other numbers, each on its own height, walks between them and steps up from one to the next, racks and nets on their terraces, a landing at the end. The water stands at 0. */
export function waterVillage( deep = 2.2 ): Skeleton {

	const house = ( more: Partial<Hand>, of: Hand = LAKE ) => handHouse( { ...of, deep, ...more } );
	const big = house( { long: 9, wide: 5.6, floor: 2.1, ridge: 5.9, terrace: [ 3, 7 ], lifted: { corner: 0.7, over: 4 }, front: { over: 1.1, leans: 0.12 }, horns: 0.75 } ), small = house( { long: 5.4, wide: 4, floor: 1.3, wall: 1.6, ridge: 4.4, terrace: [ 1.8, 4 ] } ), open = house( { long: 6, wide: 5, floor: 1.7, wall: 1.9, ridge: 4.9, sides: null, ends: null, terrace: undefined, doors: undefined, porch: [ 0, 0 ], horns: 0.5, holds: [ [ 'hearth', 0, 0, 0.28 ], [ 'jar', 0.6, 0.6, 0.5 ], [ 'jar', 0.7, 0.45, 0.4 ], [ 'pointed jar', - 0.7, - 0.6, 0.62 ] ] } ), hut = house( { sides: 'staves', ends: 'staves', long: 4.2, wide: 3.4, floor: 2.6, wall: 1.5, ridge: 4, terrace: [ 1.6, 3.4 ], climb: 'ladder' } );
	const way = ( a: Vec, b: Vec, rails: 0 | 1 | 2 = 1 ) => walk( [ a, b ], { deep, rails, wide: 1.25 } );
	return together(
		placed( [ [ big, - 7.4, - 5 ], [ small, 1.4, - 1.4, - 24 ], [ open, 8.6, - 6.5, - 62 ], [ hut, 1.6, - 12, 8 ], [ small, - 14.6, 2.4, 34 ] ] ),
		// ( each walk runs level; where the next lies higher a ladder leads up to it )
		way( [ - 4.2, 2.05, 0.9 ], [ - 0.4, 2.05, 2.6 ], 1 ), way( [ - 0.2, 1.25, 3.4 ], [ 6.4, 1.25, 0.4 ], 2 ), way( [ - 10.6, 1.25, 4.6 ], [ - 11.4, 1.25, 5.6 ], 0 ), way( [ - 12.6, 1.25, 6.6 ], [ 0.6, 1.25, 7.6 ], 1 ), way( [ 0.4, 1.25, 7.4 ], [ - 0.1, 1.25, 3.6 ], 0 ),
		moved( ladder( [ 0.55, 1.25, 0 ], [ 0, 2.05, 0 ], 0.55 ), [ - 0.35, 0, 2.62 ], - 24 * DEG ),
		moved( landing( { long: 4, top: 1.25, deep } ), [ 1, 0, 7.6 ], 10 * DEG ),
		moved( fishRack( { long: 2.4, deep: 1.1, high: 1.7, rows: 3 } ), [ - 9.4, 2.07, 1.6 ], 4 * DEG ), bones( { posts: [ put( 'dugout', [ - 5.6, - 0.2, 5.4 ], 0.44, 12 * DEG ), put( 'dugout', [ 5.2, - 0.2, 3.6 ], 0.44, - 38 * DEG ) ] } ),
	);

}
/** A village along a beach: one house with other numbers each time, their fronts to the sea, which lies toward + z; a place with a fire in the middle, racks and nets at the water's edge, boats drawn up. */
export function beachVillage(): Skeleton {

	// ( how long, how wide, how high its ridge, how bent, how far its front leans; where it stands and how it is turned )
	const rows: ReadonlyArray<readonly [ number, number, number, number, number, number, number, number ]> = [
		[ 12.6, 4.7, 3.15, 0.75, 0.45, - 21, - 7, 16 ], [ 9.6, 4.2, 2.9, 0.6, 0.35, - 14.2, - 4.6, 10 ], [ 11, 5, 3.4, 0.85, 0.5, - 7.4, - 8.6, 4 ], [ 7.4, 3.8, 2.75, 0.5, 0.3, - 1, - 11.6, 0 ], [ 10.4, 4.6, 3.2, 0.8, 0.4, 5.4, - 9.2, - 6 ], [ 8.4, 4, 2.85, 0.65, 0.35, 11.6, - 5.4, - 12 ], [ 12.6, 4.9, 3.3, 0.7, 0.5, 18.6, - 6.6, - 18 ],
		[ 8, 4, 2.9, 0.7, 0.35, - 12.4, - 20, 14 ], [ 9.4, 4.4, 3.05, 0.55, 0.4, - 3.6, - 23, 5 ], [ 8.8, 4.2, 2.95, 0.8, 0.4, 5, - 23.4, - 7 ], [ 7.6, 3.9, 2.8, 0.6, 0.3, 14, - 19.6, - 20 ],
	];
	return together(
		placed( rows.map( ( [ long, wide, ridge, bow, leans, x, z, turn ], k ) => [ handHouse( { ...BOAT, long, wide, ridge, bow, front: { over: 1 + 0.2 * ( k % 2 ), leans }, bay: long / Math.round( long / 2.1 ), doors: { ...BOAT.doors!, at: k % 2 ? 0.7 : - 0.65, shut: k % 3 === 1 ? 'mat door' : undefined }, holds: k % 2 ? [ [ 'jar', 0.92, 0.6, 0.48 ] ] : BOAT.holds } ), x, z, turn ] as const ) ),
		moved( fireHouse(), [ 0.4, 0, 0.6 ], 8 * DEG ), moved( fishRack( { long: 5 } ), [ - 8, 0, 5.4 ], 12 * DEG ), moved( fishRack(), [ 8.6, 0, 4.4 ], - 10 * DEG ), moved( hungNet(), [ - 3.2, 0, 6.8 ], 20 * DEG ), moved( hungNet( { long: 2.8, high: 1.7 } ), [ 4.6, 0, 6.6 ], - 24 * DEG ),
		bones( { posts: [ put( 'dugout', [ - 13, - 0.06, 7.8 ], 0.44, 74 * DEG ), put( 'dugout', [ - 11.4, - 0.06, 8.4 ], 0.42, 82 * DEG ), put( 'dugout', [ 13, - 0.06, 7.4 ], 0.46, 100 * DEG ) ] } ),
	);

}

/** Walls of loose stone round small fields, breast-high to the south and over a man's head to the north, where the wind comes from; the house in their lee. */
export function stoneFields( house: Skeleton = handHouse( REEF ) ): Skeleton {

	const wall = ( a: Corner, b: Corner, high: number, k: number ) => wallOf( 'field wall', a, b, 0, ( s ) => high * ( 1 + 0.07 * Math.sin( 1.3 * s + k ) + 0.04 * Math.sin( 3.1 * s + 2 * k ) ), 0.42, [], 'free' );
	return together( moved( house, [ - 2.6, 0, - 1.5 ], 8 * DEG ), bones( { walls: [ wall( [ 3.4, - 5 ], [ 12.4, - 4.2 ], 2, 1 ), wall( [ 3.2, 3.4 ], [ 3.4, - 4.9 ], 1.5, 2 ), wall( [ 12.2, 3.9 ], [ 12.4, - 4 ], 1.6, 3 ), wall( [ 4.9, 3.5 ], [ 12.1, 4 ], 0.95, 4 ), wall( [ 7.8, - 4.5 ], [ 7.6, 3.6 ], 1.25, 5 ), wall( [ 7.8, - 0.4 ], [ 12.1, - 0.2 ], 1.1, 6 ) ] } ) );

}

/** What stands between the houses, and the two villages, each with the list it is made of. */
export const TRIBE_PLACES = {
	lookout: { list: 'staved', plan: () => lookout() },
	stockade: { list: 'staved', plan: () => stockadeGate() },
	racks: { list: 'staved', plan: () => placed( [ [ fishRack(), - 1.6, 0, 6 ], [ hungNet(), 3.2, 0.7, - 18 ] ] ) },
	firehouse: { list: 'grass', plan: () => fireHouse() },
	landing: { list: 'staved', plan: () => moved( landing(), [ - 5, 0, 0 ] ) },
	waterwalk: { list: 'staved', plan: () => walk( [ [ - 9, 1.3, - 3 ], [ - 4, 1.3, - 1.2 ], [ 1, 1.3, - 1 ], [ 6, 1.3, - 2.6 ], [ 10, 1.3, - 5.5 ] ], { deep: 2, rails: 2 } ) },
	stonefields: { list: 'reef', plan: () => stoneFields() },
	watervillage: { list: 'matted', plan: () => waterVillage() },
	beachvillage: { list: 'grass', plan: () => beachVillage() },
} as const satisfies Record<string, TribeHouse>;
