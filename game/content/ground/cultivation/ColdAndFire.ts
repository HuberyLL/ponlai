// The far north and the inside of the earth: snow, what feet make of it, ice; and lava, from the glow to the black ropes.
import type { StoneSet, SurfaceNumbers } from '../../../../packages/render/ground.ts';
import { LOOSE, SANDY, earthy } from './Basis.ts';

const SNOWY = { side: 0.24, texels: 1024, rough: { length: 0.02, high: 0.0008, fall: 0.8 }, grains: [ { size: 0.0012, high: 0.0004, differ: 0.1, share: 0.9 }, { size: 0.0035, high: 0.0009, differ: 0.1, share: 0.2 } ], pits: [], shade: 0.08, stain: 0.02 };
const SMOOTH = { side: 0.4, texels: 1024, rough: { length: 0.08, high: 0.0004, fall: 1 }, grains: [], pits: [ { every: 0.03, radius: [ 0.0006, 0.003 ] as const, deep: 0.3, share: 0.25 } ], shade: 0.1, stain: 0.04 };

export const COLD: readonly SurfaceNumbers[] = [
	{
		// lies deep and soft, a little drawn by the wind
		...LOOSE, name: 'snow', thick: 0.09, apron: [ 0.8, 0.5 ], tread: [ 0.09, 0.03 ], swell: [ [ 3.2, 0.16 ], [ 1.2, 0.05 ] ],
		relief: { ripples: { length: 0.3, high: 0.034, way: 0.6, wander: 0.9, patch: 1.8, share: 0.6 }, dishes: [ { size: 0.5, deep: 0.05, worn: 0.6, patch: 2 } ], grain: { length: 0.6, high: 0.03, fall: 1.1, least: 0.01 } },
		skin: earthy( [ [ 0.83, 0.86, 0.9 ], [ 0.8, 0.84, 0.89 ], [ 0.86, 0.88, 0.91 ] ], { drift: [ 2.4, 0.025 ], mottle: [ [ 0.3, 0.012 ] ], grime: { colour: [ 0.6, 0.68, 0.78 ], most: 0.45 }, edge: 0.02, soaks: 0.2, roughness: [ 0.72, 0.3 ] } ), grain: SNOWY,
	},
	{
		// a way through it: pressed hard, dirty, and frozen again
		...LOOSE, name: 'trodden-snow', thick: 0.05, swell: [ [ 2.2, 0.05 ] ],
		relief: { dishes: [ { size: 0.24, deep: 0.026, worn: 0.9, patch: 1.2 }, { size: 0.09, deep: 0.009, worn: 0.8 }, { size: 0.03, deep: 0.004, worn: 0.8 } ], grain: { length: 0.3, high: 0.014, fall: 0.9, least: 0.005 } },
		skin: earthy( [ [ 0.7, 0.73, 0.76 ], [ 0.63, 0.665, 0.7 ], [ 0.75, 0.775, 0.8 ] ], { drift: [ 1.6, 0.06 ], mottle: [ [ 0.2, 0.05 ], [ 0.05, 0.05 ] ], grime: { colour: [ 0.36, 0.385, 0.41 ], most: 0.65 }, edge: 0.08, coats: [ { colour: [ [ 0.4, 0.365, 0.32 ], [ 0.27, 0.235, 0.19 ] ], share: 0.3, cover: 0.6, length: 0.22, gather: [ 1.3, 0.8 ], hollow: 0.8, roughness: 0.8 } ], soaks: 0.3, damp: [ 0.22, 0.6 ], roughness: [ 0.62, 0.24 ] } ),
		grain: { ...SNOWY, rough: { length: 0.03, high: 0.0024, fall: 0.75 }, grains: [ { size: 0.003, high: 0.0012, differ: 0.12, share: 0.7 }, { size: 0.009, high: 0.003, differ: 0.12, share: 0.3 } ], shade: 0.16 },
	},
	{ ...LOOSE, name: 'ice-vein', swell: [ [ 4, 0.02 ] ], relief: {}, skin: earthy( [ [ 0.72, 0.82, 0.86 ], [ 0.62, 0.75, 0.81 ] ], { mottle: [ [ 0.05, 0.1 ] ], grime: { colour: [ 0.5, 0.66, 0.73 ], most: 0.3 }, roughness: [ 0.35, 0.12 ] } ), grain: SMOOTH },
	{
		// a frozen lake: clear and dark where it is thick, milky where it froze in a hurry, crossed by white cracks
		...LOOSE, name: 'ice', on: 'ice-vein', under: 0.004, thick: 0.02, swell: [ [ 4, 0.02 ] ],
		pieces: { as: 'cells', long: [ 1.15, 1.15 ], wide: [ 0.95, 0.95 ], strays: 1, joint: 0.004, ragged: [ [ 0.6, 0.03 ], [ 0.16, 0.009 ], [ 0.04, 0.002 ] ], corner: 0, round: 0.001, settled: 0.0012, leans: 0.002, split: 0.7 },
		relief: { grain: { length: 0.9, high: 0.004, fall: 1.3, least: 0.04 } },
		skin: earthy( [ [ 0.04, 0.088, 0.112 ], [ 0.028, 0.066, 0.09 ], [ 0.06, 0.118, 0.142 ] ], {
			differ: 0.12, drift: [ 0.9, 0.3 ], mottle: [ [ 0.24, 0.12 ], [ 0.05, 0.06 ] ], grime: { colour: [ 0.55, 0.7, 0.76 ], most: 0.22 }, edge: 0,
			coats: [ { colour: [ [ 0.16, 0.27, 0.32 ], [ 0.4, 0.52, 0.57 ] ], share: 0.24, cover: 0.55, length: 0.4, gather: [ 1.7, 0.9 ], roughness: 0.16 }, { colour: [ [ 0.55, 0.7, 0.76 ], [ 0.72, 0.82, 0.86 ] ], share: 0.2, cover: 0.6, length: 0.03, gather: [ 0.5, 0.9 ], roughness: 0.2 }, { colour: [ [ 0.78, 0.83, 0.88 ], [ 0.84, 0.88, 0.91 ] ], share: 0.1, cover: 0.9, length: 0.5, sharp: 2, gather: [ 1.4, 1 ], roughness: 0.75 } ],
			soaks: 0, roughness: [ 0.1, 0.05 ],
		} ), grain: SMOOTH,
	},
];

const COOLED: readonly SurfaceNumbers[] = [
	{
		// what still runs
		...LOOSE, name: 'melt', swell: [ [ 2, 0.05 ] ], relief: { ripples: { length: 0.16, high: 0.012, way: 0.3, wander: 1.2, patch: 1.5, share: 0.8 }, grain: { length: 0.4, high: 0.012, fall: 1, least: 0.01 } }, glows: 2.2,
		skin: earthy( [ [ 0.9, 0.13, 0.008 ], [ 1, 0.25, 0.02 ], [ 0.62, 0.055, 0.004 ] ], { band: 0.12, drift: [ 0.5, 0.4 ], mottle: [ [ 0.14, 0.3 ], [ 0.05, 0.25 ] ], grime: { colour: [ 0.5, 0.05, 0.004 ], most: 0.6 }, coats: [ { colour: [ [ 0.05, 0.012, 0.007 ], [ 0.022, 0.012, 0.011 ] ], share: 0.52, cover: 0.97, length: 0.13, sharp: 3, gather: [ 0.7, 0.6 ], hollow: - 0.5, roughness: 0.8 } ], roughness: [ 0.7, 0.3 ] } ),
		grain: SANDY,
	},
	{
		// its crust has broken to plates that drift on it
		...LOOSE, name: 'lava-crust', on: 'melt', under: 0.075, swell: [ [ 2.4, 0.07 ] ],
		pieces: { as: 'cells', long: [ 0.62, 0.62 ], wide: [ 0.5, 0.5 ], strays: 0.95, joint: 0.045, ragged: [ [ 0.3, 0.03 ], [ 0.1, 0.014 ], [ 0.034, 0.006 ] ], corner: 0.03, round: 0.025, dome: 0.03, settled: 0.014, leans: 0.09, split: 0.4 },
		relief: { dishes: [ { size: 0.16, deep: - 0.012, worn: 0.8 }, { size: 0.045, deep: 0.005, worn: 0.7 } ], pits: [ { every: 0.02, radius: [ 0.002, 0.007 ], deep: 0.7, share: 0.35, crowd: 0.2 } ], grain: { length: 0.25, high: 0.022, fall: 0.8, least: 0.004 } },
		skin: earthy( [ [ 0.04, 0.036, 0.035 ], [ 0.028, 0.026, 0.026 ], [ 0.058, 0.048, 0.043 ] ], { differ: 0.2, grime: { colour: [ 0.012, 0.009, 0.008 ], most: 0.8 }, edge: 0.4, coats: [ { colour: [ [ 0.12, 0.112, 0.106 ], [ 0.17, 0.16, 0.152 ] ], share: 0.24, cover: 0.5, length: 0.12, gather: [ 0.8, 0.8 ], roughness: 0.95 } ], roughness: [ 0.72, 0.3 ] } ),
		grain: { ...SANDY, rough: { length: 0.03, high: 0.0036, fall: 0.7 }, pits: [ { every: 0.007, radius: [ 0.0006, 0.0024 ], deep: 0.8, share: 0.5 } ], shade: 0.5 },
	},
	{
		// grown cold: a skin that was dragged into ropes before it set, silver where it is still glass
		...LOOSE, name: 'rope-lava', swell: [ [ 2.2, 0.16 ], [ 0.9, 0.07 ] ],
		relief: { ripples: { length: 0.085, high: - 0.05, way: 1.3, wander: 1.5, patch: 0.9, share: 0.75 }, dishes: [ { size: 0.7, deep: - 0.09, worn: 0.9, tall: 1.4 } ], pits: [ { every: 0.016, radius: [ 0.001, 0.0045 ], deep: 0.7, share: 0.3, crowd: 0.3 } ], grain: { length: 0.2, high: 0.008, fall: 0.85, least: 0.004 } },
		skin: earthy( [ [ 0.048, 0.044, 0.043 ], [ 0.034, 0.032, 0.033 ], [ 0.066, 0.058, 0.054 ] ], { grime: { colour: [ 0.012, 0.011, 0.011 ], most: 0.8 }, edge: 0.5, coats: [ { colour: [ [ 0.11, 0.112, 0.12 ], [ 0.15, 0.152, 0.16 ] ], share: 0.36, cover: 0.55, length: 0.14, streak: 1, gather: [ 0.9, 0.8 ], hollow: - 0.6, roughness: 0.34 }, { colour: [ [ 0.13, 0.066, 0.036 ], [ 0.17, 0.09, 0.045 ] ], share: 0.18, cover: 0.45, length: 0.3, gather: [ 1.4, 0.9 ], roughness: 0.85 } ], roughness: [ 0.6, 0.25 ] } ),
		grain: { ...SANDY, rough: { length: 0.02, high: 0.0012, fall: 0.75 }, grains: [ { size: 0.0016, high: 0.0002, differ: 0.3, share: 0.8 } ], pits: [ { every: 0.006, radius: [ 0.0004, 0.0018 ], deep: 0.8, share: 0.4 } ], shade: 0.5 },
	},
];
const [ , , ROPES ] = COOLED;

export const LAVA: readonly SurfaceNumbers[] = [
	...COOLED,
	// the same while it still creeps: what shows between the ropes is on fire
	{ ...ROPES, name: 'hot-ropes', glows: 3, skin: earthy( [ [ 0.018, 0.013, 0.012 ], [ 0.012, 0.01, 0.01 ], [ 0.03, 0.017, 0.013 ] ], { grime: { colour: [ 1, 0.16, 0.01 ], most: 1, from: 0.3 }, edge: 0.4, coats: [ { colour: [ [ 0.3, 0.032, 0.004 ], [ 0.8, 0.12, 0.008 ] ], share: 0.3, cover: 0.8, length: 0.3, sharp: 1.6, gather: [ 1.3, 0.9 ], hollow: 1, roughness: 0.7 } ], roughness: [ 0.62, 0.3 ] } ) },
];

export const FIRE_STONES: readonly StoneSet[] = [
	{ kind: 'cinder', on: [ 'rope-lava' ], grown: [ 0.05, 0.02 ], each: 10, size: [ 0.07, 0.008 ], cover: 0.004, more: 5, gather: [ 1.2, 0.95 ], sunk: [ 0.2, 0.6 ], heaped: 0.2 },
];
