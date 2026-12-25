// Laid matter: rock of a kind of its own that a process has put on the ground.
//
// A layer is known by the surface it came to lie on, on the first level's chart, and its beds lie as
// that surface did. What is found at a place is the last layer whose floor is under it: where the
// ground was cut between two of them, the later one lies lower there.
import type { Chart, Field, Rock } from './types.ts';
import { cellAt, linearAt } from './chart.ts';
import { POINT } from './hollow.ts';

/** From now on what a process adds to the first level's chart is this kind of rock, one that the recipe names. */
export function lay( chart: Chart, kind: string ): void {

	chart.laid.push( { kind, floor: Float32Array.from( chart.rock ) } );
	// a hollow that is open to the sky is from now on ground like any other, or what comes to lie in it would be cut out again
	for ( const { line } of chart.hollows ) for ( let o = 0; o < line.length; o += POINT ) if ( line[ o + 5 ] >= 0 ) line[ o + 3 ] = 0;
	chart.sinks.fill( 0 );

}

/** Raises the ground of the first level's chart, or lowers it, with all that lies in it: `by` gives the metres for a cell. */
export function move( chart: Chart, by: ( k: number ) => number ): void {

	const { rock, hollows, laid } = chart;
	for ( const { line } of hollows ) for ( let o = 0; o < line.length; o += POINT ) line[ o + 1 ] += by( cellAt( chart, line[ o ], line[ o + 2 ] ) );
	for ( let k = 0; k < rock.length; k ++ ) {

		const m = by( k );
		if ( ! m ) continue;
		rock[ k ] += m;
		for ( const { floor } of laid ) floor[ k ] += m;

	}

}

/** a layer thinner than this is not there, metres */
const THIN = 0.1;

/** each layer has so many numbers for its beds */
const BEDS = 65536;

/** The rock of a world: what has been laid on its first chart so far, and under that the rock there was from the first. */
export function withLaid( first: Chart, base: Rock, kinds: Record<string, Rock> ): Rock {

	const { laid } = first;
	let layer = 0, own = base, floor = 0;
	const find = ( x: number, y: number, z: number ): void => {

		// a finer level's ground may lie a little above the first one's: there it is what lies on top
		const inside = Math.min( y, linearAt( first, first.rock, x, z ) - THIN );
		for ( layer = laid.length; layer > 0; layer -- ) {

			floor = linearAt( first, laid[ layer - 1 ].floor, x, z );
			if ( floor < inside ) break;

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
		bed( x, y, z ) {

			find( x, y, z );
			return layer * BEDS + own.bed( x, y - floor, z );

		},
		floor( x, y, z ) {

			find( x, y, z );
			return floor + own.floor( x, y - floor, z );

		},
		hardness( bed ) {

			const l = Math.floor( bed / BEDS + 0.5 );
			return ( l ? kinds[ laid[ l - 1 ].kind ] : base ).hardness( bed - l * BEDS );

		},
	};

}
