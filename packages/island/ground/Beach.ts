// The beach: coral sand from the dry top down into the water, with broken reef half buried in it.
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../render/data.ts';

export const REEF_RUBBLE: GroundNumbers = {
	name: 'reef-rubble',
	body: { kind: 'stone', half: [ 0.2, 0.1, 0.15 ], differ: 0.25, faces: 11, uneven: 0.34, round: 0.3 },
	box: [ - 0.3, 0.3, - 0.18, 0.18, - 0.25, 0.25 ],
	rock: {
		mass: {
			dip: 0.2, toward: 1, joints: [ 0.3, 1.8 ], warp: [ [ 0.35, 0.03, 0.02 ] ],
			cuts: [ { size: [ 0.16, 0.12, 0.07 ], uneven: 0.95, joined: 0.3, turn: 0.5, lean: 0.2, ragged: true, ends: true, proud: 0, loose: 0.02, wander: [ 0.02, 0.2 ], open: [ 0.004, 0.004 ] } ],
			trim: 0,
		},
		wear: { fresh: 0.003, worn: 0.012, share: 0.55, length: 0.2 },
		relief: { layers: { size: 0.018, depth: 0.004, length: 0.3 }, dishes: [ { size: 0.07, deep: 0.0035, worn: 0.6 }, { size: 0.025, deep: 0.00125, worn: 0.5 } ], pits: [ { every: 0.016, radius: [ 0.0015, 0.007 ], deep: 0.8, share: 0.5, crowd: 0.15 } ], grain: { length: 0.06, high: 0.004, fall: 0.8, least: 0.002 } },
	},
	skin: {
		beds: [ [ 0.4, 0.37, 0.3 ], [ 0.32, 0.3, 0.25 ], [ 0.47, 0.43, 0.35 ], [ 0.27, 0.24, 0.19 ] ],
		band: 0.3, differ: 0.2, drift: [ 0.2, 0.22 ], mottle: [ [ 0.03, 0.2 ], [ 0.01, 0.18 ], [ 0.004, 0.14 ] ],
		grime: { colour: [ 0.035, 0.032, 0.026 ], most: 0.9 }, edge: 0.35, top: 0.2,
		coats: [
			// black lichen on the sides and in the holes, sand and salt on top
			{ colour: [ [ 0.09, 0.085, 0.075 ], [ 0.03, 0.03, 0.027 ] ], share: 0.5, cover: 0.85, length: 0.05, up: - 0.7, hollow: 0.8, roughness: 0.8 },
			{ colour: [ [ 0.5, 0.47, 0.4 ], [ 0.58, 0.55, 0.47 ] ], share: 0.3, cover: 0.6, length: 0.04, up: 0.6, hollow: - 0.2, roughness: 0.9 },
		],
		roughness: [ 0.85, 0.4 ],
	},
	grain: {
		side: 0.24, texels: 1024, rough: { length: 0.015, high: 0.0009, fall: 0.8 },
		grains: [ { size: 0.0016, high: 0.0002, differ: 0.2, share: 0.7 } ], pits: [ { every: 0.007, radius: [ 0.0005, 0.0026 ], deep: 0.8, share: 0.5 } ], shade: 0.5, stain: 0.14,
	},
};

/** What is left of an old reef that the sand has covered: one low hump of worn lumps, parted by its cracks. */
export const REEF_HEAP: GroundNumbers = {
	name: 'reef-heap',
	body: { kind: 'stone', half: [ 1.2, 0.42, 0.85 ], differ: 0.1, faces: 22, uneven: 0.34, round: 0.35, at: [ 0, 0.19, - 2.4 ] },
	box: [ - 1.6, 1.6, - 0.1, 1.0, - 3.5, - 1.3 ],
	rock: {
		mass: {
			dip: 0.22, toward: 1.3, joints: [ 0.3, 1.8 ], warp: [ [ 0.75, 0.1, 0.12 ], [ 0.28, 0.045, 0.045 ] ],
			cuts: [
				{ size: [ 0, 0, 0.18 ], uneven: 0.95, joined: 0.15, turn: 0, lean: 0, ends: true, proud: 0.02, loose: 0.03, wander: [ 0.12, 0.5 ], open: [ 0.035, 0 ] },
				{ size: [ 0.5, 0.38, 0 ], uneven: 0.95, joined: 0, turn: 0.5, lean: 0.3, ragged: true, ends: true, proud: 0.03, loose: 0.07, wander: [ 0.05, 0.45 ], open: [ 0, 0.055 ], pressed: true },
				{ size: [ 0.16, 0.12, 0.05 ], uneven: 0.95, joined: 0.3, turn: 0.5, lean: 0.35, ragged: true, ends: true, proud: 0.05, loose: 0.015, wander: [ 0.025, 0.25 ], open: [ 0.002, 0.006 ], pressed: true },
			],
			trim: 0.12,
		},
		wear: { fresh: 0.005, worn: 0.035, share: 0.65, length: 0.3 },
		relief: {
			layers: { size: 0.03, depth: 0.004, length: 0.3 },
			sheets: [ { length: 0.3, piece: 0.06, high: 0.006, share: 0.45, worn: 0.8 } ],
			dishes: [ { size: 0.18, deep: 0.01, worn: 0.8 }, { size: 0.065, deep: 0.004, worn: 0.6 }, { size: 0.022, deep: 0.0016, worn: 0.5 } ],
			pits: [ { every: 0.03, radius: [ 0.002, 0.008 ], deep: 0.8, share: 0.2, crowd: 0.2 } ], grain: { length: 0.12, high: 0.008, fall: 0.85, least: 0.0025 },
		},
	},
	skin: {
		beds: [ [ 0.6, 0.58, 0.5 ], [ 0.54, 0.52, 0.44 ], [ 0.65, 0.63, 0.55 ], [ 0.5, 0.47, 0.39 ] ],
		band: 0.3, differ: 0.12, drift: [ 0.4, 0.2 ], mottle: [ [ 0.05, 0.2 ], [ 0.016, 0.18 ], [ 0.005, 0.14 ] ],
		grime: { colour: [ 0.03, 0.03, 0.025 ], most: 0.94 }, edge: 0.25, top: 0.2,
		coats: [
			// black lichen under the brows and in the holes, salt and sand where the sun lies
			{ colour: [ [ 0.075, 0.075, 0.066 ], [ 0.026, 0.027, 0.024 ] ], share: 0.5, cover: 0.93, length: 0.07, gather: [ 0.3, 0.4 ], up: - 2.6, hollow: 1, roughness: 0.8 },
			{ colour: [ [ 0.55, 0.54, 0.48 ], [ 0.64, 0.63, 0.56 ] ], share: 0.62, cover: 0.8, length: 0.09, up: 1.2, hollow: - 0.4, roughness: 0.9 },
		],
		roughness: [ 0.85, 0.4 ],
	},
	grain: REEF_RUBBLE.grain,
};

/** Bits of shell and coral, the size of a nail to that of a thumb. */
export const SHELL_BIT: GroundNumbers = {
	name: 'shell-bit',
	body: { kind: 'stone', half: [ 0.012, 0.0038, 0.008 ], differ: 0.45, faces: 9, uneven: 0.45, round: 0.7 },
	box: [ - 0.02, 0.02, - 0.008, 0.008, - 0.014, 0.014 ],
	rock: { mass: { dip: 0, toward: 0, joints: [ 0, 1.57 ], warp: [], cuts: [], trim: 0 }, wear: { fresh: 0.0006, worn: 0.001, share: 0.6, length: 0.02 }, relief: { grain: { length: 0.01, high: 0.0007, fall: 0.8, least: 0.0008 } } },
	skin: {
		beds: [ [ 0.62, 0.57, 0.48 ], [ 0.5, 0.42, 0.32 ], [ 0.68, 0.64, 0.57 ], [ 0.3, 0.24, 0.18 ], [ 0.55, 0.45, 0.38 ], [ 0.16, 0.12, 0.08 ] ],
		band: 0.05, differ: 0.2, drift: [ 0.02, 0.15 ], mottle: [ [ 0.004, 0.15 ] ], grime: { colour: [ 0.2, 0.17, 0.12 ], most: 0.4 }, edge: 0.1, top: 0, coats: [], roughness: [ 0.6, 0.3 ],
	},
	grain: { side: 0.04, texels: 256, rough: { length: 0.004, high: 0.0001, fall: 0.8 }, grains: [], pits: [], shade: 0.3, stain: 0.1 },
};

const SAND: Pick<SurfaceNumbers, 'thick' | 'apron' | 'tread' | 'skin' | 'grain'> = {
	thick: 0.05, apron: [ 0.6, 0.4 ], tread: [ 0.03, 0 ],
	skin: {
		beds: [ [ 0.62, 0.55, 0.43 ], [ 0.6, 0.53, 0.42 ] ], band: 0.4, differ: 0, drift: [ 1.1, 0.05 ], mottle: [ [ 0.09, 0.025 ], [ 0.02, 0.03 ] ],
		grime: { colour: [ 0.38, 0.32, 0.23 ], most: 0.5 }, edge: 0.05, top: 0, coats: [ { colour: [ [ 0.5, 0.43, 0.32 ], [ 0.42, 0.36, 0.26 ] ], share: 0.12, cover: 0.4, length: 0.5, hollow: 0.5, roughness: 0.9 } ],
		soaks: 0.46, roughness: [ 0.92, 0.3 ],
	},
	grain: {
		side: 0.2, texels: 1024, rough: { length: 0.022, high: 0.001, fall: 0.85 },
		grains: [ { size: 0.0011, high: 0.0003, differ: 0.3, share: 0.95 }, { size: 0.0034, high: 0.0008, differ: 0.55, share: 0.13 } ], pits: [], shade: 0.22, stain: 0.08,
	},
};

/** Under water the waves draw it into ripples, where they still reach they leave it firm and even, and above that wind
 * leaves broad, soft rises, and feet their dents. */
export const SANDS: readonly SurfaceNumbers[] = [
	{ name: 'sea-bed', lies: { over: [ - 0.1, - 0.3 ] }, ...SAND, relief: { ripples: { length: 0.1, high: 0.014, way: 1.35, wander: 0.55, patch: 1.7 }, grain: { length: 1.3, high: 0.022, fall: 1.2, least: 0.02 } } },
	{ name: 'wet-sand', lies: { over: [ 0.26, 0.12 ] }, ...SAND, relief: { grain: { length: 1.6, high: 0.02, fall: 1.35, least: 0.03 } } },
	{ name: 'dry-sand', lies: { over: [ 1.15, 0.6 ] }, ...SAND, relief: { dishes: [ { size: 0.42, deep: 0.013, worn: 0.6 }, { size: 0.19, deep: 0.005, worn: 4 }, { size: 0.08, deep: 0.0016, worn: 2 } ], grain: { length: 1.9, high: 0.06, fall: 1.1, least: 0.02 } } },
];

export const SHORE_STONES: readonly StoneSet[] = [
	{ kind: 'reef-rubble', lies: { foot: [ 0.15, 0.6 ], over: [ 2.2, 1.2 ] }, grown: [ 0.3, 0.12, 0.05 ], each: 9, size: [ 0.36, 0.02 ], cover: 0.09, more: 5, gather: [ 0.7, 0.6 ], sunk: [ 0.4, 0.75 ], heaped: 0.4 },
	{ kind: 'shell-bit', lies: { drift: [ 0.1, 0.8 ] }, grown: [ 0.024 ], each: 14, size: [ 0.05, 0.006 ], cover: 0.02, more: 6, gather: [ 0.7, 0.4 ], sunk: [ 0.3, 0.7 ], heaped: 0.2 },
	{ kind: 'shell-bit', on: [ 'sea-bed', 'wet-sand', 'dry-sand' ], grown: [ 0.024 ], each: 14, size: [ 0.03, 0.006 ], cover: 0.0022, more: 5.6, gather: [ 0.8, 0.7 ], sunk: [ 0.35, 0.75 ], heaped: 0 },
];
