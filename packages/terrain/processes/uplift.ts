// Uplift: rock added from below, as much as `metres` in all over its era where the sketch weighs 1,
// give or take the share `uneven` over broad stretches. Where `off` weighs 1 it is none: land that comes up round an arm of the sea.
import type { Process } from '../kernel/types.ts';
import { cellX, cellZ, FAR } from '../kernel/chart.ts';
import { move } from '../kernel/laid.ts';
import { layered } from '../kernel/maths.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';

export function uplift( p: { metres: number; where: Sketch; uneven: number; off?: Sketch } ): Process {

	let weight = new Float32Array( 0 );
	return {
		name: 'uplift',
		within( land ) {

			const where = land.trim( p.where ), off = p.off && land.trim( p.off );
			return where && { ...p, where, off: off ?? undefined };

		},
		begin( chart, set ) {

			weight = new Float32Array( chart.rock.length );
			for ( let k = 0; k < weight.length; k ++ ) if ( chart.part[ k ] > FAR ) {

				// ( most of a land has nothing to do with it, and there the rest need not be asked for )
				const x = cellX( chart, k ), z = cellZ( chart, k ), here = weigh( p.where, x, z, set.seed );
				if ( here > 0 ) weight[ k ] = here * ( p.off ? 1 - weigh( p.off, x, z, set.seed ) : 1 ) * ( 1 + p.uneven * layered( x, z, 1900, 4, set.seed + 71 ) );

			}

		},
		step( chart, _set, years, era ) {

			move( chart, ( k ) => p.metres * years / era * weight[ k ] );

		},
	};

}
