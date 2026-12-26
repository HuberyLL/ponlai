// A house that is wider in its middle than at its ends, like a ship set down with its keel up: its long walls
// swell, and since its roof is as steep everywhere, its ridge rises with them and falls to either end.
//
// It is planned as if its walls were straight, as wide as its ends are, and every place is then moved: what lies
// across the house comes to lie further from the next, never nearer.
import type { Vec } from '../../vegetation/grown/Axis.ts';
import type { Skeleton } from './Skeleton.ts';

/** Half its length along x, how much wider the middle is than the ends, a share, and how high the walls' heads are, from where the roof rises. */
export interface Swelling { half: number; by: number; from: number }
/** A skeleton that stands about its own middle, by itself, and swells when it is laid. */
export type Swelled = Skeleton & { swells?: Swelling };

/** Where a place of the straight house is in the one that swells. */
export function swollen( { half, by, from }: Swelling, [ x, y, z ]: Readonly<Vec> ): Vec {

	const w = 1 + by * Math.max( 0, 1 - ( x / half ) ** 2 );
	return [ x, y > from ? from + ( y - from ) * w : y, z * w ];

}
