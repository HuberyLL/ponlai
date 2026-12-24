// Soil: loose and dark under the trees, paler and firmer in the open, and trodden pale where people walk, with what is
// loose kicked to both sides.
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../render/data.ts';
import { MOSSY_LEDGES } from './Ledges.ts';

/** Low rock that comes through the path: thin crumbling beds, trodden smooth and dusted with the path's earth. */
export const PATH_ROCK: GroundNumbers = {
	name: 'path-rock',
	body: { kind: 'stone', half: [ 2.1, 0.8, 1.55 ], differ: 0.08, faces: 26, uneven: 0.2, round: 0.5, at: [ - 0.35, - 0.36, - 5.5 ] },
	box: [ - 2.5, 1.8, - 0.25, 0.8, - 7.1, - 3.8 ],
	rock: {
		mass: {
			dip: 0.27, toward: 1.75, joints: [ 0.5, 2 ], warp: [ [ 1.6, 0.09, 0.07 ], [ 0.5, 0.03, 0.025 ] ],
			cuts: [
				{ size: [ 0, 0, 0.1 ], uneven: 0.95, joined: 0.25, turn: 0, lean: 0, ends: true, proud: 0, loose: 0.015, wander: [ 0.06, 0.8 ], open: [ 0.012, 0 ] },
				{ size: [ 0.42, 0.3, 0 ], uneven: 0.95, joined: 0, turn: 0.4, lean: 0.1, ragged: true, ends: true, proud: 0.02, loose: 0.03, wander: [ 0.04, 0.5 ], open: [ 0, 0.01 ], pressed: true },
				{ size: [ 0.15, 0.11, 0.035 ], uneven: 0.95, joined: 0.2, turn: 0.5, lean: 0.2, ragged: true, ends: true, proud: 0.035, loose: 0.01, wander: [ 0.015, 0.4 ], open: [ 0.001, 0.004 ], pressed: true },
			],
			trim: 0.08,
		},
		wear: { fresh: 0.008, worn: 0.05, share: 0.6, length: 0.5 },
		relief: {
			sheets: [ { length: 0.7, piece: 0.17, high: 0.009, share: 0.4, worn: 0.7, lean: 0.12, ragged: 0.6 }, { length: 0.25, piece: 0.05, high: 0.003, share: 0.4, worn: 0.6, lean: 0.16 } ],
			dishes: [ { size: 0.35, deep: - 0.012, worn: 0.8 } ], grain: { length: 0.2, high: 0.007, fall: 0.85, least: 0.004 },
		},
	},
	skin: {
		beds: [ [ 0.41, 0.385, 0.32 ], [ 0.33, 0.31, 0.255 ], [ 0.47, 0.445, 0.375 ], [ 0.37, 0.325, 0.245 ] ],
		band: 0.16, differ: 0.16, drift: [ 0.6, 0.16 ], mottle: [ [ 0.12, 0.12 ], [ 0.04, 0.14 ], [ 0.012, 0.14 ] ],
		iron: { colour: [ 0.4, 0.26, 0.13 ], share: 0.24, length: 0.4 },
		grime: { colour: [ 0.06, 0.046, 0.03 ], most: 0.95 }, edge: 0.2, top: 0,
		coats: [
			// the path's dust in every hollow, and the grey weather leaves where no foot goes
			{ colour: [ [ 0.46, 0.375, 0.255 ], [ 0.41, 0.33, 0.22 ] ], share: 0.42, cover: 0.85, length: 0.14, gather: [ 0.8, 0.5 ], hollow: 0.7, up: 1, roughness: 0.92 },
			{ colour: [ [ 0.25, 0.225, 0.165 ], [ 0.15, 0.135, 0.1 ] ], share: 0.3, cover: 0.6, length: 0.06, streak: 2, gather: [ 0.7, 0.7 ], up: - 0.4, roughness: 0.88 },
		],
		roughness: [ 0.86, 0.4 ],
	},
	grain: MOSSY_LEDGES.grain,
};

export const PATH_STONE: GroundNumbers = {
	name: 'path-stone',
	body: { kind: 'stone', half: [ 0.05, 0.028, 0.038 ], differ: 0.3, faces: 11, uneven: 0.32, round: 0.35 },
	box: [ - 0.08, 0.08, - 0.05, 0.05, - 0.07, 0.07 ],
	rock: { mass: { dip: 0, toward: 0, joints: [ 0, 1.57 ], warp: [], cuts: [], trim: 0 }, wear: { fresh: 0.001, worn: 0.004, share: 0.5, length: 0.05 }, relief: { dishes: [ { size: 0.03, deep: 0.0015, worn: 0.5 } ], grain: { length: 0.04, high: 0.0022, fall: 0.9, least: 0.0015 } } },
	skin: {
		beds: [ [ 0.42, 0.36, 0.26 ], [ 0.33, 0.28, 0.2 ], [ 0.5, 0.45, 0.34 ], [ 0.24, 0.19, 0.13 ], [ 0.36, 0.26, 0.17 ] ],
		band: 0.2, differ: 0.25, drift: [ 0.06, 0.18 ], mottle: [ [ 0.012, 0.18 ], [ 0.004, 0.14 ] ], grime: { colour: [ 0.14, 0.11, 0.07 ], most: 0.6 }, edge: 0.15, top: 0,
		coats: [ { colour: [ [ 0.3, 0.24, 0.16 ], [ 0.36, 0.3, 0.2 ] ], share: 0.4, cover: 0.6, length: 0.03, hollow: 0.4, roughness: 0.9 } ], roughness: [ 0.85, 0.4 ],
	},
	grain: MOSSY_LEDGES.grain,
};

const SOIL: Pick<SurfaceNumbers, 'thick' | 'apron' | 'tread' | 'skin' | 'grain'> = {
	thick: 0.045, apron: [ 0.45, 0.35 ], tread: [ 0.05, 0.05 ],
	skin: {
		beds: [ [ 0.33, 0.255, 0.165 ], [ 0.28, 0.215, 0.135 ], [ 0.37, 0.29, 0.19 ] ], band: 0.3, differ: 0, drift: [ 0.6, 0.3 ], mottle: [ [ 0.2, 0.2 ], [ 0.06, 0.18 ], [ 0.018, 0.14 ] ],
		grime: { colour: [ 0.1, 0.075, 0.046 ], most: 0.8 }, edge: 0.1, top: 0,
		coats: [
			// darker earth where it stays damp or loose, and crumbs of leaf and bark in every dent
			{ colour: [ [ 0.23, 0.175, 0.11 ], [ 0.14, 0.106, 0.067 ] ], share: 0.46, cover: 0.7, length: 0.12, gather: [ 0.7, 0.6 ], hollow: 0.7, roughness: 0.92 },
			{ colour: [ [ 0.17, 0.11, 0.055 ], [ 0.09, 0.062, 0.035 ] ], share: 0.3, cover: 0.8, length: 0.013, gather: [ 0.35, 0.8 ], hollow: 0.5, roughness: 0.9 },
		],
		bare: { colour: [ 0.36, 0.295, 0.2 ], most: 0.6 },
		moss: { share: 0.62, length: 0.8, up: 0, hollow: 0.4, shun: 1.6, under: [ 0.12, 0.09, 0.055 ] },
		roughness: [ 0.93, 0.5 ],
	},
	grain: {
		side: 0.24, texels: 1024, rough: { length: 0.03, high: 0.0012, fall: 0.75 },
		grains: [ { size: 0.0016, high: 0.00016, differ: 0.08, share: 0.6 }, { size: 0.006, high: 0.0011, differ: 0.4, share: 0.12 } ], pits: [], shade: 0.4, stain: 0.2,
	},
};

export const SOILS: readonly SurfaceNumbers[] = [
	{ name: 'trodden-soil', lies: { walked: [ 0.15, 0.6 ] }, ...SOIL, relief: { dishes: [ { size: 0.2, deep: 0.009, worn: 0.9 }, { size: 0.07, deep: 0.003, worn: 0.7 } ], grain: { length: 0.25, high: 0.014, fall: 0.85, least: 0.01 } } },
	{
		name: 'wood-soil', lies: { wood: [ 0.2, 0.75 ] }, ...SOIL,
		skin: {
			...SOIL.skin, beds: [ [ 0.13, 0.092, 0.056 ], [ 0.1, 0.072, 0.045 ], [ 0.17, 0.122, 0.074 ] ],
			moss: { ...SOIL.skin.moss!, share: 0.7, under: [ 0.075, 0.055, 0.034 ] },
		},
		relief: { dishes: [ { size: 0.45, deep: 0.02, worn: 0.5 }, { size: 0.13, deep: 0.008, worn: 0.5 }, { size: 0.045, deep: 0.004, worn: 0.4 } ], grain: { length: 0.9, high: 0.035, fall: 0.85, least: 0.008 } },
	},
	{ name: 'soil', lies: {}, ...SOIL, relief: { dishes: [ { size: 0.3, deep: 0.012, worn: 0.8 }, { size: 0.09, deep: 0.005, worn: 0.6 } ], grain: { length: 0.6, high: 0.024, fall: 0.85, least: 0.008 } } },
];

export const SOIL_STONES: readonly StoneSet[] = [
	// what falls from a wall inland, then what lies about, and what feet have pressed in and left: crumbs, and here and there
	// a stone worn flush
	{ kind: 'path-stone', lies: { foot: [ 0.12, 0.7 ], over: [ 1.2, 2.2 ] }, grown: [ 0.3, 0.14, 0.05 ], each: 12, size: [ 0.55, 0.02 ], cover: 0.16, more: 4.7, gather: [ 0.9, 0.5 ], sunk: [ 0.25, 0.65 ], heaped: 0.7, trod: 0.2 },
	{ kind: 'path-stone', on: [ 'wood-soil', 'soil' ], grown: [ 0.14, 0.05, 0.02 ], each: 12, size: [ 0.3, 0.008 ], cover: 0.02, more: 5, gather: [ 0.8, 0.85 ], sunk: [ 0.3, 0.7 ], heaped: 0.4 },
	{ kind: 'path-stone', on: [ 'trodden-soil', 'soil' ], grown: [ 0.14, 0.05, 0.02 ], each: 12, size: [ 0.16, 0.008 ], cover: 0.012, more: 4.9, gather: [ 0.5, 0.8 ], sunk: [ 0.55, 0.85 ], heaped: 0, trod: 0.8 },
];
