// What the beasts that have a card wear: how long the hair is all over them, manes and beards and tufts, markings, eyes, bare
// skin, horn. Each has a name and a few numbers, so that a card says "a wolf's winter coat, a tiger's stripes" ( Card.ts ). Lengths
// are the cards': the top of the shoulder blade stands 452 above the ground.
import { MANE, PLUSH, SLEEK, type Fur, type Layer, type Leather, type EyeLook, type More, type Place, type Row, type HornLook, type HairTuft, type Triple } from '../../../packages/render/creatures.ts';
import type { Frame } from './Card.ts';

const each = ( places: Place[], more: More ): Partial<Record<Place, More>> => Object.fromEntries( places.map( ( p ) => [ p, more ] ) );

/** The short hair of a face and of the feet shows no locks. */
const FACE: Place[] = [ 'nose', 'lip', 'bridge', 'face' ], FEET: Place[] = [ 'foreleg', 'forefoot', 'shank', 'hindfoot' ], TRUNK: Place[] = [ 'back', 'rump', 'flank', 'arm', 'thigh', 'knee' ];

// --- how long the hair is, for the beast named last at 1

/** Long guard hairs over deep wool, longest round the neck and on the tail: a wolf's. */
export const WINTER: Fur = { sort: PLUSH, sag: 0.45, long: {
	nose: 1.5, lip: 2.2, chin: 3.5, bridge: 2, face: 4, brow: 6, crown: 14, cheek: 42, jowl: 36, jaw: 8, throat: 40,
	nape: 56, ruff: 58, bib: 54, back: 42, rump: 38, flank: 35, breast: 50, belly: 38,
	arm: 28, elbow: 17, foreleg: 9, forefoot: 3.6, thigh: 32, knee: 18, shank: 10, hindfoot: 3.6,
	tailRoot: 38, tail: 54, tailTip: 48, earRoot: 13, ear: 5, earTip: 3.6, innerRoot: 22, innerEar: 16, innerTip: 7,
}, but: { crown: { lift: 0.9 }, cheek: { wild: 1.3, lift: 1.15, lock: 1.2 }, throat: { wild: 1.4 }, bib: { wild: 1.5, lock: 1.2 }, breast: { wild: 1.5, lock: 1.2 }, tail: { stout: 1.3 }, tailTip: { lift: 0.62, stout: 1.3 }, innerRoot: { thick: 1.8 }, innerEar: { thick: 1.8 }, innerTip: { thick: 1.6 } } };

/** Short and close, a little longer under the belly and on the cheeks: a tiger's. */
export const CLOSE: Fur = { sort: SLEEK, sag: 0.4, long: {
	nose: 1.4, lip: 2.4, chin: 6, bridge: 2, face: 3.2, brow: 4.4, crown: 7, cheek: 22, jowl: 24, jaw: 8, throat: 16,
	nape: 12, ruff: 16, bib: 17, back: 8.5, rump: 8.5, flank: 9, breast: 15, belly: 19,
	arm: 9, elbow: 12, foreleg: 6.5, forefoot: 2.4, thigh: 9, knee: 8, shank: 6.5, hindfoot: 2.4,
	tailRoot: 9, tail: 10, tailTip: 10, earRoot: 10, ear: 5, earTip: 5, innerRoot: 20, innerEar: 14, innerTip: 7,
} };

/** Stiff hair that lies flat and shines: a horse's. */
export const SHORT: Fur = { sort: { ...SLEEK, long: 7.4, lift: 26, lie: 0.3, droop: 0.5, uneven: 0.2, wave: [ 87, 4, 0.8 ], clump: [ 0.16, 2, 15 ], tuft: { apart: [ 0.12, 1, 7 ], grip: 0.45 }, outer: { width: [ 0.034, 0.005, 0.085 ], cover: 2.2, many: 1.2 }, wool: { width: [ 0.03, 0.002, 0.045 ], cover: 2.6, long: 0.7 }, stray: MANE.stray }, sag: 0.4, long: {
	nose: 1.3, lip: 2, chin: 3, bridge: 2, face: 2.4, brow: 2.7, crown: 3.7, cheek: 3, jowl: 4, jaw: 4, throat: 4.4,
	nape: 4, ruff: 3.7, bib: 4.4, back: 3.7, rump: 3.7, flank: 3.7, breast: 4.4, belly: 5.4,
	arm: 3.7, elbow: 4, foreleg: 2.7, forefoot: 3, thigh: 3.7, knee: 3.4, shank: 2.7, hindfoot: 3,
	tailRoot: 6, tail: 5, tailTip: 6, earRoot: 4, ear: 2.4, earTip: 2.7, innerRoot: 9, innerEar: 7, innerTip: 3.4,
}, but: { ...each( [ ...FACE, ...FEET, ...TRUNK, 'brow', 'cheek', 'nape', 'ruff' ], { lock: 0.3 } ) } };

/** Coarse stiff hair that stands off the body and parts at its ends: a wild boar's. */
export const BRISTLES: Fur = { sort: { ...PLUSH, long: 12, lift: 40, lie: 0.42, lock: [ 0.05, 0.42 ], fine: 1.05, outer: { width: [ 0.055, 0.007, 0.15 ], cover: 1.9, many: 1 }, wool: { width: [ 0.045, 0.002, 0.07 ], cover: 3.2, long: 0.5 }, stray: [ 0.16, 0.12 ] }, sag: 0.5, long: {
	nose: 1.6, lip: 5, chin: 9, bridge: 6, face: 9, brow: 13, crown: 26, cheek: 26, jowl: 28, jaw: 15, throat: 24,
	nape: 38, ruff: 30, bib: 26, back: 34, rump: 26, flank: 25, breast: 26, belly: 20,
	arm: 22, elbow: 15, foreleg: 9, forefoot: 4.5, thigh: 22, knee: 14, shank: 9, hindfoot: 4.5,
	tailRoot: 10, tail: 8, tailTip: 40, earRoot: 13, ear: 10, earTip: 12, innerRoot: 18, innerEar: 14, innerTip: 10,
} };

/** Silky and longer everywhere, hanging in fine strands: a white fox's. */
export const DOWN: Fur = { ...WINTER, sag: 0.85, long: { ...WINTER.long, crown: 40, cheek: 70, jowl: 58, jaw: 24, throat: 86, nape: 62, ruff: 80, bib: 96, back: 40, rump: 40, flank: 40, breast: 90, belly: 52, arm: 36, elbow: 24, foreleg: 17, forefoot: 4.4, thigh: 38, knee: 24, shank: 18, hindfoot: 4.4, tailRoot: 42, tail: 110, tailTip: 100 } };

/** A coat of these lengths by a factor, and what this beast has of its own in it. */
export function fur( of: Fur, by = 1, { long, but, tufts, ...own }: Partial<Fur> = {} ): Fur {

	const { long: all, but: more, tufts: had = [], ...rest } = of;
	return { ...rest, ...own, long: { ...Object.fromEntries( Object.entries( all ).map( ( [ p, l ] ) => [ p, l * by ] ) ), ...long }, but: { ...more, ...but }, tufts: [ ...had, ...tufts ?? [] ] };

}

// --- hair of its own in strips and patches

/** A forelock, and down the crest to the withers, falling to its own side; `up`: it stands instead, as a wild horse's does. */
export const mane = ( long: number, { up = false, wide = 0.05 } = {} ): HairTuft[] => [
	{ where: { on: 'head', along: [ 1.55, 2 ], high: [ 0.86, 1 ], soft: 0.05 }, long: 0.75 * long, ...up ? { but: { lift: 1.6, lock: 1.2 } } : { hang: 0.75, but: { lift: 0.7 } } },
	{ where: { on: 'neck', high: [ 1 - wide, 1 ], soft: 0.025 }, long, ...up ? { but: { lift: 1.7, lock: 1.2, thick: 1.3 } } : { aside: 1.1, hang: 0.8, but: { lift: 0.6, thick: 1.3 } } },
	{ where: { on: 'trunk', along: [ 0, 0.06 ], high: [ 0.95, 1 ], soft: 0.025 }, long: 0.6 * long, ...up ? { but: { lift: 1.5 } } : { aside: 1.1, hang: 0.8, but: { lift: 0.6 } } },
];

/** All round the neck, from a line over the brow and behind the cheeks to the shoulders: a lion's. */
export const collar = ( long: number, { hang = 0.4, lift = 1.05 } = {} ): HairTuft[] => [
	{ where: { on: 'head', along: [ 1.2, 2 ], high: [ [ [ 1.2, 0.86 ], [ 1.4, 0.35 ], [ 1.62, - 0.6 ], [ 1.9, - 1 ] ], 1 ], soft: 0.09, ragged: 0.14, grain: 0.05 }, long: 0.68 * long, hang: 0.4 * hang, but: { lift: 1.1 * lift, wild: 1.4, lock: 1.6 } },
	{ where: [ { on: 'neck' }, { on: 'trunk', along: [ 0, 0.18 ], soft: 0.08 }, { on: 'fore', along: [ 0, 0.14 ], soft: 0.06 } ], long, hang, but: { lift, wild: 1.5, lock: 1.9 } },
];

/** Upright along the spine from the poll to the loins: a boar's when it is angry. */
export const crest = ( long: number, to = 0.62 ): HairTuft[] => [
	{ where: { on: 'head', along: [ 1.4, 2 ], high: [ 0.86, 1 ], soft: 0.06 }, long: 0.72 * long, but: { lift: 1.5, lock: 1.3 } },
	{ where: { on: 'neck', high: [ 0.8, 1 ], soft: 0.08, ragged: 0.1 }, long, but: { lift: 1.45, lock: 1.3, wild: 1.2 } },
	{ where: { on: 'trunk', along: [ 0, to ], high: [ 0.86, 1 ], soft: 0.07, ragged: 0.1 }, long: 0.9 * long, but: { lift: 1.35, lock: 1.3, wild: 1.2 } },
];

export const beard = ( long: number, wide = 24 ): HairTuft[] => [ { where: { on: 'head', of: 'jaw', near: [ 'chin', wide ], high: [ - 1, - 0.86 ], soft: 0.08 }, long, hang: 0.9, but: { lift: 0.9, wild: 0.7 } } ];

/** Hair that hangs along the underside of the neck and the breast: a goat's, a stag's in autumn. */
export const fringe = ( long: number ): HairTuft[] => [ { where: [ { on: 'neck', high: [ - 1, - 0.7 ], soft: 0.08 }, { on: 'trunk', along: [ 0, 0.14 ], high: [ - 1, - 0.8 ], soft: 0.06 } ], long, hang: 0.85, but: { lift: 0.6, wild: 0.8 } } ];

/** The end of a tail, from a share of its length on: a lion's, an ox's; from its root on a horse's. */
export const tassel = ( long: number, from = 0.8 ): HairTuft[] => [ { where: { on: 'tail', along: [ from, 1 ], soft: 0.06 }, long, hang: 0.8, but: { lift: 0.5, thick: 1.2 } } ];

/** Longer hair over the hooves. */
export const feathers = ( long: number ): HairTuft[] => [ { where: { on: [ 'fore', 'hind' ], along: [ 0.78, 0.88 ], soft: 0.03 }, long, hang: 0.65, but: { lift: 0.6 } } ];

// --- markings, each laid over what was there before

type Tones = Record<string, number>;

/** Paler below: the belly, the throat and the insides of the legs, up to `high` on the flanks. */
export const under = ( tones: Tones, high = - 0.5, share = 1 ): Layer[] => [
	{ tones, where: [ { on: [ 'trunk', 'neck' ], high: [ - 1, high ], soft: 0.16, ragged: 0.1 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.5 ], high: [ - 1, high - 0.15 ], soft: 0.14 } ], share },
];

/** Darker down the middle of the back, on into the tail. */
export const saddle = ( tones: Tones, high = 0.55, share = 1 ): Layer[] => [ { tones, where: [ { on: [ 'neck', 'trunk' ], high: [ high, 1 ], soft: 0.18, ragged: 0.12 }, { on: 'tail', high: [ 0.2, 1 ], soft: 0.2 } ], share } ];

/** The legs from a share of their length down. */
export const socks = ( tones: Tones, from = 0.6, share = 1 ): Layer[] => [ { tones, where: { on: [ 'fore', 'hind' ], along: [ from, 1 ], soft: 0.07, ragged: 0.05 }, share } ];

/** A pale muzzle, lips and cheeks. */
export const jaws = ( tones: Tones, { high = 0.1, cheeks = - 0.05 } = {} ): Layer[] => [ { tones, where: { on: 'head', along: [ 0, 2 ], high: [ - 1, [ [ 0.2, high ], [ 1, high - 0.05 ], [ 1.5, cheeks ], [ 2, cheeks - 0.1 ] ] ], soft: 0.09 } } ];

/** The skin about the nose and the mouth: a doe's dark one, an ass's white one. */
export const snout = ( tones: Tones, to = 0.4, share = 1 ): Layer[] => [ { tones, where: { on: 'head', along: [ 0, to ], soft: 0.1 }, share } ];

/** Round the eyes, so many of their radii wide. */
export const rims = ( tones: Tones, wide = 1.34, share = 0.9 ): Layer[] => [ { tones, where: { beside: [ 'eye', wide ], soft: 0.08 }, share } ];

/** The backs of the ears, and their hollows; `tip`: the ends of the backs. */
export const ears = ( back: Tones, hollow: Tones, tip?: Tones ): Layer[] => [
	{ tones: back, where: { on: 'ear', inner: false } }, { tones: hollow, where: { on: 'ear', inner: true } }, ...tip ? [ { tones: tip, where: { on: 'ear' as const, along: [ 0.72, 1 ] as [ number, number ], inner: false, soft: 0.08 } } ] : [],
];

/** The end of the tail. */
export const tip = ( tones: Tones, from = 0.86 ): Layer[] => [ { tones, where: { on: 'tail', along: [ from, 1 ], soft: 0.05 } } ];

/** A tiger's stripes: round the trunk, the legs and the tail, closer on the brow and the cheeks. `apart`: from one to the next on the trunk; `high`: down to where on the flanks; `head`: as far along it as they begin, `legs`: as far down as they go; `split`: how many of them run in pairs. */
export const stripes = ( tones: Tones, { apart = 46, wide = 0.3, share = 0.95, high = - 0.72, head = 1.06, legs = 0.82, uneven = 0.75, swerve = [ 20, 3 ] as [ number, number ], split = 0 } = {} ): Layer[] => [ {
	tones, share, where: [ { on: [ 'trunk', 'neck' ], high: [ high, 1 ], soft: 0.1 }, { on: [ 'fore', 'hind' ], along: [ 0, legs ], soft: 0.1 }, { on: 'tail' }, { on: 'head', along: [ head, 2 ], high: [ - 0.75, 1 ], soft: 0.08 } ],
	stripes: { apart: { else: apart, neck: 0.86 * apart, fore: 0.74 * apart, hind: 0.76 * apart, tail: 0.87 * apart, head: 0.46 * apart }, wide: { else: wide, fore: 0.8 * wide, hind: 0.86 * wide, tail: 1.2 * wide }, uneven, swerve, split },
} ];

/** A leopard's: broken rings on the trunk that close to whole spots on the legs, the neck and the brow, and bands at the end of the tail. `inside`: what the rings hold. */
export const rosettes = ( tones: Tones, inside: Tones | null = null, { apart = 40, share = 0.94 } = {} ): Layer[] => [
	{
		tones, share, where: [ { on: [ 'trunk', 'neck' ], high: [ - 0.62, 1 ], soft: 0.1 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.94 ], soft: 0.08 }, { on: 'head', along: [ 0.98, 2 ], high: [ - 0.6, 1 ], soft: 0.08 }, { on: 'tail', along: [ 0, 0.55 ], soft: 0.08 } ],
		spots: { apart: { else: apart, neck: 0.66 * apart, fore: 0.62 * apart, hind: 0.7 * apart, head: 0.36 * apart, tail: 0.85 * apart }, size: { else: 0.52, trunk: 0.8, tail: 0.7 }, open: { else: 0, trunk: 0.62, tail: 0.2 }, uneven: 0.4, broken: 0.42 },
		...inside && { inside: { tones: inside, share: 0.6 } },
	},
	{ tones, where: { on: 'tail', along: [ 0.5, 1 ], soft: 0.06 }, stripes: { apart: 1.1 * apart, wide: 0.42, uneven: 0.4 }, share },
];

/** A spotted deer's: pale spots along the back and the flanks. */
export const dapples = ( tones: Tones, { apart = 36, size = 0.4, share = 0.92 } = {} ): Layer[] => [ { tones, share, where: [ { on: 'trunk', high: [ - 0.4, 0.94 ], along: [ 0.04, 1 ], soft: 0.08 }, { on: [ 'fore', 'hind' ], along: [ 0, 0.3 ], high: [ - 0.3, 1 ], soft: 0.08 } ], spots: { apart, size, uneven: 0.35 } } ];

// --- eyes, bare skin and what is of horn

/** Fangs longer than a cat's own, which are seen over the lip with the mouth shut; `below`: a pair in the jaw as well, seen when it opens. */
export const fangs = ( long = 1, { below = true } = {} ): NonNullable<Frame[ 'horns' ]> => [
	{ stuff: 'tooth', bone: 'head', cell: 0.9, beams: [ { path: [ [ 14.6, 432, 458 ], [ 16, 421, 461.5 ], [ 16.8, 421 - 13 * long, 461 ], [ 16, 421 - 25 * long, 456 ] ], r: [ 4.4, 4.3, 3.1, 0.5 ] } ] },
	...below ? [ { stuff: 'tooth', bone: 'jaw' as const, cell: 0.9, beams: [ { path: [ [ 9.6, 418.5, 460 ], [ 10, 422, 462 ], [ 10.6, 421 + 9 * long, 464 ], [ 10.4, 421 + 17 * long, 461.5 ] ] as Triple[], r: [ 2.6, 3.5, 2.5, 0.45 ] } ] } ] : [],
];

export const EYES: Record<'wolf' | 'fox' | 'tiger' | 'leopard' | 'ice' | 'deer' | 'ox' | 'boar' | 'gold' | 'jade', EyeLook> = {
	wolf: { iris: [ 0.17, 0.095, 0.022 ], inner: [ 0.5, 0.33, 0.09 ], broad: 0.84, pupil: [ 0.4, 0.4 ], white: [ 0.03, 0.022, 0.018 ], threads: 1 },
	fox: { iris: [ 0.05, 0.021, 0.008 ], inner: [ 0.24, 0.11, 0.028 ], broad: 0.88, pupil: [ 0.24, 0.66 ], white: [ 0.03, 0.022, 0.02 ], threads: 0.6 },
	tiger: { iris: [ 0.24, 0.15, 0.02 ], inner: [ 0.5, 0.4, 0.09 ], broad: 0.9, pupil: [ 0.4, 0.4 ], white: [ 0.08, 0.055, 0.045 ], threads: 1.1 },
	leopard: { iris: [ 0.13, 0.155, 0.12 ], inner: [ 0.36, 0.38, 0.27 ], broad: 0.9, pupil: [ 0.4, 0.4 ], white: [ 0.06, 0.045, 0.04 ], threads: 1.1 },
	// ( a white tiger's: a cold blue, the rim darker )
	ice: { iris: [ 0.075, 0.15, 0.21 ], inner: [ 0.3, 0.42, 0.5 ], broad: 0.9, pupil: [ 0.38, 0.38 ], white: [ 0.07, 0.05, 0.045 ], threads: 1.2 },
	deer: { iris: [ 0.03, 0.017, 0.01 ], inner: [ 0.06, 0.034, 0.018 ], broad: 0.96, pupil: [ 0.78, 0.44 ], white: [ 0.05, 0.036, 0.032 ], threads: 0.6 },
	ox: { iris: [ 0.034, 0.02, 0.012 ], inner: [ 0.075, 0.042, 0.022 ], broad: 0.92, pupil: [ 0.78, 0.36 ], white: [ 0.1, 0.07, 0.06 ], threads: 0.7 },
	boar: { iris: [ 0.045, 0.022, 0.01 ], inner: [ 0.1, 0.05, 0.02 ], broad: 0.82, pupil: [ 0.38, 0.34 ], white: [ 0.05, 0.034, 0.03 ], threads: 0.8 },
	// ( an old beast's that has seen everything; a cold one )
	gold: { iris: [ 0.17, 0.092, 0.022 ], inner: [ 0.5, 0.32, 0.085 ], broad: 0.86, pupil: [ 0.36, 0.36 ], white: [ 0.07, 0.05, 0.04 ], threads: 1 },
	jade: { iris: [ 0.05, 0.12, 0.09 ], inner: [ 0.2, 0.36, 0.24 ], broad: 0.82, pupil: [ 0.26, 0.42 ], white: [ 0.03, 0.026, 0.022 ], threads: 1 },
};

/** Bare skin as a dog's kin has it. */
export const BARE: Record<string, Leather> = {
	skin: { colour: [ 0.13, 0.09, 0.07 ], rough: 0.9 },
	nose: { colour: [ 0.009, 0.008, 0.0085 ], rough: 0.42, grain: [ 1, 0.55 ], wet: 0.12 },
	nostril: { colour: [ 0.002, 0.002, 0.002 ], rough: 1 },
	lip: { colour: [ 0.012, 0.01, 0.01 ], rough: 0.5 },
	lid: { colour: [ 0.022, 0.015, 0.012 ], rough: 0.55 },
	mouth: { colour: [ 0.2, 0.08, 0.07 ], rough: 0.5, wet: 0.5 },
	pad: { colour: [ 0.02, 0.017, 0.016 ], rough: 0.7, grain: [ 0.7, 0.6 ] },
};

const MOUTH: Record<string, Leather> = { gum: { colour: [ 0.1, 0.032, 0.036 ], rough: 0.36, wet: 0.7 }, tongue: { colour: [ 0.36, 0.12, 0.11 ], rough: 0.4, wet: 0.7, grain: [ 0.7, 0.9 ] }, whisker: { colour: [ 0.7, 0.66, 0.6 ], rough: 0.4 }, claw: { colour: [ 0.06, 0.046, 0.036 ], rough: 0.42 } };

/** A dark nose on dark lips, as dogs have; a cat's of brown leather; what goes on hooves; and all of it pale, for a white beast. */
export const HIDES = {
	hound: { ...BARE, ...MOUTH },
	cat: { ...BARE, ...MOUTH, skin: { colour: [ 0.16, 0.09, 0.06 ], rough: 0.8 }, nose: { colour: [ 0.15, 0.078, 0.066 ], rough: 0.5, grain: [ 0.8, 1 ], wet: 0.3 }, lid: { colour: [ 0.012, 0.009, 0.008 ], rough: 0.4 }, lip: { colour: [ 0.012, 0.009, 0.01 ], rough: 0.36, wet: 0.6 } },
	hoofed: { ...BARE, ...MOUTH, skin: { colour: [ 0.11, 0.075, 0.058 ], rough: 0.7 }, nose: { colour: [ 0.016, 0.0135, 0.013 ], rough: 0.46, grain: [ 0.7, 1.1 ], wet: 0.35 }, lid: { colour: [ 0.016, 0.012, 0.011 ], rough: 0.4 }, hoof: { colour: [ 0.15, 0.122, 0.096 ], edge: [ 0.052, 0.043, 0.035 ], turns: [ 0.02, 0.28 ], rough: 0.42, grain: [ 0.2, 2 ] } },
	white: { ...BARE, ...MOUTH, skin: { colour: [ 0.34, 0.25, 0.22 ], rough: 0.8 }, nose: { colour: [ 0.03, 0.022, 0.022 ], rough: 0.44, grain: [ 0.8, 0.8 ], wet: 0.25 }, lid: { colour: [ 0.012, 0.009, 0.009 ], rough: 0.45 }, lip: { colour: [ 0.03, 0.018, 0.018 ], rough: 0.4, wet: 0.5 }, hoof: { colour: [ 0.05, 0.042, 0.036 ], rough: 0.4, grain: [ 0.2, 2 ] } },
} satisfies Record<string, Record<string, Leather>>;

export const STUFFS: Record<'claw' | 'tooth' | 'tusk' | 'antler' | 'horn' | 'ivory' | 'jade', HornLook> = {
	claw: { tones: [ [ 0.12, 0.09, 0.066 ], [ 0.07, 0.055, 0.04 ], [ 0.035, 0.028, 0.022 ] ], rough: [ 0.4, 0.3 ] },
	tooth: { tones: [ [ 0.42, 0.3, 0.16 ], [ 0.62, 0.52, 0.36 ], [ 0.72, 0.66, 0.54 ] ], rough: [ 0.3, 0.2 ] },
	tusk: { tones: [ [ 0.34, 0.22, 0.1 ], [ 0.56, 0.44, 0.27 ], [ 0.68, 0.6, 0.46 ], [ 0.7, 0.64, 0.52 ] ], furrow: 0.8, rough: [ 0.34, 0.2 ] },
	antler: { tones: [ [ 0.1, 0.075, 0.05 ], [ 0.075, 0.056, 0.038 ], [ 0.08, 0.061, 0.043 ], [ 0.3, 0.25, 0.185 ] ], furrow: 0.35, rough: [ 0.62, 0.34 ] },
	horn: { tones: [ [ 0.075, 0.063, 0.052 ], [ 0.05, 0.043, 0.037 ], [ 0.034, 0.03, 0.027 ], [ 0.018, 0.016, 0.015 ] ], furrow: 0.45, rough: [ 0.6, 0.28 ] },
	ivory: { tones: [ [ 0.24, 0.19, 0.13 ], [ 0.4, 0.34, 0.25 ], [ 0.55, 0.49, 0.38 ], [ 0.62, 0.57, 0.47 ] ], furrow: 0.55, rough: [ 0.5, 0.22 ] },
	jade: { tones: [ [ 0.05, 0.1, 0.08 ], [ 0.1, 0.2, 0.155 ], [ 0.2, 0.33, 0.26 ], [ 0.42, 0.52, 0.43 ] ], furrow: 0.6, rough: [ 0.42, 0.16 ] },
};

/** On the upper lip in four rows, longer to the back. */
export const whiskers = ( long = 66, high = 0.04, r = 0.17 ): Row[] => [ 0, 1, 2, 3 ].map( ( row ): Row => ( { from: [ 0.22 + 0.03 * row, high - 0.15 * row ], to: [ 0.52 + 0.02 * row, high - 0.04 - 0.15 * row ], many: 5, long: [ 0.38 * long, long ], r, way: [ 0.75, 0.7, 0.05 - 0.14 * row ], sag: 0.2 } ) );
