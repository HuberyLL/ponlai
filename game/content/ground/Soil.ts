// Soil: loose and dark under the trees, paler and firmer in the open, and trodden pale where people walk, with what is
// loose kicked to both sides. A yard's hard gravel lies only where a scene asks for it.
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../../packages/render/ground.ts';
import { LIMESTONE } from './Limestone.ts';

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
	grain: LIMESTONE.grain,
};

/** A stone that lies in the wood: stained by the soil, greened where it stays damp. */
export const WOOD_STONE: GroundNumbers = {
	...PATH_STONE, name: 'wood-stone',
	skin: {
		...PATH_STONE.skin, beds: [ [ 0.23, 0.2, 0.15 ], [ 0.17, 0.145, 0.105 ], [ 0.3, 0.265, 0.2 ], [ 0.13, 0.105, 0.072 ] ],
		coats: [
			{ colour: [ [ 0.15, 0.11, 0.072 ], [ 0.21, 0.158, 0.105 ] ], share: 0.5, cover: 0.8, length: 0.03, hollow: 0.6, roughness: 0.92 },
			{ colour: [ [ 0.1, 0.11, 0.045 ], [ 0.07, 0.082, 0.03 ] ], share: 0.3, cover: 0.5, length: 0.035, up: 0.6, gather: [ 0.2, 0.7 ], roughness: 0.9 },
		],
	},
};

/** A crumb of loose soil. */
export const SOIL_CRUMB: GroundNumbers = {
	name: 'soil-crumb',
	body: { kind: 'stone', half: [ 0.05, 0.036, 0.042 ], differ: 0.3, faces: 9, uneven: 0.4, round: 0.25 },
	box: PATH_STONE.box,
	rock: { mass: PATH_STONE.rock.mass, wear: { fresh: 0.001, worn: 0.004, share: 0.5, length: 0.05 }, relief: { dishes: [ { size: 0.024, deep: 0.004, worn: 0.8 } ], grain: { length: 0.03, high: 0.006, fall: 0.75, least: 0.0015 } } },
	skin: {
		beds: [ [ 0.17, 0.124, 0.08 ], [ 0.13, 0.094, 0.06 ], [ 0.21, 0.156, 0.104 ], [ 0.1, 0.071, 0.045 ] ],
		band: 0.2, differ: 0.2, drift: [ 0.06, 0.2 ], mottle: [ [ 0.012, 0.2 ], [ 0.004, 0.2 ] ], grime: { colour: [ 0.07, 0.05, 0.032 ], most: 0.8 }, edge: 0.05, top: 0, coats: [], roughness: [ 0.95, 0.5 ],
	},
	grain: { side: 0.12, texels: 512, rough: { length: 0.012, high: 0.0014, fall: 0.7 }, grains: [ { size: 0.0016, high: 0.0005, differ: 0.2, share: 0.8 } ], pits: [], shade: 0.5, stain: 0.2 },
};

/** The grey stones of hard ground. */
export const GRAVEL_STONE: GroundNumbers = {
	...PATH_STONE, name: 'gravel-stone',
	skin: { ...PATH_STONE.skin, beds: [ [ 0.27, 0.26, 0.235 ], [ 0.2, 0.192, 0.172 ], [ 0.34, 0.33, 0.3 ], [ 0.15, 0.142, 0.125 ], [ 0.27, 0.22, 0.165 ] ], coats: [ { ...PATH_STONE.skin.coats[ 0 ], colour: [ [ 0.2, 0.17, 0.13 ], [ 0.24, 0.21, 0.165 ] ] } ] },
};

const SOIL: Pick<SurfaceNumbers, 'thick' | 'apron' | 'tread' | 'skin' | 'grain'> = {
	thick: 0.045, apron: [ 0.45, 0.35 ], tread: [ 0.05, 0.05 ],
	skin: {
		beds: [ [ 0.33, 0.255, 0.165 ], [ 0.28, 0.215, 0.135 ], [ 0.37, 0.29, 0.19 ] ], band: 0.3, differ: 0, drift: [ 1.9, 0.26 ], mottle: [ [ 0.6, 0.12 ], [ 0.17, 0.14 ], [ 0.06, 0.16 ], [ 0.018, 0.14 ] ],
		grime: { colour: [ 0.1, 0.075, 0.046 ], most: 0.8 }, edge: 0.1, top: 0,
		coats: [
			// darker earth where it stays damp or loose, and crumbs of leaf and bark in every dent
			{ colour: [ [ 0.23, 0.175, 0.11 ], [ 0.14, 0.106, 0.067 ] ], share: 0.42, cover: 0.7, length: 0.16, gather: [ 2.1, 0.8 ], hollow: 0.8, roughness: 0.92 },
			{ colour: [ [ 0.17, 0.11, 0.055 ], [ 0.09, 0.062, 0.035 ] ], share: 0.3, cover: 0.8, length: 0.013, gather: [ 0.35, 0.8 ], hollow: 0.5, roughness: 0.9 },
		],
		bare: { colour: [ 0.36, 0.295, 0.2 ], most: 0.6 },
		moss: { share: 0.62, length: 0.8, up: 0, hollow: 0.4, shun: 1.6, under: [ 0.12, 0.09, 0.055 ] },
		roughness: [ 0.93, 0.5 ],
	},
	grain: {
		side: 0.24, texels: 1024, rough: { length: 0.035, high: 0.0026, fall: 0.72 },
		grains: [ { size: 0.0016, high: 0.0004, differ: 0.14, share: 0.7 }, { size: 0.0055, high: 0.0017, differ: 0.45, share: 0.24 } ], pits: [], shade: 0.5, stain: 0.2,
	},
};

export const SOILS: readonly SurfaceNumbers[] = [
	{
		// a yard's hard ground: fine grey gravel driven into the soil, and what the wind has left on it
		name: 'gravel', lies: null, thick: 0.03, apron: [ 0.2, 0.2 ], tread: [ 0.02, 0.02 ],
		swell: [ [ 2.6, 0.05 ] ], relief: { dishes: [ { size: 0.9, deep: 0.008, worn: 0.9 } ], grain: { length: 0.5, high: 0.01, fall: 0.9, least: 0.008 } },
		skin: {
			beds: [ [ 0.215, 0.205, 0.18 ], [ 0.18, 0.172, 0.152 ], [ 0.255, 0.245, 0.215 ] ], band: 0.3, differ: 0, drift: [ 2.4, 0.12 ], mottle: [ [ 0.25, 0.08 ], [ 0.07, 0.14 ], [ 0.02, 0.16 ] ],
			grime: { colour: [ 0.09, 0.078, 0.06 ], most: 0.5 }, edge: 0.1, top: 0,
			coats: [
				{ colour: [ [ 0.175, 0.15, 0.112 ], [ 0.13, 0.108, 0.076 ] ], share: 0.24, cover: 0.42, length: 0.9, gather: [ 3.6, 0.9 ], hollow: 0.4, roughness: 0.92 },
				{ colour: [ [ 0.15, 0.1, 0.055 ], [ 0.085, 0.06, 0.036 ] ], share: 0.22, cover: 0.8, length: 0.011, gather: [ 0.5, 0.8 ], hollow: 0.5, roughness: 0.9 },
			],
			moss: { share: 0.14, length: 0.9, up: 0, hollow: 0.5, shun: 1.6, under: [ 0.155, 0.138, 0.108 ] },
			roughness: [ 0.92, 0.45 ],
		},
		grain: {
			side: 0.3, texels: 1024, rough: { length: 0.04, high: 0.0014, fall: 0.8 },
			grains: [ { size: 0.0035, high: 0.0009, differ: 0.4, share: 0.9 }, { size: 0.0085, high: 0.0024, differ: 0.6, share: 0.5 }, { size: 0.017, high: 0.0042, differ: 0.5, share: 0.16 } ], pits: [], shade: 0.5, stain: 0.14,
		},
	},
	{ name: 'trodden-soil', lies: { walked: [ 0.15, 0.6 ] }, ...SOIL, swell: [ [ 2.3, 0.035 ] ], relief: { dishes: [ { size: 0.32, deep: 0.014, worn: 0.9 }, { size: 0.12, deep: 0.004, worn: 0.7 } ], grain: { length: 0.3, high: 0.016, fall: 0.85, least: 0.01 } } },
	{
		name: 'wood-soil', lies: { wood: [ 0.2, 0.75 ] }, ...SOIL,
		skin: {
			...SOIL.skin, beds: [ [ 0.228, 0.16, 0.1 ], [ 0.18, 0.126, 0.078 ], [ 0.28, 0.204, 0.134 ] ],
			coats: [
				// rotted leaf in the hollows, black where it is thick; and its crumbs everywhere
				{ colour: [ [ 0.12, 0.083, 0.05 ], [ 0.062, 0.044, 0.028 ] ], share: 0.42, cover: 0.85, length: 0.22, gather: [ 0.9, 0.6 ], hollow: 0.9, roughness: 0.92 },
				{ colour: [ [ 0.15, 0.09, 0.042 ], [ 0.075, 0.05, 0.028 ] ], share: 0.42, cover: 0.85, length: 0.011, gather: [ 0.3, 0.7 ], hollow: 0.5, roughness: 0.9 },
				{ colour: [ [ 0.33, 0.265, 0.19 ], [ 0.28, 0.22, 0.155 ] ], share: 0.22, cover: 0.7, length: 0.009, gather: [ 0.25, 0.7 ], hollow: - 0.4, roughness: 0.95 },
			],
			moss: { ...SOIL.skin.moss!, share: 0.7, under: [ 0.1, 0.073, 0.045 ] },
		},
		swell: [ [ 1.9, 0.09 ] ], relief: { dishes: [ { size: 0.5, deep: 0.028, worn: 0.5 }, { size: 0.16, deep: 0.012, worn: 0.5 } ], grain: { length: 0.6, high: 0.03, fall: 0.8, least: 0.006 } },
		grain: { ...SOIL.grain, rough: { length: 0.04, high: 0.005, fall: 0.7 }, grains: [ { size: 0.0024, high: 0.0009, differ: 0.2, share: 0.8 }, { size: 0.007, high: 0.0034, differ: 0.4, share: 0.55 } ], shade: 0.6 },
	},
	{ name: 'soil', lies: {}, ...SOIL, swell: [ [ 1.6, 0.05 ] ], relief: { dishes: [ { size: 0.3, deep: 0.012, worn: 0.8 }, { size: 0.09, deep: 0.005, worn: 0.6 } ], grain: { length: 0.6, high: 0.024, fall: 0.85, least: 0.008 } } },
];

export const SOIL_STONES: readonly StoneSet[] = [
	// what lies about in the soil; crumbs of it, where it is loose; and what feet have pressed in and left, here and there a
	// stone worn flush
	{ kind: 'path-stone', on: [ 'soil' ], grown: [ 0.14, 0.05, 0.02 ], each: 12, size: [ 0.3, 0.008 ], cover: 0.014, more: 4.6, gather: [ 1.1, 0.95 ], sunk: [ 0.3, 0.7 ], heaped: 0.4 },
	{ kind: 'wood-stone', on: [ 'wood-soil' ], grown: [ 0.14, 0.05 ], each: 12, size: [ 0.3, 0.02 ], cover: 0.012, more: 4.3, gather: [ 0.9, 0.8 ], sunk: [ 0.35, 0.75 ], heaped: 0.3 },
	{ kind: 'soil-crumb', on: [ 'wood-soil' ], grown: [ 0.03, 0.012 ], each: 12, size: [ 0.036, 0.006 ], cover: 0.06, more: 4.4, gather: [ 0.3, 0.5 ], sunk: [ 0.35, 0.8 ], heaped: 0.5, trod: 0.1 },
	{ kind: 'gravel-stone', on: [ 'gravel' ], grown: [ 0.05, 0.02 ], each: 14, size: [ 0.06, 0.009 ], cover: 0.028, more: 5.2, gather: [ 3.4, 0.75 ], sunk: [ 0.35, 0.75 ], heaped: 0.1, trod: 0.6 },
	{ kind: 'path-stone', on: [ 'trodden-soil', 'soil' ], grown: [ 0.14, 0.05, 0.02 ], each: 12, size: [ 0.16, 0.008 ], cover: 0.012, more: 4.8, gather: [ 1.1, 0.95 ], sunk: [ 0.55, 0.85 ], heaped: 0, trod: 0.8 },
];
