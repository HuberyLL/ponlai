// The qiongqi: a tiger with an eagle's wings, which grow out of its withers behind the shoulder blades.
import cat from '../bases/cat.mjs';
import { quillsOf, standing } from '../joints.mjs';
import { BUILD, EYE, face } from './bigcat.mjs';

// The wing's arm grows straight out to the side; spread, its bones stand at their own angles ( Stance.ts, `wide` ), and shut it folds.
const ROOT = [ 26, 452, 176 ], LONG = 470, at = ( share, behind = 0 ) => [ ROOT[ 0 ] + share * LONG, ROOT[ 1 ] + 6, ROOT[ 2 ] - behind ];
const FANS = [
	{ quill: 'primary', on: 'wing3', many: 10, root: [ at( 0.97, 6 ), at( 0.86, 14 ), at( 0.7, 18 ) ], turn: [ [ 0, 6 ], [ 0.33, 20 ], [ 0.66, 39 ], [ 1, 60 ] ], long: [ [ 0, 372 ], [ 0.2, 480 ], [ 0.42, 520 ], [ 0.7, 472 ], [ 1, 420 ] ], droop: [ [ 0, 4 ], [ 1, 6 ] ] },
	{ quill: 'secondary', on: 'wing2', many: 14, root: [ at( 0.66, 18 ), at( 0.35, 18 ) ], turn: [ [ 0, 64 ], [ 1, 86 ] ], long: [ [ 0, 412 ], [ 1, 366 ] ], droop: [ [ 0, 6 ], [ 1, 9 ] ] },
	{ quill: 'tertial', on: 'wing1', many: 5, root: [ at( 0.31, 18 ), at( 0.1, 18 ) ], turn: [ [ 0, 87 ], [ 1, 92 ] ], long: [ [ 0, 350 ], [ 1, 290 ] ], droop: [ [ 0, 9 ], [ 1, 12 ] ] },
];

export default standing( cat, {
	name: 'qiongqi', eye: EYE,
	limbs: [ { name: 'wing', parent: 'chest', from: ROOT, way: [ 0.8, 0.6, 0 ], rest: [ 1, 0.02, 0 ], long: LONG, links: 3, r: [ 27, 23, 20, 17, 15, 13, 11, 9, 6 ], hole: 22, step: 14 } ],
	quills: FANS.flatMap( quillsOf ),
	build: { even: 60, swells: face(), ...BUILD },
} );
