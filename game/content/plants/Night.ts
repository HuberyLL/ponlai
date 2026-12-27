// What shines by night: bamboo shoots with a light in them, a great white flower that opens in the
// dark, and the light that some of the wood's own plants get.
//
// The light is a layer (`Glow` in packages/render/vegetation/grown/Surface.ts) that any plant may
// have: `shining` gives it to one that is there already, and leaves its shape and its look by day as
// they are. The two that stand here for the first time are plants without it too: by day the shoots
// are brown and freckled, the flower hangs shut.
import type { Blade, Cluster, Glow, PlantNumbers, Ring, Shoot, Turned } from '../../../packages/render/plants.ts';
import { SWORD_FERN } from './Fern.ts';
import { CUSHION_MOSS, ROUND_LEAF } from './Ground.ts';
import { stalk } from './Stalk.ts';
import { LIANAS } from './Vines.ts';

// ---- the lamp shoots (a bamboo's young culms): five to nine shoots of 12 to 45 cm by 4 to 9, each wrapped in ten stiff sheaths that stand by turns to either side and end in a small curled leaf; brown and violet, freckled, their margins thin as paper; by night the light in them comes out along every seam
const SHEATH_OUTLINE = { widest: 0.1, base: 0.3, tip: 0.6, foot: 0.97, end: 0.12 };
const SHEATH_LEAF: Blade = { kind: 'blade', surface: 'sheath', length: 0.058, width: 0.0125, outline: { widest: 0.12, base: 0.3, tip: 0.95, foot: 0.75 }, rows: 16, columns: 6, bend: { arc: 0.95, limp: 0.2, wander: 0.16, waves: 1.3, twist: 0.8 }, fold: 0.5, cup: 0.3, ages: { tip: 0.3 }, tiles: 4, vary: 0.4 };
const LAMP_SHOOT: Turned = {
	kind: 'turned', surface: 'core', inside: 'cap', rim: 5, length: 0.25, radius: 0.0345, section: [ [ - 0.03, 0.84 ], [ 0.08, 0.97 ], [ 0.2, 1 ], [ 0.36, 0.94 ], [ 0.52, 0.82 ], [ 0.68, 0.64 ], [ 0.82, 0.42 ], [ 0.93, 0.2 ], [ 1, 0 ] ],
	rows: 4, sides: 40, bend: { arc: 0.16, wander: 0.05 }, lumps: { across: 1.1, height: 0.03 }, vary: 0.3,
	sheaths: {
		surface: 'sheath', count: 10, tip: [ 7.7, 1.9 ], wide: 2.8, outline: SHEATH_OUTLINE, turn: Math.PI, skew: 0.2, thick: 0.0013, off: 0.004, rows: 40, columns: 40, age: [ 0.08, 0.28 ], ages: { edge: 0.64, keen: 7 }, tiles: 4, vary: 0.17,
		leaf: { member: SHEATH_LEAF, lean: 0.35 },
	},
};
/** hardly any where the sheaths lie over one another, all of it at their paper-thin margins */
const LAMP_LIGHT: Glow[ 'colour' ] = [ [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0.006, 0.0028, 0.0007 ], [ 0.07, 0.035, 0.0095 ], [ 0.42, 0.25, 0.08 ], [ 1, 0.71, 0.3 ] ];
export const LAMP_SHOOTS: PlantNumbers = {
	name: 'lamp-shoots', habit: 'clump', crowns: [ 5, 9 ], spread: 0.17, vary: 0.34,
	rings: [ { kind: 'ring', count: [ 1, 1 ], member: LAMP_SHOOT, rise: [ 1.5, 1.5 ], radius: [ 0, 0 ], size: [ 1, 1 ], age: [ 0.06, 0.14 ], vary: 0.2 } ],
	surfaces: {
		core: {
			kind: 'rind', ages: [ [ 0.5, 0.5, 0.26 ], [ 0.46, 0.44, 0.22 ], [ 0.42, 0.37, 0.18 ], [ 0.36, 0.27, 0.13 ], [ 0.22, 0.14, 0.08 ], [ 0.1, 0.065, 0.04 ] ], gloss: 0.4, shine: 0.4, paint: { fibres: 14, long: 8, rough: 0.2, size: 256 }, relief: 0.0002, mottle: 0.1, flesh: { share: 0.5, deep: 0.006 }, glow: { colour: [ 1, 0.74, 0.33 ], strength: 0.013, all: 1, inside: 0.3 },
		},
		// (its tip looks out between the inmost sheaths: a paler green by day, dark by night, as the light is gone before it comes so high)
		cap: { kind: 'rind', ages: [ [ 0.3, 0.29, 0.11 ], [ 0.26, 0.22, 0.09 ], [ 0.2, 0.15, 0.07 ], [ 0.14, 0.095, 0.05 ], [ 0.1, 0.065, 0.04 ], [ 0.06, 0.04, 0.028 ] ], gloss: 0.4, shine: 0.4, paint: { fibres: 14, long: 8, rough: 0.2, size: 256 }, relief: 0.0002, mottle: 0.1, glow: { colour: [ 1, 0.62, 0.22 ], strength: 0.00025, all: 1, inside: 0.6 } },
		sheath: {
			kind: 'sheet', ages: [ [ 0.13, 0.105, 0.042 ], [ 0.092, 0.062, 0.035 ], [ 0.082, 0.048, 0.032 ], [ 0.12, 0.074, 0.042 ], [ 0.27, 0.185, 0.1 ], [ 0.36, 0.27, 0.155 ] ],
			through: [ 1.3, 1, 0.5 ], share: 0.1, gloss: 0.4, shine: 0.45, matt: 0.4, pale: 1.5, paint: { veins: 'parallel', outline: SHEATH_OUTLINE, aspect: 1.05, pairs: 39, streaks: 0.3, spots: 46, tiles: 4, size: 512 }, relief: 0.0005, mottle: 0.24, vein: [ 0.74, 0.68, 0.66 ],
			glow: { colour: LAMP_LIGHT, strength: 0.018, all: 1, veins: - 0.4, inside: 0.2 },
		},
	},
};

// ---- the night queen (Epiphyllum oxypetalum, enlarged): canes of 1 to 1.7 m that bow under flat green joints of 45 cm with waved, notched margins; on curved, scaled necks two or three white flowers of 55 to 75 cm that hang and look up: narrow red-brown sepals laid back, before them a score of broad petals in whorls, one within the other, that make a cup, and the cup is full of pale stamens. It opens in the dark; by day it hangs shut
const QUEEN_PETAL_OUTLINE = { widest: 0.6, base: 0.72, tip: 0.46, foot: 0.26 };
const QUEEN_PETAL: Blade = {
	kind: 'blade', surface: 'petal', length: 0.31, width: 0.125, outline: QUEEN_PETAL_OUTLINE, rows: 44, columns: 20, bend: { arc: - 0.3, limp: 0.3, wander: 0.05, twist: 0.16 }, fold: 0.06, cup: 0.62, wave: { count: 1.7, height: 0.05 }, pucker: { count: 5, height: 0.018, climb: 2.2 }, crumple: { height: 0.03, size: 0.9, from: 0.6 },
	ages: { tip: 0.62, edge: 0.16, keen: 3 }, tiles: 3, vary: 0.13,
};
const QUEEN_SEPAL: Blade = { kind: 'blade', surface: 'sepal', length: 0.34, width: 0.025, outline: { widest: 0.4, base: 0.5, tip: 0.85, foot: 0.6 }, rows: 34, columns: 8, bend: { arc: 0.7, limp: 0.4, sweep: 0.14, wander: 0.09, waves: 1.4, twist: 0.5 }, fold: 0.45, cup: 0.3, ages: { tip: 0.24, edge: 0.06 }, tiles: 2, vary: 0.22 };
const QUEEN_ANTHER: Turned = { kind: 'turned', surface: 'anther', length: 0.0095, radius: 0.0019, section: [ [ 0, 0.5 ], [ 0.2, 1 ], [ 0.8, 0.95 ], [ 1, 0 ] ], rows: 2, sides: 6, vary: 0.3 };
const QUEEN_STAMEN: Shoot = stalk( { length: 0.165, radius: [ 0.0009, 0.0006 ], surface: 'thread', sides: 4, steps: 14, bend: { arc: - 0.45, limp: 0.6, wander: 0.12, waves: 1.4 }, terminal: QUEEN_ANTHER, vary: 0.26 } );
const QUEEN_STYLE: Shoot = stalk( {
	length: 0.265, radius: [ 0.0042, 0.0034 ], surface: 'thread', sides: 9, steps: 16, bend: { arc: 0.3, wander: 0.05 }, vary: 0.06,
	terminal: { kind: 'ring', count: [ 14, 17 ], even: true, member: stalk( { length: 0.03, radius: [ 0.0015, 0.0008 ], surface: 'thread', sides: 5, steps: 8, bend: { arc: 0.9, wander: 0.2 }, vary: 0.2 } ), rise: [ 0.75, 0.75 ], radius: [ 0.0022, 0.0022 ], size: [ 0.85, 1.1 ], age: [ 0, 0 ], vary: 0.3 },
} );
/** a flower, open or shut: the same leaves in the same order, laid out or folded over one another */
const queen = ( open: boolean ): Cluster => {

	const petals = ( count: Ring[ 'count' ], out: number, arc: number, size: number, foot: number ): Ring => ( { kind: 'ring', count, even: true, member: { ...QUEEN_PETAL, bend: { ...QUEEN_PETAL.bend, arc: open ? arc : - 0.42, twist: open ? 0.16 : 0.5 }, cup: open ? 0.62 : 1.9 }, rise: open ? [ out, out - 0.1 ] : [ 1.42, 1.36 ], radius: [ foot, foot ], size: [ size, size * 0.94 ], age: [ 0, 0.06 ], vary: 0.13 } );
	return { kind: 'cluster', rings: [
		{ kind: 'ring', count: [ 17, 22 ], member: QUEEN_SEPAL, rise: open ? [ 0.36, - 0.62 ] : [ 1.4, 1 ], radius: [ 0.02, 0.022 ], drop: [ 0, 0.05 ], size: [ 1, 0.72 ], age: [ 0.16, 0.56 ], vary: 0.26 },
		petals( [ 8, 9 ], 0.5, 0.12, 1.02, 0.021 ), petals( [ 7, 8 ], 0.86, - 0.3, 1.04, 0.018 ), petals( [ 6, 7 ], 1.12, - 0.36, 0.95, 0.015 ),
		{ kind: 'ring', count: [ 130, 170 ], member: QUEEN_STAMEN, rise: open ? [ 1.5, 1.02 ] : [ 1.56, 1.45 ], radius: [ 0.003, 0.016 ], size: [ 1.05, 0.8 ], age: [ 0.1, 0.5 ], vary: 0.3 },
		{ kind: 'ring', count: [ 1, 1 ], member: QUEEN_STYLE, rise: [ 1.44, 1.44 ], radius: [ 0, 0 ], size: open ? [ 1, 1 ] : [ 0.9, 0.9 ], age: [ 0, 0 ], vary: 0.05 },
	] };

};
/** the neck: it hangs from its joint, turns up, and widens to the flower */
const neck = ( open: boolean ): Shoot => stalk( {
	length: 0.36, radius: [ 0.0085, 0.021 ], surface: 'neck', tile: 0.09, sides: 16, steps: 30, bend: { arc: open ? - 1.75 : - 0.9, weight: 0.7, limp: 0.3, wander: 0.04 }, vary: 0.13, terminal: queen( open ),
	fur: { member: { kind: 'blade', surface: 'sepal', length: 0.034, width: 0.0095, outline: { widest: 0.3, base: 0.4, tip: 0.9, foot: 0.8 }, rows: 8, columns: 4, bend: { arc: 0.35 }, fold: 0.4, vary: 0.3 }, count: 26, over: 1, angle: [ 0.16, 0.5 ] },
} );
const JOINT_OUTLINE = { widest: 0.5, base: 0.42, tip: 0.55, foot: 0.2 };
const JOINT: Blade = {
	kind: 'blade', surface: 'joint', length: 0.46, width: 0.086, outline: JOINT_OUTLINE, rows: 120, columns: 18, bend: { arc: 0.4, weight: 0.45, limp: 0.5, wander: 0.05, waves: 1.3, twist: 0.6 }, fold: 0.1, cup: - 0.12, wave: { count: 3.2, height: 0.12 }, margin: { kind: 'round', count: 8, depth: 0.2, uneven: 0.45 },
	thick: 0.0036, rib: { radius: 0.0042, surface: 'cane' }, ages: { edge: 0.1, foot: 0.12, tip: 0.05 }, tiles: 2, vary: 0.24,
};
const CANE: Shoot = {
	kind: 'shoot', length: 1.12, radius: [ 0.0145, 0.0078 ], surface: 'cane', tile: 0.09, sides: 12, steps: 36, joints: { every: 0.16, depth: 0.08 }, bend: { arc: 0.6, weight: 0.24, limp: 0.9, wander: 0.07, waves: 1.4 }, bare: 0.12, rank: 'alternate', count: 7, crowd: 1, outline: { widest: 0.45, base: 0.4, tip: 0.4, foot: 0.7, end: 0.7 },
	angle: [ 0.72, 0.62 ], lift: 0.28, member: JOINT, terminal: true, vary: 0.2, missing: 0.05, aged: - 0.1, woody: 0.45,
};
/** a cane that ends in a flower has its small joints next to it */
const BELOW = { widest: 0.24, base: 0.4, tip: 1.1, foot: 0.7, end: 0.16 };
/** `open`: the flowers as they stand by night; the canes and the joints are the same by day and by night */
const nightQueen = ( name: string, open: boolean ): PlantNumbers => ( {
	name, habit: 'clump', crowns: [ 1, 1 ], spread: 0, vary: 0.1,
	rings: [
		// (the leafy ones stay below the flowers)
		{ kind: 'ring', count: [ 6, 9 ], member: CANE, rise: [ 1.5, 0.86 ], radius: [ 0.01, 0.08 ], size: [ 0.84, 0.58 ], age: [ 0.24, 0.5 ], vary: 0.2 },
		{ kind: 'ring', count: [ 2, 3 ], member: { ...CANE, length: 1.22, count: 5, crowd: 0.7, outline: BELOW, terminal: neck( open ) }, rise: [ 1.42, 1.16 ], radius: [ 0.02, 0.08 ], size: [ 1.1, 0.88 ], age: [ 0.22, 0.4 ], vary: 0.2 },
		// (one that opens tomorrow)
		{ kind: 'ring', count: [ 1, 2 ], member: { ...CANE, length: 0.72, count: 4, outline: BELOW, terminal: neck( false ) }, rise: [ 1.35, 1 ], radius: [ 0.02, 0.08 ], size: [ 0.85, 0.7 ], age: [ 0.2, 0.34 ], vary: 0.26 },
	],
	surfaces: {
		petal: {
			kind: 'sheet', ages: [ [ 0.6, 0.63, 0.53 ], [ 0.6, 0.62, 0.56 ], [ 0.58, 0.61, 0.56 ], [ 0.54, 0.585, 0.54 ], [ 0.46, 0.51, 0.45 ], [ 0.36, 0.4, 0.33 ] ],
			through: [ 1.02, 1.04, 1 ], share: 0.5, gloss: 0.55, shine: 0.3, matt: 0.6, pale: 1, paint: { veins: 'parallel', outline: QUEEN_PETAL_OUTLINE, aspect: 2.5, pairs: 23, midrib: 0.03, spots: 1, tiles: 3, size: 1024 }, relief: 0.0006, mottle: 0.1, vein: [ 0.93, 0.95, 0.9 ],
			glow: { colour: [ [ 1, 1, 0.84 ], [ 0.62, 0.82, 0.72 ], [ 0.31, 0.52, 0.485 ], [ 0.155, 0.32, 0.315 ], [ 0.08, 0.195, 0.2 ], [ 0.04, 0.11, 0.12 ] ], strength: 0.0021, all: 1, veins: - 0.42, inside: 0.62 },
		},
		sepal: {
			kind: 'sheet', ages: [ [ 0.38, 0.33, 0.17 ], [ 0.33, 0.21, 0.13 ], [ 0.27, 0.115, 0.085 ], [ 0.2, 0.075, 0.06 ], [ 0.13, 0.055, 0.042 ], [ 0.07, 0.038, 0.03 ] ],
			through: [ 1.3, 1, 0.8 ], share: 0.36, gloss: 0.42, shine: 0.4, matt: 0.6, pale: 1.2, paint: { veins: 'parallel', outline: { widest: 0.4, base: 0.5, tip: 0.85, foot: 0.6 }, aspect: 13.6, pairs: 7, midrib: 0.08, spots: 2, tiles: 2, size: 512 }, relief: 0.0005, mottle: 0.16, vein: [ 0.85, 0.75, 0.75 ],
		},
		thread: { kind: 'rind', ages: [ [ 0.62, 0.65, 0.52 ], [ 0.6, 0.63, 0.5 ], [ 0.57, 0.58, 0.44 ], [ 0.46, 0.42, 0.28 ], [ 0.27, 0.2, 0.12 ], [ 0.12, 0.08, 0.05 ] ], gloss: 0.4, shine: 0.4, paint: { fibres: 8, long: 9, rough: 0.2, size: 128 }, relief: 0.0001, mottle: 0.06, flesh: { share: 0.6, deep: 0.002 }, glow: { colour: [ 1, 1, 0.8 ], strength: 0.0062, all: 1 } },
		anther: { kind: 'rind', ages: [ [ 0.66, 0.54, 0.2 ], [ 0.62, 0.48, 0.15 ], [ 0.56, 0.4, 0.11 ], [ 0.42, 0.28, 0.08 ], [ 0.24, 0.15, 0.06 ], [ 0.11, 0.07, 0.04 ] ], gloss: 0.8, shine: 0.15, paint: { fibres: 8, long: 2, rough: 0.4, pits: 0.8, size: 128 }, relief: 0.0002, mottle: 0.1, glow: { colour: [ 1, 0.86, 0.46 ], strength: 0.0052, all: 1 } },
		neck: { kind: 'rind', ages: [ [ 0.3, 0.33, 0.15 ], [ 0.27, 0.25, 0.13 ], [ 0.26, 0.17, 0.1 ], [ 0.21, 0.11, 0.075 ], [ 0.13, 0.07, 0.05 ], [ 0.065, 0.042, 0.032 ] ], gloss: 0.42, shine: 0.45, paint: { fibres: 16, long: 9, rough: 0.2, pits: 0.2, size: 256 }, relief: 0.0003, mottle: 0.2, flesh: { share: 0.4, deep: 0.004 } },
		joint: {
			kind: 'sheet', ages: [ [ 0.15, 0.24, 0.045 ], [ 0.078, 0.155, 0.034 ], [ 0.04, 0.095, 0.027 ], [ 0.075, 0.095, 0.03 ], [ 0.16, 0.11, 0.045 ], [ 0.09, 0.06, 0.034 ] ],
			through: [ 1.4, 1.6, 0.45 ], share: 0.22, gloss: 0.36, shine: 0.5, matt: 0.42, pale: 1.15, paint: { veins: 'pinnate', outline: JOINT_OUTLINE, aspect: 5.3, pairs: 8, climb: 1.7, swing: 0.5, net: 22, threads: 0.2, midrib: 0.08, quilt: 0.5, spots: 7, tiles: 2, size: 1024 }, relief: 0.0012, mottle: 0.22, vein: [ 1.35, 1.3, 1.25 ],
		},
		cane: { kind: 'rind', ages: [ [ 0.16, 0.24, 0.07 ], [ 0.13, 0.19, 0.06 ], [ 0.14, 0.15, 0.065 ], [ 0.18, 0.14, 0.08 ], [ 0.14, 0.095, 0.06 ], [ 0.065, 0.045, 0.034 ] ], gloss: 0.6, shine: 0.3, paint: { fibres: 18, long: 7, rough: 0.35, cracks: 0.35, pits: 0.3, size: 512 }, relief: 0.0006, mottle: 0.3 },
	},
} );
export const NIGHT_QUEEN = nightQueen( 'night-queen', true );
export const NIGHT_QUEEN_SHUT = nightQueen( 'night-queen-shut', false );

// ---- a light of their own for some of the wood's plants
/** The same plant, some of its surfaces with a light of their own. */
function shining( plant: PlantNumbers, name: string, glows: Record<string, Glow> ): PlantNumbers {

	const lit = Object.entries( glows ).map( ( [ surface, glow ] ) => [ surface, { ...plant.surfaces[ surface ], glow } ] );
	return { ...plant, name, surfaces: { ...plant.surfaces, ...Object.fromEntries( lit ) } };

}

/** patches of a carpet of moss, brightest at the young tips of its stems */
export const SHINING_MOSS = shining( CUSHION_MOSS, 'shining-moss', { moss: { colour: [ [ 0.05, 1, 0.6 ], [ 0.02, 0.42, 0.27 ], [ 0.004, 0.1, 0.07 ], [ 0, 0.02, 0.016 ], [ 0, 0.004, 0.004 ], [ 0, 0, 0 ] ], strength: 0.0024, all: 1, patches: { over: 0.1, share: 0.5 } } } );
/** points on the leaves, some green, some blue */
export const SHINING_ROUND_LEAF = shining( ROUND_LEAF, 'shining-round-leaf', { herb: { colour: [ 0.06, 1, 0.72 ], strength: 0.012, points: { per: 130, share: 0.36, other: [ 0.05, 0.3, 1 ] } } } );
/** the veins of a frond's leaflets, only the stronger ones, and its midrib; an old frond is dark */
const FERN_LIGHT: Glow[ 'colour' ] = [ [ 0.1, 1, 0.84 ], [ 0.07, 0.9, 0.75 ], [ 0.04, 0.55, 0.47 ], [ 0.012, 0.19, 0.165 ], [ 0.002, 0.04, 0.036 ], [ 0, 0, 0 ] ];
export const SHINING_FERN = shining( SWORD_FERN, 'shining-fern', { pinna: { colour: FERN_LIGHT, strength: 0.0042, all: - 0.55, veins: 1.5 }, midrib: { colour: FERN_LIGHT, strength: 0.0024, all: 1 } } );
/** rows of points along the lianas' stems */
export const SHINING_LIANAS = shining( LIANAS, 'shining-lianas', { vine: { colour: [ 0.1, 1, 0.82 ], strength: 0.014, strings: { across: 3, along: 5, share: 0.7 } } } );
