// The phoenix: the raven's body made slim and carried upright on a crane's legs, its neck as long again as the trunk and thin,
// its head small, its beak short and fine; broader wings, and out of its tail eight plumes, the longest three times as
// long as the bird.
import { lidLines } from '../lids.ts';
import raven from '../bases/raven.mjs';
import { standing } from '../joints.mjs';

// A long eye, its outer corner drawn up ( 丹凤眼 ).
const EYE = { ...raven.eye, ball: 6.6, lid: 7, edge: [ { at: - 6.6, top: - 1.8, bottom: - 1.8 }, { at: - 5, top: 1.2, bottom: - 3.2 }, { at: - 2.4, top: 3.2, bottom: - 3.7 }, { at: 0, top: 3.9, bottom: - 3.3 }, { at: 2.6, top: 4, bottom: - 2.2 }, { at: 5.2, top: 3.5, bottom: 0.1 }, { at: 8, top: 2.6, bottom: 2.6 } ] };

/** Four on either side, the outer ones shorter. */
const TRAINS = [ [ 3, 135, 0.03, 940 ], [ 8, 133, 0.09, 850 ], [ 13, 130, 0.17, 720 ], [ 18, 127, 0.27, 560 ] ].map( ( [ x, y, aside, long ], k ) => ( { chain: `plume${ 'ABCD'[ k ] }`, root: [ x, y, - 152 + 3 * k ], way: [ aside, - 0.3, - 1 ], long, links: 9 } ) );

export default standing( raven, {
	name: 'fenghuang', eye: EYE, trains: TRAINS,
	fans: [
		{ quill: 'primary', on: 'wing3', many: 10, root: [ [ 264, 206, 40 ], [ 234, 209, 32 ], [ 206, 210, 25 ] ], turn: [ [ 0, 2 ], [ 0.33, 17 ], [ 0.66, 37 ], [ 1, 60 ] ], long: [ [ 0, 230 ], [ 0.2, 312 ], [ 0.42, 344 ], [ 0.7, 318 ], [ 1, 286 ] ], droop: [ [ 0, 5 ], [ 1, 6 ] ] },
		{ quill: 'secondary', on: 'wing2', many: 13, root: [ [ 199, 209, 21 ], [ 152, 209, - 2 ], [ 107, 208, - 20 ] ], turn: [ [ 0, 64 ], [ 0.5, 77 ], [ 1, 87 ] ], long: [ [ 0, 282 ], [ 0.5, 272 ], [ 1, 262 ] ], droop: [ [ 0, 6 ], [ 1, 9 ] ] },
		{ quill: 'tertial', on: 'wing1', many: 4, root: [ [ 100, 208, - 18 ], [ 66, 208, - 7 ] ], turn: [ [ 0, 88 ], [ 1, 93 ] ], long: [ [ 0, 256 ], [ 1, 216 ] ], droop: [ [ 0, 9 ], [ 1, 11 ] ] },
		{ quill: 'rectrix', on: 'tail1', many: 6, root: [ [ 21, 128, - 140 ], [ 12, 127, - 148 ], [ 3, 128, - 152 ] ], turn: [ [ 0, 64 ], [ 1, 88 ] ], long: [ [ 0, 210 ], [ 1, 300 ] ], droop: [ [ 0, 22 ], [ 1, 22 ] ] },
	],
	build: {
		swells: [
			// ( the beak half as long and finer, a little hooked )
			{ at: [ 0, 236, 146 ], reach: [ 46, 44, 78 ], by: [ 0.66, 0.64, 0.34 ], both: false },
			{ at: [ 0, 246, 116 ], reach: [ 50, 50, 50 ], by: [ 0.94, 0.94, 1 ], both: false },
		],
		long: { neck: 2.35, head: 0.96, jaw: 0.96, femur: 1.12, tibia: 1.42, foot: 1.55, toes: 1.06, spur: 1.06, loin: 1.08, back: 1.06, wing: 1.06 },
		girth: { neck1: 0.82, neck2: 0.62, neck3: 0.48, neck4: 0.42, neck5: 0.43, neck6: 0.56, head: 0.8, jaw: 0.8, pelvis: 0.88, loin: 0.88, back: 0.92, chest: 0.92, wing: [ 0.62, 0.7 ], tibia: 0.94, foot: 0.86 },
		even: 24,
	},
} );
export const LIDS = lidLines( EYE );
