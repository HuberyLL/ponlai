// A small chest, 30 cm long: four boards whose ends are cut into one another in dovetails, a floor in a groove, a lid on
// two forged straps that turn on a pin, a plate and a ring on its front, and a loop of rope at either end to lift it by.
import type { HeldItem as Item, MadeVec as Vec, Point } from '../../../packages/render/making.ts';
import { pinned, tailed } from '../../../packages/render/making.ts';
import { hoop, sharp, smithed } from '../buildings/Making.ts';
import { cord, joined } from './Looks.ts';

const LONG = 0.3, DEEP = 0.2, HIGH = 0.115, THICK = 0.0115, LID = 0.0125, TAILS = { count: 3, wide: 0.66, slant: 0.17, loose: 0.0002 };
const WOOD = joined( 'cypress', { edge: [ 0.0004, 0.0012 ] } );
/** where the straps are, along it, and the line the lid turns about */
const STRAPS = [ - 0.095, 0.095 ], PIN = { y: HIGH + 0.0022, z: - DEEP / 2 - 0.0042 } as const;
/** a strap of iron seen from above: a leaf at its far end */
const LEAF: Point[] = [ ...sharp( [ 0, - 0.0105 ], [ 0, 0.0105 ] ), [ 0.05, 0.0085 ], ...sharp( [ 0.094, 0.0058 ] ), [ 0.1, 0.0105 ], [ 0.111, 0.0115 ], [ 0.121, 0.0055 ], ...sharp( [ 0.13, 0 ] ), [ 0.121, - 0.0055 ], [ 0.111, - 0.0115 ], [ 0.1, - 0.0105 ], ...sharp( [ 0.094, - 0.0058 ] ), [ 0.05, - 0.0085 ] ];
/** the head of a nail, looking up */
const STUD = smithed( { kind: 'turned', line: [ [ - 0.004, 0 ], [ - 0.004, 0.0012 ], [ 0, 0.0012 ], ...sharp( [ 0, 0.0036 ] ), [ 0.0009, 0.0031 ], [ 0.0017, 0.0014 ], [ 0.0018, 0 ] ] }, { fine: 0.0004, edge: 0.0002, warped: { length: 0.004, high: 0.0003 } } );
const IRON = { fine: 0.0007, edge: 0.0004 }, TOP = HIGH + LID;

export const box: Item = {
	pieces: {
		long: { by: 'joinery', of: { ...WOOD, size: [ LONG, HIGH, THICK ], form: tailed( [ LONG, HIGH, THICK ], THICK, TAILS ) }, times: [ { at: [ 0, HIGH / 2, ( DEEP - THICK ) / 2 ] }, { at: [ 0, HIGH / 2, - ( DEEP - THICK ) / 2 ], turn: [ 0, Math.PI, 0 ] } ] },
		ends: { by: 'joinery', of: { ...WOOD, size: [ DEEP, HIGH, THICK ], form: { kind: 'joined', of: [ { form: pinned( [ DEEP, HIGH, THICK ], THICK, TAILS ) }, ...[ - 0.032, 0.032 ].map( ( x ) => ( { form: { kind: 'limb' as const, line: [ [ x, 0.018, - 0.02, 0.0044 ], [ x, 0.018, 0.02, 0.0044 ] ] as const }, less: true, soft: 0.0008 } ) ) ] } }, times: [ 1, - 1 ].map( ( s ) => ( { at: [ s * ( LONG - THICK ) / 2, HIGH / 2, 0 ], turn: [ 0, s * Math.PI / 2, 0 ] } ) ) },
		floor: { by: 'joinery', of: { ...WOOD, size: [ LONG - THICK, 0.008, DEEP - THICK ] }, at: [ 0, 0.011, 0 ] },
		lid: { by: 'joinery', moves: 'lid', of: { ...WOOD, size: [ LONG + 0.014, LID, DEEP + 0.012 ], edge: [ 0.0014, 0.0028 ] }, at: [ 0, HIGH + LID / 2 + 0.0003, 0.0035 ] },
		battens: { by: 'joinery', moves: 'lid', of: { ...WOOD, size: [ DEEP - 2 * THICK - 0.004, 0.009, 0.022 ], edge: [ 0.0012, 0.0022 ] }, times: [ - 0.1, 0.1 ].map( ( x ) => ( { at: [ x, HIGH - 0.0042, 0 ], turn: [ 0, Math.PI / 2, 0 ] } ) ) },
		straps: { by: 'forming', moves: 'lid', of: smithed( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'sawn', line: LEAF, thick: 0.0022 }, turn: [ - Math.PI / 2, 0, 0 ], at: [ 0.002, 0, 0 ] }, { form: { kind: 'turned', line: [ [ - 0.0062, 0 ], [ - 0.0062, 0.0042 ], [ 0.0062, 0.0042 ], [ 0.0062, 0 ] ], straight: true }, turn: [ 0, Math.PI / 2, 0 ], at: [ 0, - 0.0028, 0 ] } ] }, IRON ), times: STRAPS.map( ( x ) => ( { at: [ x, TOP + 0.0012, PIN.z ], turn: [ 0, - Math.PI / 2, 0 ] } ) ) },
		plates: { by: 'forming', of: smithed( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'sawn', line: [ [ - 0.0105, 0 ], [ 0.0105, 0 ], [ 0.0105, - 0.045 ], [ 0, - 0.056 ], [ - 0.0105, - 0.045 ] ], straight: true, thick: 0.002 } }, ...[ - 0.0092, 0.0092 ].map( ( x ) => ( { form: { kind: 'turned' as const, line: [ [ - 0.0028, 0 ], [ - 0.0028, 0.0042 ], [ 0.0028, 0.0042 ], [ 0.0028, 0 ] ] as Point[], straight: true }, at: [ x, TOP - 0.0016 - HIGH, - 0.003 ] as Vec } ) ) ] } , IRON ), times: STRAPS.map( ( x ) => ( { at: [ x, HIGH, - DEEP / 2 - 0.0012 ] } ) ) },
		studs: { by: 'forming', moves: 'lid', of: STUD, times: STRAPS.flatMap( ( x ) => [ 0.02, 0.058, 0.1125 ].map( ( z ) => ( { at: [ x, TOP + 0.0022, PIN.z + z ], turn: [ 0, 0, Math.PI / 2 ] } ) ) ) },
		nails: { by: 'forming', of: STUD, times: [ ...STRAPS.flatMap( ( x ) => [ - 0.018, - 0.04 ].map( ( y ) => ( { at: [ x, HIGH + y, - DEEP / 2 - 0.002 ] as Vec, turn: [ 0, Math.PI / 2, 0 ] as Vec } ) ) ), ...[ [ - 0.017, 0.084 ], [ 0.017, 0.084 ], [ 0, 0.06 ] ].map( ( [ x, y ] ) => ( { at: [ x, y, DEEP / 2 + 0.0018 ] as Vec, turn: [ 0, - Math.PI / 2, 0 ] as Vec } ) ) ] },
		plate: { by: 'forming', of: smithed( { kind: 'sawn', line: [ [ - 0.024, 0.024 ], [ 0, 0.021 ], [ 0.024, 0.024 ], [ 0.0265, 0 ], [ 0.016, - 0.02 ], [ 0, - 0.031 ], [ - 0.016, - 0.02 ], [ - 0.0265, 0 ] ], thick: 0.0018 }, IRON ), at: [ 0, 0.082, DEEP / 2 + 0.0009 ] },
		staple: { by: 'forming', of: smithed( hoop( 0.005, 0.0014 ), IRON ), at: [ 0, 0.08, DEEP / 2 + 0.003 ], turn: [ 0, Math.PI / 2, 0 ] },
		ring: { by: 'forming', of: smithed( hoop( 0.0145, 0.0018 ), IRON ), at: [ 0, 0.0695, DEEP / 2 + 0.0058 ], turn: [ 0.1, 0, 0 ] },
		ropes: { by: 'laying', of: cord( 0.0076 ), line: [ [ 0, 0.018, - 0.014 ], [ 0, 0.018, - 0.004 ], [ 0.0, 0.015, 0.008 ], [ 0.01, 0.0, 0.0165 ], [ 0.022, - 0.012, 0.0175 ], [ 0.032, - 0.0155, 0.0175 ], [ 0.042, - 0.012, 0.0175 ], [ 0.054, 0.0, 0.0165 ], [ 0.064, 0.015, 0.008 ], [ 0.064, 0.018, - 0.004 ], [ 0.064, 0.018, - 0.014 ] ], times: [ { at: [ LONG / 2 - 0.004, HIGH / 2, 0.032 ], turn: [ 0, Math.PI / 2, 0 ] }, { at: [ - LONG / 2 + 0.004, HIGH / 2, - 0.032 ], turn: [ 0, - Math.PI / 2, 0 ] } ] },
	},
	moves: { lid: { about: [ 0, TOP - 0.0016, PIN.z ], way: [ 1, 0, 0 ], by: - 1.9 } },
	grips: { right: { from: [ LONG / 2 + 0.0135, 0.042, 0.016 ], to: [ LONG / 2 + 0.0135, 0.042, - 0.016 ], palm: [ - 1, 0, 0 ], worn: 0.3 }, left: { from: [ - LONG / 2 - 0.0135, 0.042, - 0.016 ], to: [ - LONG / 2 - 0.0135, 0.042, 0.016 ], palm: [ 1, 0, 0 ], worn: 0.3 }, lid: { from: [ - 0.03, TOP - 0.003, 0.108 ], to: [ 0.03, TOP - 0.003, 0.108 ], palm: [ 0, 1, 0 ], part: 'lid' } },
	holds: { of: 'earth', room: 0.0049 },
};
