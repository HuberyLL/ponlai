// A square seal of white jade, 5 cm on a side, that grows as heavy as a hill where it is set down. It has the form of the
// seals of old officials: a low block, on it four slopes like a roof's with clouds cut in them, and a stout arch for the
// cord to go through; and in its foot four signs, still red from the paste.
import { type HeldItem as Item, type Placed, type Point, type DrawnStroke as Stroke, arc, doubled, laid, scroll, sealOf } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { jade } from '../../buildings/cultivation/Looks.ts';
import { DYES, tassel } from '../Looks.ts';

const HALF = 0.0255, HIGH = 0.0185, TOP = 0.0335, IN = 0.0142, LEAN = Math.atan2( TOP - HIGH, HALF - IN ), CUT = { high: 0.0013, cut: true, swell: 'flat' } as const, up = 0.0008;
const foot: Stroke[] = [ ...[ [ 1, 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, - 1 ] ].flatMap( ( [ x, y ], k ) => laid( sealOf( 330 + k, { size: [ 0.0185, 0.019 ], wide: 0.00095, look: CUT } ), { at: [ x * 0.0105, y * 0.0106 ] } ) ), { ...CUT, line: [ [ - 0.0226, - 0.0226 ], [ 0.0226, - 0.0226 ], [ 0.0226, 0.0226 ], [ - 0.0226, 0.0226 ], [ - 0.0226, - 0.0226 ] ], straight: true, wide: 0.0006 } ];
/** clouds up a slope, the same on both sides of its middle: they roll away from each other and hang on a small bud */
const slope: Stroke[] = [
	...doubled( [
		{ line: [ ...scroll( 0.0128, 0.0038, 0.0032, 0.0007, 0.2, 1.3 ).reverse(), [ 0.0095, 0.0022 ], [ 0.0048, 0.0038 ], ...scroll( 0.0052, 0.0088, 0.0026, 0.0006, - 1.4, 1.2 ) ], wide: 0.00075, high: up },
		{ line: [ [ 0.0098, 0.0026 ], [ 0.0088, 0.0072 ], [ 0.0112, 0.0098 ], [ 0.0124, 0.0082 ] ], wide: [ 0.0003, 0.0009, 0.0007, 0.0003 ], high: up }, { line: [ [ 0.0162, 0.0052 ], [ 0.0182, 0.0032 ], [ 0.0208, 0.0034 ] ], wide: [ 0.0008, 0.0007, 0.0002 ], high: up },
	] ), { line: [ [ 0, 0.0018 ], [ 0.0021, 0.0052 ], [ 0, 0.0108 ], [ 0, 0.0108 ], [ - 0.0021, 0.0052 ] ], filled: true, high: up, over: 0.0014 }, { line: [ [ - 0.0225, 0.0006 ], [ 0.0225, 0.0006 ] ], straight: true, wide: 0.0005, high: up },
];
/** a slope as a thin plate in front of a block that is cut to it, turned to one of the four sides */
const side = ( k: number ): Placed => { const a = k * Math.PI / 2, y = Math.PI / 2 - LEAN, w = ( TOP - HIGH ) / Math.sin( LEAN ), plate: Placed = { form: { kind: 'sawn', line: [ [ - HALF + 0.0012, 0 ], [ HALF - 0.0012, 0 ], [ IN - 0.0004, w ], [ - IN + 0.0004, w ] ], straight: true, thick: 0.002 }, carved: [ { on: 'front', of: slope } ], turn: [ - y, 0, 0 ], at: [ 0, HIGH - 0.0009 * Math.sin( y ), HALF - 0.0009 * Math.cos( y ) ] }; return { form: { kind: 'joined', of: [ plate ] }, turn: [ 0, a, 0 ] }; };
const S = Math.sin( LEAN ), C = Math.cos( LEAN ), OUT = HALF * S + HIGH * C;
const ARCH: Point[] = [ ...sharp( [ - 0.0118, - 0.003 ] ), [ - 0.0122, 0.002 ], ...arc( 0, 0.002, 0.0118, Math.PI * 0.94, Math.PI * 0.06, 12 ), [ 0.0122, 0.002 ], ...sharp( [ 0.0118, - 0.003 ] ) ];
const horns: Stroke[] = [ { line: arc( 0, 0.002, 0.0083, Math.PI, 0, 16 ), wide: 0.0015, high: 0.0008, swell: 'flat' }, ...doubled( [ { line: scroll( 0.0084, 0.0004, 0.0024, 0.0004, 2.4, - 1.4 ), wide: 0.0006, high: 0.0008 } ] ), { line: arc( 0, 0.002, 0.0083, Math.PI * 0.92, Math.PI * 0.08, 16 ), wide: 0.0004, high: 0.0006, cut: true } ];

export const seal: Item = {
	pieces: {
		seal: { by: 'forming', of: { ...jade( 'fat', { fine: 0.0006, rust: 0.09 } ), edge: 0.0007, form: { kind: 'joined', of: [
			{ form: { kind: 'box', size: [ 2 * HALF, HIGH, 2 * HALF ] }, at: [ 0, HIGH / 2, 0 ], carved: [ { on: 'under', of: foot } ] },
			{ form: { kind: 'cut', planes: [ [ S, C, 0, OUT ], [ - S, C, 0, OUT ], [ 0, C, S, OUT ], [ 0, C, - S, OUT ], [ 0, 1, 0, TOP ], [ 0, - 1, 0, - HIGH + 0.001 ] ], low: [ - HALF, HIGH - 0.001, - HALF ], high: [ HALF, TOP, HALF ] } },
			...[ 0, 1, 2, 3 ].map( side ),
			{ form: { kind: 'sawn', line: ARCH, holes: [ arc( 0, 0.0025, 0.0043, 0, 2 * Math.PI, 20 ).slice( 0, - 1 ) ], thick: 0.0128 }, carved: [ { on: 'front', of: horns }, { on: 'back', of: horns } ], at: [ 0, TOP, 0 ], soft: 0.0014 },
		] } } },
		...tassel( 'tassel', { dye: DYES.crimson, thick: 0.0022, wide: 0.0066, bead: jade( 'sea' ), cord: [ [ 0, TOP + 0.0012, - 0.011 ], [ 0, TOP + 0.0004, 0 ], [ 0, TOP + 0.0014, 0.0095 ], [ 0.0025, TOP - 0.0035, 0.0195 ], [ 0.006, 0.02, 0.0272 ], [ 0.0095, 0.0075, 0.0345 ] ], ends: [ [ 0.0145, 0.005, 0.047 ], [ 0.0235, 0.0046, 0.064 ], [ 0.0375, 0.0045, 0.081 ] ] } ),
	},
	grips: { arch: { from: [ - 0.004, TOP + 0.0107, 0 ], to: [ 0.004, TOP + 0.0107, 0 ], palm: [ 0, - 1, 0 ], worn: 0.12 } },
	uses: [ { as: 'set down', high: 0.0016, colour: [ 0.4, 0.04, 0.025 ], much: 0.8 } ],
};
