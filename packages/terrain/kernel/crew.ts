// Work shared out: what is worked out for each cell of a chart by itself, so that it comes to the same whoever does it and
// in whatever order.
//
// Such work has a name, and one who grows a land may bring a crew: helpers that know the same names, and do so many rows each
// while he does his own. They look at the same memory, so nothing is handed to and fro. Without a crew it is done here and now.
import type { Chart, Setting } from './types.ts';
import { cellX, cellZ } from './chart.ts';

/** The work on the rows from `from` up to `to`. It reads what nobody writes meanwhile, and writes into its own rows alone. */
export type Work<T> = ( chart: Chart, set: Setting, given: T, from: number, to: number ) => void;

const known = new Map<string, Work<never>>();
/** fewer cells than this are done sooner than handed out */
const FEW = 20000;

/** Gives work a name, and what is returned has it done: for the rows from `from` up to `to`, of all or of `wide` cells each. */
export function shared<T>( name: string, work: Work<T> ): ( chart: Chart, set: Setting, given: T, from?: number, to?: number, wide?: number ) => void {

	if ( known.has( name ) ) throw new Error( `two kinds of work are called ${ name }` );
	known.set( name, work as Work<never> );
	return ( chart, set, given, from = 0, to = chart.h, wide = chart.w ) => {

		if ( set.crew && ( to - from ) * wide >= FEW ) set.crew.share( name, chart, set, given, from, to ); else work( chart, set, given, from, to );

	};

}

/** What a helper does when he is told a name. */
export function workOf( name: string ): Work<unknown> {

	const work = known.get( name );
	if ( ! work ) throw new Error( `no work is called ${ name }` );
	return work as Work<unknown>;

}

/** Goes through the cells of so many rows, with the middle of each, metres. */
export function eachCell( chart: Chart, from: number, to: number, tell: ( k: number, x: number, z: number ) => void ): void {

	for ( let k = from * chart.w; k < to * chart.w; k ++ ) tell( k, cellX( chart, k ), cellZ( chart, k ) );

}
