// The stream's stones: pebbles rolled round and of every colour, sorted over a sandy bed, and the boulders at its side.
import type { GroundNumbers, StoneSet, SurfaceNumbers } from '../../render/data.ts';

export const STREAM_PEBBLE: GroundNumbers = {
	name: 'stream-pebble',
	body: { kind: 'stone', half: [ 0.1, 0.05, 0.076 ], differ: 0.24, faces: 15, uneven: 0.24, round: 0.75 },
	box: [ - 0.14, 0.14, - 0.08, 0.08, - 0.11, 0.11 ],
	rock: {
		mass: { dip: 0, toward: 0, joints: [ 0, 1.57 ], warp: [], cuts: [], trim: 0 },
		wear: { fresh: 0.002, worn: 0.006, share: 0.8, length: 0.2 },
		relief: { sheets: [ { length: 0.2, piece: 0.05, high: 0.0022, share: 0.25, worn: 0.6 } ], dishes: [ { size: 0.06, deep: 0.002, worn: 0.5 } ], pits: [ { every: 0.02, radius: [ 0.001, 0.004 ], deep: 0.6, share: 0.2, crowd: 0.2 } ], grain: { length: 0.09, high: 0.0032, fall: 0.95, least: 0.002 } },
	},
	skin: {
		beds: [ [ 0.16, 0.135, 0.095 ], [ 0.1, 0.092, 0.074 ], [ 0.21, 0.165, 0.105 ], [ 0.14, 0.09, 0.055 ], [ 0.29, 0.26, 0.2 ], [ 0.11, 0.108, 0.075 ], [ 0.19, 0.115, 0.07 ] ],
		band: 0.35, differ: 0.32, drift: [ 0.12, 0.2 ], mottle: [ [ 0.03, 0.2 ], [ 0.01, 0.18 ], [ 0.004, 0.14 ] ],
		iron: { colour: [ 0.2, 0.085, 0.03 ], share: 0.22, length: 0.12 },
		grime: { colour: [ 0.05, 0.045, 0.028 ], most: 0.6 }, edge: 0.15, top: 0.1,
		// the brown film that grows on what lies still in the light, and silt on top of it
		coats: [
			{ colour: [ [ 0.115, 0.092, 0.042 ], [ 0.055, 0.049, 0.022 ] ], share: 0.66, cover: 0.7, length: 0.05, up: 0.45, roughness: 0.7 },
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
export const STREAM_BOULDER: GroundNumbers = {
	name: 'stream-boulder',
	body: { kind: 'stone', half: [ 0.62, 0.36, 0.46 ], differ: 0.12, faces: 11, uneven: 0.26, round: 0.55, at: [ 0, 0.04, 0 ] },
	box: [ - 0.95, 0.95, - 0.55, 0.8, - 0.8, 0.8 ],
	rock: {
		mass: { dip: 0.2, toward: 1, joints: [ 0.4, 1.9 ], warp: [ [ 0.9, 0.05, 0.05 ] ], cuts: [], trim: 0 },
		wear: { fresh: 0.01, worn: 0.045, share: 0.85, length: 0.6 },
		relief: { sheets: [ { length: 0.7, piece: 0.16, high: 0.005, share: 0.25, worn: 0.6, lean: 0.05 } ], dishes: [ { size: 0.55, deep: - 0.11, worn: 0.9 }, { size: 0.16, deep: - 0.01, worn: 0.6 } ], pits: [ { every: 0.03, radius: [ 0.0015, 0.007 ], deep: 0.6, share: 0.2, crowd: 0.4 } ], grain: { length: 0.3, high: 0.012, fall: 0.95, least: 0.003 } },
	},
	skin: {
		beds: [ [ 0.33, 0.245, 0.15 ], [ 0.28, 0.215, 0.135 ], [ 0.37, 0.275, 0.165 ], [ 0.25, 0.19, 0.12 ] ],
		band: 0.5, differ: 0.12, drift: [ 0.4, 0.18 ], mottle: [ [ 0.08, 0.14 ], [ 0.03, 0.14 ], [ 0.01, 0.12 ] ],
		iron: { colour: [ 0.3, 0.15, 0.06 ], share: 0.3, length: 0.35 },
		grime: { colour: [ 0.05, 0.043, 0.025 ], most: 0.7 }, edge: 0.15, top: 0.1,
		coats: [
			{ colour: [ [ 0.1, 0.085, 0.045 ], [ 0.05, 0.045, 0.024 ] ], share: 0.8, cover: 0.85, length: 0.16, to: [ 0.05, 0.16 ], roughness: 0.4 },
			{ colour: [ [ 0.2, 0.17, 0.08 ], [ 0.12, 0.11, 0.045 ] ], share: 0.3, cover: 0.5, length: 0.12, hollow: 0.6, gather: [ 0.5, 0.6 ], roughness: 0.75 },
		],
		water: [ 0.05, 0.14 ], roughness: [ 0.66, 0.22 ],
	},
	grain: STREAM_PEBBLE.grain,
};

/** One that stands in the spray: black, wet and broken, with a thin green skin on top. */
export const WET_BOULDER: GroundNumbers = {
	...STREAM_BOULDER, name: 'wet-boulder',
	body: { kind: 'stone', half: [ 0.66, 0.38, 0.44 ], differ: 0.08, faces: 9, uneven: 0.34, round: 0.3, at: [ 0, 0.05, 0 ] },
	rock: {
		mass: STREAM_BOULDER.rock.mass, wear: { fresh: 0.008, worn: 0.03, share: 0.6, length: 0.6 },
		relief: { sheets: [ { length: 0.8, piece: 0.2, high: 0.016, share: 0.4, worn: 0.8, lean: 0.14, ragged: 0.5 }, { length: 0.3, piece: 0.06, high: 0.004, share: 0.4, worn: 0.8, lean: 0.2 } ], dishes: [ { size: 0.3, deep: 0.03, worn: 0.8 } ], grain: { length: 0.2, high: 0.012, fall: 0.9, least: 0.003 } },
	},
	skin: {
		...STREAM_BOULDER.skin, beds: [ [ 0.075, 0.07, 0.05 ], [ 0.055, 0.052, 0.04 ], [ 0.1, 0.09, 0.06 ] ],
		coats: [
			{ colour: [ [ 0.03, 0.03, 0.022 ], [ 0.016, 0.017, 0.013 ] ], share: 0.6, cover: 0.9, length: 0.2, hollow: 0.5, roughness: 0.3 },
			{ colour: [ [ 0.42, 0.37, 0.075 ], [ 0.27, 0.255, 0.05 ] ], share: 0.8, cover: 0.95, length: 0.07, gather: [ 0.5, 0.3 ], up: 2, roughness: 0.9 },
		],
		water: [ 0.2, 0.36 ], moss: { share: 0.4, length: 0.35, up: 1.3, hollow: 0.2, under: [ 0.22, 0.2, 0.045 ] }, roughness: [ 0.6, 0.16 ],
	},
};

/** The sand and silt the water leaves between the stones it has sorted. */
export const PEBBLES: SurfaceNumbers = {
	name: 'pebbles', lies: { washed: [ 0.2, 0.6 ] }, thick: 0.06, apron: [ 0.1, 0.08 ], tread: [ 0, 0 ],
	relief: { grain: { length: 0.12, high: 0.006, fall: 0.9, least: 0.012 } },
	skin: {
		beds: [ [ 0.12, 0.092, 0.056 ], [ 0.095, 0.074, 0.046 ], [ 0.15, 0.118, 0.074 ] ],
		band: 0.3, differ: 0, drift: [ 0.6, 0.2 ], mottle: [ [ 0.06, 0.12 ], [ 0.02, 0.14 ] ],
		grime: { colour: [ 0.07, 0.06, 0.036 ], most: 0.8 }, edge: 0.1, top: 0,
		coats: [ { colour: [ [ 0.085, 0.07, 0.034 ], [ 0.05, 0.044, 0.02 ] ], share: 0.5, cover: 0.7, length: 0.3, roughness: 0.8 } ],
		roughness: [ 0.85, 0.5 ],
	},
	grain: {
		side: 0.24, texels: 1024, rough: { length: 0.03, high: 0.0012, fall: 0.9 },
		grains: [ { size: 0.0022, high: 0.0007, differ: 0.4, share: 0.95 }, { size: 0.007, high: 0.0018, differ: 0.45, share: 0.3 } ], pits: [], shade: 0.4, stain: 0.12,
	},
};

export const STREAM_STONES: readonly StoneSet[] = [
	{ kind: 'stream-pebble', on: [ 'pebbles' ], grown: [ 0.66, 0.36, 0.24 ], each: 12, size: [ 0.72, 0.2 ], cover: 0.5, more: 2.6, gather: [ 1.6, 0.25 ], sunk: [ 0.4, 0.68 ], heaped: 0.95 },
	{ kind: 'stream-pebble', on: [ 'pebbles' ], grown: [ 0.24, 0.12 ], each: 12, size: [ 0.24, 0.08 ], cover: 1.2, more: 4, gather: [ 0.9, 0.12 ], sunk: [ 0.2, 0.5 ], heaped: 0.95 },
	{ kind: 'stream-pebble', on: [ 'pebbles' ], grown: [ 0.08, 0.04 ], each: 9, size: [ 0.075, 0.02 ], cover: 2, more: 4, gather: [ 0.8, 0.1 ], sunk: [ 0.1, 0.4 ], heaped: 0.9 },
];
