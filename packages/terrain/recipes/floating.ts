import type { Era, Recipe } from '../kernel/types.ts';
import { pillars } from './pillars.ts';

/** what happened to the towers afterwards */
const after: Era[] = [
	{ years: 0, steps: 0, acts: [ { do: 'break', share: 1, widest: 18, least: 16, tall: 90, depth: [ 0.45, 0.8 ], taper: 0.85 } ] },
	{ years: 0, steps: 0, acts: [ { do: 'lift', by: [ 90, 260 ], drift: 14, lean: 0.12 } ] },
];

/** The towers of `pillars`, broken off and lifted, where what nothing holds does not fall. */
export const floating: Recipe = {
	...pillars,
	laws: { ...pillars.laws, fall: false },
	levels: pillars.levels.map( ( l, k ) => k === 1 ? { ...l, eras: [ ...l.eras, ...after ] } : l ),
};
