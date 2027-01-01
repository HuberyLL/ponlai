// Striking: what fell from the sky, or was hurled down, has blown a bowl into the ground.
//
// The ground is thrown out over the rim and lies the thinner the further off, the floor is level, and in the middle of a
// large one it has sprung back up to a hill.
import type { Process } from '../kernel/types.ts';
import { cellAt, cellsIn, cellX, cellZ } from '../kernel/chart.ts';
import { layered, mix, ramp } from '../kernel/maths.ts';

export interface StrikeNumbers {
	/** the middle: x and z, metres */
	at: [ number, number ];
	/** from rim to rim, how far the floor lies under the ground that was there, and how high the rim and the hill in the middle stand over the one and the other, metres */
	wide: number;
	deep: number;
	rim: number;
	hill: number;
}

/** so many times its width squared from the middle nothing of it is left */
const FAR = 6;

export function strike( p: StrikeNumbers ): Process {

	const { at, wide, deep, rim, hill } = p;
	return {
		name: 'strike',
		within: ( land ) => land.within( at, Math.sqrt( FAR ) * wide ) ? p : null,
		begin( chart, set, above ) {

			// (the finer levels have it from the first)
			if ( above ) return;
			const { rock } = chart, half = 0.5 * wide;
			let level = 0;
			for ( let d = 0; d < 8; d ++ ) level += rock[ cellAt( chart, at[ 0 ] + ( d % 4 < 2 ? 1 : - 1 ) * ( d < 4 ? 0.92 : 0.38 ) * half, at[ 1 ] + ( d % 2 ? 1 : - 1 ) * ( d < 4 ? 0.38 : 0.92 ) * half ) ] / 8;
			const far = Math.sqrt( FAR ) * wide, { i0, j0, i1, j1 } = cellsIn( chart, [ at[ 0 ] - far, at[ 1 ] - far, at[ 0 ] + far, at[ 1 ] + far ] );
			for ( let j = j0; j < j1; j ++ ) for ( let k = j * chart.w + i0; k < j * chart.w + i1; k ++ ) {

				const x = cellX( chart, k ), z = cellZ( chart, k ), dx = x - at[ 0 ], dz = z - at[ 1 ], d2 = dx * dx + dz * dz;
				if ( d2 > FAR * wide * wide ) continue;
				// (not quite round, and thrown out in tongues)
				const r = Math.sqrt( d2 ) / half * ( 1 + 0.3 * layered( x, z, 0.45 * wide, 5, set.seed + 135 ) ), out = r > 1 ? 1 / ( r * r * r ) : 1;
				if ( r >= 1 ) { rock[ k ] += rim * out * ( 1 + 0.7 * ( 1 - out ) * layered( x, z, 0.2 * wide, 3, set.seed + 136 ) ); continue; }
				const wall = ramp( 0.55, 1, r );
				rock[ k ] = mix( level - deep, rock[ k ] + rim, wall * wall ) + hill * ( 1 - ramp( 0, 0.24, r ) ) * ( 1 + 0.5 * layered( x, z, 0.09 * wide, 3, set.seed + 137 ) );

			}

		},
	};

}
