// A furnace on three legs in which pills are made, 28 cm high, after the vessels that food was offered in when bronze was
// young: a round belly with six faces of beasts over a ground of small spirals, blades hanging under them, two ears that
// stand off its shoulder, legs that come out of a beast's brow, and a low lid cut through by six leaves, so that the
// fire is seen, with a bud of jade for its knob.
import { type HeldItem as Item, type MadeVec as Vec, type Placed, type Point, type DrawnStroke as Stroke, bentRound, blades, hooks, laid, mask, petal, ringed, thunder, wisps } from '../../../../packages/render/making.ts';
import { box, sharp } from '../../buildings/Making.ts';
import { LIT, jade, litIn } from '../../buildings/cultivation/Looks.ts';
import { HANDLED_BRONZE, uprightOn } from '../Looks.ts';

const UP = Math.PI / 2, STAND: Vec = [ 0, 0, UP ], RIM = 0.17, R = 0.1005, ROUND = 2 * Math.PI * R, FACES = 6;
/** the wall of its belly, up outside and down inside */
const WALL: Point[] = [ [ 0.0555, 0 ], [ 0.0562, 0.03 ], [ 0.0655, 0.06 ], [ 0.083, 0.083 ], [ 0.103, 0.0952 ], [ 0.122, 0.0992 ], [ 0.15, 0.0995 ], ...sharp( [ 0.1625, 0.0985 ], [ 0.1625, R ], [ RIM, R ], [ RIM, 0.0925 ] ), [ 0.162, 0.0925 ], [ 0.15, 0.0942 ], [ 0.122, 0.0938 ], [ 0.105, 0.09 ], [ 0.087, 0.0788 ], [ 0.0705, 0.057 ], [ 0.0622, 0.029 ], [ 0.0615, 0 ] ];
const LID: Point[] = [ [ 0.043, 0 ], [ 0.0425, 0.014 ], [ 0.0395, 0.032 ], [ 0.0325, 0.054 ], [ 0.0215, 0.0755 ], [ 0.0105, 0.0905 ], ...sharp( [ 0.0052, 0.0965 ], [ 0.0052, R ], [ 0, R ], [ 0, 0.0912 ] ), [ 0.0065, 0.086 ], [ 0.0175, 0.0715 ], [ 0.0285, 0.051 ], [ 0.0352, 0.03 ], [ 0.0382, 0.013 ], [ 0.0387, 0 ] ];
const ring = ( up: number, wide: number, high: number ): Stroke => ( { line: [ [ - 0.06, up ], [ 0.06, up ] ], straight: true, wide, high, swell: 'round' } ), circle = ( r: number, wide: number, high: number ): Stroke => ( { line: Array.from( { length: 73 }, ( _, k ): Point => [ r * Math.cos( k / 36 * Math.PI ), r * Math.sin( k / 36 * Math.PI ) ] ), wide, high, swell: 'round' } );
/** a rope: short strokes aslant, side by side */
const rope = ( wide: number, count: number, thick: number, up: number ): Stroke[] => Array.from( { length: count }, ( _, k ) => { const x = ( ( k + 0.5 ) / count - 0.5 ) * wide, a = 0.42 * wide / count; return { line: [ [ x - 0.9 * a, - 0.8 * thick ], [ x + 0.9 * a, 0.8 * thick ] ], straight: true, wide: a, high: up, swell: 'round' }; } );
const FIELD = ROUND / FACES, BAND = { wide: FIELD, high: 0.0355, up: 0.00065, line: 0.0005 };
/** something that stands on its wall: made as if in front, its x up, and turned round to that side */
const round = ( a: number, form: Placed[ 'form' ], out: number, carved?: Placed[ 'carved' ], soft?: number ): Placed => ( { form, carved, soft, turn: [ a, 0, 0 ], at: [ 0, - out * Math.sin( a ), out * Math.cos( a ) ] } );
const BROW = mask( { wide: 0.032, high: 0.03, up: 0.0011, line: 0.0005 } );
const leg = ( a: number ): Placed => round( a, { kind: 'joined', of: [
	{ form: { kind: 'limb', line: [ [ 0.1, - 0.022, 0, 0.0165 ], [ 0.084, - 0.0045, 0, 0.0198 ], [ 0.066, 0.0035, 0, 0.0172 ], [ 0.046, 0.0035, 0, 0.0112 ], [ 0.026, 0, 0, 0.0093 ], [ 0.012, 0.0005, 0, 0.0112 ], [ 0.005, 0.0015, 0, 0.0142 ] ].map( ( [ x, z, , r ] ) => [ x, 0, z, r ] as const ) }, carved: [ { on: 'front', of: [ ...uprightOn( 1, BROW, 0.079 ), ...[ - 0.0075, - 0.0025, 0.0025, 0.0075 ].flatMap( ( y ) => uprightOn( 1, [ { line: [ [ 0, - 0.007 ], [ 0, 0.004 ], [ 0.12 * y, 0.013 ] ], wide: [ 0.0008, 0.0006, 0.0002 ], high: 0.0011, cut: true } ], 0.0065, y ) ), ...uprightOn( 1, [ { line: [ [ - 0.012, 0 ], [ 0.012, 0 ] ], straight: true, wide: 0.0011, high: 0.0012 } ], 0.026 ) ] } ] },
	box( [ 0.04, 0.09, 0.09 ], [ - 0.02, 0, 0 ], true ),
] }, 0.0835 );
const EAR: Point[] = [ ...sharp( [ 0.137, - 0.0195 ] ), [ 0.17, - 0.0212 ], [ 0.197, - 0.0245 ], ...sharp( [ 0.213, - 0.0252 ] ), [ 0.2165, 0 ], ...sharp( [ 0.213, 0.0252 ] ), [ 0.197, 0.0245 ], [ 0.17, 0.0212 ], ...sharp( [ 0.137, 0.0195 ] ) ], HOLE: Point[] = [ ...sharp( [ 0.161, - 0.0095 ] ), [ 0.18, - 0.0108 ], [ 0.196, - 0.0128 ], ...sharp( [ 0.2, - 0.012 ], [ 0.2, 0.012 ] ), [ 0.196, 0.0128 ], [ 0.18, 0.0108 ], ...sharp( [ 0.161, 0.0095 ] ) ];
/** what runs round the ear's opening, on both its faces */
const EDGED: Point[] = [ [ 0.145, - 0.0148 ], [ 0.17, - 0.016 ], [ 0.197, - 0.0186 ], ...sharp( [ 0.2068, - 0.0188 ], [ 0.2068, 0.0188 ] ), [ 0.197, 0.0186 ], [ 0.17, 0.016 ], [ 0.145, 0.0148 ] ], TURNS = Array.from( { length: 23 }, ( _, k ) => k / 22 ).map( ( f ): Stroke => { const s = f * ( EDGED.length - 1 ), i = Math.min( EDGED.length - 2, Math.floor( s ) ), [ x, y ] = [ 0, 1 ].map( ( e ) => EDGED[ i ][ e ] + ( EDGED[ i + 1 ][ e ] - EDGED[ i ][ e ] ) * ( s - i ) ); return { line: [ [ x - 0.0016, y - 0.0016 ], [ x + 0.0016, y + 0.0016 ] ], straight: true, wide: 0.0007, high: 0.0008, cut: true }; } );
const onEar = [ { line: EDGED, wide: 0.0026, high: 0.0011, swell: 'round' as const }, ...TURNS ];
const ear = ( a: number ): Placed => round( a, { kind: 'joined', soft: 0.003, of: [ { form: { kind: 'sawn', line: EAR, holes: [ HOLE ], thick: 0.0095 }, carved: [ { on: 'front', of: onEar }, { on: 'back', of: laid( onEar, { flip: true } ) } ] }, box( [ 0.015, 0.032, 0.02 ], [ 0.146, 0, - 0.0105 ] ) ] }, 0.1155, undefined, 0.002 );
const LEAF = petal( 0.0405, 0.0655, 0.0098, 0.75, 0.3 ), LEAVES = FACES;

export const furnace: Item = {
	pieces: {
		body: { by: 'forming', turn: STAND, of: { ...HANDLED_BRONZE, fine: 0.00105, form: { kind: 'joined', soft: 0.0025, of: [
			{ form: { kind: 'turned', line: WALL, hollow: true }, carved: [
				{ on: 'round', times: FACES, of: [ ...laid( thunder( BAND, 0.0117 ), { at: [ 0, 0.1408 ] } ), ...laid( mask( { ...BAND, wide: 0.97 * FIELD, high: 0.0335, up: 0.00095 } ), { at: [ 0, 0.1408 ] } ), ...laid( rope( FIELD, 22, 0.0015, 0.0014 ), { at: [ 0, 0.1203 ] } ), ring( 0.1603, 0.0008, 0.0008 ), ...laid( blades( { wide: FIELD, high: 0.033, up: 0.0008, line: 0.00055 }, 4 ), { at: [ 0, 0.1008 ] } ) ] },
			] },
			leg( 0 ), leg( 2 * Math.PI / 3 ), leg( - 2 * Math.PI / 3 ), ear( UP ), ear( - UP ),
		] } } },
		embers: { by: 'forming', turn: STAND, of: { ...litIn( [], 0.01, 'fire', 0.004 ), form: { kind: 'turned', line: [ [ 0.08, 0 ], [ 0.092, 0.07 ], [ 0.108, 0.0855 ], [ 0.114, 0.07 ], [ 0.119, 0 ] ] }, warped: { length: 0.02, high: 0.004 } } },
		lid: { by: 'forming', moves: 'lid', turn: STAND, at: [ 0, RIM + 0.0002, 0 ], of: { ...HANDLED_BRONZE, fine: 0.001, form: { kind: 'joined', of: [
			{ form: { kind: 'turned', line: LID, hollow: true }, carved: [ { on: 'far', of: [
				...bentRound( hooks( { wide: 2 * Math.PI * 0.0825, high: 0.0135, up: 0.0009, line: 0.0005 }, 12 ), 0.0825 ), circle( 0.0915, 0.0008, 0.0009 ), circle( 0.0732, 0.0009, 0.001 ), circle( 0.0368, 0.0009, 0.001 ), circle( 0.0212, 0.0008, 0.0009 ),
				...bentRound( wisps( { wide: 2 * Math.PI * 0.029, high: 0.0118, up: 0.0007, line: 0.00055 }, 6 ), 0.029 ), ...ringed( [ { line: [ ...LEAF, LEAF[ 0 ] ], wide: 0.0022, high: 0.0011, swell: 'round' } ], LEAVES ), ...ringed( [ { line: [ [ 0, 0.043 ], [ 0, 0.056 ], [ 0, 0.069 ] ], wide: [ 0.0005, 0.0017, 0.0005 ], high: 0.0009 } ], LEAVES, Math.PI / LEAVES ),
			] } ] },
			...Array.from( { length: LEAVES }, ( _, k ): Placed => ( { form: { kind: 'sawn', line: LEAF.map( ( [ x, y ] ): Point => { const a = k / LEAVES * 2 * Math.PI; return [ x * Math.cos( a ) - y * Math.sin( a ), x * Math.sin( a ) + y * Math.cos( a ) ]; } ), thick: 0.2 }, turn: [ 0, UP, 0 ], less: true } ) ),
		] } } },
		knob: { by: 'forming', moves: 'lid', turn: STAND, at: [ 0, RIM + 0.04, 0 ], of: { ...jade( 'spinach', { fine: 0.0007 } ), form: { kind: 'turned', line: [ [ 0, 0 ], ...sharp( [ 0, 0.0125 ], [ 0.0045, 0.0125 ] ), [ 0.0075, 0.0085 ], [ 0.0115, 0.0105 ], [ 0.018, 0.0158 ], [ 0.0255, 0.0142 ], [ 0.0325, 0.0072 ], [ 0.0375, 0.0015 ], [ 0.0382, 0 ] ] }, carved: [ { on: 'round', times: 8, of: [ { line: petal( 0.0105, 0.0305, 0.0058, 0.8, 0.6 ), filled: true, high: 0.0011, over: 0.0022, lift: 0.35, round: { deep: 0.0004, wide: 0.0008 } } ] } ] } },
	},
	moves: { lid: { about: [ 0, 0, 0 ], way: [ 0, 1, 0 ], by: 0.09, slides: true } },
	lights: [ { at: [ 0, 0.15, 0 ], colour: LIT.fire, power: 0.5, size: 0.03 } ],
	grips: { ear: { from: [ 0.1155, 0.208, - 0.012 ], to: [ 0.1155, 0.208, 0.012 ], palm: [ 0, - 1, 0 ], worn: 0.3 }, other: { from: [ - 0.1155, 0.208, 0.012 ], to: [ - 0.1155, 0.208, - 0.012 ], palm: [ 0, - 1, 0 ], worn: 0.3 }, lid: { from: [ 0, RIM + 0.054, 0 ], to: [ 0, RIM + 0.07, 0 ], palm: [ 0, - 1, 0 ], part: 'knob' } },
};
