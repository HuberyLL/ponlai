// What the ground of a small made-up world is laid with: a sand, a turf and a stone, small pictures made here from noise that
// goes on over its edges, in the form of the baked surfaces of a real ground ( tools/world/surfaces.mjs ).
import type { Baked } from '../land/Surfaces.ts';
import type { High } from './Land.ts';

type Rgb = readonly [ number, number, number ];
/** the sides of a picture and of one of the grain, texels */
const SIDE = 256, GRAIN = 128;
/** how high its relief is, metres; how wide a picture is; how many waves of it lie side by side in the longest, and how much of each finer one there is; how rough, and how much its colour wanders */
interface Kind { high: number; wide: number; waves: number; keeps: number; rough: number; wanders: number; mean: Rgb }
const SAND: Kind = { high: 0.05, wide: 3.2, waves: 3, keeps: 0.52, rough: 0.92, wanders: 0.16, mean: [ 0.3, 0.26, 0.2 ] }, TURF: Kind = { high: 0.12, wide: 2.4, waves: 9, keeps: 0.7, rough: 0.9, wanders: 0.5, mean: [ 0.075, 0.115, 0.027 ] }, STONE: Kind = { high: 0.4, wide: 5, waves: 4, keeps: 0.6, rough: 0.8, wanders: 0.3, mean: [ 0.25, 0.23, 0.18 ] };
/** the ground's surfaces ( land/shares.wgsl ), each one of the three in its own colour */
const LAYERS: readonly { name: string; of: Kind; mean?: Rgb }[] = [
	{ name: 'sand', of: SAND }, { name: 'wet-sand', of: SAND }, { name: 'pebbles', of: STONE }, { name: 'gravel', of: STONE }, { name: 'soil', of: SAND, mean: [ 0.17, 0.14, 0.095 ] }, { name: 'wood-floor', of: SAND, mean: [ 0.13, 0.09, 0.055 ] },
	{ name: 'turf', of: TURF }, { name: 'scree', of: STONE }, { name: 'cliff', of: STONE }, { name: 'limestone', of: STONE }, { name: 'sea-bed', of: SAND },
];
/** what the lawn's blades are ( lawn/Lawn.ts ) */
export const GREEN = TURF.mean;

/** A number between 0 and 1 for each place of a grid, the same in every run. */
function lot( i: number, j: number, seed: number ): number {

	let h = Math.imul( i + 1, 73856093 ) ^ Math.imul( j + 1, 19349663 ) ^ Math.imul( seed + 1, 83492791 );
	h = Math.imul( h ^ h >>> 15, 2246822519 );
	h = Math.imul( h ^ h >>> 13, 3266489917 );
	return ( ( h ^ h >>> 16 ) >>> 0 ) / 4294967296;

}

/** Noise that goes on over the picture's edges, from 0 to 1. */
function noise( side: number, waves: number, keeps: number, seed: number ): Float32Array {

	const out = new Float32Array( side * side );
	for ( let n = waves, much = 1; n <= side / 2; n *= 2, much *= keeps ) {

		const lots = Float32Array.from( { length: n * n }, ( _, k ) => lot( k % n, Math.floor( k / n ), seed + n ) );
		for ( let j = 0; j < side; j ++ ) for ( let i = 0; i < side; i ++ ) {

			const x = i / side * n, y = j / side * n, a = Math.floor( x ), b = Math.floor( y ), u = ( x - a ) ** 2 * ( 3 - 2 * ( x - a ) ), v = ( y - b ) ** 2 * ( 3 - 2 * ( y - b ) ), at = ( p: number, q: number ): number => lots[ q % n * n + p % n ];
			out[ j * side + i ] += much * ( ( at( a, b ) * ( 1 - u ) + at( a + 1, b ) * u ) * ( 1 - v ) + ( at( a, b + 1 ) * ( 1 - u ) + at( a + 1, b + 1 ) * u ) * v );

		}

	}
	const low = out.reduce( ( a, b ) => Math.min( a, b ) ), high = out.reduce( ( a, b ) => Math.max( a, b ) );
	return out.map( ( v ) => ( v - low ) / ( high - low ) );

}

/** A picture and behind it each half of it, down to one texel; a texel of a smaller one is the mean of four. */
function halved( picture: Uint8Array, side: number ): Uint8Array[] {

	const all = [ picture ];
	for ( let s = side / 2, of = picture; s >= 1; s /= 2 ) {

		const next = new Uint8Array( s * s * 4 );
		for ( let j = 0; j < s; j ++ ) for ( let i = 0; i < s; i ++ ) for ( let c = 0; c < 4; c ++ ) { const k = ( j * s * 2 + i ) * 8 + c, w = s * 8; next[ ( j * s + i ) * 4 + c ] = ( of[ k ] + of[ k + 4 ] + of[ k + w ] + of[ k + w + 4 ] + 2 ) >> 2; }
		all.push( next );
		of = next;

	}
	return all;

}

const byte = ( v: number ): number => Math.round( 255 * Math.min( 1, Math.max( 0, v ) ) );
/** how it leans at each place, for a relief so high over a picture so wide, as a byte's share of a direction */
function leans( heights: Float32Array, side: number, high: number, wide: number, put: ( k: number, x: number, y: number ) => void ): void {

	const steep = high / wide * side / 2;
	for ( let j = 0; j < side; j ++ ) for ( let i = 0; i < side; i ++ ) {

		const at = ( a: number, b: number ): number => heights[ ( b + side ) % side * side + ( a + side ) % side ], x = ( at( i - 1, j ) - at( i + 1, j ) ) * steep, y = ( at( i, j - 1 ) - at( i, j + 1 ) ) * steep, l = Math.hypot( x, y, 1 );
		put( j * side + i, x / l * 0.5 + 0.5, y / l * 0.5 + 0.5 );

	}

}

/** What `surfacesOf` asks for ( land/Surfaces.ts ). */
export function soils(): { baked: Baked; read: ( name: string ) => Promise<ArrayBuffer> } {

	const made = new Map( [ SAND, TURF, STONE ].map( ( kind, seed ) => {

		const heights = noise( SIDE, kind.waves, kind.keeps, seed * 100 ), wander = noise( SIDE, 5, 0.6, seed * 100 + 50 ), fine = noise( GRAIN, 16, 0.75, seed * 100 + 70 ), shapes = new Uint8Array( SIDE * SIDE * 4 ), grains = new Uint8Array( GRAIN * GRAIN * 4 ), middle = heights.reduce( ( a, b ) => a + b ) / heights.length;
		leans( heights, SIDE, kind.high, kind.wide, ( k, x, y ) => shapes.set( [ byte( x ), byte( y ), byte( kind.rough + 0.08 * ( heights[ k ] - 0.5 ) ), byte( 0.7 + 0.5 * heights[ k ] ) ], k * 4 ) );
		leans( fine, GRAIN, 0.004, 0.24, ( k, x, y ) => grains.set( [ byte( x ), byte( y ), byte( 0.5 + 0.24 * ( fine[ k ] - 0.5 ) ), 255 ], k * 4 ) );
		return [ kind, { heights, wander, middle, rest: [ ...halved( shapes, SIDE ), ...halved( grains, GRAIN ) ] } ] as const;

	} ) );
	const baked: Baked = { side: SIDE, grain: GRAIN, layers: LAYERS.map( ( { name, of, mean = of.mean } ) => ( { name, wide: of.wide, high: of.high, middle: made.get( of )!.middle, grain: 0.24, mean: [ ...mean ] } ) ) };
	return { baked, read: ( file ) => {

		const { of, mean = of.mean } = LAYERS.find( ( l ) => `${ l.name }.bin` === file )!, { heights, wander, middle, rest } = made.get( of )!, colours = new Uint8Array( SIDE * SIDE * 4 );
		for ( let k = 0; k < SIDE * SIDE; k ++ ) { const light = 1 + of.wanders * ( wander[ k ] - 0.5 + heights[ k ] - middle ); for ( let c = 0; c < 3; c ++ ) colours[ k * 4 + c ] = byte( Math.sqrt( mean[ c ] * light ) ); colours[ k * 4 + 3 ] = byte( heights[ k ] ); }
		const all = [ ...halved( colours, SIDE ), ...rest ], out = new Uint8Array( all.reduce( ( n, a ) => n + a.length, 0 ) );
		all.reduce( ( at, a ) => { out.set( a, at ); return at + a.length; }, 0 );
		return Promise.resolve( out.buffer );

	} };

}

/** What the ground throws back, seen from above ( light/Around.ts `Told.soil` ): sand by the sea's height, turf over it, stone where it is steep. */
export function soilOf( high: High, sea: number, size: number ): { colours: ArrayBuffer; side: number; half: number; levels: number } {

	const side = 512, cell = size / side, picture = new Uint8Array( side * side * 4 ), kept = ( v: number ): number => byte( v <= 0.0031308 ? v * 12.92 : 1.055 * v ** ( 1 / 2.4 ) - 0.055 ), rising = ( a: number, b: number, v: number ): number => { const t = Math.min( 1, Math.max( 0, ( v - a ) / ( b - a ) ) ); return t * t * ( 3 - 2 * t ); };
	for ( let k = 0; k < side * side; k ++ ) {

		const x = ( k % side + 0.5 ) * cell - size / 2, z = ( Math.floor( k / side ) + 0.5 ) * cell - size / 2, y = high( x, z ), up = 1 / Math.hypot( high( x + 1, z ) - y, 1, high( x, z + 1 ) - y ), bare = rising( 0.8, 0.64, up ), turf = rising( 2.1, 3.4, y - sea );
		picture.set( [ ...[ 0, 1, 2 ].map( ( c ) => kept( ( SAND.mean[ c ] * ( 1 - turf ) + TURF.mean[ c ] * turf ) * ( 1 - bare ) + STONE.mean[ c ] * bare ) ), 255 ], k * 4 );

	}
	const all = halved( picture, side ), out = new Uint8Array( all.reduce( ( n, a ) => n + a.length, 0 ) );
	all.reduce( ( at, a ) => { out.set( a, at ); return at + a.length; }, 0 );
	return { colours: out.buffer, side, half: size / 2, levels: all.length };

}
