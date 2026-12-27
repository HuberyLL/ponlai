// A willow basket with a bow of twisted rods over it, 32 cm across. A cross of stout sticks is woven round for its floor;
// at the rim of that the stakes are pushed in beside the sticks and bent up, and the wall is woven on them, three rods
// at once where it has to hold its form. What stands out at the top is bent down and tucked behind its neighbours.
import type { HeldItem as Item } from '../../../packages/render/making.ts';
import { OSIER } from './Looks.ts';

export const basket: Item = {
	pieces: {
		basket: { by: 'weaving', of: {
			wall: { line: [ [ 0.0004, 0.017 ], [ 0.05, 0.0125 ], [ 0.095, 0.006 ], [ 0.112, 0.0085 ], [ 0.124, 0.024 ], [ 0.137, 0.07 ], [ 0.15, 0.13 ], [ 0.16, 0.18 ] ], deep: 0.82 },
			stakes: [ { count: 13, from: 0, to: 0.106, rod: OSIER, thick: [ 0.0024, 0.002 ] }, { count: 33, from: 0.094, to: 0.291, rod: OSIER, thick: [ 0.0025, 0.0018 ] } ],
			weaves: [
				{ on: 0, from: 0.013, to: 0.106, as: 'plain', rod: OSIER, thick: [ 0.0019, 0.0011 ], long: [ 0.7, 1.1 ], close: 0.84 },
				{ on: 1, from: 0.1025, to: 0.125, as: 'waled', rod: OSIER, thick: [ 0.0021, 0.0014 ], long: [ 0.8, 1.2 ], close: 0.96 },
				{ on: 1, from: 0.125, to: 0.27, as: 'plain', rod: OSIER, thick: [ 0.0023, 0.0012 ], long: [ 0.8, 1.3 ], close: 0.8 },
				{ on: 1, from: 0.2665, to: 0.2885, as: 'waled', rod: OSIER, thick: [ 0.0021, 0.0014 ], long: [ 0.8, 1.2 ], close: 0.96 },
			],
			border: { high: 2.4, past: 2 }, loose: 0.16,
		} },
		// (its ends are pushed down beside the stakes, inside the wall)
		bow: { by: 'twisting', of: { rod: OSIER, core: 0.0058, rods: 10, thick: [ 0.0026, 0.002 ], turns: 5, spread: 0.94, from: 0.14, to: 0.86 }, line: [ [ - 0.128, 0.06, 0 ], [ - 0.1435, 0.13, 0 ], [ - 0.153, 0.19, 0 ], [ - 0.15, 0.27, 0 ], [ - 0.112, 0.345, 0 ], [ 0, 0.38, 0 ], [ 0.112, 0.345, 0 ], [ 0.15, 0.27, 0 ], [ 0.153, 0.19, 0 ], [ 0.1435, 0.13, 0 ], [ 0.128, 0.06, 0 ] ] },
	},
	grips: { bow: { from: [ - 0.045, 0.377, 0 ], to: [ 0.045, 0.377, 0 ], palm: [ 0, - 1, 0 ], worn: 0.4 } },
	holds: { of: 'earth', room: 0.0095 },
};
