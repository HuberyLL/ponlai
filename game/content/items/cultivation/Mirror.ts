// A round mirror of bronze, 14 cm across: one side polished until it shows what is there and not what seems to be, the
// other cast all over, as the mirrors were that had heaven round and the earth square on their backs: a knob in four
// leaves, a square with eight bosses about it and the marks of a ruler and a compass between them, clouds in every
// field, a ring of signs in gold, a ring of ticks, and a high rim with teeth and running clouds. A cord goes through its knob.
import { type HeldItem as Item, type MadeVec as Vec, type Point, type DrawnStroke as Stroke, bentRound, disc, laid, petal, ringed, scroll, sealOf, wisps } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { DRAWN, DYES, FLAT, HANDLED_BRONZE, POLISHED_STEEL, tassel } from '../Looks.ts';

const R = 0.07, OUT: Vec = [ 0, - Math.PI / 2, 0 ], Q = Math.PI / 2, up = 0.00065, flat = { high: up, swell: 'flat' } as const;
const circle = ( r: number, wide: number, high = up ): Stroke => ( { line: Array.from( { length: 73 }, ( _, k ): Point => [ r * Math.cos( k / 36 * Math.PI ), r * Math.sin( k / 36 * Math.PI ) ] ), wide, high, swell: 'flat' } );
const square = ( a: number, wide: number ): Stroke => ( { ...flat, line: [ [ - a, - a ], [ a, - a ], [ a, a ], [ - a, a ], [ - a, - a ] ], straight: true, wide } );
const LEAF = petal( 0.0108, 0.0222, 0.0062, 0.85, 0.7 );
/** a cloud in a field: a head that rolls in, a tail, two small hooks */
const curled = ( flip: boolean ): Stroke[] => laid( [
	{ line: [ ...scroll( 0, 0.0005, 0.0036, 0.0008, - 0.6, 1.3 ).reverse(), [ 0.0048, - 0.0042 ], [ 0.0098, - 0.0044 ] ], wide: 0.00062, high: up }, { line: [ [ - 0.0036, 0.0012 ], [ - 0.0056, 0.0042 ], [ - 0.0036, 0.0062 ] ], wide: [ 0.0003, 0.0007, 0.0003 ], high: up }, { line: [ [ 0.0036, - 0.0008 ], [ 0.0066, 0.0008 ], [ 0.0082, - 0.0012 ] ], wide: [ 0.0003, 0.0007, 0.0003 ], high: up },
], { flip } );
const FIELD: Stroke[] = [
	circle( 0.0245, 0.00001, 0 ), ...ringed( [ { ...flat, line: LEAF, filled: true, round: { deep: 0.0002, wide: 0.0006 } }, { line: [ ...petal( 0.0128, 0.0198, 0.0034, 0.85, 0.7 ) ], filled: true, high: 0.0004, cut: true, swell: 'dish' } ], 4 ), square( 0.0196, 0.00045 ), square( 0.0216, 0.0007 ),
	...ringed( [
		// (in the middle of each side a mark like a T, across from it one like an L, in the corners one like a V)
		{ ...flat, line: [ [ 0, 0.0222 ], [ 0, 0.0282 ] ], straight: true, wide: 0.00095 }, { ...flat, line: [ [ - 0.0068, 0.0288 ], [ 0.0068, 0.0288 ] ], straight: true, wide: 0.00095 }, { ...flat, line: [ [ - 0.0052, 0.0402 ], [ - 0.0052, 0.0362 ], [ 0.0046, 0.0362 ] ], straight: true, wide: 0.00095 },
		...laid( [ { ...flat, line: [ [ - 0.0062, 0.041 ], [ 0, 0.0352 ], [ 0.0062, 0.041 ] ], straight: true, wide: 0.00095 } ], { turn: Q / 2 } ),
		...[ - 1, 1 ].flatMap( ( s ) => [ disc( s * 0.0128, 0.0292, 0.0036, { high: 0.0005, swell: 'flat' } ), disc( s * 0.0128, 0.0292, 0.0023, { high: 0.0028, over: 0.0021 } ), ...laid( curled( s < 0 ), { at: [ s * 0.0118, 0.0385 ], turn: - s * 0.3, size: 0.72 } ), ...laid( curled( s > 0 ), { at: [ s * 0.0215, 0.027 ], turn: - s * 0.9, size: 0.68 } ) ] ),
	], 4 ),
	circle( 0.0428, 0.00055 ), circle( 0.0512, 0.00045 ), ...ringed( [ { ...flat, line: [ [ - 0.0006, 0.0522 ], [ 0.0006, 0.0557 ] ], straight: true, wide: 0.00055 } ], 120 ),
	...ringed( [ { ...flat, high: 0.0006, line: [ [ - 0.00165, 0.0584 ], [ 0.00165, 0.0584 ], [ 0, 0.0612 ] ], straight: true, filled: true } ], 90 ), ...bentRound( wisps( { wide: 2 * Math.PI * 0.0645, high: 0.0052, up: 0.00055, line: 0.00042 }, 18 ), 0.0645 ),
];

export const mirror: Item = {
	pieces: {
		disc: { by: 'forming', of: { ...HANDLED_BRONZE, fine: 0.00075, edge: 0.0005, form: { kind: 'joined', soft: 0.0006, of: [
			{ form: { kind: 'turned', line: [ ...sharp( [ - 0.0022, 0 ], [ - 0.0022, R ], [ 0.0032, R ] ), [ 0.0033, R - 0.0015 ], ...sharp( [ 0.0029, R - 0.0125 ], [ 0.0006, R - 0.0132 ] ), [ 0.0006, 0 ] ] }, turn: OUT, carved: undefined },
			{ form: { kind: 'ball', size: [ 0.0205, 0.0205, 0.0165 ] }, at: [ 0, 0, 0.0008 ] }, { form: { kind: 'limb', line: [ [ - 0.02, 0, 0.0038, 0.0021 ], [ 0.02, 0, 0.0038, 0.0021 ] ] }, less: true, soft: 0.0006 },
		] }, carved: [ { on: 'front', of: FIELD } ] } },
		face: { by: 'forming', of: { ...POLISHED_STEEL, fine: 0.0014, form: { kind: 'turned', line: [ [ - 0.0034, 0 ], [ - 0.003, 0.05 ], [ - 0.0026, R - 0.001 ], [ - 0.0015, R - 0.0006 ], [ - 0.0015, 0 ] ] } }, turn: OUT },
		signs: { by: 'tracing', of: { ...DRAWN.gold, fine: 0.0005, high: 0.00008 }, onto: [ 'disc' ], at: [ 0, 0, 0.02 ], strokes: Array.from( { length: 32 }, ( _, k ) => laid( laid( sealOf( 500 + k, { size: [ 0.0052, 0.006 ], wide: 0.00028, look: FLAT } ), { at: [ 0, 0.047 ] } ), { turn: - k / 16 * Math.PI } ) ).flat() },
		...tassel( 'tassel', { dye: DYES.crimson, thick: 0.0017, wide: 0.0056, cord: [ [ - 0.0108, 0, 0.0038 ], [ 0.0112, 0, 0.0038 ], [ 0.0145, - 0.006, 0.0036 ], [ 0.0165, - 0.022, 0.0032 ], [ 0.0185, - 0.05, 0.0036 ], [ 0.02, - 0.066, 0.0058 ], [ 0.022, - 0.078, 0.002 ] ], ends: [ [ 0.026, - 0.094, 0.0015 ], [ 0.034, - 0.115, 0.0015 ], [ 0.045, - 0.136, 0.0015 ] ] } ),
	},
	grips: { rim: { from: [ - 0.03, 0.03, 0 ], to: [ 0.03, 0.03, 0 ], palm: [ 0, 0, - 1 ], worn: 0.15 } },
	down: [ 0, 0, - 1 ],
};
