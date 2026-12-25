// What lies over a turned body's smooth skin: folds that fork as they spread, stains, and a rim that
// has split and been eaten.
import { noise3, smoothstep } from '../../util/noise.ts';
import { mix } from './Axis.ts';
import { cells } from './Tiled.ts';

/** Folds that run out from the line and fork as they spread, so that they stand as close at the rim as at the foot: a chanterelle's ridges, the wrinkles of an old skin. */
export interface Folds {
	/** from one to the next, and how far they stand out, as shares of the radius at the widest */
	apart: number;
	height: number;
	/** between which of the section's points */
	from: number;
	to: number;
	/** how far they swing to the side on their way, in steps from one to the next, and how unlike one is to the next, 0 to 1 */
	waver?: number;
	uneven?: number;
	/** how far the veins stand out that run across from one to the next, as a share of the folds' height */
	veins?: number;
	/** how much older the skin is down between them */
	between?: number;
}

/** Stains, from the largest down to a fifth of that. */
export interface Spots {
	/** the largest's size, as a share of the radius at the widest */
	size: number;
	/** how many of the places that may bear one do, 0 to 1 */
	share: number;
	/** how much older the skin is in one */
	age: number;
}

/** A rim that has grown out unevenly, split and been eaten: how deep, as shares of the radius at the widest. */
export interface Torn {
	rough: number;
	/** how many, how deep the deepest is, and how wide it is at the rim, radians: a few splits go that deep, and most have only begun */
	splits: { count: number; depth: number; wide: number };
	bites: { count: number; depth: number; wide: number };
	/** how much older it is along the edge */
	age?: number;
}

/** the folds round the line at its middle */
const FIRST = 8;

/** a number of its own for each `i` and `j`, 0 to 1 */
const pick = ( i: number, j: number, seed: number ): number => {

	let h = Math.imul( i + 1, 0x27d4eb2d ) ^ Math.imul( j + 1, 0x165667b1 ) ^ Math.imul( seed + 1, 0x9E3779B1 );
	h = Math.imul( h ^ ( h >>> 15 ), 0x85EBCA6B );
	return ( ( h ^ ( h >>> 13 ) ) & 0xffff ) / 65536;

};
/** from one angle to another the shorter way round, radians */
const between = ( a: number, b: number ) => a - b - 2 * Math.PI * Math.round( ( a - b ) / ( 2 * Math.PI ) );

/** How far folds stand out of the skin, as a share of their height, at an angle, a distance `r` from the line and a place `y` along it, metres. */
export function folded( { apart, waver = 0, uneven = 0, veins = 0 }: Folds, radius: number, seed: number ): ( a: number, r: number, y: number ) => number {

	const step = apart * radius, start = FIRST * 0.75 * step / ( 2 * Math.PI ), cell: [ number, number, number ] = [ 0, 0, 0 ], o = ( seed % 977 ) * 0.37;
	const tall = ( level: number, k: number ) => 1 + uneven * ( pick( level, k, seed ) - 0.6 );
	return ( a, r, y ) => {

		const x = r * Math.cos( a ), z = r * Math.sin( a ), swing = waver === 0 ? 0 : waver * step / Math.max( r, start ) * ( noise3( x / ( 9 * step ) + o, y / ( 12 * step ), z / ( 9 * step ) ) + 0.3 * noise3( x / ( 3.5 * step ) + o, y / ( 5 * step ), z / ( 3.5 * step ) ) );
		// where there is room for twice as many, each splits in two, sooner or later, and the two draw apart to where the next level has them
		const up = Math.max( 0, Math.log2( r / start ) ), level = Math.floor( up ), f = up - level, count = FIRST * 2 ** level;
		const q = ( a + swing ) / ( 2 * Math.PI ) * count, k = Math.floor( q ), at = q - k - 0.5, id = ( ( k % count ) + count ) % count;
		const t = 0.1 + 0.5 * pick( level, id, seed + 3 ), split = smoothstep( t, t + 0.4, f ), wide = 0.36 / 2 ** f;
		const one = ( side: number, child: number ) => ( 1 - smoothstep( 0.3, 1.15, Math.abs( at - 0.25 * side * split ) / wide ) ) * mix( tall( level, id ), tall( level + 1, child ), split );
		let h = Math.max( one( - 1, 2 * id ), one( 1, 2 * id + 1 ) );
		if ( veins > 0 ) {

			cells( x / ( 1.8 * step ), z / ( 1.8 * step ), seed + 5, cell );
			h = Math.max( h, veins * ( 0.5 + cell[ 2 ] ) * ( 1 - smoothstep( 0, 0.3, cell[ 1 ] - cell[ 0 ] ) ) );

		}
		return h;

	};

}

/** How much older a skin is for its stains, at a place on it, metres. */
export function spotted( { size, share, age }: Spots, radius: number, seed: number ): ( x: number, y: number ) => number {

	const cell: [ number, number, number ] = [ 0, 0, 0 ];
	return ( x, y ) => {

		let old = 0;
		for ( let k = 0; k < 3; k ++ ) {

			// (its outline is uneven, and it is darkest at its edge)
			const step = 2 * size * radius * 0.46 ** k, ragged = 0.13 * noise3( x / step * 3.1, k * 7.7 + 0.3, y / step * 3.1 ) + 0.06 * noise3( x / step * 9, k * 3.1, y / step * 9 );
			cells( x / step, y / step, seed + 11 * k, cell );
			const [ d, , id ] = cell;
			if ( id > share ) continue;
			const own = ( id / share * 7.13 ) % 1, wide = 0.12 + 0.2 * own;
			old = Math.max( old, ( 1 - smoothstep( 0.72 * wide, wide, d + ragged ) ) * ( 0.55 + 0.45 * ( ( own * 5.7 ) % 1 ) ) * ( 0.7 + 0.3 * smoothstep( 0.3 * wide, 0.8 * wide, d + ragged ) ) );

		}
		return age * old;

	};

}

/** Where a torn rim runs. */
export interface Tear {
	/** how far it lies in from where it would, at an angle, metres */
	cut( a: number ): number;
	/** how far the lips of its splits stand over and under each other at an angle and a distance in from it, metres */
	lip( a: number, e: number ): number;
	/** the deepest it goes, metres */
	deepest: number;
}

export function tear( { rough, splits, bites }: Torn, radius: number, seed: number ): Tear {

	const place = ( k: number, count: number, s: number ) => ( k + 0.8 * pick( k, 1, seed + s ) ) / count * 2 * Math.PI;
	const cuts = Array.from( { length: splits.count }, ( _, k ) => {

		const far = 0.07 + 0.93 * pick( k, 2, seed + 1 ) ** 5;
		return { at: place( k, splits.count, 1 ), far, deep: splits.depth * radius * far, wide: splits.wide * ( 0.25 + 0.75 * far ) * ( 0.5 + 0.5 * pick( k, 3, seed + 1 ) ), lift: 0.05 * radius * far * ( pick( k, 4, seed + 1 ) - 0.35 ) };

	} ), open = cuts.filter( ( s ) => s.far > 0.25 );
	const eaten = Array.from( { length: bites.count }, ( _, k ) => ( { at: place( k, bites.count, 2 ), deep: bites.depth * radius * ( 0.35 + 0.65 * pick( k, 2, seed + 2 ) ), wide: bites.wide * ( 0.4 + 0.6 * pick( k, 3, seed + 2 ) ) } ) );
	const o = ( seed % 977 ) * 0.61, wild = ( a: number, f: number ) => noise3( Math.cos( a ) * f + o, 0.5, Math.sin( a ) * f );
	return {
		cut( a ) {

			const fine = wild( a, 34 ), jag = wild( a, 90 );
			let c = rough * radius * Math.max( 0, 0.6 + 0.9 * wild( a, 6 ) + 0.55 * fine + 0.55 * jag );
			for ( const b of eaten ) {

				const d = Math.abs( between( a, b.at ) ) / b.wide + 0.16 * fine;
				if ( d < 1 ) c = Math.max( c, b.deep * ( 1 - Math.max( 0, d ) ** 2.4 ) ** 0.7 * ( 1 + 0.3 * wild( a, 60 ) ) );

			}
			for ( const s of cuts ) {

				const d = Math.abs( between( a, s.at ) ) / s.wide + 0.07 * jag;
				if ( d < 1 ) c = Math.max( c, s.deep * ( 1 - Math.max( 0, d ) ) ** 0.85 );

			}
			return c;

		},
		lip( a, e ) {

			let h = 0;
			for ( const s of open ) {

				const d = between( a, s.at ) / ( 6 * s.wide );
				if ( Math.abs( d ) < 1 && e < 1.4 * s.deep ) h += s.lift * ( d < 0 ? - 0.45 : 1 ) * ( 1 - Math.abs( d ) ) ** 2 * ( 1 - e / ( 1.4 * s.deep ) ) ** 1.5;

			}
			return h;

		},
		deepest: Math.max( rough * radius * 2, 1.35 * bites.depth * radius, splits.depth * radius ),
	};

}
