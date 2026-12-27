import type { Era, Recipe } from '../kernel/types.ts';
import { pillars } from './pillars.ts';

/** the land goes down, and its rivers run into the sea that comes in */
const sinks: Era[] = [
	{ years: 1e5, steps: 1, acts: [ { do: 'uplift', metres: - 170, uneven: 0.12, where: { area: [ [ - 9000, - 9000 ], [ 9000, - 9000 ], [ 9000, 9000 ], [ - 9000, 9000 ] ], edge: 1 } } ] },
	{ years: 1e4, steps: 1, acts: [ { do: 'water', cut: 5e-7 } ] },
];

/** The rock of `pillars` on a coast: its valleys were cut, then the land sank, and the towers are left standing in the sea. */
export const drowned: Recipe = {
	...pillars,
	laws: { ...pillars.laws, sea: 0 },
	levels: pillars.levels.map( ( l, k ) => k === 0 ? { ...l, eras: [ ...l.eras, ...sinks ] } : l ),
};
