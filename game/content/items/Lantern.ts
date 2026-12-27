// A paper lantern, a globe 25 cm across: hoops split from bamboo, mulberry paper glued over them while it was wet, so
// that it dried tight and sinks a little between one hoop and the next; a wooden ring above and a wooden floor below, a
// candle on that, and a bail of wire with a grip to carry it by.
import type { HeldItem as Item, Point } from '../../../packages/render/making.ts';
import { THIN, plainSkin, sharp, smithed } from '../buildings/Making.ts';
import { joined } from './Looks.ts';

const MOUTH = 0.056, TALL = 0.232, WIDE = 0.125;
/** its wall: a globe cut off above and below */
const WALL: Point[] = Array.from( { length: 15 }, ( _, k ) => { const a = - 1 + 2 * k / 14, b = Math.acos( MOUTH / WIDE ); return [ WIDE * Math.cos( a * b ), TALL / 2 * Math.sin( a * b ) / Math.sin( b ) + TALL / 2 ]; } );
const FLAME: Point[] = [ [ 0, 0 ], [ 0.001, 0.0034 ], [ 0.006, 0.0058 ], [ 0.012, 0.0058 ], [ 0.02, 0.0036 ], [ 0.028, 0.0013 ], [ 0.032, 0 ] ];
const ASH = joined( 'woodSmoked', { edge: [ 0.0006, 0.0014 ], fine: [ 0.0012, 0.0008 ] } ), GRIP = 0.375, AT = 0.071;

export const lantern: Item = {
	pieces: {
		paper: { by: 'stretching', of: {
			of: { ...THIN, surface: 'paper', skin: plainSkin( [ [ 0.62, 0.5, 0.31 ], [ 0.58, 0.46, 0.28 ], [ 0.66, 0.54, 0.34 ] ], { mottle: [ [ 0.03, 0.05 ], [ 0.004, 0.06 ] ], grime: { colour: [ 0.3, 0.2, 0.09 ], most: 0.3, from: 0.2 } } ), waves: [ { long: 0.05, wide: 0.05, high: 0.0006 }, { long: 0.012, wide: 0.012, high: 0.00015 } ], fine: 0.002 },
			wall: { line: WALL }, real: 0.00009, ribs: { as: 'hoops', count: 13, of: { ...THIN, surface: 'bamboo', thick: 0.0011, wide: 0.0022, r: 0.0004, skin: plainSkin( [ [ 0.42, 0.29, 0.14 ], [ 0.36, 0.24, 0.115 ] ], { roughness: [ 0.55, 0.3 ] } ), waves: [ { long: 0.08, wide: 0.05, high: 0.0004 } ], fine: 0.0009 } }, sinks: 0.075, puckers: 0.0004, overlap: 0.011,
		} },
		rim: { by: 'joinery', of: { ...ASH, size: [ 0.014, 2 * MOUTH, 2 * MOUTH ], form: { kind: 'turned', hollow: true, straight: true, line: [ [ 0, MOUTH - 0.007 ], [ 0, MOUTH + 0.0012 ], [ 0.012, MOUTH + 0.0022 ], [ 0.014, MOUTH + 0.0005 ], [ 0.014, MOUTH - 0.007 ] ] } }, at: [ 0, TALL - 0.003, 0 ], turn: [ 0, 0, Math.PI / 2 ] },
		floor: { by: 'joinery', of: { ...ASH, size: [ 0.014, 2 * MOUTH, 2 * MOUTH ], form: { kind: 'turned', straight: true, line: [ [ - 0.012, 0 ], [ - 0.012, MOUTH - 0.004 ], [ - 0.01, MOUTH + 0.0018 ], [ 0, MOUTH + 0.0012 ], [ 0, 0 ] ] } }, at: [ 0, 0.003, 0 ], turn: [ 0, 0, Math.PI / 2 ] },
		candle: { by: 'forming', of: { surface: 'wax', form: { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.0145 ] ), [ 0.02, 0.0142 ], [ 0.052, 0.0135 ], [ 0.056, 0.012 ], [ 0.0545, 0.0085 ], [ 0.0505, 0.004 ], [ 0.05, 0 ] ] }, face: { grain: { length: 0.01, high: 0.0002, fall: 0.8, least: 0.001 } }, torn: {}, marks: [], skin: plainSkin( [ [ 0.78, 0.7, 0.52 ], [ 0.74, 0.66, 0.48 ] ], { roughness: [ 0.45, 0.2 ] } ), fresh: { colour: [ 0.8, 0.74, 0.58 ], share: 0.5 }, edge: 0.0008, wears: 0.03, warped: { length: 0.02, high: 0.0012 }, fine: 0.0009 }, at: [ 0, 0.003, 0 ], turn: [ 0, 0, Math.PI / 2 ] },
		wick: { by: 'forming', of: smithed( { kind: 'limb', line: [ [ 0, 0, 0, 0.0009 ], [ 0.006, 0.0004, 0, 0.0009 ], [ 0.011, 0.0022, 0.0004, 0.0008 ] ] }, { surface: 'thread', fine: 0.0004, edge: 0.0002 } ), at: [ 0, 0.052, 0 ], turn: [ 0, 0, Math.PI / 2 ] },
		flame: { by: 'forming', weighs: 'thread', of: { surface: 'lampLight', form: { kind: 'turned', line: FLAME }, face: {}, torn: {}, marks: [], skin: plainSkin( [ [ 1, 0.56, 0.2 ], [ 1, 0.62, 0.26 ] ], { mottle: [], differ: 0 } ), fresh: { colour: [ 1, 0.6, 0.2 ], share: 0 }, edge: 0.0005, wears: 1, fine: 0.0009 }, at: [ 0, 0.058, 0 ], turn: [ 0, 0, Math.PI / 2 ] },
		eyes: { by: 'forming', of: smithed( { kind: 'limb', line: [ [ 0, 0, 0, 0.0011 ], [ 0.004, 0, 0, 0.0011 ], [ 0.008, 0.0045, 0, 0.0011 ], [ 0.012, 0, 0, 0.0011 ], [ 0.0085, - 0.0042, 0, 0.0011 ], [ 0.0048, - 0.001, 0, 0.0011 ] ] }, { fine: 0.0005, edge: 0.0002 } ), times: [ { at: [ MOUTH - 0.002, TALL + 0.005, 0 ] }, { at: [ - MOUTH + 0.002, TALL + 0.005, 0 ], turn: [ 0, Math.PI, 0 ] } ] },
		bail: { by: 'forming', of: smithed( { kind: 'limb', line: [ [ - AT + 0.006, 0.237, 0.003, 0.0011 ], [ - AT + 0.001, 0.2325, 0, 0.0011 ], [ - AT - 0.003, 0.237, 0, 0.0011 ], [ - AT - 0.002, 0.26, 0, 0.0011 ], [ - AT + 0.002, 0.32, 0, 0.0011 ], [ - 0.058, GRIP - 0.006, 0, 0.0011 ], [ - 0.05, GRIP, 0, 0.0011 ], [ - 0.04, GRIP, 0, 0.0011 ], [ 0.04, GRIP, 0, 0.0011 ], [ 0.05, GRIP, 0, 0.0011 ], [ 0.058, GRIP - 0.006, 0, 0.0011 ], [ AT - 0.002, 0.32, 0, 0.0011 ], [ AT + 0.002, 0.26, 0, 0.0011 ], [ AT + 0.003, 0.237, 0, 0.0011 ], [ AT - 0.001, 0.2325, 0, 0.0011 ], [ AT - 0.006, 0.237, 0.003, 0.0011 ] ] }, { fine: 0.0006, edge: 0.0002 } ) },
		grip: { by: 'joinery', of: { ...ASH, size: [ 0.09, 0.022, 0.022 ], form: { kind: 'turned', line: [ [ - 0.044, 0 ], ...sharp( [ - 0.044, 0.007 ] ), [ - 0.042, 0.0086 ], [ - 0.034, 0.0095 ], [ 0, 0.0108 ], [ 0.034, 0.0095 ], [ 0.042, 0.0086 ], ...sharp( [ 0.044, 0.007 ] ), [ 0.044, 0 ] ] } }, at: [ 0, GRIP, 0 ] },
	},
	lights: [ { at: [ 0, 0.074, 0 ], colour: [ 1, 0.56, 0.22 ], power: 2.4, size: 0.012 } ],
	grips: { hand: { from: [ - 0.036, GRIP, 0 ], to: [ 0.036, GRIP, 0 ], palm: [ 0, - 1, 0 ], worn: 0.4 } },
};
