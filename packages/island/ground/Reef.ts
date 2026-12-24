// The shore's rock: slabs in thin beds at the edge of the sea.
import type { GroundNumbers } from '../../render/data.ts';

export const REEF_SHELF: GroundNumbers = {
	name: 'reef-shelf',
	body: { kind: 'shelf', height: 0.2, rise: [ 0.2, 5 ], roll: [ [ 3, 0.42 ], [ 1.3, 0.22 ] ], edge: [ [ 3.6, 1.7 ], [ 1.2, 0.45 ] ], lean: 0.25, brow: 0.12 },
	box: [ - 3.1, 3.1, - 0.4, 1.4, - 7.6, 1.6 ],
	rock: {
		mass: {
			dip: 0.11, toward: 2, joints: [ 0.35, 1.75 ], warp: [ [ 2.4, 0.1, 0.05 ], [ 0.6, 0.05, 0.012 ] ],
			cuts: [
				{ size: [ 3.4, 1.1, 0.17 ], uneven: 0.95, joined: 0.3, turn: 0, lean: 0, ragged: true, ends: true, proud: 0, loose: 0.06, wander: [ 0.06, 2 ], open: [ 0.02, 0.012 ] },
				{ size: [ 1.4, 0.45, 0.08 ], uneven: 0.95, joined: 0.35, turn: 0.5, lean: 0.04, ragged: true, ends: true, proud: 0.03, loose: 0.03, wander: [ 0.05, 1.2 ], open: [ 0.01, 0.005 ] },
				{ size: [ 0.3, 0.1, 0.017 ], uneven: 0.95, joined: 0.3, turn: 0.5, lean: 0.05, ragged: true, ends: true, proud: 0.075, loose: 0.012, wander: [ 0.03, 0.5 ], open: [ 0, 0.0025 ] },
			],
			trim: 0.14,
		},
		wear: { fresh: 0.004, worn: 0.013, share: 0.45, length: 0.5 },
		relief: { layers: { size: 0.016, depth: 0.008, length: 0.5 }, sheets: [ { length: 0.6, piece: 0.07, high: 0.005, share: 0.4, worn: 0.7 } ], dishes: [ { size: 0.06, deep: 0.004, worn: 0.2 } ], pits: [ { every: 0.022, radius: [ 0.0015, 0.008 ], deep: 0.7, share: 0.4, crowd: 0.35 } ], grain: { length: 0.07, high: 0.003, fall: 0.8, least: 0.003 } },
	},
	skin: {
		beds: [ [ 0.27, 0.235, 0.145 ], [ 0.19, 0.18, 0.12 ], [ 0.32, 0.27, 0.16 ], [ 0.22, 0.17, 0.095 ] ],
		band: 0.12, differ: 0.2, drift: [ 0.6, 0.22 ], mottle: [ [ 0.045, 0.22 ], [ 0.018, 0.2 ], [ 0.008, 0.16 ] ],
		iron: { colour: [ 0.19, 0.075, 0.028 ], share: 0.24, length: 0.4 },
		grime: { colour: [ 0.04, 0.036, 0.022 ], most: 0.8 },
		edge: 0.35, top: 0.12,
		coats: [
			// algae: a dark band at the water, olive above it in the damp; black lichen in specks; bleached salt
			{ colour: [ [ 0.075, 0.07, 0.03 ], [ 0.03, 0.03, 0.017 ] ], share: 0.7, cover: 0.9, length: 0.3, to: [ 0.12, 0.34 ], roughness: 0.5 },
			{ colour: [ [ 0.12, 0.12, 0.05 ], [ 0.065, 0.07, 0.022 ] ], share: 0.45, cover: 0.65, length: 0.4, to: [ 0.45, 1.1 ], hollow: 0.5, roughness: 0.66 },
			{ colour: [ [ 0.05, 0.048, 0.036 ], [ 0.022, 0.022, 0.018 ] ], share: 0.3, cover: 0.75, length: 0.07, hollow: 0.5, roughness: 0.6 },
			{ colour: [ [ 0.3, 0.28, 0.2 ], [ 0.42, 0.4, 0.32 ] ], share: 0.24, cover: 0.6, length: 0.12, up: 0.3, hollow: - 0.6, roughness: 0.65 },
		],
		water: [ 0.05, 0.22 ], damp: [ 0.62, 0.7 ], roughness: [ 0.74, 0.34 ],
	},
	grain: {
		side: 0.32, texels: 1024, rough: { length: 0.02, high: 0.0011, fall: 0.8 },
		grains: [ { size: 0.0016, high: 0.00022, differ: 0.22, share: 0.75 }, { size: 0.006, high: 0.0003, differ: 0.12, share: 0.4 } ],
		pits: [ { every: 0.009, radius: [ 0.0006, 0.0035 ], deep: 0.7, share: 0.45 } ],
		shade: 0.45, stain: 0.16,
	},
	weed: {
		places: { every: 0.075, from: [ - 0.12, - 0.04 ], to: [ 0.05, 0.2 ], facing: [ - 0.3, 0.9 ], share: 0.4, patch: 0.7 },
		fronds: [ 7, 16 ], foot: 0.035, length: [ 0.1, 0.24 ], width: 0.008, fork: 0.03, angle: 0.36, weight: 24,
		colour: [ [ 0.035, 0.02, 0.006 ], [ 0.12, 0.072, 0.012 ], [ 0.3, 0.21, 0.035 ] ],
	},
	shells: [
		// limpets, then barnacles
		{ places: { every: 0.12, from: [ 0, 0.05 ], to: [ 0.35, 0.8 ], facing: [ - 0.5, 1 ], share: 0.35, patch: 0.8 }, size: [ 0.007, 0.022 ], tall: 0.62, mouth: 0, ribs: 13, rib: 0.05, colour: [ [ 0.3, 0.26, 0.18 ], [ 0.5, 0.46, 0.36 ], [ 0, 0, 0 ] ], round: 26 },
		{ places: { every: 0.013, from: [ 0.02, 0.1 ], to: [ 0.3, 0.5 ], facing: [ - 0.6, 1 ], share: 0.3, patch: 0.22 }, size: [ 0.0025, 0.0065 ], tall: 0.8, mouth: 0.36, ribs: 6, rib: 0.07, colour: [ [ 0.34, 0.32, 0.26 ], [ 0.56, 0.54, 0.47 ], [ 0.05, 0.045, 0.035 ] ], round: 12 },
	],
};
