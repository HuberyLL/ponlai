// Piercing: a blade of rock that the waves or the wind have worked on from both sides is worn through at its foot, and
// what is left over the hole stands on two legs.
//
// Looked for on the first level: where the rock is thin for its height, with as much of it to both sides as carries what
// is over the hole. The hole is some hollows like any others, one in the other,
// so the finer levels know it exactly.
import type { Chart, Process, Setting } from '../kernel/types.ts';
import { linearAt } from '../kernel/chart.ts';
import { holds } from '../kernel/lands.ts';
import { addHollow } from '../kernel/hollow.ts';
import { clamp, hash, mix } from '../kernel/maths.ts';
import { weigh, type Sketch } from '../kernel/sketch.ts';

export interface PierceNumbers {
	where: Sketch;
	/** the best place in every square so wide is taken, metres, in so great a share of the squares */
	apart: number;
	share: number;
	/** how thick the rock may be there, and how high it has to stand, metres */
	thick: number;
	least: number;
}

/** how much of the height the hole takes: from, to; how wide it is against that; and how far the rock has to go on beside it, as a share of its width */
const TALL = [ 0.5, 0.68 ], WIDE = [ 0.42, 0.72 ], LEGS = 0.8;
/** how far apart places are looked at, and steps through the rock are taken, metres; and the ways through it that are tried: a half turn's */
const GRID = 24, STEP = 8;
const WAYS = [ [ 1, 0 ], [ 0.924, 0.383 ], [ 0.707, 0.707 ], [ 0.383, 0.924 ], [ 0, 1 ], [ - 0.383, 0.924 ], [ - 0.707, 0.707 ], [ - 0.924, 0.383 ] ];

export function pierce( p: PierceNumbers ): Process {

	return {
		name: 'pierce',
		within( land ) { const where = land.trim( p.where ); return where && { ...p, where }; },
		end( chart, set ) {

			// (the finer levels have it from the first)
			if ( chart.cell < 8 ) return;
			const n = Math.ceil( set.size / 2 / p.apart );
			for ( let j = - n; j < n; j ++ ) for ( let i = - n; i < n; i ++ ) {

				if ( hash( i, j, 170, set.seed ) >= p.share ) continue;
				let best: Way | null = null;
				for ( let z = j * p.apart; z < ( j + 1 ) * p.apart; z += GRID ) for ( let x = i * p.apart; x < ( i + 1 ) * p.apart; x += GRID ) {

					if ( ! holds( chart, x, z ) || weigh( p.where, x, z, set.seed ) < 0.5 ) continue;
					const way = through( chart, set, p, x, z );
					if ( way && ( ! best || way.worth > best.worth ) ) best = way;

				}
				if ( ! best ) continue;
				const { x, z, dx, dz, foot, high, from, to } = best, lot = ( k: number ): number => hash( i, j, 178 + k, set.seed );
				const tall = high * mix( TALL[ 0 ], TALL[ 1 ], lot( 0 ) ), half = 0.5 * tall * mix( WIDE[ 0 ], WIDE[ 1 ], lot( 1 ) ), side = lot( 2 ) < 0.5 ? - 1 : 1;
				// So far beside the middle, as shares of the hole's half width and height; wider at its mouths than in the middle, and winding a little.
				const hole = ( k: number, points: number, beside: number, wide: number, up: number ): void => {

					const line: number[] = [];
					for ( let q = 0; q <= points; q ++ ) {

						const uneven = ( e: number ): number => hash( i * 8 + k, j * 8 + q, 175 + e, set.seed ) - 0.5, t = q / points, mouth = 1 + 0.5 * ( 2 * t - 1 ) * ( 2 * t - 1 );
						const far = mix( from - 1.2 * half, to + 1.2 * half, t ), off = half * ( beside + 0.35 * uneven( 1 ) );
						line.push( x + dx * far - dz * off, foot - 0.3 * half, z + dz * far + dx * off, half * wide * mouth * ( 1 + 0.3 * uneven( 0 ) ), ( tall * up + 0.3 * half ) * mix( 1, mouth, 0.3 ) * ( 1 + 0.12 * uneven( 2 ) ), - 1 );

					}
					addHollow( chart, Float64Array.from( line ) );

				};
				hole( 0, 6, 0, 1, 1 );
				// ( it was not worn through in one go: one leg is eaten out at its foot, at the other a step is left, and more of the roof has dropped out to one side )
				hole( 1, 4, side * mix( 0.6, 0.85, lot( 3 ) ), mix( 0.45, 0.7, lot( 4 ) ), mix( 0.3, 0.5, lot( 5 ) ) );
				hole( 2, 4, - side * mix( 0.5, 0.7, lot( 6 ) ), mix( 0.45, 0.6, lot( 7 ) ), mix( 0.6, 0.8, lot( 8 ) ) );
				hole( 3, 4, side * mix( 0.15, 0.45, lot( 9 ) ), mix( 0.4, 0.6, lot( 10 ) ), mix( 1.06, 1.16, lot( 11 ) ) );

			}

		},
	};

}

/** A way through the rock at a place: how high the ground lies beside it, how high the rock stands over that, and how far the way goes back and on from here. */
interface Way { x: number; z: number; dx: number; dz: number; foot: number; high: number; from: number; to: number; worth: number }

function through( chart: Chart, set: Setting, { thick, least }: PierceNumbers, x: number, z: number ): Way | null {

	const at = ( u: number, v: number ): number => linearAt( chart, chart.rock, u, v ), top = at( x, z ), sea = set.laws.sea ?? - Infinity;
	if ( top < sea + least ) return null;
	let best: Way | null = null;
	for ( const [ dx, dz ] of WAYS ) {

		// how far it is each way to where the rock is down to a fifth of its height
		const out = ( side: number ): { far: number; low: number } | null => {

			for ( let far = STEP; far < thick; far += STEP ) {

				const y = at( x + side * dx * far, z + side * dz * far );
				if ( y > top - 0.8 * least ) continue;
				return { far, low: Math.max( sea, Math.min( y, at( x + side * dx * ( far + 40 ), z + side * dz * ( far + 40 ) ) ) ) };

			}
			return null;

		};
		const a = out( - 1 ), b = a && out( 1 );
		if ( ! a || ! b || a.far + b.far > thick ) continue;
		const foot = Math.max( a.low, b.low ), high = top - foot;
		if ( high < least ) continue;
		const beside = 0.5 * high * TALL[ 1 ] * WIDE[ 1 ] * ( 1 + LEGS ), leg = Math.min( at( x - dz * beside, z + dx * beside ), at( x + dz * beside, z - dx * beside ) ) - foot;
		if ( leg < 0.6 * high ) continue;
		const worth = high / ( a.far + b.far ) * clamp( leg / high, 0, 1 );
		if ( ! best || worth > best.worth ) best = { x, z, dx, dz, foot, high, from: - a.far, to: b.far, worth };

	}
	return best;

}
