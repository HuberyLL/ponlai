// The nine-tailed fox ( 九尾狐, Classic of Mountains and Seas: "in shape like a fox, with nine tails" ), white:
// a fox's head with long amber eyes on the neck and the breast of a much bigger beast, on long downy legs, with a
// hare's length of ear, its shoulder 0.75 m high, and nine brushes, each twice as long as that, that rise from its rump,
// bow over and come down again. Its numbers are millimetres of the fox it is made of.
//
// The tails stand on an arch round the end of the pelvis, one in the middle and four to each side. In the
// resting body they lie half way between carried low and spread, so that neither stretches the skin far
// ( tools/island/creature/measures/ninetails.mjs ).
import type { Kind, Look } from '../../render/creature/Creature.ts';
import { SILK } from '../../render/creature/Fur.ts';
import type { Layer } from '../../render/creature/Paint.ts';
import type { Trail } from '../../render/creature/Trail.ts';
import { blend, unit, type Vec } from '../../render/creature/Vec.ts';
import type { Row } from '../../render/creature/Whiskers.ts';
import { FOX, FOX_HIDE } from './Fox.ts';
import { gallop, trot, walk } from './Gaits.ts';

const UNIT = 0.0017, DEG = Math.PI / 180, TALL = 410;
export const LINKS = 9;

/** A way out from the rump: so far round from straight behind to the left, and so high above the level. */
const toward = ( round: number, high: number ): Vec => [ Math.sin( round * DEG ) * Math.cos( high * DEG ), Math.sin( high * DEG ), - Math.cos( round * DEG ) * Math.cos( high * DEG ) ];

/** The middle tail and the four of the left side, from the highest to the lowest: how long each is, and which way it goes from its root, over its bow and at its end, spread and carried low. */
export const TAILS = [
	{ long: 940, fan: [ [ 0, 80 ], [ 0, 34 ], [ 0, - 54 ] ] },
	{ long: 920, fan: [ [ 66, 74 ], [ 40, 42 ], [ 66, - 50 ] ] },
	{ long: 980, fan: [ [ 44, 52 ], [ 52, 20 ], [ 44, - 52 ] ] },
	{ long: 950, fan: [ [ 86, 34 ], [ 74, 6 ], [ 66, - 52 ] ] },
	{ long: 880, fan: [ [ 68, 4 ], [ 60, - 8 ], [ 48, - 60 ] ] },
].map( ( { long, fan }, i ) => {

	// ( low, they trail behind it in a sheaf, the middle one on top, and none on the ground )
	const [ way, mid, tip ] = fan.map( ( [ round, high ] ) => toward( round, high ) ), aside = [ 0, 13, 7, 24, 18 ][ i ], hang = { way: toward( 1.6 * aside, 40 - 8 * i ), mid: toward( aside, 12 - 5 * i ), tip: toward( 0.8 * aside, - 34 - i ) };
	return { name: `tail${ i }_`, long, rest: unit( blend( hang.way, way, 0.5 ) ), hang, fan: { way, mid, tip } };

} );

const trail = ( { name, hang, fan }: typeof TAILS[ number ], i: number ): Trail => ( {
	bones: Array.from( { length: LINKS }, ( _, k ) => `${ name }${ k + 1 }` ), hang, fan, both: i > 0,
	swing: [ 2.8, 1.5 ], damp: 0.6, weight: 0.3, late: 0.07 * i, sway: { far: [ 9, 15 ], often: 0.22, from: 0.23 * i },
} );

/** Deep honey, darker to the rim, with a fox's upright pupil, wide open as in soft light, and no white to be seen. */
const EYE: Look = { iris: [ 0.05, 0.021, 0.008 ], inner: [ 0.2, 0.09, 0.024 ], broad: 0.9, pupil: [ 0.36, 0.68 ], white: [ 0.03, 0.022, 0.02 ], threads: 0.5 };

/** Round the eyes: a soft smoky shade on the lid, deepest over its outer half, that thins out past both corners, and the lids' own dark rims, no more. */
const SHADED: Layer[] = [
	{ tones: { umber: 0.45, smoke: 0.55 }, where: { line: [ [ - 0.7, 0.62, 0.12 ], [ 0, 0.86, 0.3 ], [ 0.7, 0.74, 0.32 ], [ 1.35, 0.5, 0.12 ] ], soft: 0.3 }, share: 0.6 },
	{ tones: { umber: 0.5, smoke: 0.5 }, where: { line: [ [ - 1.3, - 0.36, 0.1 ], [ - 0.9, - 0.1, 0.22 ], [ 0, 0.05, 0.4 ], [ 0.9, 0.08, 0.28 ], [ 1.55, 0.22, 0.05 ] ], soft: 0.25 }, share: 0.55 },
	{ tones: { black: 1 }, where: { beside: [ 'lid', 1.5 ], soft: 0.12, ragged: 0.02 }, share: 0.92 },
];

/** Long and white, in four rows on the lip, swept back past the cheek; a few over the eye. */
const WHISKERS: Row[] = [
	...[ 0, 1, 2, 3 ].map( ( row ): Row => ( { from: [ 0.24 + 0.02 * row, 0.2 - 0.12 * row ], to: [ 0.54 + 0.02 * row, 0.14 - 0.13 * row ], many: 6, long: [ 44, 118 - 10 * row ], r: 0.17, way: [ 0.62, 0.95, 0.06 - 0.12 * row ], sag: 0.16 } ) ),
	{ from: [ 1.06, 0.62 ], to: [ 1.12, 0.72 ], many: 4, long: [ 46, 60 ], r: 0.11, way: [ 0.7, 0.1, 0.6 ] },
];

const stands = FOX.acts!.look.keys[ 0 ][ 1 ];

export const NINE_TAILED_FOX: Kind = {
	...FOX,
	name: 'ninetails',
	unit: UNIT,
	eyes: EYE,
	whiskers: WHISKERS,
	// ( ivory where the hair is long; the short hair of the face and the legs is a breath greyer )
	coat: { tones: FOX.coat!.tones, paint: [
		{ tones: { ivory: 0.65, snow: 0.35 } },
		{ tones: { snow: 0.6, ivory: 0.4 }, where: { on: 'trunk', high: [ - 0.5, 1 ], soft: 0.2 } },
		{ tones: { ash: 0.75, snow: 0.25 }, where: { on: [ 'fore', 'hind' ], along: [ 0.42, 1 ], soft: 0.16 } },
		{ tones: { ash: 0.3, snow: 0.4, ivory: 0.3 }, where: { on: 'head' } },
		// its brow and its crown grey under pale ends, a pale stripe down the middle to the nose; white from the eye down
		{ tones: { mist: 0.8, ash: 0.2 }, where: { on: 'head', along: [ 0.75, 1.85 ], high: [ [ [ 0.8, 0.42 ], [ 1.3, 0.3 ], [ 1.8, 0.5 ] ], 1 ], soft: 0.16 }, share: 0.85 },
		{ tones: { ash: 0.8, mist: 0.2 }, where: { on: 'head', along: [ 0.1, 0.9 ], high: [ 0.55, 1 ], soft: 0.14 }, share: 0.7 },
		{ tones: { snow: 0.8, ash: 0.2 }, where: { on: 'head', along: [ 0.45, 1.3 ], high: [ 0.93, 1 ], soft: 0.04 }, share: 0.75 },
		{ tones: { snow: 0.85, ivory: 0.15 }, where: { on: 'head', along: [ 0, 1.6 ], high: [ - 1, [ [ 0.3, 0.3 ], [ 0.9, 0.22 ], [ 1.5, 0 ] ] ], soft: 0.08 }, share: 0.9 },
		...SHADED,
		// ( a breath of grey where the neck lies in the shade of its cheeks )
		{ tones: { ash: 0.7, mist: 0.3 }, where: { on: 'neck', along: [ 0.74, 1 ], high: [ - 0.7, 0.7 ], soft: 0.14 }, share: 0.5 },
		// the ears: grey behind, a narrow dark hollow between broad pale rims, the tip pale
		{ tones: { ash: 0.6, mist: 0.4 }, where: { on: 'ear', inner: false } },
		{ tones: { ivory: 0.55, ash: 0.45 }, where: { on: 'ear', inner: true } },
		{ tones: { umber: 0.4, smoke: 0.6 }, where: { on: 'ear', inner: [ 0.6, 1 ], along: [ 0.02, 0.92 ], soft: 0.12 }, share: 0.85 },
		{ tones: { ivory: 0.7, snow: 0.3 }, where: { on: 'ear', along: [ 0.9, 1 ], soft: 0.06 }, share: 0.8 },
		{ tones: { ivory: 0.8, snow: 0.2 }, where: { on: 'tail' } },
	], fur: { sort: SILK, long: {
		...FOX.coat!.fur.long, brow: 15, crown: 44, cheek: 78, jowl: 66, jaw: 27, throat: 96, nape: 68, ruff: 88, bib: 106, back: 42, rump: 42, flank: 42, breast: 100, belly: 58,
		arm: 40, elbow: 27, foreleg: 19, forefoot: 13, thigh: 42, knee: 27, shank: 20, hindfoot: 13,
		tailRoot: 46, tail: 120, tailTip: 112, earRoot: 13, ear: 6, earTip: 5, innerRoot: 20, innerEar: 15, innerTip: 7,
	}, but: {
		nose: { lift: 1.3 }, bridge: { lift: 1.3 }, face: { lift: 1.4 }, brow: { lift: 1.9 }, crown: { lift: 1.6 }, cheek: { lift: 1, lock: 1.4, wild: 1.2 }, jowl: { lift: 1.12, lock: 1.4, wild: 1.2 }, jaw: { lift: 1.35 },
		throat: { lift: 1.2, lock: 1.6, wild: 1.25 }, nape: { lift: 0.95, lock: 0.7, wild: 0.6 }, ruff: { lift: 1, lock: 1.5, wild: 1.1 }, bib: { lift: 0.85, lock: 1.85, wild: 1.5 }, breast: { lift: 0.85, lock: 1.8, wild: 1.45 }, belly: { lock: 1.3, wild: 0.9 },
		back: { lift: 0.85, lock: 0.55, wild: 0.5 }, flank: { lift: 0.85, lock: 0.6, wild: 0.5 }, rump: { lift: 0.85, lock: 0.55, wild: 0.5 }, arm: { lift: 0.9, lock: 0.6, wild: 0.5 }, thigh: { lift: 0.9, lock: 0.6, wild: 0.5 },
		foreleg: { lift: 1.9, lock: 0.7 }, forefoot: { lift: 1.6, lock: 1.6 }, shank: { lift: 1.9, lock: 0.7 }, hindfoot: { lift: 1.6, lock: 1.6 }, elbow: { lift: 1.3 }, knee: { lift: 1.3 },
		tailRoot: { lift: 0.8, lock: 0.5, wild: 0.4, droop: 0 }, tail: { lift: 0.64, lock: 0.55, wild: 0.4, droop: 0.25, stout: 1.25 }, tailTip: { lift: 0.28, lock: 0.8, wild: 0.4, droop: 0.2, stout: 1.15 },
		innerRoot: { thick: 1.6, lift: 0.9 }, innerEar: { thick: 1.6, lift: 0.8 }, innerTip: { thick: 1.5 },
	}, sag: 0.85 } },
	hide: { ...FOX_HIDE, skin: { colour: [ 0.34, 0.25, 0.22 ], rough: 0.8 }, lid: { colour: [ 0.012, 0.009, 0.009 ], rough: 0.45 }, whisker: { colour: [ 0.8, 0.77, 0.72 ], rough: 0.4 } },
	// ( it bears its head high )
	gaits: { walk: walk( TALL, UNIT, { neck: - 4, nose: - 2 } ), trot: trot( TALL, UNIT, { neck: - 2, nose: - 2 } ), gallop: gallop( TALL, UNIT ) },
	breath: 0.33,
	lids: 0.1,
	acts: {
		look: { ...FOX.acts!.look, keys: FOX.acts!.look.keys.map( ( [ t, h ] ) => [ t, { ...h, ...( h.neck && { neck: [ h.neck[ 0 ], h.neck[ 1 ], h.neck[ 2 ] ] as Vec } ), ...( h.head && { head: [ h.head[ 0 ] - 3, h.head[ 1 ], h.head[ 2 ] ] as Vec } ), fan: 0.55 } ] ) },
		// it stands with its tails low, sees who is there, spreads them, and lets them down again
		spread: { seconds: 8.4, keys: [
			[ 0, { ...stands, neck: [ - 20, 4, 0 ], head: [ - 6, 6, 0 ], trail: [ 0, 0, 0, 0 ], fan: 0, lids: 0 } ],
			[ 0.9, { neck: [ - 21, 8, 0 ], head: [ - 6, 12, 0 ], fan: 0 } ],
			[ 1.6, { move: [ 4, - 10, 2 ], shoulders: [ - 4, 3, - 1 ], neck: [ - 32, 11, 2 ], head: [ 2, 21, 3 ], ears: [ 0, 0, 0, 0 ], gaze: [ 3, 1 ] } ],
			// ( its head bowed, aslant and half turned away, it looks at one out of the corner of its eyes )
			[ 3.2, { fan: 1, neck: [ - 34, 8, 4 ], head: [ 17, 6, 11 ], gaze: [ 15, - 6 ], lids: 0.3 } ],
			[ 4.4, { ears: [ 0, 0, 0, 0 ] } ], [ 4.6, { ears: [ 0, 0, 40, 8 ] } ], [ 4.9, { ears: [ 0, 0, 4, 2 ] } ],
			[ 6, { move: [ 4, - 10, 2 ], shoulders: [ - 4, 3, - 1 ], neck: [ - 34, 8, 4 ], head: [ 18, 7, 12 ], fan: 1, lids: 0.34 } ],
			[ 7.9, { move: [ 4, - 4, 0 ], shoulders: [ - 2, 1, - 1 ], neck: [ - 22, 8, 0 ], head: [ - 6, 14, 0 ], gaze: [ 2, 0 ], fan: 0, lids: 0 } ],
		] },
		// it goes on its way, stops, and looks back over its shoulder
		glance: { seconds: 8, keys: [
			[ 0, { ...stands, neck: [ - 24, 0, 0 ], head: [ - 2, 0, 0 ], fan: 0.62, lids: 0 } ],
			[ 0.8, { neck: [ - 25, - 7, 0 ], head: [ - 1, - 6, 0 ], gaze: [ - 6, 0 ] } ],
			[ 2.3, { move: [ - 5, - 4, 0 ], shoulders: [ - 3, 9, 0 ], neck: [ - 27, 60, - 4 ], head: [ 3, 108, 8 ], ears: [ 4, 0, 6, 0 ], gaze: [ 16, - 2 ], fan: 0.78 } ],
			[ 3.4, { head: [ 5, 112, 12 ], gaze: [ 12, - 2 ], lids: 0.36 } ],
			[ 5.4, { move: [ - 5, - 4, 0 ], shoulders: [ - 3, 9, 0 ], neck: [ - 27, 60, - 4 ], head: [ 6, 110, 13 ], ears: [ 0, 0, 0, 0 ], fan: 0.8, lids: 0.3 } ],
			[ 7.5, { neck: [ - 24, 4, 0 ], head: [ - 2, 2, 0 ], gaze: [ 0, 0 ], fan: 0.62, lids: 0 } ],
		] },
	},
	trails: TAILS.map( trail ),
};
