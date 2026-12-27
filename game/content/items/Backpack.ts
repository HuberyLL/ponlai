// A backpack of cotton duck, 42 cm high, for twenty litres: a front and a back cut to an arch, one long strip round
// between them with the zip in its middle, a band and a bottom of leather for what stands on wet ground, a pocket sewn
// on the front, two leather patches, a loop of webbing on top and two padded straps. Stuffed, and stood on the floor.
import type { Carved, Colour, SewnCut as Cut, SewnEdge as Edge, HeldItem as Item, ItemBand as Band, Point, ItemSpot as Spot, ThinSheet, MadeVec as Vec } from '../../../packages/render/making.ts';
import { THIN, bright, TONES, plainSkin } from '../buildings/Making.ts';
import { leather, tinted, waxed } from './Looks.ts';

const cloth = ( [ r, g, b ]: Colour, thick: number, more: Partial<ThinSheet> = {} ): ThinSheet => ( {
	...THIN, surface: 'duck', thick, face: {}, waves: [ { long: 0.06, wide: 0.05, high: 0.0006 }, { long: 0.02, wide: 0.02, high: 0.0002 } ], fine: 0.0022,
	skin: plainSkin( [ [ r, g, b ], [ 0.86 * r, 0.86 * g, 0.86 * b ], [ 1.12 * r, 1.12 * g, 1.12 * b ] ], { differ: 0.03, mottle: [ [ 0.05, 0.05 ], [ 0.003, 0.09 ] ], grime: { colour: [ 0.5 * r + 0.02, 0.5 * g + 0.016, 0.5 * b + 0.012 ], most: 0.5, from: 0.12 }, edge: 0.06, roughness: [ 0.9, 0.12 ] } ), ...more,
} );
const WINE: Colour = [ 0.15, 0.017, 0.04 ], SAND: Colour = [ 0.36, 0.27, 0.165 ], DARK: Colour = [ 0.018, 0.017, 0.018 ];
const TAN = leather( 0.0018, { fine: 0.0018 } ), LIGHT = tinted( TAN.skin, [ 2.7, 3, 2.7 ] ), HONEY: ThinSheet = { ...TAN, skin: { ...LIGHT, coats: LIGHT.coats.map( ( c ) => ( { ...c, share: 0.4 * c.share, cover: 0.5 * c.cover } ) ) } };
const webbing = ( wide: number, colour: Colour, thick = 0.0017 ): Band => ( { ...cloth( colour, thick, { fine: 0.0011, waves: [ { long: 0.04, wide: 0.04, high: 0.0003 } ] } ), wide } );
const thread = ( colour: Colour ) => waxed( 0.0006, 0.0032, { colour, shows: 0.7, stray: 0.00012 } );

// ---- the arch: half as wide, how high the leather goes, and its outline from there on
const W = 0.15, LOW = 0.07, DEEP = 0.15;
const SIDE: Point[] = [ [ W, LOW ], [ 0.1505, 0.15 ], [ 0.149, 0.22 ], [ 0.1435, 0.285 ], [ 0.124, 0.345 ] ], HEAD: Point[] = [ [ - 0.124, 0.345 ], [ - 0.09, 0.386 ], [ - 0.047, 0.41 ], [ 0, 0.417 ], [ 0.047, 0.41 ], [ 0.09, 0.386 ], [ 0.124, 0.345 ] ];
const mirrored = ( line: readonly Point[] ): Point[] => line.map( ( [ x, y ] ) => [ - x, y ] ), longOf = ( line: readonly Point[] ) => line.slice( 1 ).reduce( ( s, [ x, y ], i ) => s + Math.hypot( x - line[ i ][ 0 ], y - line[ i ][ 1 ] ), 0 );
const UPRIGHT = longOf( SIDE ), OVER = longOf( HEAD ), ROUND = 2 * UPRIGHT + OVER, A = UPRIGHT / ROUND, B = 1 - A;
/** the leather goes round three sides */
const BAND = 2 * DEEP + 2 * W, C = DEEP / BAND, D = 1 - C, FOLD = LOW / ( LOW + UPRIGHT );
const flat = ( wide: number, high: number ): Pick<Cut, 'foot' | 'right' | 'head' | 'left'> => ( { foot: [ [ 0, 0 ], [ wide, 0 ] ], right: [ [ wide, 0 ], [ wide, high ] ], head: [ [ 0, high ], [ wide, high ] ], left: [ [ 0, 0 ], [ 0, high ] ] } );
const Z = DEEP / 2, ARCH = [ ...SIDE.map( ( [ x, y ] ) => [ - x, y ] as Point ), ...HEAD.slice( 1, - 1 ), ...[ ...SIDE ].reverse() ];

// ---- the pocket, and how a place on the front is told
const PW = 0.122, PH = 0.185, PUP: Point[] = [ [ PW, 0 ], [ PW, 0.07 ], [ PW - 0.001, 0.145 ], [ PW - 0.012, 0.172 ] ], PHEAD: Point[] = [ [ - PW + 0.012, 0.172 ], [ - PW + 0.034, 0.182 ], [ 0, PH ], [ PW - 0.034, 0.182 ], [ PW - 0.012, 0.172 ] ];
const PLONG = 2 * longOf( PUP ) + longOf( PHEAD ), PA = longOf( PUP ) / PLONG, PB = 1 - PA, POUT = 0.042;
const front = ( [ x, y ]: Point, off = 0.0005 ): Spot => ( { on: 'bag', at: [ 'front', 0.5 + x / ( 2 * W ), ( y - LOW ) / ( 0.417 - LOW ) ], off } );
const PROUND = [ ...PUP.map( ( [ x, y ] ) => [ - x, y ] as Point ), ...PHEAD.slice( 1, - 1 ), ...[ ...PUP ].reverse() ], ON = ( [ x, y ]: Point ): Point => [ x, y + LOW + 0.006 ];
const PATCH = 0.021, patch = ( x: number, y: number ): { cut: Cut; held: ( name: string ) => Array<{ edge: Edge; line: readonly Spot[] }> } => {

	const s = PATCH * Math.SQRT2, corners: Point[] = [ [ x, y - s ], [ x + s, y ], [ x, y + s ], [ x - s, y ] ], between = ( a: Point, b: Point ): Spot[] => [ 0, 0.25, 0.5, 0.75, 1 ].map( ( t ) => front( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * t, a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * t ], 0.0019 ) );
	return {
		cut: { ...flat( 2 * PATCH, 2 * PATCH ), starts: { along: 'across', line: [ [ x, y - s, Z + 0.05 ], [ x + s, y, Z + 0.05 ] ], other: [ - Math.SQRT1_2, Math.SQRT1_2, 0 ] } },
		held: ( name ) => [ { edge: [ name, 'foot', 0, 1 ], line: between( corners[ 0 ], corners[ 1 ] ) }, { edge: [ name, 'right', 0, 1 ], line: between( corners[ 1 ], corners[ 2 ] ) }, { edge: [ name, 'head', 0, 1 ], line: between( corners[ 3 ], corners[ 2 ] ) }, { edge: [ name, 'left', 0, 1 ], line: between( corners[ 0 ], corners[ 3 ] ) } ],
	};

}, LEFT = patch( - 0.072, 0.322 ), RIGHT = patch( 0.072, 0.322 );
const round = ( piece: string, e = 0.075 ) => ( [ [ [ e, e ], [ 1 - e, e ] ], [ [ 1 - e, e ], [ 1 - e, 1 - e ] ], [ [ 1 - e, 1 - e ], [ e, 1 - e ] ], [ [ e, 1 - e ], [ e, e ] ] ] as const ).map( ( line ) => ( { piece, line, of: thread( [ 0.42, 0.29, 0.16 ] ) } ) );

// ---- the zip
const zip = ( s: number, off = 0.0012 ): Spot => ( { on: 'bag', at: [ 'strip', s, 0.42 ], off } ), RUN = Array.from( { length: 41 }, ( _, k ) => 0.1 + 0.8 * k / 40 );
const TOOTH: Carved = { ...bright( [ ...TONES.steel ], { rough: 0.32 } ), face: {}, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.3, 0.3 ], share: 0 }, edge: 0.0003, wears: 0.02, fine: 0.0006, form: { kind: 'box', size: [ 0.0052, 0.0017, 0.0018 ] } };
const strapOf = ( side: 1 | - 1 ) => ( { by: 'laying' as const, of: { ...cloth( WINE, 0.011, { fine: 0.0024 } ), wide: 0.058, r: 0.004, ends: { less: 0.35, over: 0.03 } }, out: [ [ 0, 1, - 1.2 ], [ 0, 0.4, - 1 ], [ 0, 0.1, - 1 ], [ 0, - 0.1, - 1 ], [ 0, - 0.1, - 1 ] ] as Vec[], line: [ { on: 'bag', at: [ 'back', 0.5 + side * 0.13, 0.95 ], off: - 0.004 }, { on: 'bag', at: [ 'back', 0.5 + side * 0.15, 0.9 ], off: 0.012 }, [ side * 0.058, 0.32, - Z - 0.062 ], [ side * 0.078, 0.23, - Z - 0.068 ], [ side * 0.097, 0.15, - Z - 0.052 ], [ side * 0.105, 0.115, - Z - 0.04 ] ] as Spot[] } );
const tail = ( side: 1 | - 1 ) => ( { by: 'laying' as const, of: webbing( 0.025, SAND ), out: [ 0, - 0.2, - 1 ] as Vec, line: [ [ side * 0.1, 0.14, - Z - 0.057 ], [ side * 0.108, 0.105, - Z - 0.042 ], [ side * 0.122, 0.055, - Z - 0.02 ], { on: 'bag', at: [ 'back', 0.5 + side * 0.44, 0.05 ], off: 0.001 } ] as Spot[] } );
const SLIDER = 0.905;

export const backpack: Item = {
	pieces: {
		bag: { by: 'sewing', of: {
			of: cloth( WINE, 0.0011 ), weight: 0.5, stiff: 0.12, fills: { air: 130 }, floor: 0.001, net: 0.0075,
			// (what is packed at the bottom keeps that where it was put down)
			held: [ { edge: [ 'bottom', 'foot', 0, 1 ], line: [ [ - W, 0.003, Z ], [ W, 0.003, Z ] ] }, { edge: [ 'bottom', 'head', 0, 1 ], line: [ [ - W, 0.003, - Z ], [ W, 0.003, - Z ] ] } ],
			pieces: {
				front: { foot: [ [ - W, LOW ], [ W, LOW ] ], right: SIDE, head: HEAD, left: mirrored( SIDE ), starts: { along: 'up', line: [ [ 0, 0, Z ], [ 0, 0.01, Z ] ], other: [ 1, 0, 0 ] } },
				back: { foot: [ [ - W, 0 ], [ W, 0 ] ], right: [ [ W, 0 ], ...SIDE ], head: HEAD, left: [ [ - W, 0 ], ...mirrored( SIDE ) ], starts: { along: 'up', line: [ [ 0, 0, - Z ], [ 0, 0.01, - Z ] ], other: [ 1, 0, 0 ] }, turned: true },
				strip: { foot: [ [ 0, 0 ], [ ROUND, 0 ] ], right: [ [ ROUND, 0 ], [ ROUND, DEEP ] ], head: [ [ 0, DEEP ], [ 0.2 * ROUND, DEEP - 0.008 ], [ 0.5 * ROUND, DEEP - 0.035 ], [ 0.8 * ROUND, DEEP - 0.008 ], [ ROUND, DEEP ] ], left: [ [ 0, 0 ], [ 0, DEEP ] ], starts: { along: 'across', line: ARCH.map( ( [ x, y ] ) => [ x, y, Z ] ), other: [ 0, 0, - 1 ] } },
				band: { ...flat( BAND, LOW ), of: HONEY, starts: { along: 'across', line: [ [ - W, 0, - Z ], [ - W, 0, Z ], [ W, 0, Z ], [ W, 0, - Z ] ], other: [ 0, 1, 0 ] } },
				bottom: { foot: [ [ - W, 0 ], [ W, 0 ] ], right: [ [ W, 0 ], [ W, DEEP ] ], head: [ [ - W, DEEP ], [ W, DEEP ] ], left: [ [ - W, 0 ], [ - W, DEEP ] ], of: HONEY, starts: { along: 'up', line: [ [ 0, 0.002, Z ], [ 0, 0.002, - Z ] ], other: [ 1, 0, 0 ] }, turned: true },
			},
			seams: [
				[ [ 'strip', 'foot', 0, A ], [ 'front', 'left', 0, 1 ] ], [ [ 'strip', 'foot', A, B ], [ 'front', 'head', 0, 1 ] ], [ [ 'strip', 'foot', B, 1 ], [ 'front', 'right', 1, 0 ] ],
				[ [ 'strip', 'head', 0, A ], [ 'back', 'left', FOLD, 1 ] ], [ [ 'strip', 'head', A, B ], [ 'back', 'head', 0, 1 ] ], [ [ 'strip', 'head', B, 1 ], [ 'back', 'right', 1, FOLD ] ],
				[ [ 'band', 'head', 0, C ], [ 'strip', 'left', 1, 0 ] ], [ [ 'band', 'head', C, D ], [ 'front', 'foot', 0, 1 ] ], [ [ 'band', 'head', D, 1 ], [ 'strip', 'right', 0, 1 ] ],
				[ [ 'band', 'left', 0, 1 ], [ 'back', 'left', 0, FOLD ] ], [ [ 'band', 'right', 0, 1 ], [ 'back', 'right', 0, FOLD ] ],
				[ [ 'band', 'foot', 0, C ], [ 'bottom', 'left', 1, 0 ] ], [ [ 'band', 'foot', C, D ], [ 'bottom', 'foot', 0, 1 ] ], [ [ 'band', 'foot', D, 1 ], [ 'bottom', 'right', 0, 1 ] ],
				[ [ 'back', 'foot', 0, 1 ], [ 'bottom', 'head', 0, 1 ] ],
			],
		}, finish: [ { of: [ 0, 1, 2 ], as: 'turned', in: 0.003, piping: { ...cloth( WINE, 0.0034, { fine: 0.001 } ), wide: 0.0034, r: 0.0016 } }, { of: [ 11, 12, 13 ], as: 'turned', in: 0.003, piping: { ...HONEY, thick: 0.0032, fine: 0.001, wide: 0.0032, r: 0.0015 } } ],
		rows: [ 0.93, 0.87 ].map( ( t ) => ( { piece: 'band', line: [ [ 0.01, t ], [ 0.99, t ] ] as const, of: thread( [ 0.42, 0.29, 0.16 ] ) } ) ) },
		pocket: { by: 'sewing', of: {
			of: cloth( WINE, 0.0011, { fine: 0.002 } ), weight: 0.5, stiff: 0.12, fills: { air: 90 }, net: 0.006,
			pieces: {
				face: { foot: [ [ - PW, 0 ], [ PW, 0 ] ], right: PUP, head: PHEAD, left: mirrored( PUP ), starts: { along: 'up', line: [ [ 0, LOW + 0.006, Z + 0.09 ], [ 0, LOW + 0.016, Z + 0.09 ] ], other: [ 1, 0, 0 ] } },
				edge: { foot: [ [ 0, 0 ], [ PLONG, 0 ] ], right: [ [ PLONG, 0 ], [ PLONG, 0.016 ] ], head: [ [ 0, 0.016 ], [ 0.12 * PLONG, 0.034 ], [ 0.3 * PLONG, POUT ], [ 0.5 * PLONG, POUT ], [ 0.7 * PLONG, POUT ], [ 0.88 * PLONG, 0.034 ], [ PLONG, 0.016 ] ], left: [ [ 0, 0 ], [ 0, 0.016 ] ], starts: { along: 'across', line: PROUND.map( ( p ) => { const [ x, y ] = ON( p ); return [ x, y, Z + 0.085 ]; } ), other: [ 0, 0, - 1 ] } },
			},
			seams: [ [ [ 'edge', 'foot', 0, PA ], [ 'face', 'left', 0, 1 ] ], [ [ 'edge', 'foot', PA, PB ], [ 'face', 'head', 0, 1 ] ], [ [ 'edge', 'foot', PB, 1 ], [ 'face', 'right', 1, 0 ] ] ],
			held: [ { edge: [ 'edge', 'head', 0, 1 ], line: PROUND.map( ( p ) => front( ON( p ) ) ) }, { edge: [ 'face', 'foot', 0, 1 ], line: [ - 1, - 0.5, 0, 0.5, 1 ].map( ( e ) => front( ON( [ e * PW, 0 ] ), 0.002 ) ) } ],
		}, finish: [ { of: [ 0, 1, 2 ], as: 'turned', in: 0.0025, piping: { ...cloth( WINE, 0.003, { fine: 0.001 } ), wide: 0.003, r: 0.0014 } } ], rows: [ { piece: 'face', line: [ [ 0.02, 0.82 ], [ 0.98, 0.82 ] ], of: thread( [ 0.2, 0.04, 0.06 ] ) } ], on: [ 'bag' ] },
		patches: { by: 'sewing', of: { of: { ...HONEY, thick: 0.0016 }, weight: 1.5, stiff: 0.5, fills: { air: 0 }, net: 0.004, pieces: { left: LEFT.cut, right: RIGHT.cut }, seams: [], held: [ ...LEFT.held( 'left' ), ...RIGHT.held( 'right' ) ] }, rows: [ ...round( 'left' ), ...round( 'right' ) ], on: [ 'bag' ] },
		tape: { by: 'laying', of: { ...webbing( 0.024, DARK, 0.001 ), fine: 0.0014 }, line: RUN.map( ( s ) => zip( s ) ), on: [ 'bag' ], lies: { taut: 0, rounds: 1 } },
		teeth: { by: 'setting', of: TOOTH, line: RUN.map( ( s ) => zip( s, 0.0024 ) ), every: 0.0026, flips: true },
		slider: { by: 'forming', of: { ...TOOTH, edge: 0.0006, form: { kind: 'joined', soft: 0.0006, of: [ { form: { kind: 'box', size: [ 0.012, 0.009, 0.0034 ] } }, { form: { kind: 'limb', line: [ [ 0.004, 0, 0.0016, 0.0009 ], [ 0.003, 0, 0.0042, 0.0009 ], [ - 0.003, 0, 0.0042, 0.0009 ], [ - 0.004, 0, 0.0016, 0.0009 ] ] } } ] } }, at: zip( SLIDER, 0.003 ) },
		pull: { by: 'laying', of: { ...webbing( 0.011, SAND ), thick: 0.0024 }, line: [ zip( SLIDER - 0.002, 0.0072 ), zip( SLIDER + 0.012, 0.0085 ), zip( SLIDER + 0.03, 0.0065 ), zip( SLIDER + 0.052, 0.005 ) ] },
		// (its two ends go into the seam behind, and its face looks away from the hand that is in it)
		loop: { by: 'laying', of: webbing( 0.027, SAND ), out: [ [ - 1, 0, 0 ], [ - 1, 0.1, 0 ], [ 0, 1, 0 ], [ 1, 0.1, 0 ], [ 1, 0, 0 ] ], line: [ { on: 'bag', at: [ 'back', 0.4, 0.97 ], off: - 0.012 }, [ - 0.031, 0.43, - Z + 0.012 ], [ - 0.03, 0.458, - Z + 0.012 ], [ - 0.019, 0.479, - Z + 0.012 ], [ 0, 0.4845, - Z + 0.012 ], [ 0.019, 0.479, - Z + 0.012 ], [ 0.03, 0.458, - Z + 0.012 ], [ 0.031, 0.43, - Z + 0.012 ], { on: 'bag', at: [ 'back', 0.6, 0.97 ], off: - 0.012 } ] },
		strapLeft: strapOf( - 1 ), strapRight: strapOf( 1 ), tailLeft: tail( - 1 ), tailRight: tail( 1 ),
	},
	grips: { loop: { from: { on: 'loop', at: [ 0.47 ] }, to: { on: 'loop', at: [ 0.53 ] }, palm: [ 0, - 1, 0 ] } },
};
