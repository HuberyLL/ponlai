// Burrowing: something has dug itself into the rock and lives there: one hall behind the other, and low ways between.
//
// It is told where each of them is. What digs follows the rock as it goes, so that no hall is round and no way straight:
// along the crack overhead more of the roof has come down, and to both sides it is eaten out at the foot.
import type { Process } from '../kernel/types.ts';
import { addHollow } from '../kernel/hollow.ts';
import { hash, mix } from '../kernel/maths.ts';

export interface BurrowNumbers {
	/** from its mouth inwards: x, how high its floor lies, z, half how wide it is and how high from floor to roof, metres */
	halls: [ number, number, number, number, number ][];
}

/** metres from one point to the next, and how narrow and how low it is between two halls, as a share of the lesser of them */
const APART = 42, NECK = [ 0.42, 0.5 ];
/** how far it wanders beside the straight line, as a share of its half width there, and how uneven its walls are */
const WANDER = 0.7, ROUGH = 0.2;
/** what it is made of: how far beside the middle, how wide and how high, as shares of the whole */
const PARTS = [ [ 0, 0.82, 0.86 ], [ 0.22, 0.34, 1.5 ], [ - 0.4, 0.4, 1.12 ], [ 0.86, 0.46, 0.42 ], [ - 0.84, 0.38, 0.56 ] ];

export function burrow( p: BurrowNumbers ): Process {

	return {
		name: 'burrow',
		within: ( land ) => land.holds( [ p.halls[ 0 ][ 0 ], p.halls[ 0 ][ 2 ] ] ) ? p : null,
		end( chart, set ) {

			// (the finer levels have it from the first)
			if ( chart.cell < 8 ) return;
			PARTS.forEach( ( [ beside, broad, up ], part ) => {

				const line: number[] = [];
				p.halls.forEach( ( [ x, y, z, half, tall ], k ) => {

					const next = p.halls[ k + 1 ], [ x1, y1, z1, half1, tall1 ] = next ?? p.halls[ k ], l = Math.hypot( x1 - x, z1 - z ) || 1, points = next ? Math.max( 2, Math.round( l / APART ) ) : 1;
					const lot = ( q: number, e: number ): number => 2 * hash( Math.round( x ) + q, Math.round( z ) + e, 190, set.seed ) - 1;
					for ( let q = 0; q < points; q ++ ) {

						const t = q / points, neck = ( 1 - Math.cos( 2 * Math.PI * t ) ) / 2, own = 1 + ROUGH * lot( q, 3 + 2 * part ), high = 1 + ROUGH * lot( q, 4 + 2 * part );
						const wide = mix( mix( half, half1, t ), NECK[ 0 ] * Math.min( half, half1 ), neck ), off = wide * ( neck * WANDER * lot( q, 0 ) + beside + 0.12 * lot( q, 1 ) );
						line.push( mix( x, x1, t ) - ( z1 - z ) / l * off, mix( y, y1, t ), mix( z, z1, t ) + ( x1 - x ) / l * off, wide * broad * own, mix( mix( tall, tall1, t ), NECK[ 1 ] * Math.min( tall, tall1 ), neck ) * up * high, - 1 );

					}

				} );
				addHollow( chart, Float64Array.from( line ) );

			} );

		},
	};

}
