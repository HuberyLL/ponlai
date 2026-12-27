import type { Era, Recipe } from '../kernel/types.ts';
import { volcano } from './volcano.ts';

/** what happened to the mountain instead of its last outbreak: one so large that the room under it was left empty, a lake in the hole, and a new cone that rose out of that */
const after: Era[] = [
	{ years: 100, steps: 1, acts: [ { do: 'erupt', vents: [ { at: [ 0, 0 ], wide: 480, deep: 0, share: 1 } ], ash: { of: 'ash', volume: 6e8, half: 900 }, chamber: { wide: 1250, under: 900 } } ] },
	{ years: 100, steps: 1, acts: [ { do: 'founder' } ] },
	{ years: 1e4, steps: 6, acts: [ { do: 'water', cut: 4e-6, lakes: 2 }, { do: 'collapse' } ] },
	{ years: 2e4, steps: 12, acts: [
		{ do: 'erupt', vents: [ { at: [ 120, 90 ], wide: 190, deep: 0, share: 1 } ], ash: { of: 'ash', volume: 6e7, half: 170 }, lava: { of: 'lava', volume: 1.2e8, flow: 3e6, stiff: 10 } },
		{ do: 'water', cut: 1e-6, lakes: 2 },
		{ do: 'collapse' },
	] },
];

/** The mountain of `volcano`, whose top fell into the room it had emptied, and the rain that has gathered there. */
export const caldera: Recipe = {
	...volcano,
	levels: volcano.levels.map( ( l, k ) => k === 0 ? { ...l, eras: [ ...l.eras.slice( 0, 2 ), ...after ] } : l ),
};
