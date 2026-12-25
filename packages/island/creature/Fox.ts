// The red fox ( Vulpes vulpes ): shoulder 0.38 m, head and body 0.66 m. Millimetres. Its body comes from
// tools/island/creature/measures/fox.mjs.
import type { Coat, Kind, Leather, Look } from '../../render/creature/Creature.ts';
import { PLUSH } from '../../render/creature/Fur.ts';
import type { Row } from '../../render/creature/Whiskers.ts';
import { gallop, trot, walk } from './Gaits.ts';
import { TONES } from './Palette.ts';

/** A winter coat: velvet on the face and the feet, a ruff on the cheeks and the neck, a brush for a tail. */
const COAT: Coat = {
	tones: TONES,
	fur: { sort: PLUSH, long: {
		nose: 1.8, lip: 2.8, chin: 2.6, bridge: 3.2, face: 5.5, brow: 15, crown: 32, cheek: 42, jaw: 12, throat: 38,
		nape: 62, ruff: 64, bib: 56, back: 64, rump: 62, flank: 60, breast: 58, belly: 56,
		arm: 42, elbow: 26, foreleg: 16, forefoot: 12, thigh: 48, knee: 27, shank: 17, hindfoot: 12,
		tailRoot: 60, tail: 84, tailTip: 77, earRoot: 13, ear: 4.6, earTip: 2.8, innerRoot: 26, innerEar: 19, innerTip: 7,
	}, but: {
		brow: { lift: 1.45 }, crown: { lift: 1.4 }, cheek: { wild: 1.4, lift: 1.25, lock: 1.3 }, throat: { wild: 1.6 }, bib: { wild: 1.9, lock: 1.25 }, breast: { wild: 1.9, lock: 1.3 }, belly: { lock: 1.2 },
		tail: { thick: 1.15, stout: 1.5 }, tailTip: { lift: 0.62, stout: 1.4 }, forefoot: { lift: 0.9, lock: 1.8 }, hindfoot: { lift: 0.9, lock: 1.8 }, innerRoot: { thick: 2.2, stout: 0.8, lift: 0.8 }, innerEar: { thick: 2.4, stout: 0.8, lift: 0.75 }, innerTip: { thick: 2 },
	} },
	paint: [
		{ tones: { rust: 0.8, gold: 0.2 } },
		// speckled gold on dark along the flanks, darker down the middle of the back, greying to the rump
		{ tones: { gold: 0.5, rust: 0.35, bay: 0.15 }, where: { on: 'trunk', along: [ 0.35, 1 ], soft: 0.2 } },
		{ tones: { rust: 0.42, bay: 0.42, gold: 0.16 }, where: { on: [ 'neck', 'trunk' ], high: [ 0.55, 1 ], soft: 0.15 } },
		{ tones: { frost: 0.45, rust: 0.3, gold: 0.25 }, where: { on: [ 'trunk', 'hind' ], along: [ 0, 0.3 ], high: [ - 1, 0.5 ], soft: 0.12 }, share: 0 },
		{ tones: { tick: 0.72, flame: 0.28 }, where: { on: 'head' } },
		{ tones: { rust: 0.9, flame: 0.1 }, where: { on: 'head', along: [ 1.75, 2 ], high: [ - 0.2, 1 ], soft: 0.14 } },
		{ tones: { russet: 0.8, tan: 0.2 }, where: { on: 'head', along: [ 0, 1 ], soft: 0.1 } },
		{ tones: { russet: 1 }, where: { beside: [ 'eye', 2 ], soft: 0.1 } },
		{ tones: { tan: 0.85, russet: 0.15 }, where: { on: 'head', along: [ 0, 0.62 ], soft: 0.14 } },
		// white below: the lips and the cheeks, the throat, the breast, the belly
		{ tones: { white: 1 }, where: { on: 'head', along: [ 0.75, 2 ], high: [ - 1, [ [ 0.8, - 0.04 ], [ 1.2, 0.02 ], [ 1.6, 0.12 ], [ 2, 0.1 ] ] ], soft: 0.05 } },
		{ tones: { milk: 1 }, where: { on: 'head', along: [ 0, 0.95 ], high: [ - 1, [ [ 0.2, 0.05 ], [ 0.95, - 0.03 ] ] ], soft: 0.05 } },
		{ tones: { white: 0.85, cream: 0.15 }, where: { on: [ 'neck', 'trunk' ], high: [ - 1, - 0.62 ], soft: 0.07 } },
		// black stockings, black backs to the ears, a black lip
		{ tones: { black: 1 }, where: { on: 'fore', along: [ 0.6, 1 ], soft: 0.05, ragged: 0.06 } },
		{ tones: { black: 1 }, where: { on: 'hind', along: [ 0.66, 1 ], soft: 0.05, ragged: 0.06 } },
		{ tones: { black: 1 }, where: { on: 'ear', along: [ 0.12, 1 ], inner: false, soft: 0.08 } },
		{ tones: { straw: 1 }, where: { on: 'ear', inner: true } },
		{ tones: { black: 1 }, where: { on: 'ear', inner: true, along: [ 0.1, 0.3 ], soft: 0.1 }, share: 0.55 },
		{ tones: { black: 1 }, where: { beside: [ 'lip', 1.6 ] } },
		// the brush: dark ends, white at the tip
		{ tones: { sable: 0.65, rust: 0.25, tan: 0.1 }, where: { on: 'tail', along: [ 0.08, 1 ], soft: 0.08 } },
		{ tones: { white: 1 }, where: { on: 'tail', along: [ 0.88, 1 ], soft: 0.03 } },
	],
};

export const FOX_EYE: Look = { iris: [ 0.34, 0.25, 0.085 ], inner: [ 0.38, 0.23, 0.06 ], broad: 0.8, pupil: [ 0.13, 0.55 ], white: [ 0.02, 0.014, 0.012 ], threads: 0.5 };

/** Bare skin as a dog's kin has it. */
export const FOX_HIDE: Record<string, Leather> = {
	skin: { colour: [ 0.13, 0.09, 0.07 ], rough: 0.9 },
	nose: { colour: [ 0.009, 0.008, 0.0085 ], rough: 0.42, grain: [ 1, 0.55 ], wet: 0.12 },
	nostril: { colour: [ 0.002, 0.002, 0.002 ], rough: 1 },
	lip: { colour: [ 0.012, 0.01, 0.01 ], rough: 0.5 },
	lid: { colour: [ 0.022, 0.015, 0.012 ], rough: 0.55 },
	mouth: { colour: [ 0.2, 0.08, 0.07 ], rough: 0.5, wet: 0.5 },
	pad: { colour: [ 0.02, 0.017, 0.016 ], rough: 0.7, grain: [ 0.7, 0.6 ] },
};

/** In four rows on the lip, longer to the back; a few over the eye, under the chin and on the cheek. */
export const FOX_WHISKERS: Row[] = [
	...[ 0, 1, 2, 3 ].map( ( row ): Row => ( { from: [ 0.24 + 0.02 * row, 0.2 - 0.12 * row ], to: [ 0.52 + 0.02 * row, 0.14 - 0.13 * row ], many: 5, long: [ 22, 62 - 6 * row ], r: 0.13, way: [ 0.8, 0.62, 0.12 - 0.12 * row ] } ) ),
	{ from: [ 1.06, 0.62 ], to: [ 1.12, 0.72 ], many: 4, long: [ 34, 42 ], r: 0.09, way: [ 0.75, - 0.25, 0.6 ] },
	{ from: [ 0.4, - 0.85 ], to: [ 0.5, - 0.8 ], many: 2, long: [ 20, 24 ], r: 0.08, way: [ 0.9, 0.4, 0 ] },
	{ from: [ 1.35, - 0.2 ], to: [ 1.35, - 0.2 ], many: 1, long: [ 34, 34 ], r: 0.09, way: [ 0.8, 0.5, - 0.2 ] },
];

export const FOX: Kind = {
	name: 'fox',
	unit: 0.001,
	coat: COAT,
	eyes: FOX_EYE,
	whiskers: FOX_WHISKERS,
	hide: FOX_HIDE,
	build: { trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: [ 'neck1', 'neck2' ], head: 'head', jaw: 'jaw', ears: 'ear', eyes: 'eye', legs: [
		{ upper: 'femur', lower: 'tibia', foot: 'foot', toes: 'toes' },
		{ blade: 'scapula', upper: 'humerus', lower: 'radius', foot: 'hand', toes: 'fingers' },
	], swells: { loin: [ 0.02, 0.014 ], back: [ 0.034, 0.02 ], chest: [ 0.02, 0.012 ] } },
	gaits: { walk: walk( 325, 0.001 ), trot: trot( 325, 0.001 ), gallop: gallop( 325, 0.001 ) },
	breath: 0.4,
	acts: {
		// it stands, looks round at who is there, hears something and looks back
		look: { seconds: 6, loop: true, keys: [
			[ 0, { move: [ 4, - 4, 0 ], hips: [ 0, 0, 1.5 ], shoulders: [ - 2, 1, - 1 ], neck: [ - 26, 6, 0 ], head: [ - 4, 8, 0 ], ears: [ 0, 0, 0, 0 ], gaze: [ 2, 0 ], trail: [ 6, 8, 4, 6 ], feet: [ { at: [ 4, 0, - 34 ], slope: 8 }, { at: [ 2, 0, 26 ], slope: - 5 }, { at: [ 0, 0, 14 ], slope: - 3 }, { at: [ 0, 0, - 16 ], slope: 4 } ] } ],
			[ 1.4, { neck: [ - 27, 10, 0 ], head: [ - 4, 12, 0 ], gaze: [ 8, 0 ] } ],
			[ 2, { shoulders: [ - 2, 5, - 1 ], neck: [ - 24, 32, 4 ], head: [ 4, 52, 5 ], ears: [ 0, 0, 0, 0 ], gaze: [ 3, 1 ], trail: [ 6, 8, - 2, 10 ] } ],
			[ 3.3, { neck: [ - 24, 33, 4 ], head: [ 6, 54, 6 ], ears: [ 0, 0, 6, 4 ], gaze: [ 0, 1 ] } ],
			[ 3.6, { ears: [ 0, 0, 55, 10 ] } ],
			[ 4, { neck: [ - 25, 30, 3 ], head: [ 4, 48, 4 ], ears: [ 0, 0, 30, 6 ] } ],
			[ 4.8, { shoulders: [ - 2, 1, - 1 ], neck: [ - 27, 2, 0 ], head: [ - 5, 0, - 2 ], ears: [ 4, 0, 0, 0 ], gaze: [ - 4, 0 ], trail: [ 6, 8, 6, 2 ] } ],
		] },
	},
	trails: [ { bones: Array.from( { length: 9 }, ( _, i ) => `tail${ i + 1 }` ), swing: [ 7, 5 ], damp: 0.8, weight: 0.16 } ],
};
