// Uplift: rock added from below, as much as `metres` in all over its era where the sketch weighs 1,
// give or take the share `uneven` over broad stretches.
import type { Process } from '../kernel/types.ts';
import { cellX, cellZ } from '../kernel/chart.ts';
import { layered } from '../kernel/maths.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';

export function uplift( p: { metres: number; where: Sketch; uneven: number } ): Process {

	let weight = new Float32Array( 0 );
	return {
		name: 'uplift',
		begin( chart, set ) {

			weight = new Float32Array( chart.rock.length );
			for ( let k = 0; k < weight.length; k ++ ) {

				const x = cellX( chart, k ), z = cellZ( chart, k );
				weight[ k ] = weigh( p.where, x, z, set.seed ) * ( 1 + p.uneven * layered( x, z, 1900, 4, set.seed + 71 ) );

			}

		},
		step( chart, _set, years, era ) {

			const m = p.metres * years / era;
			for ( let k = 0; k < weight.length; k ++ ) chart.rock[ k ] += m * weight[ k ];

		},
	};

}
