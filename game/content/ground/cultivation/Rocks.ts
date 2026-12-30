// The rock faces of the cultivation world: the pale peaks sects are built on, the warm pillars of the outer lands, slabs that lie on a
// summit like stacked trays, red badlands, black needles, caves, veins of spirit jade, what a volcano leaves, and the walls of the north.
import type { GroundNumbers } from '../../../../packages/render/ground.ts';
import { CLIFF } from '../Cliff.ts';
import { LIMESTONE } from '../Limestone.ts';
import type { Coat, Skin } from './Basis.ts';

type Rock = GroundNumbers;
const { rock: TALL } = CLIFF, { rock: BEDDED } = LIMESTONE;
/** A face as it stands in a cliff: great plumb blocks and the slabs split off them. */
const tall = ( name: string, skin: Skin, rock: Partial<Rock[ 'rock' ]> = {}, grain: Rock[ 'grain' ] = CLIFF.grain ): Rock => ( { ...CLIFF, name, rock: { ...TALL, ...rock }, skin, grain } );

/** The black that water draws down a face it always takes the same way over, and the white where it has dried. */
const INK: Coat = { colour: [ [ 0.12, 0.12, 0.115 ], [ 0.045, 0.046, 0.045 ] ], share: 0.42, cover: 0.85, length: 0.55, streak: 12, gather: [ 9, 0.75 ], up: - 0.4, hollow: 0.6, roughness: 0.72 };
const FINE_INK: Coat = { ...INK, length: 0.14, streak: 16, share: 0.36, cover: 0.65, gather: [ 4, 0.8 ] };

const PEAK_SKIN: Skin = {
	beds: [ [ 0.37, 0.365, 0.335 ], [ 0.3, 0.3, 0.282 ], [ 0.44, 0.43, 0.395 ], [ 0.34, 0.315, 0.262 ] ],
	band: 7, differ: 0.2, drift: [ 7, 0.18 ], mottle: [ [ 2, 0.12 ], [ 0.6, 0.14 ], [ 0.18, 0.14 ], [ 0.05, 0.1 ] ],
	iron: { colour: [ 0.36, 0.265, 0.155 ], share: 0.24, length: 4 }, grime: { colour: [ 0.055, 0.056, 0.05 ], most: 0.85 }, edge: 0.22, top: 0.08,
	coats: [ INK, FINE_INK, { colour: [ [ 0.52, 0.515, 0.48 ], [ 0.6, 0.595, 0.56 ] ], share: 0.3, cover: 0.55, length: 0.4, streak: 9, gather: [ 6, 0.8 ], up: - 0.4, hollow: - 0.4, roughness: 0.85 }, { colour: [ [ 0.2, 0.215, 0.105 ], [ 0.125, 0.15, 0.055 ] ], share: 0.3, cover: 0.65, length: 0.8, sharp: 1.6, gather: [ 5, 0.8 ], hollow: 0.5, up: 1, roughness: 0.92 } ],
	moss: { share: 0.46, length: 4, up: 1.9, hollow: 0.6, under: [ 0.072, 0.092, 0.03 ] }, roughness: [ 0.86, 0.35 ],
};

export const PEAK_ROCK = tall( 'peak-rock', PEAK_SKIN );

/** The same in winter: snow on whatever looks up, blown into the cracks. */
export const SNOW_ROCK = tall( 'snow-rock', {
	...PEAK_SKIN, beds: [ [ 0.2, 0.205, 0.212 ], [ 0.15, 0.156, 0.166 ], [ 0.26, 0.262, 0.262 ], [ 0.18, 0.172, 0.162 ] ], moss: undefined,
	coats: [ INK, { colour: [ [ 0.6, 0.66, 0.72 ], [ 0.78, 0.82, 0.86 ] ], share: 0.24, cover: 0.7, length: 0.4, sharp: 2, gather: [ 3, 0.7 ], hollow: 1, up: 0.9, roughness: 0.75 }, { colour: [ [ 0.8, 0.84, 0.88 ], [ 0.86, 0.88, 0.91 ] ], share: 0.3, cover: 1, length: 0.6, sharp: 3, gather: [ 4, 0.3 ], hollow: 0.3, up: 2.6, roughness: 0.72 } ],
} );

/** Pillars of the outer lands: sandstone, rounded by wind and striped by its beds. */
export const OCHRE_ROCK = tall( 'ochre-rock', {
	beds: [ [ 0.43, 0.285, 0.15 ], [ 0.36, 0.225, 0.112 ], [ 0.5, 0.36, 0.205 ], [ 0.4, 0.235, 0.115 ], [ 0.47, 0.375, 0.25 ] ],
	band: 0.85, differ: 0.12, drift: [ 5, 0.2 ], mottle: [ [ 1.6, 0.12 ], [ 0.5, 0.14 ], [ 0.15, 0.12 ], [ 0.05, 0.1 ] ],
	iron: { colour: [ 0.4, 0.195, 0.085 ], share: 0.4, length: 3 }, grime: { colour: [ 0.1, 0.066, 0.038 ], most: 0.85 }, edge: 0.2, top: 0.1,
	coats: [ { ...INK, colour: [ [ 0.2, 0.125, 0.07 ], [ 0.085, 0.056, 0.036 ] ], share: 0.36 }, { ...FINE_INK, colour: [ [ 0.26, 0.165, 0.09 ], [ 0.13, 0.085, 0.05 ] ] }, { colour: [ [ 0.55, 0.42, 0.265 ], [ 0.6, 0.48, 0.32 ] ], share: 0.3, cover: 0.5, length: 0.6, streak: 3, gather: [ 5, 0.8 ], hollow: - 0.4, roughness: 0.9 } ],
	moss: { share: 0.2, length: 3, up: 1.6, hollow: 0.6, under: [ 0.13, 0.115, 0.045 ] }, roughness: [ 0.9, 0.4 ],
}, {
	wear: { fresh: 0.06, worn: 0.24, share: 0.45, length: 6 },
	slabs: [ { length: 26, piece: 7, high: 0.6, share: 0, tall: 2.4, slant: 0.1, ragged: 0.25, lean: 0.05 } ],
	relief: { layers: { size: 0.5, depth: 0.26, length: 7 }, sheets: [ { length: 4, piece: 0.9, high: 0.07, share: 0.25, worn: 0.8, tall: 0.6, ragged: 0.5, lean: 0.05 } ], pits: [ { every: 0.7, radius: [ 0.04, 0.24 ], deep: 0.6, share: 0.4, crowd: 3 } ], flutes: { width: 0.7, run: 7, deep: 0.05, length: 8 }, grain: { length: 2.2, high: 0.06, fall: 0.9, least: 0.03 } },
} );

/** Badlands: soft red beds, cut to ribs by every rain. */
export const RED_ROCK = tall( 'red-rock', {
	beds: [ [ 0.33, 0.13, 0.07 ], [ 0.27, 0.098, 0.052 ], [ 0.4, 0.18, 0.1 ], [ 0.46, 0.27, 0.17 ], [ 0.3, 0.115, 0.066 ] ],
	band: 0.6, differ: 0.1, drift: [ 4, 0.2 ], mottle: [ [ 1.2, 0.12 ], [ 0.4, 0.12 ], [ 0.12, 0.12 ], [ 0.04, 0.1 ] ], grime: { colour: [ 0.085, 0.032, 0.02 ], most: 0.8 }, edge: 0.24, top: 0.1,
	coats: [ { ...INK, colour: [ [ 0.17, 0.065, 0.04 ], [ 0.08, 0.036, 0.026 ] ], share: 0.3 }, { colour: [ [ 0.44, 0.22, 0.125 ], [ 0.5, 0.28, 0.165 ] ], share: 0.3, cover: 0.55, length: 0.7, streak: 2.5, gather: [ 4, 0.8 ], hollow: - 0.4, roughness: 0.94 } ], roughness: [ 0.94, 0.45 ],
}, {
	wear: { fresh: 0.07, worn: 0.26, share: 0.6, length: 5 }, slabs: [ { length: 20, piece: 5, high: 0.5, share: 0, tall: 1.6, ragged: 0.3, lean: 0.06 } ],
	relief: { layers: { size: 0.34, depth: 0.14, length: 6 }, flutes: { width: 1.1, run: 9, deep: 0.42, length: 12 }, dishes: [ { size: 0.5, deep: 0.03, worn: 0.8 } ], grain: { length: 1.6, high: 0.07, fall: 0.85, least: 0.02 } },
} );

/** The needles of a hostile land: nearly black, broken sharp and never worn. */
export const BLACK_ROCK = tall( 'black-rock', {
	beds: [ [ 0.062, 0.062, 0.068 ], [ 0.045, 0.046, 0.052 ], [ 0.088, 0.086, 0.088 ], [ 0.07, 0.058, 0.054 ] ],
	band: 5, differ: 0.26, drift: [ 6, 0.2 ], mottle: [ [ 1.6, 0.16 ], [ 0.5, 0.18 ], [ 0.15, 0.16 ], [ 0.05, 0.12 ] ], iron: { colour: [ 0.115, 0.056, 0.036 ], share: 0.3, length: 3 }, grime: { colour: [ 0.016, 0.016, 0.018 ], most: 0.85 }, edge: 0.55, top: 0.15,
	coats: [ { colour: [ [ 0.16, 0.162, 0.168 ], [ 0.22, 0.222, 0.226 ] ], share: 0.26, cover: 0.45, length: 0.4, streak: 5, gather: [ 5, 0.8 ], hollow: - 0.5, roughness: 0.85 }, { ...FINE_INK, colour: [ [ 0.03, 0.03, 0.033 ], [ 0.015, 0.015, 0.017 ] ] } ], roughness: [ 0.62, 0.25 ],
}, {
	wear: { fresh: 0.018, worn: 0.045, share: 0.2, length: 8 },
	slabs: [ { length: 22, piece: 6, high: 1, share: 0, tall: 3.4, slant: 0.2, ragged: 0.12, lean: 0.12 }, { length: 9, piece: 2.6, high: 0.24, share: 0, tall: 3.4, slant: - 0.15, ragged: 0.1, lean: 0.08 } ],
	relief: { sheets: [ { length: 4, piece: 1.5, high: 0.05, share: 0.3, worn: 1, tall: 2.4, slant: 0.2, ragged: 0.12, lean: 0.05 }, { length: 1.6, piece: 0.55, high: 0.02, share: 0.3, worn: 1, tall: 1.9, ragged: 0.15, lean: 0.06 } ], grain: { length: 1.6, high: 0.03, fall: 0.9, least: 0.03 } },
} );

/** Rock that a mountain's fire left: full of bubbles, black, rusted where it has lain longest. */
export const FIRE_ROCK = tall( 'fire-rock', {
	beds: [ [ 0.066, 0.058, 0.054 ], [ 0.046, 0.042, 0.041 ], [ 0.09, 0.074, 0.065 ], [ 0.115, 0.066, 0.044 ] ],
	band: 2.4, differ: 0.2, drift: [ 4, 0.22 ], mottle: [ [ 1, 0.16 ], [ 0.3, 0.16 ], [ 0.1, 0.16 ], [ 0.035, 0.12 ] ], iron: { colour: [ 0.2, 0.082, 0.038 ], share: 0.42, length: 2.4 }, grime: { colour: [ 0.016, 0.014, 0.014 ], most: 0.85 }, edge: 0.4, top: 0.1,
	coats: [ { colour: [ [ 0.17, 0.158, 0.148 ], [ 0.24, 0.226, 0.212 ] ], share: 0.3, cover: 0.55, length: 0.5, gather: [ 4, 0.8 ], up: 0.8, roughness: 0.95 } ], roughness: [ 0.9, 0.4 ],
}, {
	wear: { fresh: 0.035, worn: 0.11, share: 0.35, length: 6 },
	relief: { dishes: [ { size: 1.2, deep: - 0.1, worn: 0.8 }, { size: 0.36, deep: 0.05, worn: 0.8 } ], pits: [ { every: 0.22, radius: [ 0.02, 0.085 ], deep: 0.7, share: 0.7, crowd: 1.6 }, { every: 0.09, radius: [ 0.008, 0.034 ], deep: 0.7, share: 0.6, crowd: 0.8 } ], grain: { length: 1.2, high: 0.07, fall: 0.8, least: 0.02 } },
} );

/** Walls of ice, higher than a tower: blue where they are thick, white where they have cracked and where snow lies. */
export const ICE_ROCK = tall( 'ice-rock', {
	beds: [ [ 0.46, 0.59, 0.67 ], [ 0.36, 0.51, 0.61 ], [ 0.57, 0.68, 0.74 ], [ 0.5, 0.62, 0.69 ] ],
	band: 3, differ: 0.16, drift: [ 4, 0.16 ], mottle: [ [ 1, 0.07 ], [ 0.25, 0.05 ] ], grime: { colour: [ 0.13, 0.29, 0.42 ], most: 0.75 }, edge: 0.28, top: 0.1,
	coats: [ { colour: [ [ 0.6, 0.74, 0.79 ], [ 0.76, 0.84, 0.87 ] ], share: 0.36, cover: 0.65, length: 0.5, streak: 6, gather: [ 4, 0.8 ], roughness: 0.35 }, { colour: [ [ 0.8, 0.84, 0.88 ], [ 0.86, 0.88, 0.91 ] ], share: 0.3, cover: 1, length: 0.6, sharp: 3, gather: [ 4, 0.4 ], up: 2.4, hollow: 0.2, roughness: 0.72 } ], roughness: [ 0.16, 0.08 ], soaks: 0,
}, {
	wear: { fresh: 0.03, worn: 0.16, share: 0.55, length: 4 }, slabs: [ { length: 18, piece: 4.5, high: 0.8, share: 0, tall: 3, slant: 0.1, ragged: 0.1, lean: 0.1 } ],
	relief: { sheets: [ { length: 3, piece: 0.8, high: 0.08, share: 0.25, worn: 0.6, tall: 2.4, ragged: 0.15, lean: 0.12 } ], flutes: { width: 0.34, run: 4, deep: 0.09, length: 4 }, dishes: [ { size: 0.7, deep: 0.03, worn: 0.9 } ], grain: { length: 1.2, high: 0.016, fall: 1.1, least: 0.04 } },
}, { side: 2.4, texels: 1024, rough: { length: 0.3, high: 0.004, fall: 1 }, grains: [], pits: [ { every: 0.12, radius: [ 0.003, 0.012 ], deep: 0.3, share: 0.2 } ], shade: 0.1, stain: 0.04 } );

/** A summit's shelves: thin even beds that have split off each other, so that a mountain ends in trays of stone. */
export const SHELF_ROCK: Rock = {
	...LIMESTONE, name: 'shelf-rock',
	rock: {
		...BEDDED,
		mass: { ...BEDDED.mass, dip: 0.05, cuts: [ { ...BEDDED.mass.cuts[ 0 ], size: [ 0, 0, 0.24 ], loose: 0.2, wander: [ 0.42, 1.6 ], open: [ 0.03, 0 ] }, { ...BEDDED.mass.cuts[ 1 ], size: [ 1.7, 1.1, 0 ] }, { ...BEDDED.mass.cuts[ 2 ], size: [ 0.5, 0.36, 0.1 ] } ] },
		wear: { fresh: 0.01, worn: 0.034, share: 0.4, length: 0.9 },
		relief: { ...BEDDED.relief, layers: { size: 0.05, depth: 0.022, length: 1.2 } },
	},
	skin: {
		...LIMESTONE.skin, beds: [ [ 0.33, 0.305, 0.25 ], [ 0.26, 0.245, 0.208 ], [ 0.4, 0.368, 0.3 ], [ 0.3, 0.25, 0.175 ] ], band: 0.24, differ: 0.16, iron: { colour: [ 0.32, 0.2, 0.1 ], share: 0.22, length: 0.7 },
		coats: [ { ...LIMESTONE.skin.coats[ 0 ], colour: [ [ 0.17, 0.155, 0.12 ], [ 0.07, 0.066, 0.055 ] ] }, { ...LIMESTONE.skin.coats[ 4 ], colour: [ [ 0.42, 0.42, 0.37 ], [ 0.5, 0.5, 0.44 ] ] }, { ...LIMESTONE.skin.coats[ 5 ] }, { ...LIMESTONE.skin.coats[ 6 ], colour: [ [ 0.32, 0.24, 0.145 ], [ 0.25, 0.185, 0.11 ] ], share: 0.12 } ],
		moss: { share: 0.26, length: 0.7, up: 0.5, hollow: 0.5, under: [ 0.085, 0.09, 0.036 ] },
	},
};

/** The inside of a mountain: worn round by water that still runs over it, white where lime has come out. */
export const CAVE_ROCK: Rock = {
	...LIMESTONE, name: 'cave-rock',
	rock: {
		...BEDDED, wear: { fresh: 0.035, worn: 0.1, share: 0.7, length: 1 },
		relief: { dishes: [ { size: 0.6, deep: 0.07, worn: 0.9 }, { size: 0.2, deep: 0.022, worn: 0.9 }, { size: 0.06, deep: 0.004, worn: 0.8 } ], flutes: { width: 0.09, run: 0.8, deep: 0.018, length: 1 }, pits: [ { every: 0.16, radius: [ 0.01, 0.05 ], deep: 0.7, share: 0.35, crowd: 0.8 } ], grain: { length: 0.3, high: 0.012, fall: 0.95, least: 0.003 } },
	},
	skin: {
		...LIMESTONE.skin, beds: [ [ 0.155, 0.142, 0.118 ], [ 0.115, 0.108, 0.094 ], [ 0.2, 0.18, 0.146 ], [ 0.165, 0.128, 0.088 ] ], iron: { colour: [ 0.19, 0.105, 0.052 ], share: 0.26, length: 0.8 }, grime: { colour: [ 0.026, 0.025, 0.021 ], most: 0.85 },
		coats: [ { ...LIMESTONE.skin.coats[ 0 ], colour: [ [ 0.07, 0.066, 0.056 ], [ 0.03, 0.029, 0.026 ] ], length: 0.12 }, { colour: [ [ 0.4, 0.375, 0.315 ], [ 0.55, 0.52, 0.45 ] ], share: 0.2, cover: 0.75, length: 0.1, streak: 7, gather: [ 0.9, 0.9 ], up: - 0.3, hollow: - 0.4, roughness: 0.5 } ],
		moss: undefined, damp: [ 0.5, 0.7 ], roughness: [ 0.62, 0.22 ],
	},
};

/** A vein of spirit jade laid open: broken to crystal faces, deep green, clouded with white. */
export const JADE_ROCK: Rock = {
	...LIMESTONE, name: 'jade-rock',
	rock: {
		mass: {
			dip: 0.5, toward: 1.2, joints: [ 0.3, 1.5 ], warp: [ [ 2.4, 0.06, 0.06 ] ],
			cuts: [
				{ size: [ 0.9, 0.7, 2.2 ], uneven: 0.95, joined: 0.2, turn: 0.3, lean: 0.25, ragged: true, ends: true, proud: 0, loose: 0.22, wander: [ 0.3, 1.5 ], open: [ 0, 0.02 ], pressed: true },
				{ size: [ 0.42, 0.34, 1 ], uneven: 0.95, joined: 0.2, turn: 0.35, lean: 0.2, ragged: true, ends: true, proud: 0.015, loose: 0.08, wander: [ 0.1, 0.8 ], open: [ 0, 0.006 ], pressed: true },
			],
			trim: 0.5,
		},
		wear: { fresh: 0.009, worn: 0.014, share: 0.3, length: 0.8 },
		// ( few chips and flat ones: many that lean make kneaded clay of it )
		relief: { sheets: [ { length: 0.9, piece: 0.4, high: 0.01, share: 0.2, worn: 1, tall: 1.8, ragged: 0.04, lean: 0.03 } ], grain: { length: 0.3, high: 0.002, fall: 1, least: 0.01 } },
	},
	skin: {
		beds: [ [ 0.13, 0.27, 0.185 ], [ 0.08, 0.19, 0.13 ], [ 0.23, 0.36, 0.265 ], [ 0.4, 0.48, 0.38 ], [ 0.1, 0.215, 0.165 ] ],
		band: 0.5, differ: 0.24, drift: [ 0.6, 0.24 ], mottle: [ [ 0.2, 0.1 ], [ 0.04, 0.06 ] ], grime: { colour: [ 0.02, 0.06, 0.042 ], most: 0.8 }, edge: 0.3, top: 0.05,
		coats: [ { colour: [ [ 0.38, 0.48, 0.39 ], [ 0.6, 0.66, 0.57 ] ], share: 0.3, cover: 0.6, length: 0.42, streak: 2.6, gather: [ 1.1, 0.8 ], roughness: 0.26 }, { colour: [ [ 0.13, 0.115, 0.09 ], [ 0.085, 0.075, 0.06 ] ], share: 0.16, cover: 0.9, length: 0.3, sharp: 3, gather: [ 1.2, 0.9 ], hollow: 0.6, roughness: 0.85 } ],
		roughness: [ 0.3, 0.1 ],
	},
	grain: { side: 0.32, texels: 1024, rough: { length: 0.05, high: 0.0003, fall: 0.9 }, grains: [], pits: [], cracks: { size: 0.06, width: 0.0006, deep: 0.0004, share: 0.3 }, shade: 0.2, stain: 0.1 },
};
/** The bits that lie before it. */
export const JADE_BIT: Rock = {
	...JADE_ROCK, name: 'jade-bit', body: { kind: 'stone', half: [ 0.05, 0.026, 0.032 ], differ: 0.45, faces: 7, uneven: 0.55, round: 0.02 }, box: [ - 0.08, 0.08, - 0.05, 0.05, - 0.07, 0.07 ],
	rock: { mass: { dip: 0, toward: 0, joints: [ 0, 1.57 ], warp: [], cuts: [], trim: 0 }, wear: { fresh: 0.0005, worn: 0.0014, share: 0.2, length: 0.05 }, relief: { sheets: [ { length: 0.06, piece: 0.02, high: 0.001, share: 0.3, worn: 1, ragged: 0.06, lean: 0.12 } ] } },
	skin: { ...JADE_ROCK.skin, band: 0.2, drift: [ 0.08, 0.24 ], mottle: [ [ 0.02, 0.14 ] ], coats: [ { ...JADE_ROCK.skin.coats[ 0 ], length: 0.03, gather: undefined } ] },
};

