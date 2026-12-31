// Subsiding: a stretch of ground has gone down in one piece, along upright faults, to one floor.
//
// Its walls stand where the sketch's edge is. What runs over the ground round it falls from there. What becomes of the
// walls is for the other processes.
import type { Process } from '../kernel/types.ts';
import { cellsIn, cellX, cellZ } from '../kernel/chart.ts';
import { layered, mix } from '../kernel/maths.ts';
import { reachOf, weigh, type Sketch } from '../kernel/sketch.ts';

export interface SubsideNumbers {
	where: Sketch;
	/** how high its floor lies, and how uneven that is, metres. Ground that is lower stays as it is */
	floor: number;
	uneven: number;
}

export function subside( p: SubsideNumbers ): Process {

	const { where, floor, uneven } = p;
	return {
		name: 'subside',
		within( land ) { const own = land.trim( where ); return own && { ...p, where: own }; },
		begin( chart, set, above ) {

			// (the finer levels have it from the first)
			if ( above ) return;
			const { i0, j0, i1, j1 } = cellsIn( chart, reachOf( where ) );
			for ( let j = j0; j < j1; j ++ ) for ( let k = j * chart.w + i0; k < j * chart.w + i1; k ++ ) {

				const x = cellX( chart, k ), z = cellZ( chart, k ), w = weigh( where, x, z, set.seed );
				if ( w > 0 ) chart.rock[ k ] = Math.min( chart.rock[ k ], mix( chart.rock[ k ], floor + uneven * layered( x, z, 420, 4, set.seed + 155 ), w ) );

			}

		},
	};

}
