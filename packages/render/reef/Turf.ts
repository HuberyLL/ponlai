// The down of algae that covers every rock and every dead branch in the sea: tufts of fine threads.
import type { Rng } from '../util/noise.ts';
import { type Vec, along, cross, gauss, squareTo, unit, vary } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import { LIKE_SKIN } from './Colony.ts';

export interface Tuft {
	surface: string;
	threads: number;
	/** metres: how high, how thick at the foot, how far round their feet stand */
	high: number;
	thick: number;
	round: number;
	/** how far they lean apart, and how far each bends over on its way, radians */
	lean: number;
	bend: number;
	steps: number;
	/** the share that forks near its end */
	forked: number;
	/** ribbons, not threads: how many times wider than thick */
	flat?: number;
}

/** One tuft, standing along x. */
export function addTuft( mesh: GrownMesh, t: Tuft, rng: Rng ): void {

	const out = mesh.surface( t.surface ), flat = t.flat ?? 1;
	const thread = ( from: Vec, d: Vec, side: Vec, long: number, r: number, start: number, light: number, own: number ) => {

		const first = out.count, step = long / t.steps, forks = rng() < t.forked ? Math.floor( t.steps * ( 0.35 + 0.35 * rng() ) ) : - 1;
		let p = from, way = d;
		for ( let i = 0; i <= t.steps; i ++ ) {

			const u = i / t.steps, n = squareTo( side, way ), b = cross( way, n ), w = r * ( i === t.steps ? 0.25 : 1 - 0.55 * u );
			for ( let j = 0; j <= 3; j ++ ) {

				const a = ( j % 3 ) / 3 * 6.283, c = Math.cos( a ), z = Math.sin( a ), q: Vec = [ n[ 0 ] * c + b[ 0 ] * z, n[ 1 ] * c + b[ 1 ] * z, n[ 2 ] * c + b[ 2 ] * z ], v = flat * z;
				out.vertex( along( p, [ n[ 0 ] * c + b[ 0 ] * v, n[ 1 ] * c + b[ 1 ] * v, n[ 2 ] * c + b[ 2 ] * v ], w ), flat > 1 ? unit( along( [ q[ 0 ], q[ 1 ], q[ 2 ] ], n, c < 0 ? - 1.5 : 1.5 ) ) : q, j / 3, u, [ LIKE_SKIN + 0.22 - 0.4 * ( start + ( 1 - start ) * u ), light * ( 0.55 + 0.5 * ( start + ( 1 - start ) * u ) ), 0, own ], start * t.high + u * long, start + ( 1 - start ) * u, 0 );

			}
			if ( i === forks ) thread( p, unit( along( way, squareTo( [ gauss( rng ), gauss( rng ), gauss( rng ) ], way ), 0.7 ) ), side, long * ( 1 - u ), w, start + ( 1 - start ) * u, light, own );
			way = unit( [ way[ 0 ] + 0.2 * gauss( rng ) * t.bend, way[ 1 ] + side[ 1 ] * t.bend / t.steps + 0.25 * gauss( rng ) * t.bend, way[ 2 ] + side[ 2 ] * t.bend / t.steps + 0.25 * gauss( rng ) * t.bend ] );
			p = along( p, way, step );

		}
		out.grid( first, t.steps, 3 );

	};
	for ( let i = 0; i < t.threads; i ++ ) {

		const q = Math.sqrt( ( i + 0.5 ) / t.threads ), a = i * 2.39996 + 0.5 * gauss( rng ), side: Vec = [ 0, Math.cos( a ), Math.sin( a ) ], lean = t.lean * q * vary( rng, 0.3 );
		thread( [ - 0.1 * t.high, side[ 1 ] * q * t.round, side[ 2 ] * q * t.round ], [ Math.cos( lean ), side[ 1 ] * Math.sin( lean ), side[ 2 ] * Math.sin( lean ) ], side, t.high * vary( rng, 0.28 ) * ( 1.1 - 0.35 * q ), t.thick / 2 * vary( rng, 0.2 ), 0, vary( rng, 0.12 ), rng() );

	}

}
