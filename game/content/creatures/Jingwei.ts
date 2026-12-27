// The jingwei ( 精卫: "its shape is like a crow's, with a patterned head, a white beak and red feet; its call is its own
// name" ). A crow, black with a blue and violet lustre; its crown and its nape are set with white drops in rows, and a red brow is drawn
// over its eye and on behind it. Its numbers are millimetres, those of the raven it is made of
// ( game/tools/creatures/measures/jingwei.mjs ).
import type { Creature } from '../../../packages/render/creatures.ts';
import { bird, perch, spread } from './Birds.ts';
import { ARM, coverts, feather } from './Quills.ts';

const OVER = coverts();

export const JINGWEI: Creature = {
	name: 'jingwei',
	unit: 0.001,
	eyes: { iris: [ 0.05, 0.026, 0.012 ], inner: [ 0.09, 0.045, 0.02 ], broad: 0.9, pupil: [ 0.5, 0.5 ], white: [ 0.03, 0.02, 0.015 ], threads: 0.6 },
	plumage: {
		inks: {
			black: { colour: [ 0.014, 0.015, 0.024 ], lustre: 0.8 },
			night: { colour: [ 0.012, 0.018, 0.05 ], lustre: 0.8 },
			milk: { colour: [ 0.78, 0.74, 0.66 ], vary: 0.06 },
			cinnabar: { colour: [ 0.46, 0.035, 0.012 ], vary: 0.12 },
			soot: { colour: [ 0.02, 0.019, 0.021 ], lustre: 0.12 },
		},
		sorts: {
			plain: feather( 'contour', [ { ink: 'soot' }, { ink: 'black', along: [ 0.45, 1 ], soft: 0.1 } ] ),
			drop: feather( 'contour', [ { ink: 'soot' }, { ink: 'night', along: [ 0.4, 1 ], soft: 0.08 }, { ink: 'milk', spot: [ 0.86, 0, 0.12, 0.5 ], soft: 0.03 } ] ),
			brow: feather( 'contour', [ { ink: 'soot' }, { ink: 'cinnabar', along: [ 0.35, 1 ], soft: 0.08 } ] ),
			hackle: feather( 'hackle', [ { ink: 'soot' }, { ink: 'black', along: [ 0.3, 1 ], soft: 0.1 } ] ),
			downy: feather( 'downy', [ { ink: 'soot' } ] ),
			primary: feather( 'primary', [ { ink: 'black' }, { ink: 'soot', across: [ 0.2, 1 ], soft: 0.2, share: 0.6 } ] ),
			secondary: feather( 'secondary', [ { ink: 'black' }, { ink: 'soot', across: [ 0.4, 1 ], soft: 0.2, share: 0.5 } ] ),
			rectrix: feather( 'rectrix', [ { ink: 'black' } ] ),
			covert: feather( 'covert', [ { ink: 'soot' }, { ink: 'black', along: [ 0.25, 1 ], soft: 0.1 } ] ),
		},
		cloak: [ {
			long: { bridge: 2.6, face: 2.6, brow: 3, crown: 3.4, cheek: 3.4, jowl: 3.4, jaw: 3, throat: 5, nape: 6, ruff: 6.5, bib: 6.5, back: 9, rump: 9, flank: 10, breast: 9, belly: 10, thigh: 7, knee: 5, shank: 4, tailRoot: 9, wing: 5, wingTip: 4, wingUnder: 5 },
			broad: 1, over: 3.6, lift: 14, sag: 0.25,
			sorts: [ { tones: { plain: 1 } }, { tones: { hackle: 1 }, where: { on: 'neck', high: [ - 1, 0.1 ], soft: 0.15 } }, { tones: { downy: 1 }, where: { on: 'trunk', along: [ 0.62, 1 ], high: [ - 1, - 0.5 ], soft: 0.1 } }, { tones: { downy: 1 }, where: { on: 'hind' } }, { tones: { covert: 1 }, where: { on: 'wing' } },
				{ tones: { drop: 1 }, where: [ { on: 'head', along: [ 0.9, 2 ], high: [ - 0.1, 1 ], soft: 0.08 }, { on: 'neck', along: [ 0, 0.42 ], high: [ - 0.2, 1 ], soft: 0.1 } ] },
				{ tones: { brow: 1 }, where: { on: 'head', line: [ [ - 1.5, 0.7, 0.16 ], [ 0.4, 1.25, 0.34 ], [ 2.2, 1.05, 0.3 ], [ 3.8, 0.5, 0.1 ] ], soft: 0.06 } } ],
		} ],
		fans: [
			{ quill: 'primary', sorts: [ [ 1, 'primary' ] ], tilt: 7, arm: ARM, thick: 5, rows: OVER.hand },
			{ quill: 'secondary', sorts: [ [ 1, 'secondary' ] ], tilt: 8, arm: ARM, thick: 6, rows: OVER.forearm },
			{ quill: 'tertial', sorts: [ [ 1, 'secondary' ] ], broad: 1.25, tilt: 8, arm: ARM, thick: 7, rows: OVER.upperArm },
			{ quill: 'rectrix', sorts: [ [ 1, 'rectrix' ] ], tilt: 5, rows: [ { at: 0.05, long: [ 0.45, 0.5 ], many: 1.6, sort: 'covert', lift: 5 }, { at: 0.1, long: [ 0.4, 0.45 ], many: 1.6, sort: 'downy', lift: 5, under: true } ] },
		],
	},
	hide: { skin: { colour: [ 0.05, 0.035, 0.03 ], rough: 0.8 }, lid: { colour: [ 0.02, 0.016, 0.015 ], rough: 0.5 }, beak: { colour: [ 0.6, 0.53, 0.41 ], rough: 0.36 }, inside: { colour: [ 0.3, 0.12, 0.1 ], rough: 0.4, wet: 0.6 }, leg: { colour: [ 0.42, 0.05, 0.03 ], rough: 0.5, grain: [ 0.4, 1.6 ] }, claw: { colour: [ 0.03, 0.022, 0.02 ], rough: 0.3 } },
	build: bird(),
	acts: { look: perch(), spread: spread( 158 ) },
	breath: 0.5,
};
