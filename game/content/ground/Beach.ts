// The beach: coral sand from the dry top down into the water, and the bits of shell the waves leave on it.
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../../packages/render/ground.ts';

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
		beds: [ [ 0.6, 0.52, 0.395 ], [ 0.56, 0.48, 0.365 ], [ 0.62, 0.545, 0.42 ] ], band: 0.4, differ: 0, drift: [ 2.4, 0.08 ], mottle: [ [ 0.6, 0.04 ] ],
		grime: { colour: [ 0.38, 0.32, 0.23 ], most: 0.5 }, edge: 0.05, top: 0, coats: [ { colour: [ [ 0.47, 0.39, 0.275 ], [ 0.38, 0.31, 0.215 ] ], share: 0.3, cover: 0.34, length: 1.6, gather: [ 3.6, 0.6 ], hollow: 0.5, roughness: 0.9 } ],
		soaks: 0.44, roughness: [ 0.92, 0.3 ],
	},
	grain: {
		side: 0.24, texels: 1024, rough: { length: 0.024, high: 0.0011, fall: 0.75 },
		grains: [ { size: 0.0013, high: 0.0005, differ: 0.55, share: 0.95 }, { size: 0.0034, high: 0.0013, differ: 0.6, share: 0.2 }, { size: 0.0065, high: 0.002, differ: 0.6, share: 0.05 } ], pits: [], shade: 0.16, stain: 0.04,
	},
};

/** Under water the waves draw it into ripples, where they still reach they leave it firm and even, and above that wind
 * leaves broad, soft rises and fine ripples, and feet their dents, which it has half filled again. */
export const SANDS: readonly SurfaceNumbers[] = [
	{ name: 'sea-bed', lies: { over: [ - 0.1, - 0.3 ] }, ...SAND, swell: [ [ 2.6, 0.07 ], [ 1.1, 0.02 ] ], relief: { ripples: { length: 0.1, high: 0.019, way: 1.35, wander: 0.55, patch: 1.7, share: 0.96 }, grain: { length: 0.5, high: 0.007, fall: 1.2, least: 0.02 } } },
	{ name: 'wet-sand', lies: { over: [ 0.26, 0.12 ] }, ...SAND, swell: [ [ 2.8, 0.03 ], [ 1.3, 0.015 ] ], relief: { grain: { length: 0.6, high: 0.005, fall: 1.35, least: 0.03 } } },
	{ name: 'dry-sand', lies: { over: [ 1.15, 0.6 ] }, ...SAND, swell: [ [ 3.4, 0.15 ], [ 1.5, 0.06 ] ], relief: { dishes: [ { size: 0.4, deep: 0.036, worn: 0.6, patch: 2.8 }, { size: 0.2, deep: 0.014, worn: 1.6, patch: 1.5 }, { size: 0.08, deep: 0.0016, worn: 2 } ], ripples: { length: 0.085, high: 0.006, way: 0.4, wander: 0.7, patch: 2.1, share: 0.6 }, grain: { length: 0.7, high: 0.026, fall: 1.1, least: 0.02 } } },
];

export const SHORE_STONES: readonly StoneSet[] = [
	{ kind: 'shell-bit', lies: { drift: [ 0.1, 0.8 ] }, grown: [ 0.024 ], each: 14, size: [ 0.05, 0.006 ], cover: 0.02, more: 6, gather: [ 0.7, 0.4 ], sunk: [ 0.3, 0.7 ], heaped: 0.2 },
	{ kind: 'shell-bit', on: [ 'sea-bed', 'wet-sand', 'dry-sand' ], grown: [ 0.024 ], each: 14, size: [ 0.034, 0.006 ], cover: 0.0022, more: 4.8, gather: [ 1.3, 0.95 ], sunk: [ 0.35, 0.75 ], heaped: 0 },
];
