// The stacks in the sea: great plumb faces that meet in an edge, slabs split off them along slanting partings, soil and
// trees on what ledges those leave, the waves' notch round the foot and the fallen blocks before it.
import type { FloorNumbers, GroundNumbers } from '../../render/data.ts';

const SKIN: GroundNumbers[ 'skin' ] = {
	beds: [ [ 0.21, 0.185, 0.145 ], [ 0.165, 0.152, 0.125 ], [ 0.245, 0.215, 0.165 ], [ 0.23, 0.17, 0.105 ] ],
	band: 9, differ: 0.24, drift: [ 9, 0.22 ], mottle: [ [ 2.2, 0.14 ], [ 0.7, 0.16 ], [ 0.22, 0.16 ] ],
	iron: { colour: [ 0.36, 0.22, 0.1 ], share: 0.36, length: 6 },
	grime: { colour: [ 0.06, 0.056, 0.042 ], most: 0.85 }, edge: 0.2, top: 0.05,
	coats: [
		// what the rain leaves on the faces; algae where it stays damp; pale rock newly bared; the dark band the waves keep wet
		{ colour: [ [ 0.17, 0.15, 0.115 ], [ 0.085, 0.078, 0.062 ] ], share: 0.46, cover: 0.85, length: 0.5, streak: 10, gather: [ 10, 0.6 ], up: - 0.3, hollow: 0.6, roughness: 0.8 },
		{ colour: [ [ 0.38, 0.35, 0.12 ], [ 0.27, 0.28, 0.08 ] ], share: 0.4, cover: 0.72, length: 0.9, streak: 1.7, gather: [ 7, 0.7 ], hollow: 0.1, up: 0.8, roughness: 0.9 },
		{ colour: [ [ 0.41, 0.29, 0.145 ], [ 0.4, 0.34, 0.24 ] ], share: 0.4, cover: 0.65, length: 0.7, streak: 3, gather: [ 8, 0.7 ], hollow: - 0.15, roughness: 0.85 },
		{ colour: [ [ 0.06, 0.056, 0.036 ], [ 0.03, 0.031, 0.021 ] ], share: 0.8, cover: 0.9, length: 1.2, to: [ 1.4, 3.4 ], roughness: 0.5 },
	],
	water: [ 0.6, 2 ], moss: { share: 0.42, length: 7, up: 1.7, hollow: 0.6, under: [ 0.07, 0.066, 0.034 ] }, roughness: [ 0.84, 0.35 ],
};

const GRAIN: GroundNumbers[ 'grain' ] = {
	side: 2.4, texels: 1024, rough: { length: 0.3, high: 0.02, fall: 0.8 },
	grains: [ { size: 0.015, high: 0.002, differ: 0.2, share: 0.6 }, { size: 0.06, high: 0.005, differ: 0.15, share: 0.4 } ], pits: [ { every: 0.1, radius: [ 0.006, 0.03 ], deep: 0.6, share: 0.3 } ], shade: 0.25, stain: 0.08,
};

export const SEA_STACK: GroundNumbers = {
	name: 'sea-stack',
	body: { kind: 'stack', height: 92, half: [ 25, 21 ], faces: 6, uneven: 0.2, lean: 0.22, round: 1.6, brow: 9, roll: [ [ 34, 9 ], [ 12, 4 ] ], face: [ [ 30, 5 ], [ 11, 1.7 ] ], notch: [ 2.4, 1.4, 2.8 ] },
	box: [ - 34, 34, - 3, 108, - 31, 31 ],
	rock: {
		mass: {
			dip: 0.8, toward: 0.9, joints: [ 0.3, 1.95 ], plumb: true, warp: [ [ 42, 3.4, 2.8 ], [ 13, 0.5, 0.45 ], [ 4, 0.09, 0.09 ] ],
			// great columns, some of them gone from top to foot: the gullies; then lesser ones, that notch the edges
			cuts: [
				{ size: [ 9, 7, 38 ], uneven: 0.95, joined: 0.25, turn: 0, lean: 0.05, ragged: true, ends: true, proud: 0, loose: 3.2, wander: [ 2.4, 26 ], open: [ 0, 0.9 ] },
				{ size: [ 2.6, 2.2, 7 ], uneven: 0.95, joined: 0.3, turn: 0.12, lean: 0.06, ragged: true, ends: true, proud: 1.2, loose: 1, wander: [ 1.2, 8 ], open: [ 0.03, 0.07 ], pressed: true },
			],
			trim: 4.2,
		},
		// (like shingles: each comes out of the face at its top and hangs over the next at its foot)
		slabs: [
			{ length: 30, piece: 9, high: 0.9, share: 0, tall: 2, slant: 0.35, ragged: 0.2, lean: 0.1 },
			{ length: 14, piece: 2.2, high: 0.35, share: 0, tall: 4.5, slant: - 0.2, ragged: 0.25, lean: 0.22 },
		],
		wear: { fresh: 0.04, worn: 0.14, share: 0.25, length: 8 },
		relief: {
			sheets: [
				{ length: 5, piece: 1.1, high: 0.1, share: 0.25, worn: 1, tall: 1.9, slant: 0.25, ragged: 0.35, lean: 0.12 },
				{ length: 2, piece: 0.42, high: 0.04, share: 0.3, worn: 0.8, tall: 1.5, slant: - 0.2, ragged: 0.45, lean: 0.12 },
			],
			flutes: { width: 0.55, run: 6, deep: 0.05, length: 9 }, grain: { length: 2.6, high: 0.05, fall: 0.9, least: 0.04 },
		},
	},
	skin: SKIN, grain: GRAIN,
};

/** A low one with a wooded top, off the shore of a great one. */
export const SEA_ISLET: GroundNumbers = {
	...SEA_STACK, name: 'sea-islet',
	body: { kind: 'stack', height: 17, half: [ 13, 9 ], faces: 5, uneven: 0.35, lean: 0.62, round: 1, brow: 5, roll: [ [ 20, 4 ], [ 8, 2 ] ], face: [ [ 18, 2.4 ], [ 7, 1 ] ], notch: [ 1.2, 0.7, 1.6 ] },
	box: [ - 20, 20, - 3, 24, - 16, 16 ],
	rock: { ...SEA_STACK.rock, mass: { ...SEA_STACK.rock.mass, cuts: [ { ...SEA_STACK.rock.mass.cuts[ 0 ], size: [ 5.5, 4.5, 8 ], loose: 0.5, wander: [ 1.3, 13 ], open: [ 0, 0.3 ] }, { ...SEA_STACK.rock.mass.cuts[ 1 ], size: [ 1.7, 1.4, 2.4 ], proud: 0.6, loose: 0.35, wander: [ 0.35, 5 ] } ], trim: 1.8 } },
	skin: { ...SKIN, moss: { ...SKIN.moss!, share: 0.5 } },
};

/** A block fallen from one. */
export const CLIFF_BLOCK: GroundNumbers = {
	name: 'cliff-block',
	body: { kind: 'stone', half: [ 1.4, 0.52, 1 ], differ: 0.35, faces: 7, uneven: 0.5, round: 0.08 },
	box: [ - 1.9, 1.9, - 0.9, 0.9, - 1.5, 1.5 ],
	rock: {
		mass: {
			dip: 0.3, toward: 1, joints: [ 0.3, 1.8 ], warp: [ [ 2, 0.15, 0.1 ] ],
			cuts: [ { size: [ 0.8, 0.65, 0.45 ], uneven: 0.95, joined: 0.3, turn: 0.4, lean: 0.25, ragged: true, ends: true, proud: 0, loose: 0.12, wander: [ 0.12, 1.2 ], open: [ 0.01, 0.015 ] } ],
			trim: 0,
		},
		wear: { fresh: 0.02, worn: 0.08, share: 0.5, length: 1 },
		relief: { sheets: [ { length: 0.9, piece: 0.16, high: 0.014, share: 0.4, worn: 0.6 } ], dishes: [ { size: 0.5, deep: 0.03, worn: 0.5 }, { size: 0.15, deep: 0.01, worn: 0.5 } ], grain: { length: 0.6, high: 0.03, fall: 0.9, least: 0.01 } },
	},
	skin: { ...SKIN, beds: [ [ 0.21, 0.155, 0.1 ], [ 0.17, 0.135, 0.095 ], [ 0.27, 0.2, 0.13 ], [ 0.2, 0.12, 0.07 ] ], band: 3, drift: [ 1.6, 0.24 ], mottle: [ [ 0.5, 0.16 ], [ 0.16, 0.18 ], [ 0.05, 0.14 ] ], coats: SKIN.coats.slice( 0, 1 ).map( ( c ) => ( { ...c, length: c.length * 0.3, gather: undefined, streak: 2 } ) ), water: undefined, moss: undefined },
	grain: GRAIN,
};

/** The shore of fallen blocks round a stack's foot. */
export const STACK_FOOT: FloorNumbers = {
	name: 'stack-foot',
	box: [ - 46, 46, - 12, 40 ], step: 0.2,
	level: - 1.1, slope: [ 0, - 0.01 ], roll: [ [ 17, 1.5 ], [ 6, 0.7 ], [ 2.2, 0.2 ] ],
	apron: [ 0.4, 0.4 ], rock: 'sea-stack', foot: [ 2.2, 7 ],
	stones: [ { kind: 'cliff-block', grown: [ 3.4, 1.5, 0.6 ], each: 10, size: [ 6.5, 0.4 ], cover: 0.62, more: 3.8, gather: [ 11, 0.45 ], sunk: [ 0.2, 0.5 ], heaped: 0.9 } ],
	relief: { dishes: [ { size: 1.4, deep: 0.14, worn: 0.5 }, { size: 0.5, deep: 0.05, worn: 0.5 } ], grain: { length: 2.4, high: 0.16, fall: 0.8, least: 0.3 } },
	skin: { ...SKIN, beds: [ [ 0.24, 0.195, 0.135 ], [ 0.19, 0.16, 0.115 ] ], band: 2, coats: [ { colour: [ [ 0.09, 0.083, 0.055 ], [ 0.045, 0.045, 0.03 ] ], share: 0.7, cover: 0.85, length: 1.2, to: [ 0.5, 1.6 ], roughness: 0.5 } ], water: [ 0.4, 1.2 ], moss: undefined },
	grain: GRAIN,
};
