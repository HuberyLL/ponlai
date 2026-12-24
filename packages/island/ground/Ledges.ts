// The forest's rock: low ledges, thick in the bed and worn round, streaked by the rain that runs down them.
import type { GroundNumbers } from '../../render/data.ts';

export const MOSSY_LEDGES: GroundNumbers = {
	name: 'mossy-ledges',
	body: { kind: 'shelf', height: 0.9, rise: [ 0.6, 9 ], roll: [ [ 3.4, 0.5 ], [ 1.5, 0.15 ] ], edge: [ [ 3.4, 0.9 ], [ 1.2, 0.2 ] ], lean: 0.25, brow: 0.3 },
	box: [ - 3.6, 3.6, - 0.9, 3.6, - 6.4, 2.6 ],
	rock: {
		mass: {
			dip: 0.22, toward: 1.9, joints: [ 0.25, 1.7 ], warp: [ [ 3.2, 0.14, 0.12 ] ],
			cuts: [
				{ size: [ 0, 0, 0.5 ], uneven: 0.95, joined: 0.3, turn: 0, lean: 0, ends: true, proud: 0, loose: 0.12, wander: [ 0.3, 1.8 ], open: [ 0.04, 0 ] },
				{ size: [ 2, 1.2, 0 ], uneven: 0.95, joined: 0, turn: 0.3, lean: 0, ragged: true, ends: true, proud: 0.05, loose: 0.15, wander: [ 0.15, 2 ], open: [ 0, 0.04 ], pressed: true },
				{ size: [ 0.55, 0.4, 0.17 ], uneven: 0.95, joined: 0.3, turn: 0.5, lean: 0.15, ragged: true, ends: true, proud: 0.18, loose: 0.03, wander: [ 0.08, 1 ], open: [ 0, 0.004 ], pressed: true },
			],
			trim: 0.5,
		},
		wear: { fresh: 0.012, worn: 0.1, share: 0.75, length: 0.9 },
		relief: {
			sheets: [ { length: 1.1, piece: 0.11, high: 0.007, share: 0.4, worn: 0.7 }, { length: 0.35, piece: 0.035, high: 0.0025, share: 0.4, worn: 0.6 } ],
			dishes: [ { size: 0.42, deep: 0.06, worn: 0.75 }, { size: 0.15, deep: 0.024, worn: 0.7 }, { size: 0.052, deep: 0.008, worn: 0.6 }, { size: 0.02, deep: 0.0027, worn: 0.5 } ],
			flutes: { width: 0.026, run: 0.3, deep: 0.003, length: 0.7 }, grain: { length: 0.35, high: 0.012, fall: 0.95, least: 0.003 },
		},
	},
	skin: {
		beds: [ [ 0.6, 0.58, 0.46 ], [ 0.52, 0.51, 0.42 ], [ 0.65, 0.62, 0.49 ], [ 0.54, 0.48, 0.36 ] ],
		band: 0.4, differ: 0.12, drift: [ 0.7, 0.24 ], mottle: [ [ 0.11, 0.2 ], [ 0.04, 0.2 ], [ 0.015, 0.16 ] ],
		iron: { colour: [ 0.3, 0.15, 0.075 ], share: 0.2, length: 0.6 },
		grime: { colour: [ 0.055, 0.05, 0.032 ], most: 0.85 },
		edge: 0.2, top: 0.12,
		coats: [
			// what the rain leaves on steep faces, below the brow it runs over: brown and dark runs, broad, then as fine
			// as brush strokes, and pale ones where it has washed; algae in the damp; lichen on what looks up
			{ colour: [ [ 0.3, 0.25, 0.14 ], [ 0.1, 0.085, 0.048 ] ], share: 0.42, cover: 0.8, length: 0.075, streak: 6, gather: [ 0.9, 0.7 ], up: - 0.6, hollow: 0.8, roughness: 0.75 },
			{ colour: [ [ 0.38, 0.32, 0.19 ], [ 0.13, 0.11, 0.065 ] ], share: 0.5, cover: 0.8, length: 0.018, streak: 11, gather: [ 0.5, 0.7 ], up: - 0.6, hollow: 0.6, roughness: 0.75 },
			{ colour: [ [ 0.62, 0.6, 0.48 ], [ 0.7, 0.69, 0.58 ] ], share: 0.42, cover: 0.65, length: 0.022, streak: 9, gather: [ 0.4, 0.6 ], up: - 0.6, hollow: - 0.4, roughness: 0.8 },
			{ colour: [ [ 0.27, 0.26, 0.15 ], [ 0.12, 0.125, 0.055 ] ], share: 0.25, cover: 0.6, length: 0.4, streak: 2, hollow: 0.9, roughness: 0.8 },
			{ colour: [ [ 0.5, 0.51, 0.45 ], [ 0.57, 0.59, 0.53 ] ], share: 0.42, cover: 0.6, length: 0.08, gather: [ 0.6, 0.5 ], hollow: - 0.5, up: 0.5, roughness: 0.85 },
			{ colour: [ [ 0.14, 0.135, 0.095 ], [ 0.05, 0.048, 0.034 ] ], share: 0.3, cover: 0.7, length: 0.055, gather: [ 0.4, 0.7 ], roughness: 0.8 },
		],
		moss: { share: 0.42, length: 0.7, up: 0.35, hollow: 0.35, under: [ 0.05, 0.046, 0.026 ] },
		damp: [ 0.12, 0.6 ], roughness: [ 0.82, 0.4 ],
	},
	grain: {
		side: 0.32, texels: 1024, rough: { length: 0.024, high: 0.0012, fall: 0.8 },
		grains: [ { size: 0.0018, high: 0.00026, differ: 0.26, share: 0.8 }, { size: 0.007, high: 0.0003, differ: 0.14, share: 0.4 } ],
		pits: [ { every: 0.011, radius: [ 0.0006, 0.003 ], deep: 0.6, share: 0.3 } ], shade: 0.45, stain: 0.18,
	},
};
