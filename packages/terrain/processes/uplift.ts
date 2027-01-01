// Uplift: rock added from below, as much as `metres` in all over its era where the sketch weighs 1,
// give or take the share `uneven` over broad stretches. Where `off` weighs 1 it is none: land that comes up round an arm of the sea.
import type { Process } from '../kernel/types.ts';
import { beside, cellsIn, cellX, cellZ, FAR, type Cells } from '../kernel/chart.ts';
import { shared } from '../kernel/crew.ts';
import { move } from '../kernel/laid.ts';
import { layered } from '../kernel/maths.ts';
import { reachOf, weigh, type Sketch } from '../kernel/sketch.ts';

export interface UpliftNumbers { metres: number; where: Sketch; uneven: number; off?: Sketch }

const weighs = shared<UpliftNumbers & { some: Cells; weight: Float32Array }>( 'how much each cell is lifted', ( chart, { seed }, { where, off, uneven, some: { i0, j0, i1 }, weight }, from, to ) => {

	for ( let j = from, q = ( from - j0 ) * ( i1 - i0 ); j < to; j ++ ) for ( let k = j * chart.w + i0; k < j * chart.w + i1; k ++, q ++ ) if ( chart.part[ k ] > FAR ) {

		const x = cellX( chart, k ), z = cellZ( chart, k ), here = weigh( where, x, z, seed );
		if ( here > 0 ) weight[ q ] = here * ( off ? 1 - weigh( off, x, z, seed ) : 1 ) * ( 1 + uneven * layered( x, z, 1900, 4, seed + 71 ) );

	}

} );

export function uplift( p: UpliftNumbers ): Process {

	/** the cells that it may lift, and how much each */
	let some: Cells, weight = new Float32Array( 0 );
	return {
		name: 'uplift',
		within( land ) {

			const where = land.trim( p.where ), off = p.off && land.trim( p.off );
			return where && { ...p, where, off: off ?? undefined };

		},
		begin( chart, set ) {

			// ( most of a land has nothing to do with it )
			some = cellsIn( chart, reachOf( p.where ) );
			weight = beside( chart, Float32Array, ( some.i1 - some.i0 ) * ( some.j1 - some.j0 ) );
			weighs( chart, set, { ...p, some, weight }, some.j0, some.j1, some.i1 - some.i0 );

		},
		step( chart, _set, years, era ) {

			const { i0, j0, i1, j1 } = some, { w } = chart, by = p.metres * years / era;
			move( chart, some, ( k ) => { const i = k % w, j = ( k - i ) / w; return i < i0 || i >= i1 || j < j0 || j >= j1 ? 0 : by * weight[ ( j - j0 ) * ( i1 - i0 ) + i - i0 ]; } );

		},
	};

}
