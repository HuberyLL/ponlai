// Silt: what running water carries and has to drop where it can no longer keep its bed clean.
//
// Every river needs some fall to carry what it is given, the less the more water it has. Where its bed has
// come to lie lower than that, because the land sank or the sea rose, it fills up until it has that fall
// again, and wanders to both sides as it does. So valley floors and river mouths become plains.
import type { Process } from '../kernel/types.ts';
import { cellX, cellZ, DI, DIAGONAL, DJ } from '../kernel/chart.ts';
import { lay } from '../kernel/laid.ts';
import { layered } from '../kernel/maths.ts';

export interface SiltNumbers {
	/** the kind of rock it is */
	of: string;
	/** the ground whose water makes a stream that carries any, m² */
	gathers: number;
	/** the fall a stream with 1 km² behind it needs, metres a metre */
	fall: number;
	/** how a plain falls away from its river, and how its front does under the sea, metres a metre */
	side: number;
	front: number;
}

export function silt( p: SiltNumbers ): Process {

	return {
		name: 'silt',
		// (where the rivers ran before the land sank is where they fill it: `to` still says so)
		step( chart, set ) {

			const { w, h, rock, to, flow, order, cell } = chart, n = rock.length, sea = set.laws.sea ?? - Infinity;
			const top = new Float64Array( n ).fill( Infinity ), front = new Float64Array( n ).fill( - Infinity ), dry = ( k: number ): boolean => to[ k ] !== k;
			let now: number[] = [];
			for ( const k of order ) {

				const r = to[ k ];
				if ( r === k || flow[ k ] < p.gathers ) continue;
				const far = Math.abs( r - k ) === 1 || Math.abs( r - k ) === w ? cell : cell * DIAGONAL, fall = p.fall * ( flow[ k ] / 1e6 ) ** - 0.4;
				top[ k ] = Math.max( rock[ k ], ( top[ r ] < Infinity ? top[ r ] : Math.max( rock[ r ], sea + 0.4 ) ) + fall * far );
				now.push( k );

			}
			lay( chart, p.of );
			/** Goes on from cell to cell for as long as `better` finds a neighbour that has to change. */
			const spread = ( better: ( k: number, c: number, far: number ) => boolean ): void => {

				while ( now.length ) {

					const next: number[] = [];
					for ( const k of now ) for ( let d = 0; d < 8; d ++ ) {

						const a = k % w + DI[ d ], b = Math.floor( k / w ) + DJ[ d ], c = b * w + a;
						if ( a >= 0 && b >= 0 && a < w && b < h && better( k, c, d < 4 ? cell : cell * DIAGONAL ) ) next.push( c );

					}
					now = next;

				}

			};
			// a plain is as low as its nearest river lets it be, and ends where the ground is higher
			spread( ( k, c, far ) => {

				const y = top[ k ] + far * p.side * ( 1 + 0.8 * layered( cellX( chart, c ), cellZ( chart, c ), 260, 3, set.seed + 57 ) );
				if ( ! dry( c ) || y >= top[ c ] || y <= rock[ c ] ) return false;
				top[ c ] = y;
				return true;

			} );
			// what was sea before is filled by the front that they push out into it
			for ( let k = 0; k < n; k ++ ) if ( top[ k ] < Infinity && top[ k ] > rock[ k ] ) {

				front[ k ] = Math.min( top[ k ], sea + 0.4 );
				now.push( k );

			}
			spread( ( k, c, far ) => {

				const y = front[ k ] - far * p.front;
				if ( dry( c ) || y <= front[ c ] || y <= rock[ c ] ) return false;
				front[ c ] = y;
				return true;

			} );
			for ( let k = 0; k < n; k ++ ) rock[ k ] = Math.max( rock[ k ], dry( k ) ? top[ k ] < Infinity ? top[ k ] : - Infinity : front[ k ] );

		},
	};

}
