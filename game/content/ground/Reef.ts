// The shore's rock: old reef, broken by the waves, pale and salted on top, dark and weedy where the water reaches.
import type { GroundNumbers } from '../../../packages/render/ground.ts';

/** What the sea grows on it below the lowest waves: turf, pink crusts and green where the light comes, live coral as pale
 * crusts, and sand on whatever looks up. */
const SUNK = ( [
	{ colour: [ [ 0.115, 0.1, 0.048 ], [ 0.062, 0.058, 0.03 ] ], share: 0.55, cover: 0.82, length: 0.1, gather: [ 0.5, 0.5 ], hollow: 0.3, roughness: 0.95 },
	{ colour: [ [ 0.31, 0.185, 0.185 ], [ 0.22, 0.12, 0.14 ] ], share: 0.15, cover: 0.8, length: 0.07, gather: [ 0.6, 0.7 ], up: - 0.3, hollow: - 0.3, roughness: 0.8 },
	{ colour: [ [ 0.17, 0.19, 0.065 ], [ 0.105, 0.13, 0.04 ] ], share: 0.3, cover: 0.7, length: 0.13, gather: [ 0.8, 0.6 ], up: 1, roughness: 0.95 },
	{ colour: [ [ 0.4, 0.34, 0.2 ], [ 0.3, 0.24, 0.13 ] ], share: 0.18, cover: 0.85, length: 0.15, gather: [ 0.9, 0.8 ], hollow: - 0.5, roughness: 0.85 },
	{ colour: [ [ 0.54, 0.48, 0.37 ], [ 0.6, 0.53, 0.42 ] ], share: 0.12, cover: 0.85, length: 0.11, up: 1.1, hollow: 1.2, roughness: 0.95 },
] satisfies GroundNumbers[ 'skin' ][ 'coats' ] ).map( ( c ) => ( { ...c, to: [ - 0.28, - 0.05 ] as const } ) );

export const REEF: GroundNumbers = {
	name: 'reef',
	body: { kind: 'shelf', height: 0.2, rise: [ 0.2, 5 ], roll: [ [ 3, 0.42 ], [ 1.3, 0.22 ] ], edge: [ [ 3.6, 1.7 ], [ 1.2, 0.45 ] ], lean: 0.25, brow: 0.12 },
	box: [ - 3.1, 3.1, - 0.4, 1.4, - 7.6, 1.6 ],
	rock: {
		// (beds a hand to a forearm thick, broken across into leaning blocks: thinner ones would make a pile of plates of it)
		mass: {
			dip: 0.13, toward: 2.6, joints: [ 0.35, 1.75 ], warp: [ [ 2.2, 0.14, 0.1 ], [ 0.75, 0.05, 0.04 ] ],
			cuts: [
				{ size: [ 0, 0, 0.34 ], uneven: 0.95, joined: 0.35, turn: 0, lean: 0, ends: true, proud: 0, loose: 0.06, wander: [ 0.16, 1.8 ], open: [ 0.02, 0 ] },
				{ size: [ 1, 0.7, 0 ], uneven: 0.95, joined: 0, turn: 0.4, lean: 0.24, ragged: true, ends: true, proud: 0.07, loose: 0.05, wander: [ 0.1, 1.2 ], open: [ 0, 0.02 ], pressed: true },
				{ size: [ 0.42, 0.3, 0.12 ], uneven: 0.95, joined: 0.3, turn: 0.8, lean: 0.4, ragged: true, ends: true, proud: 0.16, loose: 0.02, wander: [ 0.05, 0.9 ], open: [ 0, 0.005 ], pressed: true },
				{ size: [ 0.14, 0.1, 0.045 ], uneven: 0.95, joined: 0.3, turn: 0.6, lean: 0.3, ragged: true, ends: true, proud: 0.07, loose: 0.015, wander: [ 0.025, 0.4 ], open: [ 0, 0.002 ], pressed: true },
			],
			trim: 0.3,
		},
		wear: { fresh: 0.005, worn: 0.02, share: 0.45, length: 0.5 },
		relief: {
			layers: { size: 0.024, depth: 0.006, length: 0.35 },
			sheets: [ { length: 0.8, piece: 0.26, high: 0.017, share: 0.5, worn: 0.85, lean: 0.1, ragged: 0.5 }, { length: 0.3, piece: 0.07, high: 0.005, share: 0.5, worn: 0.7, lean: 0.12 } ],
			dishes: [ { size: 0.45, deep: 0.009, worn: 0.8 } ], grain: { length: 0.1, high: 0.0042, fall: 0.85, least: 0.003 },
		},
	},
	skin: {
		beds: [ [ 0.27, 0.23, 0.13 ], [ 0.19, 0.175, 0.11 ], [ 0.33, 0.28, 0.16 ], [ 0.23, 0.165, 0.085 ] ],
		band: 0.12, differ: 0.2, drift: [ 0.6, 0.22 ], mottle: [ [ 0.16, 0.2 ], [ 0.045, 0.24 ], [ 0.018, 0.2 ], [ 0.008, 0.16 ] ],
		iron: { colour: [ 0.24, 0.12, 0.05 ], share: 0.34, length: 0.4 },
		grime: { colour: [ 0.04, 0.036, 0.022 ], most: 0.8 },
		edge: 0.12, top: 0.12,
		coats: [
			// algae: a dark band at the water, olive above it in the damp; black lichen in specks; bleached salt
			{ colour: [ [ 0.075, 0.07, 0.03 ], [ 0.03, 0.03, 0.017 ] ], share: 0.7, cover: 0.9, length: 0.3, to: [ 0.12, 0.34 ], roughness: 0.5 },
			{ colour: [ [ 0.06, 0.062, 0.03 ], [ 0.02, 0.023, 0.014 ] ], share: 0.7, cover: 0.9, length: 0.14, to: [ 0.45, 1.2 ], up: - 1.4, hollow: 0.6, roughness: 0.7 },
			{ colour: [ [ 0.11, 0.06, 0.05 ], [ 0.06, 0.034, 0.036 ] ], share: 0.2, cover: 0.7, length: 0.09, gather: [ 0.3, 0.5 ], to: [ 0.7, 1.4 ], up: - 1, roughness: 0.6 },
			{ colour: [ [ 0.075, 0.085, 0.02 ], [ 0.09, 0.12, 0.014 ] ], share: 0.26, cover: 0.85, length: 0.05, gather: [ 0.35, 0.7 ], to: [ 0.5, 1 ], up: - 0.5, roughness: 0.8 },
			{ colour: [ [ 0.05, 0.048, 0.036 ], [ 0.022, 0.022, 0.018 ] ], share: 0.3, cover: 0.75, length: 0.07, sharp: 2, hollow: 0.5, roughness: 0.6 },
			{ colour: [ [ 0.33, 0.295, 0.2 ], [ 0.43, 0.395, 0.29 ] ], share: 0.58, cover: 0.68, length: 0.14, up: 0.8, hollow: - 0.6, from: [ 0.1, 0.3 ], roughness: 0.85 },
			...SUNK,
		],
		water: [ 0.5, 2 ], damp: [ 0.26, 0.4 ], roughness: [ 0.78, 0.2 ],
	},
	grain: {
		side: 0.32, texels: 1024, rough: { length: 0.02, high: 0.0011, fall: 0.8 },
		grains: [ { size: 0.0016, high: 0.00022, differ: 0.22, share: 0.75 }, { size: 0.006, high: 0.0003, differ: 0.12, share: 0.4 } ],
		pits: [ { every: 0.009, radius: [ 0.0006, 0.0035 ], deep: 0.7, share: 0.45 } ],
		shade: 0.45, stain: 0.16,
	},
	weed: {
		places: { every: 0.075, from: [ - 0.12, - 0.04 ], to: [ 0.05, 0.2 ], facing: [ - 0.4, 0.7 ], share: 0.42, patch: 0.7 },
		fronds: [ 14, 30 ], foot: 0.045, length: [ 0.08, 0.2 ], width: 0.0048, fork: 0.018, angle: 0.42, weight: 22,
		colour: [ [ 0.035, 0.022, 0.007 ], [ 0.12, 0.075, 0.011 ], [ 0.36, 0.24, 0.03 ] ],
	},
	shells: [
		// limpets, then barnacles
		{ places: { every: 0.12, from: [ 0, 0.05 ], to: [ 0.35, 0.8 ], facing: [ - 0.5, 0.8 ], share: 0.3, patch: 0.8 }, size: [ 0.006, 0.018 ], tall: 0.5, mouth: 0, ribs: 13, rib: 0.05, colour: [ [ 0.2, 0.17, 0.12 ], [ 0.4, 0.35, 0.26 ], [ 0, 0, 0 ] ], round: 26 },
		{ places: { every: 0.009, from: [ 0.02, 0.1 ], to: [ 0.25, 0.42 ], facing: [ - 0.6, 0.6 ], share: 0.1, patch: 0.13 }, size: [ 0.0014, 0.0055 ], tall: 0.8, mouth: 0.36, ribs: 6, rib: 0.07, colour: [ [ 0.26, 0.24, 0.19 ], [ 0.42, 0.4, 0.33 ], [ 0.05, 0.045, 0.035 ] ], round: 12 },
	],
};

const { weed: _, shells: __, ...BARE } = REEF;

/** The same rock where it never comes out of the water: grown over lobe on lobe, with holes between, and no edge left sharp. */
export const SUNK_REEF: GroundNumbers = {
	...BARE, name: 'sunk-reef',
	rock: {
		mass: { ...REEF.rock.mass, cuts: REEF.rock.mass.cuts.slice( 0, 3 ) },
		wear: { fresh: 0.012, worn: 0.045, share: 0.7, length: 0.5 },
		relief: {
			dishes: [ { size: 0.34, deep: - 0.04, worn: 1 }, { size: 0.1, deep: - 0.013, worn: 1 }, { size: 0.034, deep: - 0.004, worn: 1 } ],
			pits: [ { every: 0.08, radius: [ 0.006, 0.026 ], deep: 0.9, share: 0.35, crowd: 0.4 } ], grain: { length: 0.12, high: 0.006, fall: 0.8, least: 0.003 },
		},
	},
	skin: { ...REEF.skin, beds: [ [ 0.18, 0.155, 0.1 ], [ 0.14, 0.125, 0.085 ], [ 0.22, 0.19, 0.12 ], [ 0.165, 0.125, 0.09 ] ], coats: SUNK, roughness: [ 0.9, 0.4 ] },
};

/** What has come off it: angular lumps, pale on top, dark underneath and in their holes. */
export const REEF_RUBBLE: GroundNumbers = {
	name: 'reef-rubble',
	body: { kind: 'stone', half: [ 0.2, 0.11, 0.15 ], differ: 0.3, faces: 10, uneven: 0.42, round: 0.12 },
	box: [ - 0.3, 0.3, - 0.18, 0.18, - 0.25, 0.25 ],
	rock: {
		mass: {
			dip: 0.2, toward: 1, joints: [ 0.3, 1.8 ], warp: [ [ 0.35, 0.03, 0.02 ], [ 0.09, 0.011, 0.007 ], [ 0.03, 0.003, 0.002 ] ],
			cuts: [ { size: [ 0.16, 0.12, 0.07 ], uneven: 0.95, joined: 0.3, turn: 0.5, lean: 0.2, ragged: true, ends: true, proud: 0.012, loose: 0.015, wander: [ 0.02, 0.2 ], open: [ 0.0003, 0.0004 ], pressed: true } ],
			trim: 0,
		},
		wear: { fresh: 0.002, worn: 0.007, share: 0.5, length: 0.15 },
		relief: { layers: { size: 0.022, depth: 0.007, length: 0.3 }, dishes: [ { size: 0.07, deep: 0.0035, worn: 0.6 }, { size: 0.025, deep: 0.00125, worn: 0.5 } ], pits: [ { every: 0.016, radius: [ 0.0015, 0.007 ], deep: 0.8, share: 0.5, crowd: 0.15 } ], grain: { length: 0.06, high: 0.004, fall: 0.8, least: 0.002 } },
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

/** An old reef the sea has left: its lumps worn rounder, bleached and sanded on top, black lichen under the brows and in the cracks. */
export const DRY_REEF: GroundNumbers = {
	...BARE, name: 'dry-reef',
	rock: {
		mass: REEF.rock.mass, wear: { fresh: 0.006, worn: 0.036, share: 0.65, length: 0.4 },
		relief: {
			...REEF.rock.relief, layers: { size: 0.03, depth: 0.004, length: 0.3 }, dishes: [ { size: 0.3, deep: 0.012, worn: 0.8 }, { size: 0.09, deep: 0.004, worn: 0.6 } ],
			pits: [ { every: 0.03, radius: [ 0.002, 0.008 ], deep: 0.8, share: 0.2, crowd: 0.2 } ],
		},
	},
	skin: {
		beds: [ [ 0.46, 0.425, 0.335 ], [ 0.39, 0.355, 0.275 ], [ 0.52, 0.485, 0.39 ], [ 0.35, 0.3, 0.22 ] ],
		band: 0.3, differ: 0.16, drift: [ 0.6, 0.22 ], mottle: [ [ 0.16, 0.16 ], [ 0.05, 0.2 ], [ 0.016, 0.18 ], [ 0.005, 0.14 ] ],
		grime: { colour: [ 0.04, 0.038, 0.03 ], most: 0.9, from: 0.4 }, edge: 0.25, top: 0.15,
		coats: [
			{ colour: [ [ 0.15, 0.143, 0.115 ], [ 0.05, 0.05, 0.042 ] ], share: 0, cover: 0.8, length: 0.11, sharp: 2, gather: [ 0.8, 0.5 ], up: - 0.9, hollow: 0.6, roughness: 0.8 },
			{ colour: [ [ 0.1, 0.097, 0.08 ], [ 0.045, 0.045, 0.038 ] ], share: 0.18, cover: 0.7, length: 0.045, sharp: 2, gather: [ 0.4, 0.6 ], hollow: 0.5, roughness: 0.8 },
			{ colour: [ [ 0.5, 0.465, 0.37 ], [ 0.56, 0.525, 0.425 ] ], share: 0.45, cover: 0.6, length: 0.13, up: 0.7, hollow: - 0.4, roughness: 0.9 },
		],
		roughness: [ 0.85, 0.4 ],
	},
	grain: REEF_RUBBLE.grain,
};
