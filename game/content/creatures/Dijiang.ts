// The dijiang ( 帝江, Shanhaijing: "its shape is like a yellow sack, red as cinnabar fire, six feet, four wings, all of a
// piece and without a face; it knows how to sing and dance" ). A round furry beast as long as a big cat, honey yellow
// below and red along its back; where another has a face there is one stroke of the same red that winds in; six short legs, and two pairs of wings.
// Its numbers are millimetres ( game/tools/creatures/measures/dijiang.mjs ).
import { PLUSH, type Act, type Fan, type Gait, type Hold, type Creature, type Tone, type Tread, type Wing } from '../../../packages/render/creatures.ts';
import { TONES } from './Palette.ts';
import { coverts, feather } from './Quills.ts';

/** Fire at its heart and at its end; and a yolk's yellow. */
const FLAME: Tone = { at: [ 0, 0.35, 0.75, 1 ], along: [ [ 0.06, 0.012, 0.007 ], [ 0.24, 0.028, 0.009 ], [ 0.5, 0.068, 0.013 ], [ 0.68, 0.19, 0.035 ] ], vary: 0.25 };
const YOLK: Tone = { at: [ 0, 0.35, 0.75, 1 ], along: [ [ 0.12, 0.05, 0.016 ], [ 0.34, 0.17, 0.045 ], [ 0.58, 0.35, 0.11 ], [ 0.76, 0.55, 0.26 ] ], vary: 0.22 };

const OVER = coverts( { greater: 'greater', median: 'median', lesser: 'lesser', under: 'under' } );

/** The front pair of wings, and the one behind it, of the same feathers. */
const PAIRS = [ '', 'B' ].map( ( tag ) => {

	const arm: [ string, string, string ] = [ `wing${ tag }1`, `wing${ tag }2`, `wing${ tag }3` ];
	const wing: Wing = { arm, quills: [ `primary${ tag }`, `secondary${ tag }`, `tertial${ tag }` ], shut: { arm: [ 104, - 52, 88 ], quills: [ 90, 98 ], roll: 46, slope: tag ? 10 : 0, out: tag ? 2 : 8, stack: 0.7 } };
	const fans: Fan[] = [
		{ quill: `primary${ tag }`, sorts: [ [ 1, 'primary' ] ], broad: 1.3, tilt: 7, arm, thick: 6, rows: OVER.hand },
		{ quill: `secondary${ tag }`, sorts: [ [ 1, 'secondary' ] ], broad: 1.2, tilt: 8, arm, thick: 8, rows: OVER.forearm },
		{ quill: `tertial${ tag }`, sorts: [ [ 1, 'secondary' ] ], broad: 1.4, tilt: 8, arm, thick: 10, rows: OVER.upperArm },
	];
	return { wing, fans };

} );

/** A waddle on six stumps: three feet bear while the other three step. */
const tread = ( falls: [ number, number ] ): Tread => ( { falls, down: 0.58, lift: 34, crest: 0.46, ahead: 4, narrow: 0.12, slope: [ [ 0, - 10 ], [ 0.28, 0 ], [ 0.55, 16 ], [ 0.74, 26 ], [ 0.92, - 6 ] ], toes: [ [ 0, 0 ], [ 0.45, 0 ], [ 0.58, 14 ], [ 0.74, 28 ], [ 0.92, - 8 ] ], rise: 5, sway: 8, yaw: 5, roll: 5 } );
const WADDLE: Gait = { stride: 230, pace: 1.7, hind: tread( [ 0, 0.5 ] ), mid: tread( [ 0.5, 0 ] ), fore: tread( [ 0, 0.5 ] ), low: 6, neck: 0, nose: 2, steady: 0.2, nod: 3 };

/** It dances where it stands: from foot to foot, three at a time, swaying and turning its whole front, its wings going with the beat. */
const DANCE: Act = { seconds: 4.8, loop: true, keys: Array.from( { length: 16 }, ( _, k ): [ number, Hold ] => {

	const step = k % 4, left = k % 8 < 4 ? 1 : - 1, up = step === 0 ? 1 : step === 2 ? - 1 : 0, sway = step < 2 ? 1 : - 1, bow = k % 16 > 11;
	return [ k * 0.3, {
		move: [ 16 * sway, up ? - 14 : - 32, 0 ], hips: [ bow ? - 5 : 1, 7 * left, - 6 * sway ], shoulders: [ bow ? 5 : - 3, 11 * left, - 7 * sway ], neck: [ bow ? 14 : - 14, 20 * left, 9 * sway ], head: [ bow ? 18 : - 20, 26 * left, 14 * sway ],
		feet: [ 1, - 1, - 1, 1, 1, - 1 ].map( ( side ) => side === up ? { at: [ 6, 42, 8 ], slope: 22, toes: 24 } : { at: [ 0, 0, 0 ], slope: 0, toes: 0 } ),
		wings: [ up ? 0.95 : 0.62, up ? 46 : 2, up ? 16 : - 14, up ? - 10 : 6, up ? 6 : - 6 ],
	} ];

} ) };

/** It has nothing to look with: it lifts its front and turns it, leans it aside, and is still, as one that listens. */
const LISTEN: Act = { seconds: 6, loop: true, keys: [
	[ 0, { move: [ 0, - 12, 0 ], shoulders: [ - 2, 0, 0 ], neck: [ - 8, 4, 0 ], head: [ - 8, 8, 0 ], wings: [ 0, 0, 0, 0, 0 ] } ],
	[ 1, { shoulders: [ - 4, 6, 0 ], neck: [ - 16, 16, 6 ], head: [ - 20, 26, 12 ], wings: [ 0.14, 6, 0, 0, 0 ] } ],
	[ 2.6, { shoulders: [ - 4, 7, 0 ], neck: [ - 16, 18, 7 ], head: [ - 21, 28, 14 ], wings: [ 0.1, 4, 0, 0, 0 ] } ],
	[ 3.3, { shoulders: [ - 2, - 5, 0 ], neck: [ - 10, - 12, - 5 ], head: [ - 10, - 20, - 12 ], wings: [ 0, 0, 0, 0, 0 ] } ],
	[ 4.8, { shoulders: [ - 2, - 5, 0 ], neck: [ - 10, - 13, - 5 ], head: [ - 11, - 22, - 13 ] } ],
] };

export const DIJIANG: Creature = {
	name: 'dijiang',
	unit: 0.001,
	coat: { tones: { ...TONES, flame: FLAME, yolk: YOLK }, paint: [
		{ tones: { yolk: 1 } },
		{ tones: { cream: 0.6, yolk: 0.4 }, where: { on: [ 'trunk', 'neck', 'head' ], high: [ - 1, - 0.6 ], soft: 0.2, ragged: 0.1 } },
		{ tones: { flame: 0.5, yolk: 0.5 }, where: { on: [ 'trunk', 'neck' ], high: [ - 0.25, 1 ], soft: 0.3, ragged: 0.25, grain: 0.05 } },
		{ tones: { flame: 1 }, where: { on: [ 'trunk', 'neck' ], high: [ 0.2, 1 ], soft: 0.2, ragged: 0.2, grain: 0.05 } },
		{ tones: { flame: 1 }, where: { on: 'head', high: [ 0.86, 1 ], soft: 0.2, ragged: 0.2, grain: 0.05 } },
		// ( where another has a face: one stroke of cinnabar that winds in )
		{ tones: { flame: 1 }, scrolls: { at: 'face', apart: 270, turns: 2.2, wide: 0.4, square: 2, worn: 0.1, soft: 0.16 } },
		{ tones: { flame: 0.7, umber: 0.3 }, where: { on: [ 'fore', 'hind' ], along: [ 0.5, 1 ], soft: 0.2, ragged: 0.2 } },
	], fur: { sort: PLUSH, sag: 0.35, long: {
		nose: 15, lip: 17, chin: 18, bridge: 19, face: 23, brow: 24, crown: 28, cheek: 27, jowl: 25, jaw: 20, throat: 20,
		nape: 32, ruff: 30, bib: 20, back: 36, rump: 36, flank: 32, breast: 20, belly: 17,
		thigh: 24, knee: 18, shank: 13, hindfoot: 6, wing: 7, wingTip: 5, wingUnder: 6,
	}, tufts: [] } },
	plumage: {
		inks: {
			root: { colour: [ 0.06, 0.03, 0.02 ] },
			ember: { colour: [ 0.55, 0.13, 0.016 ], vary: 0.15, lustre: 0.05 },
			cinnabar: { colour: [ 0.36, 0.034, 0.01 ], vary: 0.16, lustre: 0.05 },
			honey: { colour: [ 0.66, 0.4, 0.1 ], vary: 0.13, lustre: 0.05 },
			night: { colour: [ 0.018, 0.012, 0.012 ], vary: 0.12, lustre: 0.2 },
			gold: { colour: [ 0.72, 0.42, 0.08 ], vary: 0.12, lustre: 0.2 },
		},
		sorts: {
			leaf: feather( 'covert', [ { ink: 'root' }, { ink: 'cinnabar', along: [ 0.25, 1 ], soft: 0.1 }, { ink: 'ember', edge: 0.4, soft: 0.14, share: 0.7 }, { ink: 'honey', edge: 0.1, soft: 0.04, share: 0.8 } ] ),
			lesser: feather( 'covert', [ { ink: 'root' }, { ink: 'ember', along: [ 0.2, 1 ], soft: 0.1 } ] ),
			median: feather( 'covert', [ { ink: 'cinnabar' }, { ink: 'ember', along: [ 0.5, 1 ], soft: 0.14 }, { ink: 'honey', along: [ 0.88, 1 ], soft: 0.03, share: 0.9 } ] ),
			greater: feather( 'covert', [ { ink: 'cinnabar' }, { ink: 'night', along: [ 0.55, 0.86 ], soft: 0.06 }, { ink: 'gold', along: [ 0.87, 1 ], soft: 0.03 } ] ),
			under: feather( 'covert', [ { ink: 'root' }, { ink: 'honey', along: [ 0.2, 1 ], soft: 0.12 } ] ),
			primary: feather( 'primary', [ { ink: 'root' }, { ink: 'cinnabar', along: [ 0, 0.66 ], soft: 0.12, share: 0.85 }, { ink: 'night', along: [ 0.66, 1 ], soft: 0.1 }, { ink: 'honey', across: [ - 1, - 0.5 ], soft: 0.12, share: 0.7 } ] ),
			secondary: feather( 'secondary', [ { ink: 'cinnabar' }, { ink: 'ember', across: [ 0.25, 1 ], soft: 0.2, share: 0.8 }, { ink: 'night', along: [ 0.78, 0.92 ], soft: 0.04 }, { ink: 'honey', along: [ 0.93, 1 ], soft: 0.015, share: 0.9 } ] ),
		},
		// ( along its back, in the fur, a crest of feathers like leaves )
		cloak: [ { where: { on: 'wing' }, long: { wing: 7.5, wingTip: 6, wingUnder: 7.5 }, broad: 1.1, over: 4.4, lift: 9, sag: 0, sorts: [ { tones: { lesser: 1 } }, { tones: { under: 1 }, where: { on: 'wing', high: [ - 1, 0 ], soft: 0.1 } } ] }, { where: { on: [ 'trunk', 'neck' ], along: [ 0, 0.96 ], high: [ 0.93, 1 ], soft: 0.03 }, long: { back: 20, rump: 21, nape: 16 }, broad: 1, over: 3.3, lift: 26, sag: 0, wild: 1.3, sorts: [ { tones: { leaf: 1 } } ] } ],
		fans: PAIRS.flatMap( ( p ) => p.fans ),
	},
	hide: { skin: { colour: [ 0.16, 0.07, 0.04 ], rough: 0.8 }, pad: { colour: [ 0.03, 0.021, 0.019 ], rough: 0.7, grain: [ 0.8, 1.2 ] } },
	horn: { claw: { tones: [ [ 0.06, 0.045, 0.035 ], [ 0.03, 0.024, 0.02 ], [ 0.02, 0.016, 0.014 ] ], rough: [ 0.4, 0.28 ] } },
	build: {
		trunk: [ 'pelvis', 'loin', 'back', 'chest' ], neck: [ 'neck1' ], head: 'head',
		legs: [ { upper: 'femur', lower: 'tibia', foot: 'foot', toes: 'toes' }, { upper: 'thigh', lower: 'shin', foot: 'sole', toes: 'digits' }, { upper: 'humerus', lower: 'radius', foot: 'hand', toes: 'fingers' } ],
		wings: PAIRS.map( ( p ) => p.wing ),
		swells: { pelvis: [ 0.02, 0.02 ], loin: [ 0.035, 0.03 ], back: [ 0.035, 0.03 ], chest: [ 0.025, 0.022 ] },
	},
	gaits: { walk: WADDLE },
	acts: { look: LISTEN, dance: DANCE },
	breath: 0.5,
};
