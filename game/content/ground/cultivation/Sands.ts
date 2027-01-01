// The deserts and dunes of the cultivation world.
import type { StoneSet, SurfaceNumbers } from '../../../../packages/render/ground.ts';
import { type Skin, LOOSE, SANDY, earthy } from './Basis.ts';

const sandy = ( beds: Skin[ 'beds' ], dark: Skin[ 'coats' ][ number ][ 'colour' ], more: Partial<Skin> = {} ): Skin => earthy( beds, {
	band: 0.4, drift: [ 2.4, 0.08 ], mottle: [ [ 0.6, 0.05 ] ], grime: { colour: dark[ 1 ], most: 0.5 }, edge: 0.06,
	coats: [ { colour: dark, share: 0.3, cover: 0.34, length: 1.6, gather: [ 3.6, 0.6 ], hollow: 0.5, roughness: 0.9 } ], soaks: 0.44, roughness: [ 0.92, 0.3 ], ...more,
} );
const SAND: Pick<SurfaceNumbers, 'lies' | 'thick' | 'apron' | 'tread' | 'swell' | 'grain'> = { ...LOOSE, thick: 0.05, apron: [ 0.6, 0.4 ], tread: [ 0.03, 0 ], grain: SANDY };

export const DESERTS: readonly SurfaceNumbers[] = [
	{
		// the great desert: orange, and drawn into ripples wherever the wind reaches
		...SAND, name: 'desert-sand', swell: [ [ 5, 0.24 ], [ 1.8, 0.06 ] ],
		relief: { ripples: { length: 0.12, high: 0.022, way: 1.2, wander: 0.42, patch: 3.4, share: 0.92 }, grain: { length: 0.8, high: 0.02, fall: 1.2, least: 0.02 } },
		skin: sandy( [ [ 0.52, 0.315, 0.15 ], [ 0.47, 0.275, 0.125 ], [ 0.57, 0.36, 0.18 ] ], [ [ 0.4, 0.222, 0.1 ], [ 0.31, 0.165, 0.074 ] ] ),
	},
	{
		...SAND, name: 'gold-sand', swell: [ [ 3.4, 0.16 ], [ 1.5, 0.06 ] ],
		relief: { dishes: [ { size: 0.4, deep: 0.03, worn: 0.6, patch: 2.8 }, { size: 0.2, deep: 0.012, worn: 1.6, patch: 1.5 } ], ripples: { length: 0.09, high: 0.013, way: 0.4, wander: 0.6, patch: 2.4, share: 0.7 }, grain: { length: 0.7, high: 0.024, fall: 1.1, least: 0.02 } },
		skin: sandy( [ [ 0.6, 0.42, 0.205 ], [ 0.55, 0.375, 0.175 ], [ 0.65, 0.47, 0.24 ] ], [ [ 0.47, 0.32, 0.135 ], [ 0.38, 0.25, 0.1 ] ] ),
	},
	{
		...SAND, name: 'white-sand', swell: [ [ 3.8, 0.15 ], [ 1.5, 0.05 ] ],
		relief: { ripples: { length: 0.095, high: 0.014, way: 0.7, wander: 0.5, patch: 2.6, share: 0.7 }, dishes: [ { size: 0.36, deep: 0.02, worn: 0.6, patch: 2.4 } ], grain: { length: 0.7, high: 0.022, fall: 1.15, least: 0.02 } },
		skin: sandy( [ [ 0.7, 0.675, 0.61 ], [ 0.65, 0.625, 0.56 ], [ 0.74, 0.72, 0.665 ] ], [ [ 0.56, 0.53, 0.465 ], [ 0.46, 0.43, 0.37 ] ] ),
	},
	{
		// ground lava and ash
		...SAND, name: 'black-sand', swell: [ [ 3.4, 0.15 ], [ 1.4, 0.05 ] ],
		relief: { ripples: { length: 0.1, high: 0.015, way: 0.9, wander: 0.5, patch: 2.2, share: 0.6 }, dishes: [ { size: 0.36, deep: 0.024, worn: 0.6, patch: 2.4 } ], grain: { length: 0.7, high: 0.026, fall: 1.05, least: 0.015 } },
		skin: sandy( [ [ 0.062, 0.058, 0.056 ], [ 0.048, 0.045, 0.045 ], [ 0.078, 0.072, 0.068 ] ], [ [ 0.03, 0.028, 0.028 ], [ 0.02, 0.019, 0.02 ] ], {
			coats: [ { colour: [ [ 0.14, 0.134, 0.13 ], [ 0.21, 0.202, 0.195 ] ], share: 0.3, cover: 0.55, length: 0.5, gather: [ 2.2, 0.8 ], hollow: 0.5, roughness: 0.95 }, { colour: [ [ 0.12, 0.062, 0.038 ], [ 0.15, 0.075, 0.042 ] ], share: 0.2, cover: 0.4, length: 0.9, gather: [ 3, 0.8 ], roughness: 0.93 } ],
		} ),
	},
];

export const DESERT_STONES: readonly StoneSet[] = [
	{ kind: 'sharp-stone', on: [ 'desert-sand', 'gold-sand' ], grown: [ 0.12, 0.04 ], each: 10, size: [ 0.2, 0.012 ], cover: 0.0022, more: 4.4, gather: [ 2.6, 0.95 ], sunk: [ 0.4, 0.75 ], heaped: 0 },
	{ kind: 'cinder', on: [ 'black-sand' ], grown: [ 0.12, 0.05, 0.02 ], each: 10, size: [ 0.2, 0.008 ], cover: 0.01, more: 4.6, gather: [ 1.8, 0.95 ], sunk: [ 0.3, 0.7 ], heaped: 0.2 },
];
