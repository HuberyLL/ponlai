// The stream's stones: pebbles rolled round and of every colour, sorted over a sandy bed, and the boulders at its side.
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../../packages/render/ground.ts';

export const STREAM_PEBBLE: GroundNumbers = {
	name: 'stream-pebble',
	body: { kind: 'stone', half: [ 0.1, 0.048, 0.075 ], differ: 0.32, faces: 13, uneven: 0.32, round: 0.5 },
	box: [ - 0.14, 0.14, - 0.08, 0.08, - 0.11, 0.11 ],
	rock: {
		mass: { dip: 0, toward: 0, joints: [ 0, 1.57 ], warp: [], cuts: [], trim: 0 },
		wear: { fresh: 0.002, worn: 0.006, share: 0.8, length: 0.2 },
		relief: { sheets: [ { length: 0.2, piece: 0.05, high: 0.0022, share: 0.25, worn: 0.6 } ], dishes: [ { size: 0.06, deep: 0.002, worn: 0.5 } ], pits: [ { every: 0.02, radius: [ 0.001, 0.004 ], deep: 0.6, share: 0.2, crowd: 0.2 } ], grain: { length: 0.09, high: 0.0032, fall: 0.95, least: 0.002 } },
	},
	skin: {
		beds: [ [ 0.24, 0.2, 0.14 ], [ 0.15, 0.137, 0.11 ], [ 0.31, 0.245, 0.16 ], [ 0.21, 0.135, 0.083 ], [ 0.42, 0.38, 0.295 ], [ 0.165, 0.16, 0.115 ], [ 0.28, 0.175, 0.108 ], [ 0.34, 0.3, 0.23 ] ],
		band: 0.35, differ: 0.32, drift: [ 0.12, 0.2 ], mottle: [ [ 0.03, 0.2 ], [ 0.01, 0.18 ], [ 0.004, 0.14 ] ],
		iron: { colour: [ 0.2, 0.085, 0.03 ], share: 0.22, length: 0.12 },
		grime: { colour: [ 0.05, 0.045, 0.028 ], most: 0.6 }, edge: 0.15, top: 0.1,
		// the brown film that grows on what lies still in the light, and silt on top of it
		coats: [
			{ colour: [ [ 0.115, 0.092, 0.042 ], [ 0.055, 0.049, 0.022 ] ], share: 0.42, cover: 0.62, length: 0.05, up: 0.45, roughness: 0.7 },
			{ colour: [ [ 0.19, 0.155, 0.095 ], [ 0.25, 0.21, 0.135 ] ], share: 0.18, cover: 0.55, length: 0.05, up: 0.5, hollow: 0.5, roughness: 0.85 },
		],
		roughness: [ 0.62, 0.3 ],
	},
	grain: {
		side: 0.24, texels: 1024, rough: { length: 0.012, high: 0.0005, fall: 0.8 },
		grains: [ { size: 0.0014, high: 0.0001, differ: 0.3, share: 0.85 }, { size: 0.0045, high: 0.00015, differ: 0.2, share: 0.4 } ],
		pits: [ { every: 0.008, radius: [ 0.0004, 0.0018 ], deep: 0.6, share: 0.3 } ], shade: 0.35, stain: 0.18,
	},
};

/** The boulders at its side: smooth lobes with a crease between two. */
export const STREAM_ROCK: GroundNumbers = {
	name: 'stream-rock',
	body: { kind: 'stone', half: [ 0.62, 0.36, 0.46 ], differ: 0.12, faces: 10, uneven: 0.34, round: 0.35, at: [ 0, 0.04, 0 ] },
	box: [ - 0.95, 0.95, - 0.55, 0.8, - 0.8, 0.8 ],
	rock: {
		mass: {
			dip: 0.35, toward: 1, joints: [ 0.4, 1.9 ], warp: [ [ 0.9, 0.1, 0.1 ], [ 0.32, 0.034, 0.03 ], [ 0.1, 0.009, 0.008 ] ],
			cuts: [ { size: [ 0.85, 0.65, 0.5 ], uneven: 0.95, joined: 0.3, turn: 0.5, lean: 0.4, ragged: true, ends: true, proud: 0.24, loose: 0.03, wander: [ 0.08, 1 ], open: [ 0, 0.004 ], pressed: true } ],
			trim: 0.12,
		},
		wear: { fresh: 0.02, worn: 0.06, share: 0.75, length: 0.6 },
		relief: { sheets: [ { length: 0.8, piece: 0.4, high: 0.009, share: 0.3, worn: 0.8, lean: 0.08, ragged: 0.6 }, { length: 0.4, piece: 0.09, high: 0.003, share: 0.25, worn: 0.6, lean: 0.05 } ], dishes: [ { size: 0.8, deep: - 0.03, worn: 0.9 }, { size: 0.24, deep: 0.004, worn: 0.8 } ], pits: [ { every: 0.03, radius: [ 0.0015, 0.007 ], deep: 0.6, share: 0.2, crowd: 0.4 } ], grain: { length: 0.3, high: 0.008, fall: 0.95, least: 0.003 } },
	},
	skin: {
		beds: [ [ 0.27, 0.215, 0.145 ], [ 0.22, 0.18, 0.125 ], [ 0.33, 0.26, 0.17 ], [ 0.2, 0.155, 0.105 ] ],
		band: 0.5, differ: 0.2, drift: [ 0.4, 0.24 ], mottle: [ [ 0.08, 0.14 ], [ 0.03, 0.14 ], [ 0.01, 0.12 ] ],
		iron: { colour: [ 0.3, 0.15, 0.06 ], share: 0.3, length: 0.35 },
		grime: { colour: [ 0.05, 0.043, 0.025 ], most: 0.7 }, edge: 0.15, top: 0.1,
		coats: [
			{ colour: [ [ 0.1, 0.085, 0.045 ], [ 0.05, 0.045, 0.024 ] ], share: 0.8, cover: 0.85, length: 0.16, to: [ 0.05, 0.16 ], roughness: 0.4 },
			{ colour: [ [ 0.2, 0.17, 0.08 ], [ 0.12, 0.11, 0.045 ] ], share: 0.46, cover: 0.62, length: 0.14, hollow: 0.7, gather: [ 0.5, 0.6 ], roughness: 0.8 },
			{ colour: [ [ 0.13, 0.12, 0.085 ], [ 0.07, 0.066, 0.05 ] ], share: 0.34, cover: 0.7, length: 0.1, streak: 2.5, up: - 0.7, gather: [ 0.45, 0.6 ], roughness: 0.8 },
		],
		water: [ 0.6, 1.8 ], moss: { share: 0.24, length: 0.4, up: 1.3, hollow: 0.5, under: [ 0.12, 0.1, 0.05 ] }, roughness: [ 0.76, 0.26 ],
	},
	grain: STREAM_PEBBLE.grain,
};

/** One that stands in the spray: black, wet and broken, with a thin green skin on top. */
export const WET_BOULDER: GroundNumbers = {
	...STREAM_ROCK, name: 'wet-boulder',
	body: { kind: 'stone', half: [ 0.66, 0.38, 0.44 ], differ: 0.08, faces: 9, uneven: 0.34, round: 0.3, at: [ 0, 0.05, 0 ] },
	rock: {
		mass: STREAM_ROCK.rock.mass, wear: { fresh: 0.008, worn: 0.03, share: 0.6, length: 0.6 },
		relief: { sheets: [ { length: 0.8, piece: 0.2, high: 0.016, share: 0.4, worn: 0.8, lean: 0.14, ragged: 0.5 }, { length: 0.3, piece: 0.06, high: 0.004, share: 0.4, worn: 0.8, lean: 0.2 } ], dishes: [ { size: 0.3, deep: 0.03, worn: 0.8 } ], grain: { length: 0.2, high: 0.012, fall: 0.9, least: 0.003 } },
	},
	skin: {
		...STREAM_ROCK.skin, beds: [ [ 0.075, 0.07, 0.05 ], [ 0.055, 0.052, 0.04 ], [ 0.1, 0.09, 0.06 ] ],
		coats: [
			{ colour: [ [ 0.03, 0.03, 0.022 ], [ 0.016, 0.017, 0.013 ] ], share: 0.6, cover: 0.9, length: 0.2, hollow: 0.5, roughness: 0.3 },
			{ colour: [ [ 0.42, 0.37, 0.075 ], [ 0.27, 0.255, 0.05 ] ], share: 0.8, cover: 0.95, length: 0.07, gather: [ 0.5, 0.3 ], up: 2, roughness: 0.9 },
		],
		water: [ 2.5, 4.5 ], moss: { share: 0.4, length: 0.35, up: 1.3, hollow: 0.2, under: [ 0.22, 0.2, 0.045 ] }, roughness: [ 0.6, 0.16 ],
	},
};

/** The sand and silt the water leaves between the stones it has sorted. It ends sooner than they do, so that the outer ones lie
 * in the sand or soil beside the bed. */
export const PEBBLES: SurfaceNumbers = {
	name: 'pebbles', lies: { washed: [ 0.35, 0.9 ] }, thick: 0.06, apron: [ 0.1, 0.08 ], tread: [ 0, 0 ],
	swell: [ [ 1.9, 0.09 ] ], relief: { grain: { length: 0.12, high: 0.006, fall: 0.9, least: 0.012 } },
	skin: {
		beds: [ [ 0.24, 0.19, 0.12 ], [ 0.18, 0.143, 0.09 ], [ 0.32, 0.262, 0.175 ] ],
		band: 0.3, differ: 0, drift: [ 0.6, 0.2 ], mottle: [ [ 0.06, 0.12 ], [ 0.02, 0.14 ] ],
		grime: { colour: [ 0.07, 0.06, 0.036 ], most: 0.8 }, edge: 0.1, top: 0,
		coats: [ { colour: [ [ 0.11, 0.09, 0.047 ], [ 0.07, 0.06, 0.03 ] ], share: 0.4, cover: 0.65, length: 0.3, hollow: 0.5, roughness: 0.8 } ],
		roughness: [ 0.85, 0.5 ],
	},
	grain: {
		side: 0.24, texels: 1024, rough: { length: 0.03, high: 0.0012, fall: 0.9 },
		grains: [ { size: 0.0022, high: 0.0007, differ: 0.4, share: 0.95 }, { size: 0.007, high: 0.0018, differ: 0.45, share: 0.3 } ], pits: [], shade: 0.4, stain: 0.12,
	},
};

// (the smaller ones cover the bed several times over, so only well outside it do they thin out: their share grows that slowly)
export const STREAM_STONES: readonly StoneSet[] = [
	{ kind: 'stream-pebble', lies: { washed: [ 0.1, 0.9 ] }, grown: [ 0.66, 0.36, 0.24 ], each: 12, size: [ 0.72, 0.2 ], cover: 0.34, more: 3.1, gather: [ 1.6, 0.4 ], sunk: [ 0.4, 0.68 ], heaped: 0.95, trod: 0.8 },
	{ kind: 'stream-pebble', lies: { washed: [ 0, 2.2 ] }, grown: [ 0.24, 0.12 ], each: 12, size: [ 0.24, 0.08 ], cover: 1.2, more: 4, gather: [ 0.9, 0.2 ], sunk: [ 0.2, 0.5 ], heaped: 0.95, trod: 0.8 },
	{ kind: 'stream-pebble', lies: { washed: [ 0, 2.8 ] }, grown: [ 0.08, 0.04 ], each: 9, size: [ 0.075, 0.02 ], cover: 2, more: 4, gather: [ 0.8, 0.1 ], sunk: [ 0.1, 0.4 ], heaped: 0.9, trod: 0.8 },
	// those a high water has carried out beside its bed, the farther the fewer, sunk in whatever lies there
	{ kind: 'stream-pebble', lies: { washed: [ 0.01, 0.4 ] }, grown: [ 0.36, 0.24, 0.12, 0.04 ], each: 12, size: [ 0.34, 0.02 ], cover: 0.16, more: 4.4, gather: [ 0.8, 0.7 ], sunk: [ 0.45, 0.8 ], heaped: 0.2 },
];
