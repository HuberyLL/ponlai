// Uncovering: hard rock comes out of the ground, once the softer that lay over it and round it is gone.
//
// Where the rock holds bodies that would stand alone, the ground rises to as high as they reach. It is the end of a long
// story told at once: the land over them is not raised first and carried off again. So how high they stand says nothing
// of how level the land between them is. What wears them down from then on is for the other processes of the era.
import type { Process } from '../kernel/types.ts';
import { cellX, cellZ, FAR } from '../kernel/chart.ts';

/** only those that are so wide, half their width at the foot, metres: an era in wide cells uncovers the broad ones, and a later one the others */
export interface UncoverNumbers { least?: number; most?: number }

export function uncover( p: UncoverNumbers ): Process {

	return {
		name: 'uncover',
		begin( chart, set ) {

			const { firm } = set.rock;
			if ( ! firm ) throw new Error( 'this rock has nothing in it that could be uncovered' );
			for ( let k = 0; k < chart.rock.length; k ++ ) if ( chart.part[ k ] > FAR ) chart.rock[ k ] = Math.max( chart.rock[ k ], firm( cellX( chart, k ), cellZ( chart, k ), p.least ?? 0, p.most ?? Infinity ) );

		},
	};

}
