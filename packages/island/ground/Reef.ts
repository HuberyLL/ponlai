// The shore's rock: slabs in thin beds at the edge of the sea.
import type { GroundNumbers } from '../../render/data.ts';

export const REEF_SHELF: GroundNumbers = {
	name: 'reef-shelf',
	body: { kind: 'shelf', height: 0.2, rise: [ 0.2, 5 ], roll: [ [ 3, 0.42 ], [ 1.3, 0.22 ] ], edge: [ [ 3.6, 1.7 ], [ 1.2, 0.45 ] ], lean: 0.25, brow: 0.12 },
	box: [ - 3.1, 3.1, - 0.4, 1.4, - 7.6, 1.6 ],
	rock: {
		mass: {
			dip: 0.13, toward: 2.6, joints: [ 0.35, 1.75 ], warp: [ [ 2.2, 0.14, 0.1 ], [ 0.75, 0.1, 0.075 ], [ 0.26, 0.04, 0.02 ] ],
			cuts: [
				{ size: [ 2.4, 0.8, 0.11 ], uneven: 0.95, joined: 0.3, turn: 0, lean: 0, ragged: true, ends: true, proud: 0, loose: 0.06, wander: [ 0.07, 1.6 ], open: [ 0.02, 0.012 ], held: 1, pressed: true },
				{ size: [ 1, 0.32, 0.042 ], uneven: 0.95, joined: 0.35, turn: 0.5, lean: 0.05, ragged: true, ends: true, proud: 0, loose: 0.03, wander: [ 0.08, 0.6 ], open: [ 0.008, 0.004 ], pressed: true },
				{ size: [ 0.2, 0.12, 0.018 ], uneven: 0.95, joined: 0.3, turn: 0.5, lean: 0.06, ragged: true, ends: true, proud: 0.004, loose: 0.02, wander: [ 0.025, 0.5 ], open: [ 0, 0.0025 ], pressed: true },
			],
			trim: 0.14,
		},
		wear: { fresh: 0.002, worn: 0.005, share: 0.35, length: 0.5 },
		relief: { layers: { size: 0.013, depth: 0.011, length: 0.22 }, sheets: [ { length: 0.5, piece: 0.09, high: 0.013, share: 0.55, worn: 0.8 }, { length: 0.2, piece: 0.03, high: 0.0045, share: 0.6, worn: 0.7 } ], dishes: [ { size: 0.36, deep: 0.01, worn: 0.9 }, { size: 0.13, deep: 0.004, worn: 0.85 } ], grain: { length: 0.07, high: 0.0036, fall: 0.8, least: 0.003 } },
	},
	skin: {
		beds: [ [ 0.27, 0.23, 0.13 ], [ 0.19, 0.175, 0.11 ], [ 0.33, 0.28, 0.16 ], [ 0.23, 0.165, 0.085 ] ],
		band: 0.12, differ: 0.2, drift: [ 0.6, 0.22 ], mottle: [ [ 0.16, 0.2 ], [ 0.045, 0.24 ], [ 0.018, 0.2 ], [ 0.008, 0.16 ] ],
		iron: { colour: [ 0.19, 0.075, 0.028 ], share: 0.24, length: 0.4 },
		grime: { colour: [ 0.04, 0.036, 0.022 ], most: 0.8 },
		edge: 0.12, top: 0.12,
		coats: [
			// algae: a dark band at the water, olive above it in the damp; black lichen in specks; bleached salt
			{ colour: [ [ 0.075, 0.07, 0.03 ], [ 0.03, 0.03, 0.017 ] ], share: 0.7, cover: 0.9, length: 0.3, to: [ 0.12, 0.34 ], roughness: 0.5 },
			{ colour: [ [ 0.06, 0.062, 0.03 ], [ 0.02, 0.023, 0.014 ] ], share: 0.78, cover: 0.92, length: 0.14, to: [ 0.7, 1.6 ], up: - 1.2, hollow: 0.6, roughness: 0.6 },
			{ colour: [ [ 0.11, 0.06, 0.05 ], [ 0.06, 0.034, 0.036 ] ], share: 0.2, cover: 0.7, length: 0.09, gather: [ 0.3, 0.5 ], to: [ 0.7, 1.4 ], up: - 1, roughness: 0.6 },
			{ colour: [ [ 0.075, 0.085, 0.02 ], [ 0.09, 0.12, 0.014 ] ], share: 0.26, cover: 0.85, length: 0.05, gather: [ 0.35, 0.7 ], to: [ 0.5, 1 ], up: - 0.5, roughness: 0.8 },
			{ colour: [ [ 0.05, 0.048, 0.036 ], [ 0.022, 0.022, 0.018 ] ], share: 0.3, cover: 0.75, length: 0.07, hollow: 0.5, roughness: 0.6 },
			{ colour: [ [ 0.36, 0.34, 0.25 ], [ 0.5, 0.48, 0.38 ] ], share: 0.5, cover: 0.75, length: 0.12, up: 0.5, hollow: - 0.6, roughness: 0.75 },
		],
		water: [ 0.03, 0.12 ], damp: [ 0.6, 0.35 ], roughness: [ 0.78, 0.2 ],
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
