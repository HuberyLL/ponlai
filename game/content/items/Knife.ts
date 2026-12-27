// A belt knife from a smith, 24 cm long. One piece of steel from tip to end, black as it came from the fire and bright
// where the stone has been; two cheeks of rosewood on its tail, held by three pins of brass that go right through and
// were filed flush.
import type { Carved, HeldItem as Item, Point } from '../../../packages/render/making.ts';
import { BRASS, sharp } from '../buildings/Making.ts';
import { FORGED, joined } from './Looks.ts';

// (a cheek goes on into the steel, so that where the two meet neither has a rounded edge: they were filed as one)
const THICK = 0.0034, CHEEK = 0.0078, INTO = 0.0028;
/** the cutting edge, from the tip to the heel */
const EDGE: Point[] = [ [ 0.1265, - 0.001 ], [ 0.1175, - 0.0074 ], [ 0.1, - 0.0128 ], [ 0.07, - 0.0162 ], [ 0.035, - 0.0168 ], [ 0.007, - 0.0166 ] ];
/** the handle's outline, seen from the side, from the blade back over the top and home below */
const HANDLE: Point[] = [ [ - 0.006, 0.0118 ], [ - 0.04, 0.0122 ], [ - 0.078, 0.0108 ], [ - 0.104, 0.0098 ], [ - 0.1145, 0.0062 ], [ - 0.119, - 0.003 ], [ - 0.1165, - 0.0125 ], [ - 0.108, - 0.0158 ], [ - 0.098, - 0.0138 ], [ - 0.072, - 0.0104 ], [ - 0.042, - 0.0122 ], [ - 0.018, - 0.0112 ], [ - 0.006, - 0.0112 ] ];
/** the whole of the steel: its tail lies between the cheeks and is as large as they are */
const OUTLINE: Point[] = [ ...sharp( HANDLE[ 0 ] ), ...HANDLE.slice( 1, 12 ), ...sharp( HANDLE[ 12 ], [ 0.0035, - 0.0108 ], EDGE[ 5 ] ), ...EDGE.slice( 1, 5 ).reverse(), ...sharp( EDGE[ 0 ] ), [ 0.118, 0.0045 ], [ 0.1, 0.0096 ], [ 0.06, 0.0124 ], [ 0.025, 0.0124 ] ];
const PIN: Omit<Carved, 'form'> = { ...FORGED, ...BRASS, edge: 0.0002, fine: 0.0004, torn: {}, face: {} };

export const knife: Item = {
	pieces: {
		blade: { by: 'forming', of: {
			...FORGED, ground: { wide: 0.0125, fades: 0.0004, ragged: 0.0007 }, warped: { length: 0.05, high: 0.0002 },
			form: { kind: 'blade', line: OUTLINE, thick: THICK, thins: 0.35, edge: { line: EDGE, wide: 0.0125, as: 'flat', keen: 0.0002 } },
		} },
		cheeks: { by: 'joinery', old: 0.1, of: joined( 'rosewood', { size: [ 0.114, 0.029, CHEEK ], form: { kind: 'sawn', line: [ ...sharp( HANDLE[ 0 ] ), ...HANDLE.slice( 1, - 1 ), ...sharp( HANDLE[ 12 ] ) ], thick: CHEEK + INTO }, edge: [ 0.0026, 0.0034 ], fine: [ 0.0009, 0.0006 ], checks: { per: 0, long: [ 0.01, 0.05 ], wide: [ 0.0001, 0.0003 ], deep: [ 0.05, 0.1 ] } } ), times: [ 1, - 1 ].map( ( s ) => ( { at: [ 0, 0, s * ( THICK + CHEEK - INTO ) / 2 ] } ) ) },
		pins: { by: 'forming', of: { ...PIN, form: { kind: 'turned', line: [ [ - 0.0097, 0 ], [ - 0.0097, 0.0024 ], [ 0.0097, 0.0024 ], [ 0.0097, 0 ] ], straight: true } }, times: [ - 0.018, - 0.056, - 0.096 ].map( ( x ) => ( { at: [ x, x < - 0.09 ? - 0.002 : 0.0003, 0 ], turn: [ 0, Math.PI / 2, 0 ] } ) ) },
	},
	grips: { hand: { from: [ - 0.1, - 0.001, 0 ], to: [ - 0.018, 0, 0 ], palm: [ 0, 1, 0 ], worn: 0.5 } },
	down: [ 0, 0, - 1 ],
};
