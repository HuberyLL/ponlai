// Thinner ones beside a mesh whose corners something carries: a body on its bones, and what it wears.
//
// Such a mesh has as many triangles as it needs where it fills the picture, and from across a clearing dozens of them lie in one pixel. So
// beside the whole mesh lie thinner ones, each with how far it strays from it, and a draw takes the thinnest that no pixel can tell from it.
// They take their corners from the whole one, so all that is told of a corner ( the bones it goes with, what is painted there ) stays as it is.
import { simplifier } from './Meshopt.ts';

/** how far the thinner ones of somebody's may stray; and as how far a move it counts where something told of a corner goes from none to all, metres */
const STRAYS = [ 0.001, 0.002, 0.004, 0.008, 0.016, 0.04 ], TOLD = 0.05;
/** one that keeps more than this share of the last one's triangles is not worth its place */
const WORTH = 0.75;
/** how much of a pixel a thinner one may stray */
const LESS = 0.35;

/** A part of an index, and how far what it draws strays from the whole, metres. */
export interface Level { from: number; count: number; strays: number }
/** The whole and all thinner ones, one after the other. */
export interface Levels<T extends Uint16Array | Uint32Array> { index: T; levels: Level[] }

/** `places`: three numbers a corner, metres; `told`: what else of a corner may not get lost, `each` numbers from 0 or -1 to 1, the way it faces first; `most`: how far each thinner one may stray. */
export function thinned<T extends Uint16Array | Uint32Array>( index: T, places: Float32Array, told: Float32Array, each: number, most: readonly number[] = STRAYS ): Levels<T> {

	const levels: Level[] = [ { from: 0, count: index.length, strays: 0 } ], all: Uint32Array[] = [ Uint32Array.from( index ) ];
	let from = index.length, size = 0;
	for ( let k = 0; k < 3; k ++ ) {

		let lo = Infinity, hi = - Infinity;
		for ( let i = k; i < places.length; i += 3 ) { lo = Math.min( lo, places[ i ] ); hi = Math.max( hi, places[ i ] ); }
		size = Math.max( size, hi - lo );

	}
	for ( const strays of most ) {

		// (each from the last: what the ways add up to is what the last may stray)
		const last = all[ all.length - 1 ], before = levels[ levels.length - 1 ].strays, weight = TOLD / Math.max( size, 1e-9 );
		const [ thin ] = simplifier.simplifyWithAttributes( last, places, 3, told, each, new Array<number>( each ).fill( weight ), null, 0, strays - before, [ 'ErrorAbsolute' ] );
		if ( thin.length > last.length * WORTH || thin.length === 0 ) continue;
		levels.push( { from, count: thin.length, strays } );
		all.push( thin );
		from += thin.length;

	}
	const out = new ( index.constructor as new ( n: number ) => T )( from );
	all.forEach( ( one, k ) => out.set( one, levels[ k ].from ) );
	return { index: out, levels };

}

/** How large a pixel is taken to be for `levelAt`, picture after picture: never larger than it is, and not told anew for every step nearer or farther, else what stands at the edge between two would go to and fro. */
export const heldTo = ( held: number, pixel: number ): number => Math.min( Math.max( held, pixel / 1.3 ), pixel );
/** The thinnest that nobody can tell from the whole where a pixel is so large, metres. */
export const levelAt = ( levels: readonly Level[], pixel: number ): Level => levels.reduce( ( best, one ) => one.strays <= pixel * LESS ? one : best );
