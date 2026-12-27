// Lifting: what has come loose is moved against the way down, each piece by an amount of its own,
// a little to one side and leaning a little.
import type { Process } from '../kernel/types.ts';
import { hash, mix } from '../kernel/maths.ts';

export interface LiftNumbers {
	/** how far, metres: from, to */
	by: [ number, number ];
	/** how far to a side at most, metres */
	drift: number;
	/** how far it leans at most, rise over run */
	lean: number;
}

export function lift( n: LiftNumbers ): Process {

	return {
		name: 'lift',
		reach: () => n.drift,
		act( { pieces, set: { laws: { down }, seed } } ) {

			for ( const s of pieces ) {

				const lot = ( k: number ): number => hash( s.id, k, 70, seed ), far = mix( n.by[ 0 ], n.by[ 1 ], lot( 0 ) );
				let u = 2 * lot( 1 ) - 1, v = 2 * lot( 2 ) - 1;
				const l = Math.max( 0.1, Math.sqrt( u * u + v * v ) ), side = 0.7 * n.drift;
				const along = side * ( u * down[ 0 ] + v * down[ 2 ] );
				s.at = [ s.at[ 0 ] + side * u - ( far + along ) * down[ 0 ], s.at[ 1 ] - ( far + along ) * down[ 1 ], s.at[ 2 ] + side * v - ( far + along ) * down[ 2 ] ];
				// a turn about a level line, from the tangent of half its angle: no sine is needed
				u /= l; v /= l;
				const t = 0.5 * n.lean * lot( 3 ), co = ( 1 - t * t ) / ( 1 + t * t ), si = 2 * t / ( 1 + t * t );
				const r = [ co + ( 1 - co ) * u * u, - si * v, ( 1 - co ) * u * v, si * v, co, - si * u, ( 1 - co ) * u * v, si * u, co + ( 1 - co ) * v * v ], a = s.axes;
				for ( let q = 0; q < 9; q += 3 ) {

					const x = a[ q ], y = a[ q + 1 ], z = a[ q + 2 ];
					for ( let c = 0; c < 3; c ++ ) a[ q + c ] = r[ 3 * c ] * x + r[ 3 * c + 1 ] * y + r[ 3 * c + 2 ] * z;

				}

			}

		},
	};

}
