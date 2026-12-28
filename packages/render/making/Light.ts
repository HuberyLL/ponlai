// What stands in the air and is made of nothing but light: a sheet of it that falls within a frame, a shell over a
// place, a cord.
//
// It has no thickness and no weight, and one sees through it. What makes it look like something and not like a pane of
// colour is that it is uneven: threads that run down it, thick beside thin, slow bright seams as on the floor of a
// shallow sea, more of it where it leaves its frame and where it meets the ground. The threads and the seams are its
// material's ( Material.ts, Lit ): they move, and here nothing does. Here stands its shape, how far along and across
// each place of it lies, metres, and how much light there is.
import type { Vec } from '../vegetation/grown/Axis.ts';
import { cross, unit } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Rgb } from '../ground/Skin.ts';
import type { Laid } from './Sheet.ts';

export interface Light {
	surface: string;
	colour: Rgb;
	/** metres between two points of its mesh */
	fine: number;
}

/** A sheet `long` by `high`, laid where `laid` says ( `u` along it and `v` down it, both from 0 to their whole ), as bright there as `share` says, 0 to 1; what has none of it is left out. */
export function growLight( mesh: GrownMesh, { surface, colour, fine }: Light, [ long, high ]: readonly [ number, number ], laid: Laid, share: ( u: number, v: number ) => number, seed: number ): void {

	const out = mesh.surface( surface ), columns = Math.max( 2, Math.round( long / fine ) ), rows = Math.max( 2, Math.round( high / fine ) ), first = out.count, own = seed % 997 / 997, shown = new Float32Array( ( rows + 1 ) * ( columns + 1 ) );
	const less = ( a: Vec, b: Vec ): Vec => [ a[ 0 ] - b[ 0 ], a[ 1 ] - b[ 1 ], a[ 2 ] - b[ 2 ] ], e = 0.25 * fine;
	for ( let j = 0; j <= rows; j ++ ) for ( let i = 0; i <= columns; i ++ ) {

		const u = i / columns * long, v = j / rows * high, there = share( u, v );
		shown[ j * ( columns + 1 ) + i ] = there > 0 ? 1 : 0;
		// ( where a shell closes to a point its rows have no length: it looks the way the shell does beside it )
		const w = Math.min( Math.max( v, 0.02 * high ), 0.98 * high ), look = cross( less( laid( u, w + e ), laid( u, w - e ) ), less( laid( u + e, w ), laid( u - e, w ) ) );
		out.vertex( laid( u, v ), unit( look ), u, v, [ colour[ 0 ], colour[ 1 ], colour[ 2 ], Math.max( 0, there ) ], 0, 0, own );

	}
	out.grid( first, rows, columns, shown );

}

/** How bright a sheet is so far in from its edges, metres each: `more` times as bright at an edge as in its middle, `even`, over about `rim` metres. */
export const rimmed = ( from: readonly number[], rim: number, more: number, even: number ): number => Math.min( ...from ) < 0 ? 0 : even * ( 1 + ( more - 1 ) * ( 1 - from.reduce( ( t, d ) => t * ( 1 - Math.exp( - 2.2 * d / rim ) ), 1 ) ) );
