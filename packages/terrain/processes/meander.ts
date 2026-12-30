// Meandering: a river that has cut down as far as it can goes to and fro instead, and takes its banks away.
//
// It leaves a floor beside it that is all but level, the wider the more water comes down, and behind that the slope goes
// up as a bowl does, ever steeper, until it meets the ground that was there. Rock that stands too high over the floor
// holds: a gorge stays a gorge, and a crag beside the water a crag. These floors are where people can live.
import type { Process } from '../kernel/types.ts';
import { cellX, cellZ, DI, DIAGONAL, DJ } from '../kernel/chart.ts';
import { layered } from '../kernel/maths.ts';

export interface MeanderNumbers {
	/** the ground whose water makes a stream that does so, m² */
	gathers: number;
	/** how far to each side the floor of one with 1 km² behind it reaches, and at most, metres; it goes with the power 0.4 of that */
	reach: number;
	most: number;
	/** how a floor falls towards its river, metres a metre */
	side: number;
	/** what stands higher than that over the floor holds, metres */
	holds: number;
}

/** how steep the slope behind a floor gets, metres a metre */
const BANK = 0.5;

export function meander( p: MeanderNumbers ): Process {

	return {
		name: 'meander',
		// (where the rivers run is known from the water of the era before)
		begin( chart, set, above ) {

			if ( above ) return;
			const { w, h, rock, pool, to, flow, cell } = chart, n = rock.length, sea = set.laws.sea ?? - Infinity;
			/** the floor as its nearest river would have it, how far that is, and how far that one reaches */
			const floor = new Float64Array( n ).fill( Infinity ), gone = new Float32Array( n ).fill( Infinity ), reach = new Float32Array( n );
			let now: number[] = [];
			for ( let k = 0; k < n; k ++ ) {

				if ( to[ k ] === k || flow[ k ] < p.gathers || rock[ k ] <= sea || pool[ k ] > rock[ k ] ) continue;
				floor[ k ] = rock[ k ];
				gone[ k ] = 0;
				reach[ k ] = Math.min( p.most, p.reach * ( flow[ k ] / 1e6 ) ** 0.4 ) * ( 1 + 0.7 * layered( cellX( chart, k ), cellZ( chart, k ), 900, 3, set.seed + 63 ) );
				now.push( k );

			}
			while ( now.length ) {

				const next: number[] = [];
				for ( const k of now ) for ( let d = 0; d < 8; d ++ ) {

					const a = k % w + DI[ d ], b = Math.floor( k / w ) + DJ[ d ], c = b * w + a;
					if ( a < 0 || b < 0 || a >= w || b >= h ) continue;
					const far = d < 4 ? cell : cell * DIAGONAL, out = gone[ k ] + far;
					if ( out >= gone[ c ] || rock[ c ] <= sea ) continue;
					const y = floor[ k ] + far * ( p.side + BANK * Math.min( 1, out / reach[ k ] ) ** 3 );
					if ( y >= rock[ c ] || rock[ c ] - y > p.holds ) continue;
					floor[ c ] = y;
					gone[ c ] = out;
					reach[ c ] = reach[ k ];
					next.push( c );

				}
				now = next;

			}
			for ( let k = 0; k < n; k ++ ) if ( floor[ k ] < rock[ k ] ) rock[ k ] = floor[ k ];

		},
	};

}
