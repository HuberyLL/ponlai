// The qiongqi ( 穷奇, Shanhaijing: "its shape is like a tiger's, it has wings; it eats men from the head down" ). A tiger with
// an eagle's wings behind its shoulders, barred as it is itself. Its shoulder is 1.1 m high. Its numbers are the units
// of the cat it is made of ( tools/island/creature/measures/qiongqi.mjs ).
import type { Kind } from '../../render/creature/Creature.ts';
import { SLEEK } from '../../render/creature/Fur.ts';
import type { Wing } from '../../render/creature/Stance.ts';
import type { Row } from '../../render/creature/Whiskers.ts';
import { look, roar } from './Acts.ts';
import { fly } from './Birds.ts';
import { FOUR_LEGS } from './FourLegs.ts';
import { FOX_HIDE } from './Fox.ts';
import { gallop, trot, walk } from './Gaits.ts';
import { TONES } from './Palette.ts';
import { ARM, coverts, feather } from './Quills.ts';

const UNIT = 0.0026, TALL = 412;

const WHISKERS: Row[] = [ 0, 1, 2, 3 ].map( ( row ): Row => ( { from: [ 0.22 + 0.03 * row, 0.04 - 0.15 * row ], to: [ 0.52 + 0.02 * row, 0 - 0.15 * row ], many: 5, long: [ 26, 70 ], r: 0.19, way: [ 0.75, 0.7, 0.05 - 0.14 * row ], sag: 0.2 } ) );
const OVER = coverts( { greater: 'greater', median: 'lesser', lesser: 'lesser', under: 'under' } );

/** They rest on its back and its flanks like a cloak; spread, each is twice as long as the beast is high. */
const WING: Wing = { arm: ARM, quills: [ 'primary', 'secondary', 'tertial' ], wide: [ 28, - 20, 6 ], shut: { arm: [ 104, - 56, 86 ], quills: [ 88, 95 ], roll: 72, slope: 0, out: 64, stack: 1.1 } };

export const QIONGQI: Kind = {
	name: 'qiongqi',
	unit: UNIT,
	eyes: { iris: [ 0.24, 0.15, 0.02 ], inner: [ 0.5, 0.4, 0.09 ], broad: 0.84, pupil: [ 0.3, 0.3 ], white: [ 0.08, 0.055, 0.045 ], threads: 1.1 },
	whiskers: WHISKERS,
	coat: { tones: TONES, paint: [
		{ tones: { tiger: 1 } },
		{ tones: { ivory: 0.9, cream: 0.1 }, where: { on: [ 'trunk', 'neck' ], high: [ - 1, - 0.5 ], soft: 0.16, ragged: 0.1 } },
		{ tones: { ivory: 0.75, cream: 0.25 }, where: { on: [ 'fore', 'hind' ], along: [ 0.45, 1 ], high: [ - 1, 0 ], soft: 0.2 } },
		{ tones: { ivory: 1 }, where: { on: 'head', along: [ 0, 0.62 ], high: [ - 1, 0.42 ], soft: 0.1 } },
		{ tones: { ivory: 1 }, where: { on: 'head', along: [ 0.9, 2 ], high: [ - 1, - 0.15 ], soft: 0.12 } },
		{ tones: { ivory: 1 }, where: { on: 'head', line: [ [ - 0.9, 1.1, 0.3 ], [ 0.2, 1.35, 0.5 ], [ 1.3, 1, 0.3 ] ], soft: 0.16 } },
		{ tones: { ivory: 0.9, cream: 0.1 }, where: { on: 'head', line: [ [ - 1, - 1, 0.2 ], [ 0.2, - 1.1, 0.4 ], [ 1.4, - 0.7, 0.2 ] ], soft: 0.2 }, share: 0.8 },
		// the stripes: round the trunk and the legs, closer on the head
		{ tones: { black: 1 }, where: { on: [ 'trunk', 'neck' ], high: [ - 0.72, 1 ], soft: 0.12 }, stripes: { apart: 46, wide: 0.3, uneven: 0.75, swerve: [ 20, 3 ] }, share: 0.96 },
		{ tones: { black: 1 }, where: { on: [ 'fore', 'hind' ], along: [ 0.08, 0.82 ], soft: 0.08 }, stripes: { apart: 34, wide: 0.24, uneven: 0.8 }, share: 0.92 },
		{ tones: { black: 1 }, where: { on: 'tail' }, stripes: { apart: 40, wide: 0.36, uneven: 0.4 }, share: 0.96 },
		{ tones: { black: 1 }, where: { on: 'tail', along: [ 0.93, 1 ], soft: 0.02 } },
		{ tones: { black: 1 }, where: { on: 'head', along: [ 1.06, 2 ], high: [ - 0.75, 1 ], soft: 0.08 }, stripes: { apart: 21, wide: 0.3, uneven: 0.75, swerve: [ 34, 2.4 ] }, share: 0.95 },
		{ tones: { black: 1 }, where: { beside: [ 'eye', 1.34 ], soft: 0.08 }, share: 0.95 },
		{ tones: { black: 1 }, where: { on: 'head', line: [ [ - 1, 0, 0.2 ], [ - 1.4, - 0.4, 0.2 ], [ - 1.8, - 0.8, 0.1 ] ], soft: 0.16 }, share: 0.8 },
		{ tones: { black: 1 }, where: { on: 'head', whisker: 1.8, soft: 0.12 }, share: 0.8 },
		{ tones: { ivory: 1 }, where: { on: 'ear', inner: true } },
		{ tones: { black: 1 }, where: { on: 'ear', inner: false } },
		{ tones: { ivory: 1 }, where: { on: 'ear', along: [ 0.35, 0.68 ], inner: false, soft: 0.07 } },
	], fur: { sort: SLEEK, sag: 0.4, long: {
		nose: 1.6, lip: 3, chin: 9, bridge: 3, face: 5, brow: 7, crown: 9, cheek: 26, jowl: 30, jaw: 9, throat: 16,
		nape: 14, ruff: 18, bib: 18, back: 8.5, rump: 8.5, flank: 9, breast: 15, belly: 20,
		arm: 9, elbow: 12, foreleg: 6.5, forefoot: 4, thigh: 9, knee: 8, shank: 6.5, hindfoot: 4,
		tailRoot: 9, tail: 10, tailTip: 10, earRoot: 10, ear: 5, earTip: 5, innerRoot: 20, innerEar: 14, innerTip: 7, wing: 4, wingTip: 3, wingUnder: 4,
	}, tufts: [ { where: { on: 'head', along: [ 1.42, 2 ], high: [ - 0.9, 0.2 ], soft: 0.1 }, long: 34, hang: 0.3, but: { lift: 1 } } ] } },
	plumage: {
		inks: {
			umber: { colour: [ 0.045, 0.027, 0.018 ], vary: 0.16, lustre: 0.06 },
			soot: { colour: [ 0.016, 0.012, 0.011 ], vary: 0.12, lustre: 0.14 },
			amber: { colour: [ 0.4, 0.17, 0.04 ], vary: 0.18 },
			sand: { colour: [ 0.6, 0.42, 0.22 ], vary: 0.14 },
		},
		sorts: {
			lesser: feather( 'covert', [ { ink: 'umber' }, { ink: 'amber', edge: 0.3, soft: 0.12, share: 0.85 }, { ink: 'soot', along: [ 0.4, 0.6 ], soft: 0.08, share: 0.6 } ] ),
			greater: feather( 'covert', [ { ink: 'umber' }, { ink: 'amber', along: [ 0.36, 0.5 ], soft: 0.05, share: 0.8 }, { ink: 'amber', along: [ 0.66, 0.8 ], soft: 0.05, share: 0.8 }, { ink: 'sand', along: [ 0.94, 1 ], soft: 0.02, share: 0.8 } ] ),
			under: feather( 'covert', [ { ink: 'sand' }, { ink: 'umber', along: [ 0.62, 0.8 ], soft: 0.06, share: 0.7 } ] ),
			// ( barred like its flanks )
			primary: feather( 'primary', [ { ink: 'umber' }, ...[ 0.18, 0.31, 0.44, 0.57 ].map( ( u ) => ( { ink: 'amber', along: [ u, u + 0.06 ] as [ number, number ], across: [ 0.05, 1 ] as [ number, number ], soft: 0.02, share: 0.85 } ) ), { ink: 'soot', along: [ 0.66, 1 ], soft: 0.08 } ] ),
			secondary: feather( 'secondary', [ { ink: 'umber' }, ...[ 0.2, 0.36, 0.52, 0.68 ].map( ( u ) => ( { ink: 'amber', along: [ u, u + 0.07 ] as [ number, number ], soft: 0.025, share: 0.85 } ) ), { ink: 'soot', along: [ 0.8, 0.95 ], soft: 0.04 }, { ink: 'sand', along: [ 0.965, 1 ], soft: 0.012, share: 0.8 } ] ),
		},
		cloak: [ { where: { on: 'wing', along: [ 0.06, 1 ], soft: 0.04 }, long: { wing: 9, wingTip: 6, wingUnder: 9 }, broad: 1, over: 3.4, lift: 12, sag: 0, sorts: [ { tones: { lesser: 1 } }, { tones: { under: 1 }, where: { on: 'wing', high: [ - 1, 0 ], soft: 0.1 } } ] } ],
		fans: [
			{ quill: 'primary', sorts: [ [ 1, 'primary' ] ], broad: 1.2, tilt: 7, arm: ARM, thick: 8, rows: OVER.hand },
			{ quill: 'secondary', sorts: [ [ 1, 'secondary' ] ], broad: 1.1, tilt: 8, arm: ARM, thick: 12, rows: OVER.forearm },
			{ quill: 'tertial', sorts: [ [ 1, 'secondary' ] ], broad: 1.25, tilt: 8, arm: ARM, thick: 16, rows: OVER.upperArm },
		],
	},
	hide: { ...FOX_HIDE, skin: { colour: [ 0.16, 0.09, 0.06 ], rough: 0.8 }, nose: { colour: [ 0.26, 0.095, 0.075 ], rough: 0.5, grain: [ 0.8, 1 ], wet: 0.3 }, lid: { colour: [ 0.012, 0.009, 0.008 ], rough: 0.4 }, lip: { colour: [ 0.012, 0.009, 0.01 ], rough: 0.36, wet: 0.6 }, gum: { colour: [ 0.1, 0.032, 0.036 ], rough: 0.36, wet: 0.7 }, tongue: { colour: [ 0.36, 0.12, 0.11 ], rough: 0.4, wet: 0.7, grain: [ 0.7, 0.9 ] }, whisker: { colour: [ 0.75, 0.72, 0.66 ], rough: 0.4 } },
	horn: {
		claw: { tones: [ [ 0.16, 0.12, 0.09 ], [ 0.1, 0.08, 0.06 ], [ 0.05, 0.04, 0.03 ] ], rough: [ 0.4, 0.28 ] },
		tooth: { tones: [ [ 0.42, 0.3, 0.16 ], [ 0.62, 0.52, 0.36 ], [ 0.72, 0.66, 0.54 ] ], rough: [ 0.3, 0.2 ] },
	},
	build: { ...FOUR_LEGS, wings: [ WING ] },
	lids: 0.1,
	gaits: { walk: walk( TALL, UNIT, { neck: 16, nose: 4 } ), trot: trot( TALL, UNIT ), gallop: gallop( TALL, UNIT ) },
	acts: {
		look: look( TALL, { neck: 10, nose: 4 } ),
		// it roars with its wings thrown open
		roar: ( ( act ) => ( { ...act, keys: [ [ 0, { wings: [ 0, 0, 0, 0, 0 ] } ], ...act.keys, [ 0.9, { wings: [ 0.1, 0, 0, 0, 0 ] } ], [ 1.6, { wings: [ 1, 34, 12, - 4, 0 ] } ], [ 2.8, { wings: [ 1, 28, 8, - 4, 0 ] } ], [ 3.9, { wings: [ 0.08, 0, 0, 0, 0 ] } ] ] } ) )( roar( TALL, { neck: 6 } ) ),
	},
	flights: { fly: fly( TALL, UNIT, { speed: 6, beats: 1.1, high: 3 } ) },
	trails: [ { bones: [ 1, 2, 3, 4, 5, 6 ].map( ( k ) => `tail${ k }` ), swing: [ 2.2, 1.4 ], damp: 0.55, weight: 0.4, hang: { way: [ 0, - 0.5, - 1 ], mid: [ 0, - 1.4, - 0.6 ], tip: [ 0, 0.5, - 1 ] }, sway: { far: [ 4, 14 ], often: 0.34, from: 0 } } ],
	breath: 0.26,
};
