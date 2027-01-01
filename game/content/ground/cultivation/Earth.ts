// The earths of the cultivation world: what lies on summits and in valleys, what an army or a fire has left of it, and what
// is tilled for spirit herbs.
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../../../packages/render/ground.ts';
import { PATH_STONE, SOIL_CRUMB } from '../Soil.ts';
import { CRUMBLY, CRUMBS, LOOSE, SANDY, earthy } from './Basis.ts';

/** A stone broken small by frost, sharp still. */
export const SHARP_STONE: GroundNumbers = {
	...PATH_STONE, name: 'sharp-stone',
	body: { kind: 'stone', half: [ 0.05, 0.026, 0.036 ], differ: 0.4, faces: 7, uneven: 0.5, round: 0.06 },
	rock: {
		mass: PATH_STONE.rock.mass, wear: { fresh: 0.0008, worn: 0.0026, share: 0.4, length: 0.05 },
		relief: { sheets: [ { length: 0.07, piece: 0.018, high: 0.0016, share: 0.4, worn: 0.7, lean: 0.12 } ], dishes: [ { size: 0.03, deep: 0.003, worn: 0.6 } ], grain: { length: 0.04, high: 0.002, fall: 0.9, least: 0.0015 } },
	},
	skin: { ...PATH_STONE.skin, beds: [ [ 0.27, 0.208, 0.13 ], [ 0.2, 0.157, 0.102 ], [ 0.33, 0.262, 0.17 ], [ 0.16, 0.12, 0.074 ], [ 0.25, 0.168, 0.09 ] ] },
};
export const RED_STONE: GroundNumbers = { ...SHARP_STONE, name: 'red-stone', skin: { ...SHARP_STONE.skin, beds: [ [ 0.3, 0.13, 0.075 ], [ 0.22, 0.09, 0.052 ], [ 0.38, 0.19, 0.11 ], [ 0.25, 0.14, 0.09 ] ], coats: [ { ...PATH_STONE.skin.coats[ 0 ], colour: [ [ 0.27, 0.11, 0.06 ], [ 0.32, 0.14, 0.08 ] ] } ] } };
export const DEAD_STONE: GroundNumbers = { ...SHARP_STONE, name: 'dead-stone', skin: { ...SHARP_STONE.skin, beds: [ [ 0.24, 0.235, 0.225 ], [ 0.17, 0.167, 0.16 ], [ 0.33, 0.325, 0.31 ], [ 0.12, 0.117, 0.112 ] ], coats: [ { ...PATH_STONE.skin.coats[ 0 ], colour: [ [ 0.22, 0.212, 0.198 ], [ 0.28, 0.27, 0.255 ] ] } ] } };
/** A burnt lump: black, full of holes, grey with ash on top. */
export const CINDER: GroundNumbers = {
	...SOIL_CRUMB, name: 'cinder',
	rock: { mass: SOIL_CRUMB.rock.mass, wear: { fresh: 0.0008, worn: 0.003, share: 0.4, length: 0.05 }, relief: { dishes: [ { size: 0.024, deep: 0.005, worn: 0.8 } ], pits: [ { every: 0.012, radius: [ 0.001, 0.0045 ], deep: 0.8, share: 0.6, crowd: 0 } ], grain: { length: 0.03, high: 0.005, fall: 0.8, least: 0.0015 } } },
	skin: { ...SOIL_CRUMB.skin, beds: [ [ 0.04, 0.037, 0.035 ], [ 0.026, 0.025, 0.024 ], [ 0.062, 0.055, 0.05 ], [ 0.085, 0.05, 0.035 ] ], grime: { colour: [ 0.012, 0.011, 0.011 ], most: 0.8 }, coats: [ { colour: [ [ 0.16, 0.152, 0.145 ], [ 0.26, 0.25, 0.24 ] ], share: 0.3, cover: 0.6, length: 0.02, up: 0.7, roughness: 0.95 } ] },
};
export const RED_CRUMB: GroundNumbers = { ...SOIL_CRUMB, name: 'red-crumb', skin: { ...SOIL_CRUMB.skin, beds: [ [ 0.24, 0.092, 0.05 ], [ 0.18, 0.068, 0.038 ], [ 0.3, 0.125, 0.07 ] ], grime: { colour: [ 0.08, 0.03, 0.018 ], most: 0.8 } } };
export const DARK_CRUMB: GroundNumbers = { ...SOIL_CRUMB, name: 'dark-crumb', skin: { ...SOIL_CRUMB.skin, beds: [ [ 0.105, 0.073, 0.047 ], [ 0.078, 0.054, 0.035 ], [ 0.14, 0.1, 0.065 ] ], grime: { colour: [ 0.035, 0.025, 0.017 ], most: 0.8 } } };

export const EARTHS: readonly SurfaceNumbers[] = [
	{
		// the bare top of a mountain: yellow earth that wind has swept to its stones
		...LOOSE, name: 'summit-earth', swell: [ [ 2.6, 0.07 ] ],
		relief: { dishes: [ { size: 0.42, deep: 0.018, worn: 0.8 }, { size: 0.11, deep: 0.006, worn: 0.6 } ], grain: { length: 0.55, high: 0.024, fall: 0.85, least: 0.006 } },
		skin: earthy( [ [ 0.3, 0.212, 0.118 ], [ 0.245, 0.17, 0.092 ], [ 0.36, 0.262, 0.155 ] ], { coats: [ { colour: [ [ 0.24, 0.178, 0.105 ], [ 0.17, 0.125, 0.075 ] ], share: 0.36, cover: 0.65, length: 0.2, gather: [ 2.2, 0.8 ], hollow: 0.8, roughness: 0.92 }, { colour: [ [ 0.39, 0.305, 0.195 ], [ 0.44, 0.35, 0.235 ] ], share: 0.3, cover: 0.5, length: 0.5, gather: [ 1.7, 0.7 ], hollow: - 0.4, roughness: 0.95 }, CRUMBS ] } ),
		grain: { ...CRUMBLY, grains: [ { size: 0.0018, high: 0.0006, differ: 0.25, share: 0.8 }, { size: 0.0055, high: 0.0019, differ: 0.5, share: 0.36 }, { size: 0.012, high: 0.0036, differ: 0.5, share: 0.1 } ] },
	},
	{
		...LOOSE, name: 'red-earth', swell: [ [ 2.8, 0.08 ] ],
		relief: { dishes: [ { size: 0.36, deep: 0.016, worn: 0.8 }, { size: 0.1, deep: 0.006, worn: 0.6 } ], flutes: { width: 0.4, run: 3, deep: 0.014, length: 2.5 }, grain: { length: 0.6, high: 0.026, fall: 0.85, least: 0.006 } },
		skin: earthy( [ [ 0.33, 0.13, 0.066 ], [ 0.27, 0.098, 0.05 ], [ 0.39, 0.17, 0.088 ] ], { coats: [ { colour: [ [ 0.2, 0.075, 0.04 ], [ 0.14, 0.052, 0.029 ] ], share: 0.36, cover: 0.65, length: 0.2, gather: [ 2.2, 0.8 ], hollow: 0.8, roughness: 0.92 }, { colour: [ [ 0.44, 0.25, 0.145 ], [ 0.48, 0.3, 0.185 ] ], share: 0.26, cover: 0.5, length: 0.6, gather: [ 2, 0.8 ], hollow: - 0.3, roughness: 0.95 } ] } ),
	},
	{
		// where a great art was used up or a vein of spirit died: grey dust over grey stones
		...LOOSE, name: 'dead-earth', swell: [ [ 3.2, 0.08 ] ],
		relief: { dishes: [ { size: 0.5, deep: 0.02, worn: 0.8 }, { size: 0.12, deep: 0.007, worn: 0.6 } ], ripples: { length: 0.09, high: 0.005, way: 0.5, wander: 0.6, patch: 1.6, share: 0.35 }, grain: { length: 0.6, high: 0.028, fall: 0.85, least: 0.006 } },
		skin: earthy( [ [ 0.25, 0.24, 0.222 ], [ 0.2, 0.193, 0.18 ], [ 0.3, 0.29, 0.268 ] ], { coats: [ { colour: [ [ 0.14, 0.134, 0.126 ], [ 0.092, 0.089, 0.085 ] ], share: 0.4, cover: 0.65, length: 0.22, gather: [ 2, 0.8 ], hollow: 0.8, roughness: 0.92 }, { colour: [ [ 0.38, 0.368, 0.345 ], [ 0.44, 0.428, 0.4 ] ], share: 0.3, cover: 0.55, length: 0.5, gather: [ 1.8, 0.8 ], hollow: - 0.3, roughness: 0.96 } ] } ),
	},
	{
		// after a fire or thunder: charred to crumbs, ash blown into the dents
		...LOOSE, name: 'scorched-earth', swell: [ [ 2.4, 0.08 ] ],
		relief: { dishes: [ { size: 0.36, deep: 0.026, worn: 0.8 }, { size: 0.1, deep: 0.01, worn: 0.7 } ], grain: { length: 0.5, high: 0.032, fall: 0.82, least: 0.005 } },
		skin: earthy( [ [ 0.05, 0.043, 0.038 ], [ 0.034, 0.03, 0.028 ], [ 0.078, 0.062, 0.05 ] ], {
			grime: { colour: [ 0.011, 0.01, 0.01 ], most: 0.85 },
			coats: [
				{ colour: [ [ 0.13, 0.082, 0.052 ], [ 0.17, 0.1, 0.06 ] ], share: 0.3, cover: 0.6, length: 0.4, gather: [ 2.4, 0.9 ], roughness: 0.93 },
				{ colour: [ [ 0.19, 0.182, 0.172 ], [ 0.33, 0.32, 0.305 ] ], share: 0.3, cover: 0.75, length: 0.16, sharp: 2, gather: [ 1.3, 0.9 ], hollow: 0.7, roughness: 0.97 },
			],
		} ),
		grain: { ...CRUMBLY, rough: { length: 0.035, high: 0.004, fall: 0.7 }, grains: [ { size: 0.002, high: 0.0007, differ: 0.4, share: 0.8 }, { size: 0.007, high: 0.003, differ: 0.6, share: 0.4 } ], shade: 0.6 },
	},
	{
		// a place where disciples practise: earth beaten hard, sand swept over it, scraped by feet
		...LOOSE, name: 'drill-ground', swell: [ [ 3.4, 0.03 ] ],
		relief: { dishes: [ { size: 0.5, deep: 0.008, worn: 0.9 }, { size: 0.2, deep: 0.011, worn: 0.9, patch: 1.3 } ], grain: { length: 0.5, high: 0.011, fall: 0.95, least: 0.008 } },
		skin: earthy( [ [ 0.36, 0.265, 0.155 ], [ 0.31, 0.225, 0.128 ], [ 0.41, 0.308, 0.186 ] ], { drift: [ 2.6, 0.16 ], coats: [ { colour: [ [ 0.45, 0.352, 0.225 ], [ 0.5, 0.4, 0.268 ] ], share: 0.4, cover: 0.6, length: 0.7, gather: [ 2.6, 0.7 ], hollow: 0.3, roughness: 0.96 }, { colour: [ [ 0.28, 0.212, 0.135 ], [ 0.23, 0.172, 0.108 ] ], share: 0.3, cover: 0.55, length: 0.3, gather: [ 2, 0.8 ], roughness: 0.88 } ] } ),
		grain: { ...SANDY, rough: { length: 0.03, high: 0.0012, fall: 0.8 }, grains: [ { size: 0.0016, high: 0.0005, differ: 0.4, share: 0.8 }, { size: 0.0045, high: 0.0014, differ: 0.55, share: 0.16 } ] },
	},
	{
		// what lies at the bottom of the cracks
		...LOOSE, name: 'crack-earth', swell: [ [ 3, 0.05 ] ], relief: { grain: { length: 0.05, high: 0.006, fall: 0.8, least: 0.005 } },
		skin: earthy( [ [ 0.16, 0.118, 0.076 ], [ 0.12, 0.088, 0.056 ] ] ),
	},
	{
		// a dried-up lake: mud shrunk to plates whose rims have curled
		...LOOSE, name: 'cracked-earth', swell: [ [ 3, 0.05 ] ], on: 'crack-earth', under: 0.045,
		pieces: { as: 'cells', long: [ 0.24, 0.24 ], wide: [ 0.2, 0.2 ], strays: 1, joint: 0.015, ragged: [ [ 0.13, 0.014 ], [ 0.045, 0.007 ], [ 0.015, 0.003 ] ], corner: 0.012, round: 0.006, dome: - 0.007, settled: 0.003, leans: 0.03, split: 0.3 },
		relief: { grain: { length: 0.1, high: 0.0022, fall: 0.85, least: 0.004 } },
		skin: earthy( [ [ 0.34, 0.262, 0.165 ], [ 0.3, 0.228, 0.14 ], [ 0.385, 0.302, 0.196 ] ], { differ: 0.09, drift: [ 1.6, 0.12 ], mottle: [ [ 0.17, 0.08 ], [ 0.05, 0.08 ], [ 0.016, 0.07 ] ], grime: { colour: [ 0.16, 0.118, 0.074 ], most: 0.85 }, coats: [ { colour: [ [ 0.43, 0.35, 0.24 ], [ 0.48, 0.4, 0.285 ] ], share: 0.3, cover: 0.5, length: 0.14, gather: [ 1.4, 0.7 ], hollow: - 0.4, roughness: 0.96 } ] } ),
		grain: { ...CRUMBLY, rough: { length: 0.03, high: 0.0009, fall: 0.8 }, grains: [ { size: 0.0014, high: 0.0002, differ: 0.12, share: 0.7 }, { size: 0.005, high: 0.0007, differ: 0.35, share: 0.1 } ], shade: 0.4 },
	},
	{
		// a swamp's edge, and a way through it after rain: water stands in what is low
		...LOOSE, name: 'swamp-mud', swell: [ [ 1.7, 0.09 ], [ 0.6, 0.03 ] ],
		relief: { dishes: [ { size: 0.34, deep: 0.035, worn: 0.9 }, { size: 0.13, deep: - 0.012, worn: 0.8 }, { size: 0.045, deep: 0.004, worn: 0.8 } ], grain: { length: 0.4, high: 0.026, fall: 1, least: 0.008 } },
		skin: earthy( [ [ 0.15, 0.112, 0.068 ], [ 0.115, 0.086, 0.053 ], [ 0.19, 0.145, 0.09 ] ], { damp: [ 0.8, 0.5 ], soaks: 0.5, grime: { colour: [ 0.045, 0.036, 0.024 ], most: 0.8 }, coats: [ { colour: [ [ 0.11, 0.1, 0.045 ], [ 0.07, 0.072, 0.028 ] ], share: 0.3, cover: 0.65, length: 0.3, gather: [ 1.5, 0.8 ], hollow: 0.6, roughness: 0.7 }, CRUMBS ], roughness: [ 0.85, 0.3 ] } ),
		grain: { ...CRUMBLY, rough: { length: 0.03, high: 0.0014, fall: 0.9 }, grains: [ { size: 0.0055, high: 0.0012, differ: 0.4, share: 0.14 } ], shade: 0.4 },
	},
	{
		// a field of spirit herbs: dark and loose, drawn up in ridges
		...LOOSE, name: 'tilled-earth', swell: [ [ 3.4, 0.03 ] ],
		relief: { ripples: { length: 0.62, high: - 0.17, way: 0, wander: 0.07, patch: 40, share: 1 }, dishes: [ { size: 0.13, deep: - 0.014, worn: 0.8 }, { size: 0.05, deep: - 0.008, worn: 0.8 } ], grain: { length: 0.3, high: 0.022, fall: 0.8, least: 0.005 } },
		skin: earthy( [ [ 0.125, 0.086, 0.054 ], [ 0.098, 0.067, 0.042 ], [ 0.155, 0.11, 0.07 ] ], { grime: { colour: [ 0.035, 0.025, 0.017 ], most: 0.8 }, coats: [ { colour: [ [ 0.22, 0.165, 0.11 ], [ 0.26, 0.2, 0.135 ] ], share: 0.3, cover: 0.55, length: 0.09, gather: [ 0.9, 0.7 ], hollow: - 0.7, roughness: 0.95 }, CRUMBS ] } ),
		grain: { ...CRUMBLY, rough: { length: 0.04, high: 0.005, fall: 0.7 }, grains: [ { size: 0.0024, high: 0.0009, differ: 0.2, share: 0.8 }, { size: 0.007, high: 0.0034, differ: 0.4, share: 0.55 } ], shade: 0.6 },
	},
	{
		// under the short grass of a mountain's shoulder: roots, dead blades and what earth they leave bare
		...LOOSE, name: 'turf-earth', swell: [ [ 2, 0.07 ] ],
		relief: { dishes: [ { size: 0.3, deep: - 0.018, worn: 0.6 }, { size: 0.08, deep: - 0.009, worn: 0.6 } ], grain: { length: 0.4, high: 0.024, fall: 0.8, least: 0.004 } },
		skin: earthy( [ [ 0.105, 0.105, 0.042 ], [ 0.08, 0.086, 0.032 ], [ 0.14, 0.13, 0.055 ] ], { grime: { colour: [ 0.035, 0.031, 0.016 ], most: 0.8 }, coats: [ { colour: [ [ 0.27, 0.225, 0.11 ], [ 0.33, 0.28, 0.15 ] ], share: 0.2, cover: 0.5, length: 0.03, gather: [ 0.5, 0.7 ], hollow: - 0.4, roughness: 0.95 }, { colour: [ [ 0.22, 0.165, 0.1 ], [ 0.17, 0.125, 0.077 ] ], share: 0.24, cover: 0.85, length: 0.22, sharp: 3, gather: [ 1.4, 0.9 ], hollow: 0.5, roughness: 0.93 } ] } ),
		grain: { ...CRUMBLY, rough: { length: 0.02, high: 0.006, fall: 0.6 }, grains: [ { size: 0.0022, high: 0.0014, differ: 0.5, share: 0.8 } ], shade: 0.6, stain: 0.26 },
	},
	{
		// old wood where nobody walks: moss over earth, stones and roots, in cushions. Its colour is that of a whole cushion, half
		// of a single leaf's: the shoots stand so close that each shades the next
		...LOOSE, name: 'moss-ground', swell: [ [ 1.6, 0.09 ] ],
		relief: { dishes: [ { size: 0.26, deep: - 0.03, worn: 0.6 }, { size: 0.075, deep: - 0.014, worn: 0.6 }, { size: 0.024, deep: - 0.004, worn: 0.6 } ], grain: { length: 0.3, high: 0.018, fall: 0.85, least: 0.004 } },
		skin: earthy( [ [ 0.066, 0.092, 0.013 ], [ 0.045, 0.068, 0.01 ], [ 0.098, 0.12, 0.02 ] ], { drift: [ 0.9, 0.3 ], mottle: [ [ 0.3, 0.14 ], [ 0.08, 0.2 ], [ 0.02, 0.2 ] ], grime: { colour: [ 0.02, 0.026, 0.009 ], most: 0.85 }, edge: 0.4, coats: [ { colour: [ [ 0.15, 0.145, 0.045 ], [ 0.2, 0.175, 0.065 ] ], share: 0.14, cover: 0.45, length: 0.09, gather: [ 0.8, 0.8 ], hollow: - 0.6, roughness: 0.95 }, { colour: [ [ 0.105, 0.075, 0.045 ], [ 0.07, 0.05, 0.031 ] ], share: 0.18, cover: 0.9, length: 0.18, sharp: 3, gather: [ 1.1, 0.9 ], hollow: 0.8, roughness: 0.93 }, CRUMBS ], roughness: [ 0.97, 0.6 ] } ),
		grain: { side: 0.18, texels: 1024, rough: { length: 0.012, high: 0.0045, fall: 0.55 }, grains: [ { size: 0.0016, high: 0.0012, differ: 0.5, share: 0.9 }, { size: 0.004, high: 0.002, differ: 0.35, share: 0.5 } ], pits: [], shade: 0.75, stain: 0.2 },
	},
];

export const EARTH_STONES: readonly StoneSet[] = [
	{ kind: 'sharp-stone', on: [ 'summit-earth' ], grown: [ 0.26, 0.1, 0.04, 0.018 ], each: 10, size: [ 0.34, 0.007 ], cover: 0.045, more: 4.7, gather: [ 1.5, 0.85 ], sunk: [ 0.3, 0.7 ], heaped: 0.3, trod: 0.4 },
	{ kind: 'red-stone', on: [ 'red-earth' ], grown: [ 0.2, 0.08, 0.03 ], each: 10, size: [ 0.26, 0.008 ], cover: 0.022, more: 4.7, gather: [ 1.6, 0.9 ], sunk: [ 0.35, 0.7 ], heaped: 0.3, trod: 0.4 },
	{ kind: 'red-crumb', on: [ 'red-earth' ], grown: [ 0.03, 0.012 ], each: 10, size: [ 0.03, 0.006 ], cover: 0.02, more: 4.4, gather: [ 0.5, 0.7 ], sunk: [ 0.35, 0.8 ], heaped: 0.4, trod: 0.1 },
	{ kind: 'dead-stone', on: [ 'dead-earth' ], grown: [ 0.3, 0.12, 0.045, 0.018 ], each: 10, size: [ 0.4, 0.008 ], cover: 0.035, more: 4.6, gather: [ 1.8, 0.9 ], sunk: [ 0.35, 0.75 ], heaped: 0.3, trod: 0.4 },
	{ kind: 'cinder', on: [ 'scorched-earth' ], grown: [ 0.12, 0.05, 0.02 ], each: 12, size: [ 0.17, 0.007 ], cover: 0.055, more: 4.7, gather: [ 0.8, 0.8 ], sunk: [ 0.3, 0.7 ], heaped: 0.6, trod: 0.3 },
	{ kind: 'sharp-stone', on: [ 'drill-ground' ], grown: [ 0.03, 0.014 ], each: 10, size: [ 0.026, 0.006 ], cover: 0.004, more: 5.2, gather: [ 1.6, 0.9 ], sunk: [ 0.4, 0.8 ], heaped: 0, trod: 0.6 },
	{ kind: 'dark-crumb', on: [ 'tilled-earth' ], grown: [ 0.06, 0.03, 0.012 ], each: 12, size: [ 0.075, 0.007 ], cover: 0.09, more: 4.4, gather: [ 0.5, 0.4 ], sunk: [ 0.35, 0.8 ], heaped: 0.6, trod: 0.1 },
	{ kind: 'wood-stone', on: [ 'turf-earth' ], grown: [ 0.24, 0.1 ], each: 10, size: [ 0.36, 0.03 ], cover: 0.006, more: 4, gather: [ 1.6, 0.9 ], sunk: [ 0.4, 0.8 ], heaped: 0.2 },
	// ( what is small the moss has long covered )
	{ kind: 'wood-stone', on: [ 'moss-ground' ], grown: [ 0.24, 0.1 ], each: 10, size: [ 0.4, 0.13 ], cover: 0.005, more: 3, gather: [ 1.6, 0.9 ], sunk: [ 0.55, 0.85 ], heaped: 0.2 },
];

