// A bronze bell, 18 cm high, that drops over what it is to guard. It is no round bell but the older kind, whose mouth is
// an almond with two sharp corners and whose rim is cut up in an arch: over the mouth the face of a beast on a ground
// of spirals, above it three rows of bosses to either side with bands of dragons between them, and down the middle
// three signs in gold.
import { type HeldItem as Item, type MadeVec as Vec, type Point, type DrawnStroke as Stroke, hooks, disc, laid, mask, sealOf, thunder } from '../../../../packages/render/making.ts';
import { sharp } from '../../buildings/Making.ts';
import { DRAWN, FLAT, HANDLED_BRONZE, uprightOn } from '../Looks.ts';

const UP = Math.PI / 2, TOP = 0.137, FLATTER = 0.74;
const WALL: Point[] = [ ...sharp( [ 0, 0.0605 ], [ TOP - 0.002, 0.0502 ] ), ...sharp( [ TOP, 0.0485 ], [ TOP, 0 ], [ TOP - 0.0055, 0 ], [ TOP - 0.0055, 0.0452 ], [ 0, 0.0548 ] ) ];
/** its outline seen from above: two bows that meet in corners */
const ALMOND: Point[] = ( () => { const r = ( 1 + FLATTER ** 2 ) / 2 / FLATTER, a = Math.asin( 1 / r ), bow = Array.from( { length: 24 }, ( _, k ) => ( k / 24 * 2 - 1 ) * a ).map( ( t ): Point => [ r * Math.cos( t ) - r + FLATTER, r * Math.sin( t ) ] ); return [ ...bow, ...bow.map( ( [ x, y ] ): Point => [ - x, - y ] ) ]; } )();
const line = ( up: number, from: number, to: number, wide: number ): Stroke[] => [ { line: [ [ from, 0 ], [ to, 0 ] ].map( ( [ x ] ): Point => [ x, up ] ), straight: true, wide, high: 0.0009, swell: 'round' } ], post = ( x: number ): Stroke => ( { line: [ [ x, 0.0625 ], [ x, 0.1265 ] ], straight: true, wide: 0.0008, high: 0.0009, swell: 'round' } );
const BOX = { wide: 0.084, high: 0.0385, up: 0.0006, line: 0.0005 }, NARROW = { wide: 0.0315, high: 0.0088, up: 0.0007, line: 0.0004 };
/** one side of it as it is seen, up from the middle of its mouth */
const FACE: Stroke[] = [
	...laid( [ ...thunder( BOX, 0.0118 ), ...mask( { ...BOX, wide: 0.082, high: 0.0365, up: 0.00105 } ) ], { at: [ 0, 0.0385 ] } ), ...line( 0.0615, - 0.0515, 0.0515, 0.0011 ), ...line( 0.0172, - 0.045, 0.045, 0.0009 ), ...line( 0.1272, - 0.046, 0.046, 0.0011 ), post( - 0.0105 ), post( 0.0105 ),
	...[ - 1, 1 ].flatMap( ( s ) => [ ...[ 0.0705, 0.0943, 0.118 ].flatMap( ( y ) => [ 0.0172, 0.0272, 0.0372 ].flatMap( ( x ) => [ disc( s * x, y, 0.0049, { high: 0.0016, over: 0.0012 } ), disc( s * x, y, 0.0036, { high: 0.0078, over: 0.0032, lift: 0.3 } ), disc( s * x, y, 0.0014, { high: 0.0092, over: 0.0014, lift: 0.85 } ) ] ) ), ...[ 0.0824, 0.1062 ].flatMap( ( y ) => [ ...laid( hooks( NARROW, 2 ), { at: [ s * 0.0272, y ], flip: s < 0 } ), ...[ - 0.0056, 0.0056 ].flatMap( ( e ) => line( y + e, s * 0.0112, s * 0.0435, 0.0005 ) ) ] ) ] ),
];
const LOOP: Point[] = [ ...sharp( [ TOP - 0.004, - 0.0215 ] ), [ TOP + 0.012, - 0.0222 ], [ TOP + 0.029, - 0.0192 ], [ TOP + 0.0375, - 0.0105 ], [ TOP + 0.04, 0 ], [ TOP + 0.0375, 0.0105 ], [ TOP + 0.029, 0.0192 ], [ TOP + 0.012, 0.0222 ], ...sharp( [ TOP - 0.004, 0.0215 ] ) ], THROUGH: Point[] = [ ...sharp( [ TOP + 0.0045, - 0.0118 ] ), [ TOP + 0.014, - 0.0125 ], [ TOP + 0.0245, - 0.0095 ], [ TOP + 0.029, 0 ], [ TOP + 0.0245, 0.0095 ], [ TOP + 0.014, 0.0125 ], ...sharp( [ TOP + 0.0045, 0.0118 ] ) ];
/** two dragons that rear and hold the loop's top between them */
const COILED: Stroke[] = [ 1, - 1 ].flatMap( ( s ): Stroke[] => [ { line: [ [ TOP + 0.001, s * 0.0168 ], [ TOP + 0.013, s * 0.0174 ], [ TOP + 0.0262, s * 0.0145 ], [ TOP + 0.0335, s * 0.0055 ] ], wide: [ 0.0034, 0.003, 0.003, 0.0016 ], high: 0.0012, swell: 'flat' }, ...Array.from( { length: 7 }, ( _, k ): Stroke => ( { line: [ [ TOP + 0.002 + 0.0036 * k, s * 0.0142 ], [ TOP + 0.0042 + 0.0036 * k, s * ( 0.0172 - 0.0002 * k * k ) ], [ TOP + 0.002 + 0.0036 * k, s * 0.0198 ] ], wide: 0.0004, high: 0.0007, cut: true } ) ), disc( TOP + 0.031, s * 0.0085, 0.0011, { high: 0.0021 } ) ] );

export const bell: Item = {
	pieces: {
		bell: { by: 'forming', turn: [ 0, 0, UP ], of: { ...HANDLED_BRONZE, fine: 0.001, form: { kind: 'joined', soft: 0.0015, of: [
			{ form: { kind: 'turned', line: WALL, hollow: true, section: ALMOND }, carved: [ { on: 'front', of: uprightOn( 1, FACE, 0 ) }, { on: 'back', of: uprightOn( - 1, FACE, 0 ) } ] },
			{ form: { kind: 'turned', line: sharp( [ - 0.08, 0 ], [ - 0.08, 0.115 ], [ 0.08, 0.115 ], [ 0.08, 0 ] ) }, turn: [ 0, UP, 0 ], at: [ - 0.115 + 0.0155, 0, 0 ], less: true, soft: 0.0006 },
			{ form: { kind: 'sawn', line: LOOP, holes: [ THROUGH ], thick: 0.0092 }, carved: [ { on: 'front', of: COILED }, { on: 'back', of: laid( COILED, { flip: true } ) } ] },
		] } } },
		signs: { by: 'tracing', of: { ...DRAWN.gold, fine: 0.0006, high: 0.00008 }, onto: [ 'bell' ], times: [ 0, Math.PI ].map( ( a ) => ( { at: [ 0, 0.0945, 0.08 * Math.cos( a ) ] as Vec, turn: [ 0, a, 0 ] as Vec } ) ), strokes: [ 402, 409, 415 ].flatMap( ( n, k ) => laid( sealOf( n, { size: [ 0.0132, 0.0178 ], wide: 0.00068, look: FLAT } ), { at: [ 0, 0.0208 * ( 1 - k ) ] } ) ) },
	},
	grips: { loop: { from: [ - 0.008, TOP + 0.0345, 0 ], to: [ 0.008, TOP + 0.0345, 0 ], palm: [ 0, - 1, 0 ], worn: 0.3 } },
};
