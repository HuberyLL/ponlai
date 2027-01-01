// Cleaving: one stroke that opens the ground from end to end.
//
// No water makes such a gorge. It runs dead straight through mountain and plain alike down to one even floor, is widest
// in the middle and comes to a point at both ends. What becomes of its walls is for the other processes.
import type { Process } from '../kernel/types.ts';
import { cellsIn, cellX, cellZ } from '../kernel/chart.ts';
import { layered, mix, ramp } from '../kernel/maths.ts';
import { reachOf } from '../kernel/sketch.ts';

export interface CleaveNumbers {
	/** where the stroke begins and where it ends: x and z, metres */
	from: [ number, number ];
	to: [ number, number ];
	/** how wide it is in the middle, metres */
	wide: number;
	/** how high its floor lies at the one end and at the other, metres. Ground that is lower stays as it is */
	floor: [ number, number ];
}

/** its walls are this uneven, as a share of its width */
const ROUGH = 0.16;

export function cleave( p: CleaveNumbers ): Process {

	const { from, to, wide, floor } = p;
	return {
		name: 'cleave',
		within: ( land ) => land.trim( { line: [ from, to ], width: wide } ) && p,
		begin( chart, set, above ) {

			// (the finer levels have it from the first)
			if ( above ) return;
			const dx = to[ 0 ] - from[ 0 ], dz = to[ 1 ] - from[ 1 ], l2 = dx * dx + dz * dz, l = Math.sqrt( l2 );
			const { i0, j0, i1, j1 } = cellsIn( chart, reachOf( { line: [ from, to ], width: wide } ) );
			for ( let j = j0; j < j1; j ++ ) for ( let k = j * chart.w + i0; k < j * chart.w + i1; k ++ ) {

				const x = cellX( chart, k ) - from[ 0 ], z = cellZ( chart, k ) - from[ 1 ], t = ( x * dx + z * dz ) / l2, off = Math.abs( x * dz - z * dx ) / l;
				if ( t <= 0 || t >= 1 || off > wide ) continue;
				const half = 0.5 * wide * Math.sqrt( 4 * t * ( 1 - t ) ) * ( 1 + 2 * ROUGH * layered( cellX( chart, k ), cellZ( chart, k ), 0.9 * wide, 3, set.seed + 131 ) );
				if ( off >= half ) continue;
				// (it rises a little to the foot of its walls)
				const y = mix( ...floor, t ) + 0.12 * wide * ramp( 0.4, 1, off / half );
				chart.rock[ k ] = Math.min( chart.rock[ k ], y );

			}

		},
	};

}
