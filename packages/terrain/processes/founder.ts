// Foundering: a roof too wide for its thickness comes down into the hollow under it.
//
// A roof carries itself as a beam does, so the width it holds goes with the root of its thickness and
// of the rock's strength. What comes down takes more room than it did as sound rock, less what the
// water in the hollow carries off. If that does not fill the hollow there is a hole in the ground with
// upright walls, and the roof left between two such holes is a bridge. If it does, the ground above
// sinks by what is missing: a thick roof goes down in one piece and hardly loosens.
import type { Chart, Process } from '../kernel/types.ts';
import { cellAt, cellX, cellZ } from '../kernel/chart.ts';
import { cutOpen, POINT } from '../kernel/hollow.ts';
import { move } from '../kernel/laid.ts';
import { layered } from '../kernel/maths.ts';

/** what a rock holds in bending, as a part of the free wall it holds */
const BENDS = 0.1;

/** the more room that fallen rock takes, for each m³ that fell, and how thick a roof is whose own weight keeps it together by half, metres */
const LOOSER = 0.3, WHOLE = 150;

export function founder(): Process {

	return {
		name: 'founder',
		step( chart, set ) {

			if ( ! set.laws.fall ) return;
			let open = false;
			for ( const { line } of chart.hollows ) {

				const sinks = new Map<number, number>();
				for ( let o = 0; o < line.length; o += POINT ) {

					const [ x, floor, z, half, tall, fallen ] = line.subarray( o, o + POINT ), k = cellAt( chart, x, z ), roof = floor + tall, thick = Math.max( 0, chart.rock[ k ] - roof );
					// it is down already, or another hollow that is open reaches into this one
					if ( fallen >= 0 || half <= 0 || ( chart.sinks[ k ] && ! thick ) ) continue;
					if ( 4 * half * half <= 2 * thick * BENDS * set.rock.stands( x, roof, z, 2 * half ) ) continue;
					const lies = thick * ( 1 + LOOSER / ( 1 + thick / WHOLE ) ) * ( 1 - set.rock.clears );
					if ( lies < tall ) {

						// it comes down as far along the hollow as it is wide
						for ( let q = 0; q < line.length; q += POINT ) if ( ( line[ q ] - x ) * ( line[ q ] - x ) + ( line[ q + 2 ] - z ) * ( line[ q + 2 ] - z ) <= half * half ) line[ q + 5 ] = lies;
						open = true;

					} else {

						sink( chart, x, z, half, Math.max( 0, tall + thick - lies ), set.seed, sinks );
						line[ o + 3 ] = line[ o + 4 ] = 0;

					}

				}
				if ( sinks.size ) move( chart, { i0: 0, j0: 0, i1: chart.w, j1: chart.h }, ( k ) => - ( sinks.get( k ) ?? 0 ) );

			}
			if ( open ) cutOpen( chart, set );

		},
	};

}

/** Notes how far the ground over a point of a hollow goes down, where it does not go further over another. */
function sink( chart: Chart, x: number, z: number, half: number, by: number, seed: number, all: Map<number, number> ): void {

	const r = 1.4 * half, a = cellAt( chart, x - r, z - r ), b = cellAt( chart, x + r, z + r );
	for ( let j = Math.floor( a / chart.w ); j <= Math.floor( b / chart.w ); j ++ ) for ( let i = a % chart.w; i <= b % chart.w; i ++ ) {

		const k = j * chart.w + i, cx = cellX( chart, k ), cz = cellZ( chart, k ), dx = cx - x, dz = cz - z;
		if ( Math.sqrt( dx * dx + dz * dz ) < half * ( 1 + 0.35 * layered( cx, cz, 0.8 * half, 3, seed + 121 ) ) ) all.set( k, Math.max( by, all.get( k ) ?? 0 ) );

	}

}
