// The jingwei ( 精卫: "its shape is like a crow's, with a patterned head, a white beak and red feet; its call is its own
// name" ). A crow, black with a blue and violet lustre. Its numbers are millimetres, those of the raven it is made of
// ( tools/island/creature/measures/jingwei.mjs ).
import type { Kind } from '../../render/creature/Creature.ts';
import { bird, PERCH, spread } from './Birds.ts';
import { feather } from './Quills.ts';

export const JINGWEI: Kind = {
	name: 'jingwei',
	unit: 0.001,
	eyes: { iris: [ 0.05, 0.026, 0.012 ], inner: [ 0.09, 0.045, 0.02 ], broad: 0.9, pupil: [ 0.5, 0.5 ], white: [ 0.03, 0.02, 0.015 ], threads: 0.6 },
	plumage: {
		inks: {
			black: { colour: [ 0.012, 0.012, 0.016 ], lustre: 0.55 },
			soot: { colour: [ 0.02, 0.019, 0.021 ], lustre: 0.12 },
		},
		sorts: {
			plain: feather( 'contour', [ { ink: 'soot' }, { ink: 'black', along: [ 0.45, 1 ], soft: 0.1 } ] ),
			hackle: feather( 'hackle', [ { ink: 'soot' }, { ink: 'black', along: [ 0.3, 1 ], soft: 0.1 } ] ),
			downy: feather( 'downy', [ { ink: 'soot' } ] ),
			primary: feather( 'primary', [ { ink: 'black' }, { ink: 'soot', across: [ 0.2, 1 ], soft: 0.2, share: 0.6 } ] ),
			secondary: feather( 'secondary', [ { ink: 'black' }, { ink: 'soot', across: [ 0.4, 1 ], soft: 0.2, share: 0.5 } ] ),
			rectrix: feather( 'rectrix', [ { ink: 'black' } ] ),
			covert: feather( 'covert', [ { ink: 'soot' }, { ink: 'black', along: [ 0.25, 1 ], soft: 0.1 } ] ),
		},
		cloak: [ {
			long: { bridge: 2.6, face: 2.6, brow: 3, crown: 3.4, cheek: 3.4, jowl: 3.4, jaw: 3, throat: 5, nape: 6, ruff: 6.5, bib: 6.5, back: 9, rump: 9, flank: 10, breast: 9, belly: 10, thigh: 7, knee: 5, shank: 4, tailRoot: 9, wing: 6, wingTip: 5, wingUnder: 6 },
			broad: 1, over: 3.6, lift: 14, sag: 0.25,
			sorts: [ { tones: { plain: 1 } }, { tones: { hackle: 1 }, where: { on: 'neck', high: [ - 1, 0.1 ], soft: 0.15 } }, { tones: { downy: 1 }, where: { on: 'trunk', along: [ 0.62, 1 ], high: [ - 1, - 0.5 ], soft: 0.1 } }, { tones: { downy: 1 }, where: { on: 'hind' } } ],
		} ],
		fans: [
			{ quill: 'primary', sorts: [ [ 1, 'primary' ] ], tilt: 7, arm: [ 'wing1', 'wing2', 'wing3' ], rows: [
				{ at: 0.12, long: [ 0.34, 0.42 ], many: 1, sort: 'covert', lift: 4 }, { at: 0.45, long: [ 0.16, 0.22 ], many: 1.6, sort: 'covert', lift: 7 },
				{ at: 0.1, long: [ 0.32, 0.4 ], many: 1, sort: 'covert', lift: 4, under: true }, { at: 0.5, long: [ 0.16, 0.2 ], many: 1.6, sort: 'covert', lift: 7, under: true } ] },
			{ quill: 'secondary', sorts: [ [ 1, 'secondary' ] ], tilt: 8, arm: [ 'wing1', 'wing2', 'wing3' ], rows: [
				{ at: 0.1, long: [ 0.52, 0.5 ], many: 1, sort: 'covert', lift: 4 }, { at: 0.35, long: [ 0.3, 0.3 ], many: 1.5, sort: 'covert', lift: 7 }, { at: 0.6, long: [ 0.2, 0.2 ], many: 2, sort: 'covert', lift: 9 },
				{ at: 0.1, long: [ 0.45, 0.45 ], many: 1, sort: 'covert', lift: 4, under: true }, { at: 0.45, long: [ 0.24, 0.24 ], many: 1.6, sort: 'covert', lift: 8, under: true } ] },
			{ quill: 'tertial', sorts: [ [ 1, 'secondary' ] ], broad: 1.25, tilt: 8, arm: [ 'wing1', 'wing2', 'wing3' ], rows: [
				{ at: 0.12, long: [ 0.55, 0.6 ], many: 1.6, sort: 'covert', lift: 6 }, { at: 0.4, long: [ 0.36, 0.4 ], many: 2, sort: 'covert', lift: 9 }, { at: 0.1, long: [ 0.45, 0.5 ], many: 1.6, sort: 'covert', lift: 6, under: true } ] },
			{ quill: 'rectrix', sorts: [ [ 1, 'rectrix' ] ], tilt: 5, rows: [ { at: 0.05, long: [ 0.45, 0.5 ], many: 1.6, sort: 'covert', lift: 5 }, { at: 0.1, long: [ 0.4, 0.45 ], many: 1.6, sort: 'downy', lift: 5, under: true } ] },
		],
	},
	hide: { skin: { colour: [ 0.05, 0.035, 0.03 ], rough: 0.8 }, lid: { colour: [ 0.02, 0.016, 0.015 ], rough: 0.5 }, beak: { colour: [ 0.72, 0.66, 0.55 ], rough: 0.32 }, inside: { colour: [ 0.3, 0.12, 0.1 ], rough: 0.4, wet: 0.6 }, leg: { colour: [ 0.42, 0.05, 0.03 ], rough: 0.5, grain: [ 0.4, 1.6 ] }, claw: { colour: [ 0.03, 0.022, 0.02 ], rough: 0.3 } },
	build: bird(),
	acts: { look: PERCH, spread: spread( 158 ) },
	breath: 0.5,
};
