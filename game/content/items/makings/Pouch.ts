// A bag of two halves, drawn together by a cord so that its mouth stands up in a frill: for coins, for herbs, for a room
// that goes into it, for a small beast. On its front something is stitched with floss and gold thread.
import { type Colour, type DrawnStroke as Stroke, type HeldItem as Item, type Point, type SewnCut as Cut, type ThinSheet, type MadeVec as Vec, laid, peony, peonyLeaf } from '../../../../packages/render/making.ts';
import { GOLD, jade } from '../../buildings/cultivation/Looks.ts';
import { DRAWN, FLAT, floss, silk, silkCord, tassel } from '../Looks.ts';
import { type Ornament, type Stuff, filling, inked } from './Kit.ts';

export interface Pouch {
	/** against one 13 cm high */
	size: number;
	dye: Colour;
	cord: Colour;
	/** of another cloth than silk */
	of?: ThinSheet;
	/** what is stitched on its front: a peony in the five colours of `threads`, or an ornament in gold, its width against its height */
	stitched: 'peony' | { of: readonly Ornament[]; box?: Point };
	threads?: readonly Colour[];
}
const ROSES: readonly Colour[] = [ [ 0.78, 0.6, 0.52 ], [ 0.68, 0.3, 0.26 ], [ 0.45, 0.075, 0.075 ], [ 0.21, 0.36, 0.17 ], [ 0.1, 0.23, 0.15 ] ];
export function pouchOf( { size: k, dye, cord, of, stitched, threads = ROSES }: Pouch ): Item {

	const NECK = 0.108 * k, FRILL = 0.024 * k, WIDE = 0.052 * k, side: Point[] = ( [ [ 0.022, 0 ], [ 0.043, 0.005 ], [ 0.0585, 0.026 ], [ 0.0615, 0.054 ], [ 0.0555, 0.084 ], [ 0.052, 0.108 ] ] as const ).map( ( [ x, y ] ) => [ k * x, k * y ] );
	const mirrored = ( line: readonly Point[] ) => line.map( ( [ x, y ] ): Point => [ - x, y ] ), body = ( front: 1 | - 1 ): Cut => ( { foot: [ [ - 0.022 * k, 0 ], [ 0.022 * k, 0 ] ], right: side, left: mirrored( side ), head: [ [ - WIDE, NECK ], [ WIDE, NECK ] ], starts: { along: 'up', line: [ [ 0, 0, front * 0.012 ], [ 0, NECK, front * 0.012 ] ], other: [ 1, 0, 0 ] }, turned: front < 0 } );
	const frill = ( front: 1 | - 1 ): Cut => ( { foot: [ [ - WIDE, 0 ], [ WIDE, 0 ] ], right: [ [ WIDE, 0 ], [ WIDE, FRILL ] ], left: [ [ - WIDE, 0 ], [ - WIDE, FRILL ] ], head: [ [ - WIDE, FRILL ], [ WIDE, FRILL ] ], starts: { along: 'up', line: [ [ 0, 0.09 * k, front * 0.014 ], [ 0, 0.09 * k + FRILL, front * 0.02 ] ], other: [ 1, 0, 0 ] }, turned: front < 0 } );
	/** half a round in folds: how far out, how deep they are, how many on this half, how high */
	const folds = ( front: 1 | - 1, r: number, deep: number, up: number ): Vec[] => Array.from( { length: 97 }, ( _, i ) => { const f = i / 96, a = Math.PI * ( 1 - f ), q = r + deep * Math.cos( 14 * Math.PI * f ); return [ q * Math.cos( a ), up + 0.12 * deep * Math.sin( 9 * f ), front * q * Math.sin( a ) ]; } );
	const TIGHT = 0.0125 * k, TOP = 0.089 * k, SILK = of ?? silk( dye, 0.0009, { fine: 0.0019 } ), THREAD: Stuff = { look: undefined as never, up: 0.0001, line: 0.0004, ink: DRAWN.goldThread }, z = TIGHT + 0.0055;
	const tail = ( s: 1 | - 1, low: number ): Item[ 'pieces' ] => tassel( s > 0 ? 'right' : 'left', { dye: cord, thick: 0.0018, wide: 0.0048, bead: jade( 'fat', { fine: 0.0006 } ), cord: [ [ s * 0.002, TOP, z ], [ s * 0.007, TOP - 0.003, z + 0.003 ], [ s * 0.013 * k, TOP - 0.012, z + 0.0125 * k ], [ s * 0.02 * k, TOP - 0.03 * k, 0.0335 * k ], [ s * 0.024 * k, low + 0.004, 0.0405 * k ] ], ends: [ [ s * 0.026 * k, low - 0.014, 0.0415 * k ], [ s * 0.027 * k, low - 0.03, 0.0405 * k ], [ s * 0.0275 * k, low - 0.044, 0.0395 * k ] ] } );
	return {
		pieces: {
			bag: { by: 'sewing', of: {
				of: SILK, pieces: { front: body( 1 ), back: body( - 1 ), frill: frill( 1 ), behind: frill( - 1 ) }, weight: 0.32, stiff: 0.1, net: 0.0038 * Math.sqrt( k ), fills: { air: 160 }, floor: 0.0005,
				seams: [ [ [ 'front', 'foot', 0, 1 ], [ 'back', 'foot', 0, 1 ] ], [ [ 'front', 'left', 0, 1 ], [ 'back', 'left', 0, 1 ] ], [ [ 'front', 'right', 0, 1 ], [ 'back', 'right', 0, 1 ] ], [ [ 'frill', 'left', 0, 1 ], [ 'behind', 'left', 0, 1 ] ], [ [ 'frill', 'right', 0, 1 ], [ 'behind', 'right', 0, 1 ] ] ],
				held: ( [ 1, - 1 ] as const ).flatMap( ( s ) => [ { edge: [ s > 0 ? 'front' : 'back', 'head', 0, 1 ], line: folds( s, TIGHT, 0.0032 * k, TOP ) }, { edge: [ s > 0 ? 'frill' : 'behind', 'foot', 0, 1 ], line: folds( s, TIGHT, 0.0032 * k, TOP ) }, { edge: [ s > 0 ? 'frill' : 'behind', 'head', 0, 1 ], line: folds( s, 0.0225 * k, 0.0058 * k, TOP + 0.94 * FRILL ) } ] as const ),
			} },
			stitches: { by: 'tracing', of: floss( GOLD, ...threads ), on: 'bag', part: 'front', strokes: laid( stitched === 'peony' ? FLOWERS : inked( THREAD, filling( THREAD, stitched.of, stitched.box ?? [ 0.06, 0.05 ] ) ).map( ( s ) => ( { ...s, paint: [ [ 0, 1 ] ] as const } ) ), { at: [ 0, 0.044 * k ], size: k } ) },
			cord: { by: 'winding', of: silkCord( cord, 0.0022 ), on: [ 'bag' ], round: { within: 0.03 * k, from: [ 0, TOP - 0.02, 0 ], to: [ 0, TOP + 0.02, 0 ], up: [ 0, 0, 1 ], passes: [ { at: 0.0178, step: 0.0022, turns: 3 } ] } },
			...tail( 1, 0.052 * k ), ...tail( - 1, 0.045 * k ),
		},
		grips: { neck: { from: [ 0, TOP - 0.006, 0 ], to: [ 0, TOP + 0.006, 0 ], palm: [ 0, 0, - 1 ], worn: 0.15 }, body: { from: [ - 0.02 * k, 0.04 * k, 0 ], to: [ 0.02 * k, 0.04 * k, 0 ], palm: [ 0, 0, - 1 ], between: true } },
	};

}

/** A peony in full flower, two buds and their leaves: every petal in rows of threads from a pale rim to a dark heart, every leaf in two greens. */
const [ GILDED, PALE, ROSE, DEEP, LEAF, MOSS ] = [ 0, 1, 2, 3, 4, 5 ], inColour = ( strokes: readonly Stroke[], fill: ( k: number ) => number, vein: number ): Stroke[] => { let k = 0; return strokes.map( ( s ) => ( { ...FLAT, line: s.line, filled: s.filled, wide: s.filled ? undefined : 0.00022, paint: [ [ s.filled ? fill( k ++ ) : vein, 1 ] ] } ) ); };
const bloom = ( r: number, own: number ): Stroke[] => { const all = peony( r, 0.0001, own ), rims = all.filter( ( s ) => s.filled ); return [ ...rims.flatMap( ( s, k ): Stroke[] => { const c = k < 7 ? PALE : k < 13 ? ROSE : k < 18 ? DEEP : GILDED, middle = s.line.reduce( ( [ a, b ], [ x, y ] ): Point => [ a + x / s.line.length, b + y / s.line.length ], [ 0, 0 ] as Point ); return [ { ...FLAT, line: s.line, filled: true, paint: [ [ c, 1 ] ] }, { ...FLAT, line: s.line.map( ( [ x, y ] ): Point => [ 0.42 * middle[ 0 ] + 0.5 * x, 0.42 * middle[ 1 ] + 0.5 * y ] ), filled: true, paint: [ [ Math.min( DEEP, c === GILDED ? GILDED : c + 1 ), 1 ] ] }, { ...FLAT, line: s.line, wide: 0.00022, paint: [ [ GILDED, 1 ] ] } ]; } ) ]; };
const leaf = ( x: number, y: number, size: number, turn: number, c = LEAF ): Stroke[] => laid( inColour( peonyLeaf( 0.0001 ), () => c, GILDED ), { at: [ x, y ], size, turn } ).map( ( s ) => ( { ...s, wide: s.filled ? undefined : 0.0002 } ) ), stem = ( ...line: Point[] ): Stroke => ( { ...FLAT, line, wide: 0.0005, paint: [ [ MOSS, 1 ] ] } );
const FLOWERS: Stroke[] = [
	stem( [ - 0.004, - 0.034 ], [ 0.002, - 0.024 ], [ 0, - 0.01 ] ), stem( [ 0.001, - 0.027 ], [ 0.014, - 0.021 ], [ 0.023, - 0.006 ], [ 0.021, 0.012 ] ), stem( [ 0, - 0.024 ], [ - 0.014, - 0.019 ], [ - 0.024, - 0.004 ] ),
	...leaf( 0.004, - 0.022, 0.019, - 0.35, MOSS ), ...leaf( - 0.003, - 0.023, 0.018, 3.4 ), ...leaf( 0.021, 0.004, 0.0125, 0.9 ), ...leaf( - 0.018, - 0.013, 0.0145, 2.5, MOSS ), ...leaf( - 0.01, 0.006, 0.0145, 2.3 ), ...leaf( 0.009, 0.007, 0.014, 0.75, MOSS ),
	...laid( bloom( 0.0155, 1 ), { at: [ - 0.0005, - 0.001 ] } ), ...laid( bloom( 0.0062, 4 ), { at: [ 0.0205, 0.0165 ] } ), ...laid( bloom( 0.0054, 6 ), { at: [ - 0.0245, 0.0015 ] } ),
];
