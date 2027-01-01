// What falls from the trees of the cultivation world and lies: maple and ginkgo in autumn, blossom in spring, the leaves of
// bamboo all the year. Each lies on the dark mould that the years before have made, or on moss.
import type { Leaf, SurfaceNumbers } from '../../../../packages/render/ground.ts';
import { type Skin, CRUMBLY, CRUMBS, LOOSE, earthy } from './Basis.ts';

/** Half outlines, from the tip round to the stalk. */
const POINTED = [ 1, 0.86, 0.9, 0.97, 1, 1, 0.97, 0.9, 0.82, 0.8 ];
const MAPLE: Leaf = { long: [ 0.055, 0.085 ], wide: 1.05, rim: [ 1, 0.74, 0.5, 0.47, 0.72, 0.98, 0.66, 0.42, 0.54, 0.8, 0.84, 0.52, 0.38, 0.37, 0.44, 0.4, 0.3, 0.27, 0.27 ], curl: 0.05, ribs: 0.55, side: 3, share: 1 };
const GINKGO: Leaf = { long: [ 0.045, 0.07 ], wide: 1.25, rim: [ 0.5, 0.84, 0.91, 0.94, 0.97, 1, 1, 0.97, 0.9, 0.7, 0.5, 0.4, 0.34, 0.31, 0.3, 0.3, 0.32, 0.38, 0.95 ], curl: 0.04, ribs: 0.2, side: 9, share: 1 };
const OVAL: Leaf = { long: [ 0.045, 0.09 ], wide: 0.48, rim: POINTED, curl: 0.05, ribs: 0.6, side: 6, share: 0.4 };
const BAMBOO: Leaf = { long: [ 0.075, 0.15 ], wide: 0.12, rim: [ 1, 0.7, 0.8, 0.92, 1, 1, 0.96, 0.88, 0.78, 0.7 ], curl: 0.02, ribs: 0.3, side: 1, share: 1 };
const PETAL: Leaf = { long: [ 0.014, 0.022 ], wide: 0.82, rim: [ 0.84, 0.97, 1, 1, 1, 0.97, 0.9, 0.78, 0.62, 0.54 ], curl: 0.07, share: 1 };

const leafy = ( beds: Skin[ 'beds' ], rib: Skin[ 'beds' ][ number ], more: Partial<Skin> = {} ): Skin => earthy( beds, { band: 0.2, differ: 0.2, drift: [ 0.05, 0.2 ], mottle: [ [ 0.016, 0.14 ], [ 0.005, 0.12 ] ], grime: { colour: rib, most: 0.6, from: 0.3 }, edge: 0.05, roughness: [ 0.62, 0.3 ], ...more } );
const LEAF: Pick<SurfaceNumbers, 'lies' | 'thick' | 'apron' | 'tread' | 'swell' | 'grain' | 'relief'> = {
	...LOOSE, swell: [ [ 1.9, 0.08 ] ], relief: {},
	grain: { side: 0.12, texels: 512, rough: { length: 0.012, high: 0.0005, fall: 0.7 }, grains: [], pits: [], shade: 0.3, stain: 0.14 },
};

export const FALLEN: readonly SurfaceNumbers[] = [
	{
		...LOOSE, name: 'leaf-mould', swell: [ [ 1.9, 0.08 ] ], relief: { dishes: [ { size: 0.4, deep: 0.02, worn: 0.5 }, { size: 0.12, deep: 0.009, worn: 0.5 } ], grain: { length: 0.5, high: 0.024, fall: 0.8, least: 0.005 } },
		skin: earthy( [ [ 0.135, 0.092, 0.056 ], [ 0.1, 0.069, 0.043 ], [ 0.17, 0.12, 0.076 ] ], { coats: [ { colour: [ [ 0.075, 0.052, 0.032 ], [ 0.045, 0.032, 0.021 ] ], share: 0.42, cover: 0.85, length: 0.2, gather: [ 0.9, 0.6 ], hollow: 0.9, roughness: 0.92 }, { ...CRUMBS, share: 0.45 }, { colour: [ [ 0.27, 0.205, 0.13 ], [ 0.22, 0.165, 0.1 ] ], share: 0.24, cover: 0.7, length: 0.01, gather: [ 0.25, 0.7 ], hollow: - 0.4, roughness: 0.95 } ] } ),
		grain: { ...CRUMBLY, rough: { length: 0.03, high: 0.005, fall: 0.65 }, grains: [ { size: 0.0024, high: 0.001, differ: 0.4, share: 0.8 }, { size: 0.007, high: 0.0034, differ: 0.6, share: 0.55 } ], shade: 0.6 },
	},
	{ ...LEAF, name: 'maple-fall', on: 'leaf-mould', pieces: { as: 'fallen', leaves: [ MAPLE, { ...OVAL, share: 0.22 } ], cover: 1.9, pile: 0.0035, gather: [ 0.9, 0.55 ] }, skin: leafy( [ [ 0.42, 0.06, 0.022 ], [ 0.5, 0.115, 0.026 ], [ 0.29, 0.042, 0.022 ], [ 0.52, 0.21, 0.04 ], [ 0.2, 0.075, 0.035 ], [ 0.36, 0.05, 0.03 ] ], [ 0.3, 0.12, 0.05 ] ) },
	{ ...LEAF, name: 'ginkgo-fall', on: 'leaf-mould', pieces: { as: 'fallen', leaves: [ GINKGO ], cover: 2.3, pile: 0.0035, gather: [ 0.9, 0.5 ] }, skin: leafy( [ [ 0.66, 0.44, 0.05 ], [ 0.72, 0.52, 0.09 ], [ 0.58, 0.35, 0.04 ], [ 0.6, 0.46, 0.13 ], [ 0.4, 0.25, 0.07 ] ], [ 0.5, 0.31, 0.06 ] ) },
	{ ...LEAF, name: 'bamboo-fall', on: 'leaf-mould', pieces: { as: 'fallen', leaves: [ BAMBOO, { ...BAMBOO, long: [ 0.04, 0.07 ], wide: 0.17, share: 0.6 } ], cover: 1.6, pile: 0.0035, gather: [ 0.9, 0.6 ] }, skin: leafy( [ [ 0.46, 0.36, 0.2 ], [ 0.54, 0.45, 0.28 ], [ 0.35, 0.255, 0.13 ], [ 0.4, 0.36, 0.15 ], [ 0.25, 0.18, 0.1 ], [ 0.24, 0.27, 0.085 ] ], [ 0.3, 0.22, 0.12 ] ) },
	{ ...LEAF, name: 'petal-fall', on: 'moss-ground', swell: [ [ 1.6, 0.09 ] ], pieces: { as: 'fallen', leaves: [ PETAL ], cover: 0.42, pile: 0.002, gather: [ 0.7, 0.95 ] }, skin: leafy( [ [ 0.68, 0.36, 0.42 ], [ 0.74, 0.48, 0.52 ], [ 0.6, 0.24, 0.32 ], [ 0.77, 0.6, 0.61 ] ], [ 0.5, 0.2, 0.27 ], { differ: 0.08, roughness: [ 0.7, 0.3 ] } ) },
];
