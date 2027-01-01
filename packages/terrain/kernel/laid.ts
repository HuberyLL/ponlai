// Laid matter: rock of a kind of its own that a process has put on the ground.
//
// A layer is known by the surface it came to lie on, on the first level's chart, and its beds lie as
// that surface did. What is found at a place is the last layer whose floor is under it: where the
// ground was cut between two of them, the later one lies lower there.
import type { Chart, Field, Rock } from './types.ts';
import { beside, cellAt, DI, DJ, linearAt, type Cells } from './chart.ts';
import { POINT } from './hollow.ts';

/** From now on what a process adds to the first level's chart is this kind of rock, one that the recipe names. */
export function lay( chart: Chart, kind: string, loose = false ): void {

	const floor = beside( chart, Float32Array );
	floor.set( chart.rock );
	chart.laid.push( { kind, floor, loose } );
	// a hollow that is open to the sky is from now on ground like any other, or what comes to lie in it would be cut out again
	for ( const { line } of chart.hollows ) for ( let o = 0; o < line.length; o += POINT ) if ( line[ o + 5 ] >= 0 ) line[ o + 3 ] = 0;
	chart.sinks.fill( 0 );

}

/** Raises the ground of the first level's chart, or lowers it, with all that lies in it: `by` gives the metres for a cell, and `where` has all those that it is not nothing for. */
export function move( chart: Chart, { i0, j0, i1, j1 }: Cells, by: ( k: number ) => number ): void {

	const { rock, hollows, laid, w } = chart;
	for ( const { line } of hollows ) for ( let o = 0; o < line.length; o += POINT ) line[ o + 1 ] += by( cellAt( chart, line[ o ], line[ o + 2 ] ) );
	for ( let j = j0; j < j1; j ++ ) for ( let k = j * w + i0; k < j * w + i1; k ++ ) {

		const m = by( k );
		if ( ! m ) continue;
		rock[ k ] += m;
		for ( const { floor } of laid ) floor[ k ] += m;

	}

}

/**
 * How much higher or lower than an even surface a place lies where the ground under it is `bump` higher and
 * so much lies loose on that, metres. Loose matter fills the hollows between the bumps first, and once it is
 * over them it is even. `high` is as high as a bump gets.
 */
export function filled( bump: number, high: number, loose: number ): number {

	const short = Math.max( 0, Math.sqrt( high ) - Math.sqrt( loose ) );
	return Math.max( bump - loose, - short * short );

}

const known = new WeakMap<Chart, Float64Array | null>();

/**
 * How thick matter lies loose on each cell of a chart, or null where there is none at all. On the ground beside it
 * that is less than nothing: as far as the ground is over or under the height that it has next to it. So between
 * the cells it is nothing where it ends, and against a wall it is level up to that.
 */
export function looseOn( chart: Chart ): Float64Array | null {

	const { w, h, rock, loose } = chart;
	let thick = known.get( chart );
	if ( thick !== undefined ) return thick;
	thick = loose.some( ( v ) => v > 0 ) ? loose.slice() : null;
	known.set( chart, thick );
	if ( ! thick ) return null;
	const level = Float64Array.from( rock, ( y, k ) => loose[ k ] > 0 ? y : NaN );
	// ( what is read between the cells is read from two on each side )
	for ( let ring = 0; ring < 2; ring ++ ) {

		const now = level.slice();
		for ( let j = 0; j < h; j ++ ) for ( let i = 0; i < w; i ++ ) {

			const k = j * w + i;
			if ( now[ k ] === now[ k ] ) continue;
			let sum = 0, count = 0;
			for ( let d = 0; d < 8; d ++ ) {

				const a = i + DI[ d ], b = j + DJ[ d ], y = a < 0 || b < 0 || a >= w || b >= h ? NaN : now[ b * w + a ];
				if ( y !== y ) continue;
				sum += y;
				count ++;

			}
			if ( ! count ) continue;
			level[ k ] = sum / count;
			thick[ k ] = - Math.abs( level[ k ] - rock[ k ] );

		}

	}
	return thick;

}

/** a layer thinner than this is not there, metres */
const THIN = 0.1;

/** how many kinds of rock may lie side by side in one layer, and how many numbers each has for its beds, half of them below nought */
export const KINDS = 2 ** 14, BEDS_OF_ONE = 2 ** 11;
/** how many numbers a layer has for its beds, as many below nought as above */
const BEDS = 2 * KINDS * BEDS_OF_ONE;
/** which layer a bed is in: 0 for the rock there was from the first */
export const layerOf = ( bed: number ): number => Math.floor( bed / BEDS + 0.5 );

/** The rock of a world: what has been laid on its first chart so far, and under that the rock there was from the first. `finer` is the chart that asks, if it is another one. */
export function withLaid( first: Chart, base: Rock, kinds: Record<string, Rock>, finer: Chart | null ): Rock {

	const { laid } = first;
	let layer = 0, own = base, floor = 0;
	const find = ( x: number, y: number, z: number ): void => {

		// a finer level's ground may lie a little above the first one's: there it is what lies on top
		const inside = Math.min( y, linearAt( first, first.rock, x, z ) - THIN );
		for ( layer = laid.length; layer > 0; layer -- ) {

			const { floor: under, loose } = laid[ layer - 1 ];
			if ( finer && loose ) {

				const thick = linearAt( finer, finer.loose, x, z );
				floor = linearAt( finer, finer.rock, x, z ) - thick;
				if ( thick > THIN && floor < y ) break;

			} else {

				floor = linearAt( first, under, x, z );
				if ( floor < inside ) break;

			}

		}
		own = layer ? kinds[ laid[ layer - 1 ].kind ] : base;
		if ( ! layer ) floor = 0;

	};
	const asked = ( what: 'wear' | 'stands' | 'rests' ): Field => ( x, y, z, width ) => {

		find( x, y, z );
		return own[ what ]( x, y - floor, z, width );

	};
	return {
		wear: asked( 'wear' ), stands: asked( 'stands' ), rests: asked( 'rests' ),
		clears: base.clears,
		cracks: base.cracks,
		firm: base.firm,
		bed( x, y, z ) {

			find( x, y, z );
			return layer * BEDS + own.bed( x, y - floor, z );

		},
		floor( x, y, z ) {

			find( x, y, z );
			return floor + own.floor( x, y - floor, z );

		},
		hardness( bed ) {

			const l = layerOf( bed );
			return ( l ? kinds[ laid[ l - 1 ].kind ] : base ).hardness( bed - l * BEDS );

		},
	};

}
