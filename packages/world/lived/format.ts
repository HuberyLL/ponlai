// How what people have made of a land lies on the disk ( types.ts ): lived.json says what there is, lived.bin holds the numbers.
import type { LivedPlan, Plot, PlotKind, LivedSite, Stand, WayKind } from './types.ts';

export const WAYS: readonly WayKind[] = [ 'path', 'road', 'paved', 'great' ], PLOTS: readonly PlotKind[] = [ 'yard', 'paving', 'paddy', 'field', 'herbs', 'clear' ];
/** One stand: which of `kinds`, x, y, z, its turn, its size. One straight piece of a way: x and z of both ends, half its width, which of WAYS. One plot: x, z, half its width and depth, its turn, which of PLOTS. */
export const STAND = 6, WAY_PIECE = 6, PLOT = 6;

/** `stands`, `pieces`, `plots`: how many of each, one after the other in lived.bin. */
export interface LivedTold { kinds: string[]; stands: number; pieces: number; plots: number; sites: LivedSite[] }
export interface Lived { told: LivedTold; stands: Float32Array; pieces: Float32Array; plots: Float32Array }

/** Writes down what was laid. Every stand must know by now how high it stands. */
export function written( laid: readonly LivedPlan[], sites: LivedSite[] ): { told: LivedTold; bytes: Float32Array } {

	const kinds: string[] = [], known = new Map<string, number>(), stands: number[] = [], pieces: number[] = [], plots: number[] = [];
	const numberOf = ( kind: string ): number => { if ( ! known.has( kind ) ) known.set( kind, kinds.push( kind ) - 1 ); return known.get( kind )!; };
	const stand = ( { kind, x, y, z, turn, size = 1 }: Stand ): void => { if ( y === undefined ) throw new Error( `lived: a ${ kind } at ${ x } ${ z } does not say how high it stands` ); stands.push( numberOf( kind ), x, y, z, turn, size ); };
	const plot = ( { kind, x, z, half, turn }: Plot ): void => { plots.push( x, z, ...half, turn, PLOTS.indexOf( kind ) ); };
	for ( const one of laid ) {

		one.stands.forEach( stand );
		for ( const { kind, half, line } of one.ways ) for ( let k = 1; k < line.length; k ++ ) pieces.push( ...line[ k - 1 ], ...line[ k ], half, WAYS.indexOf( kind ) );
		one.plots.forEach( plot );

	}
	return { told: { kinds, stands: stands.length / STAND, pieces: pieces.length / WAY_PIECE, plots: plots.length / PLOT, sites }, bytes: Float32Array.from( [ stands, pieces, plots ].flat() ) };

}

/** Reads it again. */
export function readLived( told: LivedTold, bytes: ArrayBuffer ): Lived {

	const all = new Float32Array( bytes ), a = told.stands * STAND, b = a + told.pieces * WAY_PIECE;
	return { told, stands: all.subarray( 0, a ), pieces: all.subarray( a, b ), plots: all.subarray( b, b + told.plots * PLOT ) };

}
