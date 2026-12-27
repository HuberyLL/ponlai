// How cloud drops and ice crystals turn light, as tables for the shaders (lamp.wgsl).
//
// Drops: Jendersie and d'Eon (2023), "An Approximate Mie Scattering Function for Fog and Cloud
// Rendering", two lobes from the drops' size. Ice: half of its light goes straight on round the
// crystals' edges, some runs through two sides of a clean column and comes out 22 degrees aside, and
// the rest goes smoothly forward and a little every way.
import { HALO_STEP, HALO_TABLE } from './HaloTable.data.ts';

export const TURNS = 4096;
/** The kinds of table, one after the other: drops; drops without the light that goes nearly straight on; ice; ice without it; drops and ice under a wide lamp. */
export const KINDS = 6;
type Phase = ( cosine: number ) => number;

/** Across a drop, in micrometres: two lobes and how much of the light the second has. */
const lobes = ( d: number ) => [ Math.exp( - 0.0990567 / ( d - 1.67154 ) ), Math.exp( - 2.20679 / ( d + 3.91029 ) - 0.428934 ), Math.exp( 3.62489 - 8.29288 / ( d + 5.52825 ) ), Math.exp( - 0.599085 / ( d - 0.641583 ) - 0.665888 ) ];
const draine = ( c: number, g: number, a: number ) => ( 1 - g * g ) * ( 1 + a * c * c ) / ( 4 * Math.PI * ( 1 + a * ( 1 + 2 * g * g ) / 3 ) * ( 1 + g * g - 2 * g * c ) ** 1.5 );
const forward = ( c: number, g: number ) => draine( c, g, 0 );

/** The share of the crystals that are clean columns, and how far the others send light forward: with fewer of them the sky inside the ring is as bright as the ring. */
const CLEAN = 0.34, LEAN = 0.7;

function crystals(): Phase {

	const rows = HALO_TABLE.length / 3, step = HALO_STEP * Math.PI / 180, grey = Array.from( { length: rows }, ( _, i ) => ( HALO_TABLE[ 3 * i ] + HALO_TABLE[ 3 * i + 1 ] + HALO_TABLE[ 3 * i + 2 ] ) / 3 );
	const all = grey.reduce( ( sum, v, i ) => sum + v * 2 * Math.PI * Math.sin( ( i + 0.5 ) * step ) * step, 0 );
	return ( c ) => {

		const u = Math.acos( Math.min( Math.max( c, - 1 ), 1 ) ) / step - 0.5, i = Math.floor( u ), ring = u < 0 || i >= rows - 1 ? 0 : ( grey[ i ] + ( grey[ i + 1 ] - grey[ i ] ) * ( u - i ) ) / all;
		return CLEAN * ring + ( 1 - CLEAN ) * ( 0.75 * forward( c, LEAN ) + 0.25 * forward( c, 0.15 ) );

	};

}

/** Angles close together towards straight on, where all is steep. */
const FINE = 100001, ANGLES = Float64Array.from( { length: FINE }, ( _, i ) => Math.PI * ( i / ( FINE - 1 ) ) ** 3 );

/** The cosines that even shares of the light turn by, and the strength at angles PI u^2; with the mean cosine. */
function table( phase: Phase ): { cosines: Float64Array; strength: Float64Array; mean: number } {

	const sum = new Float64Array( FINE );
	let last = 0, bent = 0, lastBent = 0;
	for ( let i = 1; i < FINE; i ++ ) {

		const a = ANGLES[ i ], f = phase( Math.cos( a ) ) * Math.sin( a ) * 2 * Math.PI, h = 0.5 * ( a - ANGLES[ i - 1 ] );
		sum[ i ] = sum[ i - 1 ] + ( f + last ) * h;
		bent += ( f * Math.cos( a ) + lastBent ) * h;
		last = f;
		lastBent = f * Math.cos( a );

	}
	const cosines = new Float64Array( TURNS ), strength = new Float64Array( TURNS );
	for ( let k = 0, i = 1; k < TURNS; k ++ ) {

		const want = k / ( TURNS - 1 ) * sum[ FINE - 1 ];
		while ( i < FINE - 1 && sum[ i ] < want ) i ++;
		const f = Math.min( Math.max( ( want - sum[ i - 1 ] ) / Math.max( sum[ i ] - sum[ i - 1 ], 1e-300 ), 0 ), 1 );
		cosines[ k ] = Math.cos( ANGLES[ i - 1 ] + ( ANGLES[ i ] - ANGLES[ i - 1 ] ) * f );
		strength[ k ] = phase( Math.cos( Math.PI * ( k / ( TURNS - 1 ) ) ** 2 ) );

	}
	return { cosines, strength, mean: bent / sum[ FINE - 1 ] };

}

/** The strength under a lamp that is a disc `half` radians in half breadth, evenly bright: of every circle of angles round the look, the part that lies in the disc. */
function wideOf( phase: Phase, half: number ): Float64Array {

	const every = 25, n = ( FINE - 1 ) / every + 1, at = Float64Array.from( { length: n }, ( _, i ) => ANGLES[ i * every ] ), light = at.map( ( a, i ) => phase( Math.cos( a ) ) * Math.sin( a ) * 0.5 * ( at[ Math.min( i + 1, n - 1 ) ] - at[ Math.max( i - 1, 0 ) ] ) );
	const all = 2 * Math.PI * ( 1 - Math.cos( half ) ), step = 4, out = new Float64Array( TURNS );
	const at_ = ( t: number ) => {

		let sum = 0;
		for ( let i = 1; i < n; i ++ ) {

			const c = ( Math.cos( half ) - Math.cos( t ) * Math.cos( at[ i ] ) ) / Math.max( Math.sin( t ) * Math.sin( at[ i ] ), 1e-9 );
			if ( c < 1 ) sum += light[ i ] * 2 * Math.acos( Math.max( c, - 1 ) );

		}
		return sum / all;

	};
	for ( let k = 0; k < TURNS + step; k += step ) {

		const v = at_( Math.PI * Math.min( k / ( TURNS - 1 ), 1 ) ** 2 );
		if ( k < TURNS ) out[ k ] = v;
		for ( let j = 1; j < step && k - j >= 0; j ++ ) if ( k - j < TURNS ) out[ k - j ] = v + ( out[ k - step ] - v ) * j / step;

	}
	return out;

}

export interface Drops {
	/** rows of TURNS pairs: the cosine, the strength */
	table: Float32Array<ArrayBuffer>;
	/** the share of light turned by more than a degree or two */
	wide: number;
	mean: number;
}

/** `across`: micrometres; `half`: half the breadth of the lamp, radians, if it is a wide one. */
export function turningTables( across = 18, half = 0 ): Drops {

	const [ straight, bent, spread, wide ] = lobes( across ), rest = ( c: number ) => draine( c, bent, spread ), ice = crystals();
	const drops = ( c: number ) => ( 1 - wide ) * forward( c, straight ) + wide * rest( c ), high = ( c: number ) => 0.5 * forward( c, 0.997 ) + 0.5 * ice( c );
	const tables = [ drops, rest, high, ice ].map( table ), out = new Float32Array( TURNS * KINDS * 2 );
	const strengths = [ ...tables.map( ( t ) => t.strength ), ...( half > 0 ? [ wideOf( drops, half ), wideOf( high, half ) ] : [ tables[ 0 ].strength, tables[ 2 ].strength ] ) ];
	for ( let k = 0; k < KINDS; k ++ ) for ( let i = 0; i < TURNS; i ++ ) {

		out[ 2 * ( k * TURNS + i ) ] = tables[ [ 0, 1, 2, 3, 0, 2 ][ k ] ].cosines[ i ];
		out[ 2 * ( k * TURNS + i ) + 1 ] = strengths[ k ][ i ];

	}
	return { table: out, wide, mean: tables[ 0 ].mean };

}
