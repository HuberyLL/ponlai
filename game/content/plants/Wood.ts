// Old wood and what has taken it: a fallen trunk under its moss, a bridge of roots grown together,
// and a curtain of air roots.
import type { Cluster, Dress, PlantNumbers, Rind, Ring, Shoot } from '../../../packages/render/plants.ts';
import { BEARD, FEATHER, HEART, POLYPOD, MOSSY_LIMB, WALL_CREEPER } from './Climbers.ts';
import { SWORD_FERN } from './Fern.ts';
import { BONNETS, LOG_FUNGI, MOSSES, ORANGE_CUP } from './Fungi.ts';
import { FALLEN, FALLEN_TWIG, LITTER, MOSS_STEM, ROUND_LEAF } from './Ground.ts';
import { ROOT_RIND } from './Roots.ts';
import { stalk } from './Stalk.ts';
import { CREEPER, PERCH_SURFACES, ROOTLET, TUFT, VINE } from './Vines.ts';

const GREEN = { vine: VINE, herb: ROUND_LEAF.surfaces.herb, stalk: ROUND_LEAF.surfaces.stalk, polypod: MOSSY_LIMB.surfaces.polypod, ...MOSSES, ...PERCH_SURFACES };
/** a tuft of moss two fingers wide: what covers square metres is laid by the tuft, not by the stem */
const MOSS_TUFT: Ring = { kind: 'ring', count: [ 13, 18 ], member: { ...MOSS_STEM, length: 0.017 }, rise: [ 1.5, 0.75 ], radius: [ 0, 0.013 ], size: [ 1.1, 0.8 ], age: [ 0.16, 0.6 ], vary: 0.4 };
const FEATHERS: Ring = { kind: 'ring', count: [ 5, 8 ], member: FEATHER, rise: [ 1.1, 0.25 ], radius: [ 0, 0.014 ], size: [ 1.1, 0.8 ], age: [ 0.24, 0.72 ], vary: 0.4 };
const FERNLETS: Ring = { kind: 'ring', count: [ 4, 9 ], member: POLYPOD, rise: [ 1.3, - 0.1 ], radius: [ 0.004, 0.02 ], size: [ 0.6, 1.2 ], age: [ 0.24, 0.66 ], weight: [ 0.6, 1.8 ], vary: 0.4 };

// ---- the fallen trunk: a metre thick, the bark still on it in part, its heart rotted out; moss lies over its back like a carpet and runs down its sides, and what fell or blew there has rooted in it
const DEAD_BARK: Rind = {
	kind: 'rind', ages: [ [ 0.21, 0.195, 0.165 ], [ 0.2, 0.18, 0.15 ], [ 0.18, 0.157, 0.128 ], [ 0.135, 0.112, 0.088 ], [ 0.085, 0.067, 0.052 ], [ 0.026, 0.02, 0.015 ] ],
	gloss: 0.85, shine: 0.1, paint: { fibres: 30, long: 4, rough: 0.7, cracks: 0.85, fissures: 13, pits: 0.7, plates: { across: 6, peel: 0.55 }, size: 1024 }, relief: 0.011, mottle: 0.6, weather: { damp: 0.6, algae: 0.55, lichen: 0.6 },
};
const STUB: Shoot = stalk( { length: 0.42, radius: [ 0.1, 0.062 ], surface: 'bark', tile: 0.4, sides: 22, steps: 16, bend: { arc: 0.2, wander: 0.2, waves: 1.4 }, vary: 0.45 } );
const LOG_DRESS: Dress[] = [
	{ member: STUB, per: 0.55, slant: [ 0.45, 1 ], size: [ 0.5, 1.25 ], age: [ 0.5, 0.85 ] },
	{ member: MOSS_TUFT, repeat: 26, per: 6800, slant: [ - 0.3, 0.3 ], size: [ 0.8, 1.9 ], age: [ 0, 1 ], lightness: [ 0.7, 1.25 ], stands: { over: 0.42, share: 1.02, down: 0.95 } },
	{ member: FEATHERS, repeat: 18, per: 1500, slant: [ - 0.5, 0.5 ], size: [ 0.8, 1.8 ], age: [ 0, 1 ], lightness: [ 0.75, 1.2 ], stands: { over: 0.5, share: 0.92, down: 0.8 } },
	{ member: BEARD, repeat: 14, per: 520, slant: [ - 0.5, 0.5 ], size: [ 0.4, 1.5 ], age: [ 0.3, 0.8 ], lightness: [ 0.7, 1.1 ], stands: { over: 0.42, share: 0.62, down: 0.2 } },
	{ member: FERNLETS, repeat: 10, per: 7, slant: [ - 0.4, 0.4 ], sky: 0.6, size: [ 0.6, 1.5 ], age: [ 0, 1 ], stands: { over: 0.6, share: 0.95, down: 0.75 } },
	{ member: TUFT, repeat: 7, per: 2.6, slant: [ - 0.4, 0.4 ], sky: 0.6, size: [ 0.6, 1.3 ], age: [ 0, 1 ], stands: { over: 0.6, share: 0.95, down: 0.8 } },
	{ member: CREEPER, repeat: 12, per: 24, slant: [ - 0.4, 0.9 ], size: [ 0.4, 1.05 ], age: [ 0.24, 0.66 ], stands: { over: 0.7, share: 0.7, down: 0.35 } },
	{ member: ORANGE_CUP, repeat: 12, per: 210, slant: [ - 0.4, 0.4 ], size: [ 0.45, 1.9 ], age: [ 0.1, 0.6 ], stands: { over: 0.23, share: 0.3 } },
	{ member: BONNETS, repeat: 9, per: 26, slant: [ - 0.3, 0.3 ], sky: 0.7, size: [ 0.6, 1.4 ], age: [ 0, 1 ], stands: { over: 0.3, share: 0.42 } },
	{ member: FALLEN, repeat: 18, per: 22, slant: [ 1.25, 1.52 ], size: [ 0.5, 1.15 ], age: [ 0.86, 1 ], lightness: [ 0.6, 1.1 ], stands: { over: 0.5, share: 0.95, down: 1.1 } },
	{ member: FALLEN_TWIG, repeat: 6, per: 3, slant: [ 1.3, 1.52 ], size: [ 0.7, 1.7 ], age: [ 0.6, 1 ], stands: { over: 0.5, share: 0.95, down: 1.1 } },
	{ member: ROOTLET, repeat: 8, per: 9, slant: [ - 0.4, 0.4 ], side: { toward: Math.PI, hold: 0.4 }, size: [ 0.4, 1.8 ], age: [ 0.7, 1 ] },
];
export const FALLEN_TRUNK: PlantNumbers = {
	name: 'fallen-trunk', habit: 'hanging', height: 1,
	ropes: [ { count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.09, path: [ [ - 2.75, 0.56, - 0.42 ], [ - 1.4, 0.47, - 0.1 ], [ 0.1, 0.42, 0 ], [ 1.5, 0.45, 0.16 ], [ 2.8, 0.58, 0.46 ] ], rope: { strands: [ 1, 1 ], radius: [ 0.44, 0.52 ], turns: 0, loose: 0, surface: 'bark', age: [ 0.35, 0.7 ], sides: 150, fine: 46, knots: 0.13, tile: 0.95, cords: { count: 15, depth: 0.075, run: 1, broken: 1 }, log: { hollow: 1.5 }, dress: LOG_DRESS } } ],
	surfaces: { bark: DEAD_BARK, ...LOG_FUNGI, fallen: LITTER.surfaces.fallen, twig: LITTER.surfaces.twig, ...GREEN },
};

// ---- the root bridge: a strangler's roots that met over a gap and grew into one another, as thick as a man is tall; golden moss and small ferns in every crease, leafy strings under it
const TRAIL: Shoot = {
	kind: 'shoot', length: 1.5, radius: [ 0.0024, 0.0011 ], surface: 'vine', sides: 5, steps: 44, bend: { weight: 4.6, limp: - 0.6, wander: 0.12, waves: 2.5 }, bare: 0.02, rank: 'alternate', count: 78, crowd: 1, outline: { widest: 0.4, base: 0.3, tip: 0.4, foot: 0.7, end: 0.4 },
	angle: [ 1.15, 0.8 ], hang: 0.7, member: { ...HEART, length: 0.038, width: 0.031, rows: 8, columns: 6, stalk: { length: 0.018, radius: 0.0006, surface: 'stalk' } }, terminal: true, vary: 0.4, missing: 0.1, harm: 0.4, aged: - 0.2,
};
const TRAILS: Ring = { kind: 'ring', count: [ 3, 8 ], member: TRAIL, rise: [ 0.2, - 0.8 ], radius: [ 0.01, 0.16 ], size: [ 1.15, 0.4 ], age: [ 0.24, 0.62 ], vary: 0.5 };
/** a fern seen from some metres: a coarser mesh in its pinnae */
const FERN: Cluster = { kind: 'cluster', rings: SWORD_FERN.habit === 'clump' ? SWORD_FERN.rings.map( ( ring ) => ring.member.kind === 'shoot' && ring.member.member?.kind === 'blade' ? { ...ring, member: { ...ring.member, member: { ...ring.member.member, rows: 9, columns: 4 } } } : ring ) : [] };
const BRIDGE_DRESS: Dress[] = [
	{ member: MOSS_TUFT, repeat: 10, per: 21000, slant: [ - 0.3, 0.3 ], size: [ 1.1, 2.8 ], age: [ 0, 0.7 ], lightness: [ 0.36, 0.92 ], warmth: [ - 0.9, 0.3 ], stands: { over: 0.7, share: 0.8, down: 0.55 } },
	{ member: FEATHERS, repeat: 7, per: 5200, slant: [ - 0.5, 0.5 ], size: [ 1.2, 2.8 ], age: [ 0, 0.7 ], lightness: [ 0.4, 0.95 ], warmth: [ - 0.8, 0.4 ], stands: { over: 0.8, share: 0.74, down: 0.5 } },
	{ member: FERNLETS, repeat: 5, per: 96, slant: [ - 0.4, 0.4 ], sky: 0.5, size: [ 0.8, 1.9 ], age: [ 0, 1 ], stands: { over: 0.8, share: 0.7, down: 0.35 } },
	{ member: FERN, repeat: 2, per: 1.8, slant: [ - 0.3, 0.3 ], sky: 0.7, size: [ 0.4, 0.85 ], age: [ 0, 1 ], stands: { over: 1.4, share: 0.85, down: 0.6 } },
	{ member: TUFT, repeat: 5, per: 26, slant: [ - 0.4, 0.4 ], sky: 0.6, size: [ 0.7, 1.7 ], age: [ 0, 1 ], stands: { over: 0.9, share: 0.75, down: 0.5 } },
	{ member: CREEPER, repeat: 8, per: 190, slant: [ - 0.4, 0.9 ], size: [ 0.6, 1.7 ], age: [ 0.2, 0.66 ], lightness: [ 0.6, 1 ], warmth: [ - 0.2, 0.5 ], stands: { over: 0.8, share: 0.66, down: 0.2 } },
	{ member: TRAILS, repeat: 5, per: 6.2, slant: [ - 0.3, 0.3 ], side: { toward: Math.PI, hold: 0.45 }, size: [ 0.45, 1.45 ], age: [ 0, 1 ], lightness: [ 0.5, 0.9 ], stands: { over: 1.8, share: 0.66 } },
	{ member: { ...ROOTLET, length: 0.5, radius: [ 0.0035, 0.0012 ], steps: 26 }, repeat: 8, per: 13, slant: [ - 0.5, 0.5 ], side: { toward: Math.PI, hold: 0.45 }, size: [ 0.4, 2.2 ], age: [ 0.6, 1 ] },
	{ member: BEARD, repeat: 6, per: 240, slant: [ - 0.5, 0.5 ], side: { toward: Math.PI, hold: 0.35 }, size: [ 1, 3.2 ], age: [ 0.3, 0.8 ], stands: { over: 0.6, share: 0.6 } },
];
/** roots that lie in the open: bleached tan where the sun has them, green in the creases */
const BRIDGE_RIND: Rind = { ...ROOT_RIND, ages: [ [ 0.215, 0.158, 0.078 ], [ 0.17, 0.12, 0.056 ], [ 0.125, 0.084, 0.039 ], [ 0.088, 0.057, 0.027 ], [ 0.056, 0.036, 0.019 ], [ 0.028, 0.019, 0.012 ] ], paint: { ...ROOT_RIND.paint, fibres: 30, long: 9, rough: 0.8, cracks: 0.9, pits: 0.3 }, relief: 0.009, weather: { damp: 0.55, algae: 0.65, lichen: 0.5 } };
const ARCH: [ number, number, number ][] = [ [ - 9.5, 0.2, 1.5 ], [ - 6, 1.75, 0.7 ], [ - 2.4, 2.65, 0.1 ], [ 1.2, 3.05, - 0.15 ], [ 5, 3.25, - 0.1 ], [ 9.5, 4.3, 0.5 ] ];
const BRAID = { turns: 0.03, loose: 0.8, runs: 2.8, surface: 'root', age: [ 0.15, 0.75 ] as const, knots: 0.4, sides: 44, fine: 34, tile: 0.42, cords: { count: 9, depth: 0.42, run: 0.6, broken: 0.7 } };
export const ROOT_BRIDGE: PlantNumbers = {
	name: 'root-bridge', habit: 'hanging', height: 1,
	ropes: [
		{ count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.4, path: ARCH, rope: { ...BRAID, strands: [ 15, 18 ], radius: [ 0.09, 0.25 ], dress: BRIDGE_DRESS } },
		{ count: [ 1, 1 ], spread: 0, fall: [ 1, 1 ], swing: 0.7, path: ARCH.map( ( [ x, y, z ] ) => [ x, y + 0.12, z ] ), rope: { ...BRAID, strands: [ 9, 12 ], radius: [ 0.03, 0.085 ], turns: 0.07, loose: 2.4, runs: 1.9, sides: 18, fine: 30, tile: 0.3, cords: { count: 5, depth: 0.22, run: 0.5, broken: 0.5 }, dress: [ { ...BRIDGE_DRESS[ 0 ], per: 3000 }, { ...BRIDGE_DRESS[ 5 ], per: 30 }, { ...BRIDGE_DRESS[ 6 ], per: 1.2 } ] } },
	],
	surfaces: { root: BRIDGE_RIND, heart: WALL_CREEPER.surfaces.heart, pinna: SWORD_FERN.surfaces.pinna, midrib: SWORD_FERN.surfaces.midrib, ...GREEN },
};

// ---- the curtain of air roots (Ficus, Cissus): hundreds of pale strings as thick as a pencil that fall straight from a high limb, none as long as the next, forking at their growing tips
const TIP: Shoot = stalk( { length: 0.55, radius: [ 0.0017, 0.0006 ], surface: 'air-root', sides: 5, steps: 14, bend: { weight: 3.4, limp: - 0.7, wander: 0.05, waves: 2 }, aged: - 0.3, vary: 0.6 } );
const STRING = { strands: [ 1, 1 ] as const, turns: 0, loose: 0, surface: 'air-root', age: [ 0.2, 0.75 ] as const, sides: 6, fine: 16, knots: 0.3, tile: 0.09, stray: 0.011, point: 0.5 };
const TIPS: Dress = { member: TIP, per: 0.7, from: 0.45, to: 0.96, slant: [ 1.1, 1.4 ], size: [ 0.4, 1.8 ], age: [ 0.1, 0.5 ] };
export const ROOT_CURTAIN: PlantNumbers = {
	name: 'root-curtain', habit: 'hanging', height: 9.2,
	ropes: [
		{ count: [ 1500, 1700 ], along: 8.6, bunches: 7, spread: 0.42, fall: [ 0.46, 0.94 ], swing: 0.075, rope: { ...STRING, radius: [ 0.0016, 0.0054 ], dress: [ TIPS ] } },
		{ count: [ 260, 330 ], along: 8.8, spread: 0.7, fall: [ 0.3, 0.86 ], swing: 0.09, rope: { ...STRING, radius: [ 0.0013, 0.0042 ], dress: [ TIPS ] } },
		// some that reached the ground and grew thick there
		{ count: [ 5, 9 ], along: 8, spread: 0.7, fall: [ 1.02, 1.03 ], swing: 0.1, rope: { ...STRING, strands: [ 1, 3 ], turns: 0.2, loose: 1.1, radius: [ 0.009, 0.02 ], age: [ 0.55, 0.9 ], sides: 12, fine: 16, point: undefined } },
	],
	surfaces: {
		'air-root': {
			kind: 'rind', ages: [ [ 0.6, 0.5, 0.38 ], [ 0.5, 0.39, 0.285 ], [ 0.37, 0.275, 0.195 ], [ 0.24, 0.17, 0.12 ], [ 0.14, 0.1, 0.07 ], [ 0.06, 0.044, 0.033 ] ],
			gloss: 0.62, shine: 0.3, paint: { fibres: 14, long: 20, rough: 0.35, cracks: 0.12, pits: 0.15, size: 512 }, relief: 0.0004, mottle: 0.25, flesh: { share: 0.5, deep: 0.003 },
		},
	},
};
