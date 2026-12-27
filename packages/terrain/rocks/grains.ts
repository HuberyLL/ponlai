// Loose grains: nothing holds them together, so they lie at one slope and hold no wall.
import type { Rock } from '../kernel/types.ts';

export interface GrainsNumbers {
	/** how readily water cuts it: 1 for common rock */
	wear: number;
	/** the slope it rests at, rise over run */
	rests: number;
}

/** the free wall that a grain leaning on its neighbours makes, metres: less than anybody sees */
const GRAIN = 0.02;

export function grains( n: GrainsNumbers ): Rock {

	return {
		wear: () => n.wear,
		stands: () => GRAIN,
		rests: () => n.rests,
		clears: 0,
		cracks: null,
		bed: () => 0,
		floor: ( _x, y ) => y,
		hardness: () => 0.5,
	};

}
