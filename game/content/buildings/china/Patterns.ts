// What Chinese builders press, cut and paint on their parts, as drawings in metres.
//
// The round ends of the tiles over the centuries: the clouds and the words of the Han, the lotus of the
// Tang, the beast and the dragon of the Qing. The rest of the ornament stands with the trade that uses
// it.
import { type Point, type DrawnStroke as Stroke, beads, cloud, curl, disc, doubled, laid, leaf, lobedPetal, peony, peonyLeaf, ring, ringed, scroll } from '../../../../packages/render/building.ts';
import { dragon, dyed, flame, pearl } from './Dragon.ts';

const TAU = 2 * Math.PI;

/** Four fields divided by double lines, a boss in the middle. All of it within a circle of radius 1. */
const quartered = ( from: number, to: number, high: number ): Stroke[] => ringed( [ - 0.035, 0.035 ].map( ( x ): Stroke => ( { line: [ [ x, from ], [ x, to ] ], straight: true, wide: 0.016, high } ) ), 4 );
const boss = ( r: number, high: number ): Stroke[] => [ ring( r, { wide: 0.018, high: 0.6 * high } ), disc( 0, 0, 0.72 * r, { high, over: 0.72 * r } ) ];
/** the raised rim round a tile's end, flat on top */
const rim = ( wide: number, high: number ): Stroke => ring( 1 - wide / 2, { wide: wide / 2, high, swell: 'flat', over: 0.03 } );

/** Clouds in four fields, each two scrolls that grow out of one stem: the Han dynasty's. */
const CLOUDS: Stroke[] = [
	rim( 0.15, 0.13 ), ring( 0.78, { wide: 0.018, high: 0.055 } ), ...quartered( 0.3, 0.77, 0.055 ), ...boss( 0.26, 0.1 ),
	...ringed( doubled( [
		{ line: [ [ 0.02, 0.32 ], [ 0.05, 0.42 ], [ 0.17, 0.5 ], ...scroll( 0.25, 0.575, 0.105, 0.025, - 2.2, 1.25 ) ], wide: 0.021, high: 0.06 },
		{ line: [ [ 0.0, 0.62 ], [ 0.05, 0.7 ], [ 0.13, 0.71 ] ], wide: [ 0.02, 0.018, 0.01 ], high: 0.05 },
	] ), 4, Math.PI / 4 ),
];

/** A written sign in a square of 1, laid into one of four fields of a ring: its strokes follow the round. */
function word( lines: readonly ( readonly Point[] )[], from: number, near: number, far: number ): Stroke[] {

	// (read with its foot toward the middle in the upper fields, toward the rim in the lower ones)
	const up = Math.sin( from + Math.PI / 4 ) > 0;
	const onto = ( [ x, y ]: Point ): Point => {

		const a = up ? from + ( 0.93 - 0.86 * x ) * Math.PI / 2 : from + ( 0.07 + 0.86 * x ) * Math.PI / 2, r = near + ( far - near ) * ( up ? y : 1 - y );
		return [ r * Math.cos( a ), r * Math.sin( a ) ];

	};
	// (in short steps: what is level in the square goes round here)
	return lines.map( ( l ): Stroke => ( { line: l.flatMap( ( a, i ) => i + 1 < l.length ? Array.from( { length: 6 }, ( _, k ): Point => onto( [ a[ 0 ] + ( l[ i + 1 ][ 0 ] - a[ 0 ] ) * k / 6, a[ 1 ] + ( l[ i + 1 ][ 1 ] - a[ 1 ] ) * k / 6 ] ) ) : [ onto( a ) ] ), straight: true, wide: 0.021, high: 0.06 } ) );

}

const CHANG: Point[][] = [ [ [ 0.24, 1 ], [ 0.24, 0.54 ] ], [ [ 0.24, 1 ], [ 0.88, 1 ] ], [ [ 0.24, 0.84 ], [ 0.88, 0.84 ] ], [ [ 0.24, 0.69 ], [ 0.88, 0.69 ] ], [ [ 0, 0.52 ], [ 0.5, 0.52 ], [ 1, 0.52 ] ], [ [ 0.24, 0.5 ], [ 0.24, 0.3 ], [ 0.2, 0.06 ], [ 0.4, 0.16 ] ], [ [ 0.5, 0.5 ], [ 0.6, 0.25 ], [ 0.98, 0.02 ] ], [ [ 0.92, 0.38 ], [ 0.62, 0.24 ] ] ];
const LE: Point[][] = [ [ [ 0.5, 1 ], [ 0.38, 0.9 ], [ 0.38, 0.68 ], [ 0.5, 0.6 ], [ 0.62, 0.68 ], [ 0.62, 0.9 ], [ 0.5, 1 ] ], [ [ 0.4, 0.79 ], [ 0.6, 0.79 ] ], ...[ 0.13, 0.87 ].flatMap( ( x ): Point[][] => [ [ [ x, 1 ], [ x - 0.1, 0.9 ], [ x, 0.8 ], [ x + 0.1, 0.9 ], [ x, 1 ] ], [ [ x, 0.8 ], [ x - 0.11, 0.68 ], [ x, 0.56 ], [ x + 0.11, 0.68 ], [ x, 0.8 ] ] ] ), [ [ 0.04, 0.5 ], [ 0.12, 0.36 ], [ 0.5, 0.32 ], [ 0.88, 0.36 ], [ 0.96, 0.5 ] ], [ [ 0.5, 0.56 ], [ 0.5, 0 ] ], [ [ 0.5, 0.26 ], [ 0.3, 0.1 ], [ 0.08, 0.02 ] ], [ [ 0.5, 0.26 ], [ 0.7, 0.1 ], [ 0.92, 0.02 ] ] ];
const WEI: Point[][] = [ [ [ 0.5, 1 ], [ 0.5, 0 ] ], [ [ 0.14, 0.98 ], [ 0.2, 0.76 ], [ 0.5, 0.68 ], [ 0.8, 0.76 ], [ 0.86, 0.98 ] ], [ [ 0.02, 0.72 ], [ 0.08, 0.5 ], [ 0.5, 0.42 ], [ 0.92, 0.5 ], [ 0.98, 0.72 ] ], [ [ 0.5, 0.36 ], [ 0.28, 0.12 ], [ 0.04, 0.02 ] ], [ [ 0.5, 0.36 ], [ 0.72, 0.12 ], [ 0.96, 0.02 ] ] ];
const YANG: Point[][] = [ [ [ 0.5, 1 ], [ 0.5, 0.42 ] ], [ [ 0.16, 0.42 ], [ 0.16, 0.76 ], [ 0.5, 0.78 ], [ 0.84, 0.76 ], [ 0.84, 0.42 ] ], [ [ 0, 0.42 ], [ 0.5, 0.42 ], [ 1, 0.42 ] ], [ [ 0.5, 0.42 ], [ 0.3, 0.14 ], [ 0.04, 0 ] ], [ [ 0.5, 0.42 ], [ 0.7, 0.14 ], [ 0.96, 0 ] ] ];

/** Joy without end: a wish in four signs, one to a field, from the right to the left. */
const WORDS: Stroke[] = [ rim( 0.13, 0.13 ), ring( 0.8, { wide: 0.016, high: 0.055 } ), ...quartered( 0.33, 0.79, 0.055 ), ...boss( 0.28, 0.1 ), ...beads( 10, 0.235, 0.022, { high: 0.04 } ), ...word( CHANG, 0, 0.37, 0.74 ), ...word( LE, - Math.PI / 2, 0.37, 0.74 ), ...word( WEI, Math.PI / 2, 0.37, 0.74 ), ...word( YANG, Math.PI, 0.37, 0.74 ) ];

/** The lotus of the Buddhists, its petals in two lobes, the seeds in the middle and beads all round: the Tang dynasty's. */
const LOTUS: Stroke[] = [
	rim( 0.17, 0.12 ), ...beads( 28, 0.755, 0.036, { high: 0.05, over: 0.036 } ),
	...ringed( [ { line: [ [ 0, 0.36 ], [ 0.05, 0.5 ], [ 0.1, 0.63 ], [ 0, 0.69 ], [ - 0.1, 0.63 ], [ - 0.05, 0.5 ] ], filled: true, high: 0.05, over: 0.05 } ], 8, TAU / 16 ),
	...ringed( lobedPetal( 0.29, 0.68, 0.19, 0.1 ), 8 ), disc( 0, 0, 0.26, { high: 0.1, swell: 'flat', over: 0.05 } ), disc( 0, 0, 0.05, { high: 0.035, on: true } ), ...beads( 7, 0.155, 0.042, { high: 0.035, on: true } ),
];

/** The face of a beast that looks down from the eave: the Ming and Qing dynasties'. */
const BEAST: Stroke[] = [
	rim( 0.12, 0.1 ),
	// (the mane curls out all round, the longest over the brow)
	...doubled( [ 1.44, 1.2, 0.96, 0.72, 0.48, 0.24, 0, - 0.24, - 0.48, - 0.72, - 0.96, - 1.2, - 1.42 ].map( ( a, k ) => curl( [ 0.48 * Math.cos( a ), 0.5 * Math.sin( a ) ], [ 0.77 * Math.cos( a + 0.1 ), 0.77 * Math.sin( a + 0.1 ) ], 0.058, - 1, 0.085, { high: 0.105 - 0.03 * ( k % 2 ) }, 0.95 ) ) ),
	{ line: [ [ 0, 0.62 ], [ 0.3, 0.56 ], [ 0.54, 0.36 ], [ 0.6, 0.06 ], [ 0.5, - 0.26 ], [ 0.3, - 0.5 ], [ 0, - 0.6 ], [ - 0.3, - 0.5 ], [ - 0.5, - 0.26 ], [ - 0.6, 0.06 ], [ - 0.54, 0.36 ], [ - 0.3, 0.56 ] ], filled: true, high: 0.13, over: 0.24, lift: 0.15 },
	// ears and the horn between the brows
	...doubled( [ { line: [ [ 0.46, 0.4 ], [ 0.62, 0.5 ], [ 0.72, 0.44 ], [ 0.7, 0.28 ], [ 0.56, 0.24 ] ], filled: true, high: 0.13, over: 0.07 }, { line: [ [ 0.55, 0.36 ], [ 0.65, 0.4 ] ], wide: 0.03, high: 0.05, cut: true } ] ),
	...laid( flame( 0.24 ), { at: [ 0, 0.34 ], size: 0.34 } ),
	...doubled( [
		curl( [ 0.06, 0.24 ], [ 0.4, 0.38 ], 0.075, - 1, 0.07, { high: 0.12, on: true }, 0.9 ), { line: [ [ 0.1, 0.17 ], [ 0.26, 0.24 ], [ 0.44, 0.2 ] ], wide: [ 0.028, 0.026, 0.01 ], high: 0.06, on: true },
		disc( 0.25, 0.1, 0.125, { high: 0.05, cut: true, swell: 'flat' } ), disc( 0.25, 0.1, 0.1, { high: 0.13, on: true } ), disc( 0.24, 0.09, 0.03, { high: 0.05, cut: true } ),
		{ line: [ [ 0.1, - 0.22 ], [ 0.28, - 0.17 ], [ 0.42, - 0.1 ], [ 0.52, - 0.14 ] ], wide: [ 0.06, 0.055, 0.04, 0.02 ], high: 0.09, on: true },
		{ line: [ [ 0.24, - 0.24 ], [ 0.33, - 0.24 ], [ 0.3, - 0.42 ] ], straight: true, filled: true, high: 0.13, over: 0.05, on: true },
		...[ 0.045, 0.13, 0.2 ].map( ( x ): Stroke => ( { line: [ [ x - 0.038, - 0.26 ], [ x + 0.038, - 0.26 ], [ x + 0.034, - 0.34 ], [ x - 0.034, - 0.34 ] ], straight: true, filled: true, high: 0.09, over: 0.04, on: true } ) ),
		disc( 0.085, - 0.09, 0.075, { high: 0.13, on: true } ), disc( 0.09, - 0.13, 0.026, { high: 0.08, cut: true } ),
	] ),
	disc( 0, - 0.03, 0.12, { high: 0.13, on: true } ), { line: [ [ 0, 0.24 ], [ 0, 0.02 ] ], wide: [ 0.05, 0.085 ], high: 0.08, on: true },
	{ line: [ [ - 0.3, - 0.33 ], [ - 0.14, - 0.38 ], [ 0.14, - 0.38 ], [ 0.3, - 0.33 ], [ 0.16, - 0.47 ], [ - 0.16, - 0.47 ] ], filled: true, high: 0.1, over: 0.05, cut: true, swell: 'flat' },
	...[ 0, 1, 2 ].flatMap( ( k ) => doubled( [ curl( [ 0.05 + 0.1 * k, - 0.52 ], [ 0.09 + 0.12 * k, - 0.7 + 0.03 * k ], 0.04, 1, 0.034, { high: 0.1 }, 0.9 ) ] ) ),
];

/** A dragon coiled round its pearl: the tiles of the palace. */
const COILED: Stroke[] = [
	rim( 0.1, 0.1 ),
	...ringed( laid( cloud( 0.3, 0.06, 0 ), { at: [ 0, 0.79 ], size: 0.18 } ), 7, 0.3 ),
	...dragon( [ [ 0.14, 0.37 ], [ - 0.16, 0.5 ], [ - 0.44, 0.38 ], [ - 0.56, 0.05 ], [ - 0.44, - 0.32 ], [ - 0.1, - 0.55 ], [ 0.28, - 0.5 ], [ 0.52, - 0.24 ], [ 0.46, 0.0 ], [ 0.22, - 0.06 ], [ 0.0, - 0.2 ], [ - 0.16, - 0.12 ] ], { thick: 0.088, high: 0.13, back: 1, head: 5, claws: 4, legs: [ [ 0.16, - 0.9, 0.85 ], [ 0.26, 1.0, 0.8 ], [ 0.55, - 1.2, 0.75 ], [ 0.62, 1.2, 0.7 ] ], scales: true } ),
	...laid( pearl( 0.075, 0.12 ), { at: [ 0.03, 0.08 ] } ),
];

export const ENDS = { clouds: CLOUDS, words: WORDS, lotus: LOTUS, beast: BEAST, coiled: COILED } as const;

/** The tongue that hangs from the lowest tile between two rows: from a half breadth of 1 it narrows in two waves to a point. Its upper edge lies in the hollow of its tile, `arch` deep. */
export const tongueLine = ( arch: number, down: number ): Point[] => {

	const side: Point[] = [ [ 1, 0 ], [ 1.0, - 0.16 * down ], [ 0.86, - 0.42 * down ], [ 0.66, - 0.52 * down ], [ 0.5, - 0.56 * down ], [ 0.4, - 0.74 * down ], [ 0.2, - 0.9 * down ] ], over: Point[] = Array.from( { length: 9 }, ( _, k ): Point => [ - 1 + k / 4, - arch * ( 1 - ( - 1 + k / 4 ) ** 2 ) ] );
	return [ ...side, [ 0, - down ], [ 0, - down ], ...side.map( ( [ x, y ] ): Point => [ - x, y ] ).reverse(), ...over.slice( 0, 1 ), ...over, ...over.slice( - 1 ) ];

};

/** The fan that hangs from a covering tile, about the middle of its round: `half` its angle, `deep` how far it reaches inward, its lower rim in five waves. */
export function fanLine( radius: number, half: number, deep: number ): Point[] {

	const at = ( a: number, r: number ): Point => [ r * Math.sin( a ), r * Math.cos( a ) ], outer = Array.from( { length: 13 }, ( _, k ) => at( - half + k / 6 * half, radius ) ), inner = Array.from( { length: 41 }, ( _, k ) => { const t = 1 - k / 20; return at( half * t, radius - deep * ( 0.86 + 0.14 * Math.abs( Math.sin( 2.5 * Math.PI * ( t + 1 ) ) ) ) ); } );
	return [ outer[ 0 ], ...outer, outer[ 12 ], inner[ 0 ], ...inner, inner[ 40 ] ];

}

/** A border along the tongue's rim, a flower in its middle and leaves to either side. */
const TONGUE_FLOWER: Stroke[] = [
	...doubled( [ ...laid( leaf( 0.12 ), { at: [ 0.14, - 0.42 ], turn: 0.32, size: 0.36 } ), ...laid( leaf( 0.12 ), { at: [ 0.4, - 0.33 ], turn: 0.0, size: 0.34 } ), ...laid( leaf( 0.11 ), { at: [ 0.1, - 0.56 ], turn: - 1.15, size: 0.26 } ) ] ),
	...laid( peony( 1, 0.36 ), { at: [ 0, - 0.44 ], size: 0.21 } ),
];
const TONGUE_DRAGON: Stroke[] = [
	...dragon( [ [ 0.2, - 0.42 ], [ 0.02, - 0.34 ], [ - 0.16, - 0.42 ], [ - 0.26, - 0.56 ], [ - 0.42, - 0.52 ], [ - 0.52, - 0.36 ], [ - 0.68, - 0.24 ], [ - 0.84, - 0.24 ] ], { thick: 0.06, high: 0.075, back: - 1, head: 5, claws: 4, legs: [ [ 0.12, 1.0, 0.9 ], [ 0.2, - 0.9, 0.9 ], [ 0.6, 1.1, 0.8 ], [ 0.68, - 1.1, 0.8 ] ] } ),
	...laid( pearl( 0.05, 0.07 ), { at: [ 0.72, - 0.32 ] } ), ...laid( cloud( 0.3, 0.05, 0.6 ), { at: [ 0.02, - 0.76 ], size: 0.2 } ),
];

export const TONGUES = { flower: TONGUE_FLOWER, dragon: TONGUE_DRAGON } as const;
/** the raised line along the rim of a tongue whose outline is given */
export const bordered = ( line: readonly Point[], wide: number, high: number ): Stroke => ( { line: [ ...line, line[ 0 ] ], wide, high, swell: 'flat', over: 0.5 * wide } );

const square = ( half: number ): Point[] => [ [ - half, - half ], [ half, - half ], [ half, half ], [ - half, half ], [ - half, - half ] ];

/** A paving brick of the Tang, pressed with a lotus: beads round it, a palmette in each corner. The brick is 2 by 2. */
export const LOTUS_FLOOR: Stroke[] = [
	{ line: square( 0.955 ), straight: true, wide: 0.02, high: 0.032, swell: 'flat' }, ring( 0.7, { wide: 0.013, high: 0.028 } ), ring( 0.86, { wide: 0.013, high: 0.028 } ), ...beads( 30, 0.78, 0.036, { high: 0.036, over: 0.036 } ),
	...ringed( [ { line: [ [ 0, 0.38 ], [ 0.07, 0.5 ], [ 0.12, 0.6 ], [ 0, 0.665 ], [ - 0.12, 0.6 ], [ - 0.07, 0.5 ] ], filled: true, high: 0.034, over: 0.05 } ], 8, TAU / 16 ), ...ringed( lobedPetal( 0.27, 0.665, 0.215, 0.062 ), 8 ),
	disc( 0, 0, 0.25, { high: 0.055, swell: 'flat', over: 0.05 } ), disc( 0, 0, 0.055, { high: 0.02, on: true } ), ...beads( 8, 0.155, 0.036, { high: 0.02, on: true } ),
	...ringed( [ ...doubled( laid( leaf( 0.09 ), { at: [ 0.02, 0.965 ], turn: 0.25, size: 0.33 } ) ), { line: [ [ 0, 0.93 ], [ 0.055, 1.0 ], [ 0.045, 1.1 ], [ 0, 1.2 ], [ - 0.045, 1.1 ], [ - 0.055, 1.0 ] ], filled: true, high: 0.036, over: 0.05 } ], 4, Math.PI / 4 ),
];

/** A branch of peonies from the lower left to the upper right, for a panel 1 broad and 0.72 high. */
export function peonyBranch( high: number ): Stroke[] {

	const h = ( k: number ) => k * high, put = ( strokes: Stroke[], x: number, y: number, turn: number, size: number ) => laid( strokes, { at: [ x, y ], turn, size } ), leafAt = ( x: number, y: number, turn: number, size = 0.15 ) => put( peonyLeaf( h( 0.5 ) / size ), x, y, turn, size );
	return [
		{ line: [ [ - 0.47, - 0.31 ], [ - 0.36, - 0.2 ], [ - 0.24, - 0.16 ], [ - 0.1, - 0.2 ], [ 0.06, - 0.13 ], [ 0.2, - 0.02 ], [ 0.3, 0.1 ], [ 0.42, 0.2 ] ], wide: [ 0.026, 0.022, 0.019, 0.016, 0.014, 0.012, 0.01, 0.007 ], high: h( 0.55 ) },
		{ line: [ [ - 0.3, - 0.18 ], [ - 0.34, 0 ], [ - 0.3, 0.14 ], [ - 0.36, 0.26 ] ], wide: [ 0.015, 0.012, 0.01, 0.006 ], high: h( 0.45 ) }, { line: [ [ 0.14, - 0.07 ], [ 0.27, - 0.14 ], [ 0.4, - 0.22 ] ], wide: [ 0.012, 0.009, 0.006 ], high: h( 0.45 ) },
		...leafAt( - 0.36, - 0.2, 2.6 ), ...leafAt( - 0.2, - 0.18, - 1.2 ), ...leafAt( - 0.02, - 0.18, - 0.9, 0.16 ), ...leafAt( 0.12, - 0.09, - 1.7 ), ...leafAt( 0.28, - 0.14, - 0.9, 0.14 ), ...leafAt( 0.38, - 0.2, 0.35, 0.13 ), ...leafAt( 0.36, - 0.21, - 1.4, 0.12 ), ...leafAt( - 0.33, 0.02, 2.7, 0.14 ), ...leafAt( - 0.31, 0.12, 0.4, 0.13 ), ...leafAt( - 0.34, 0.2, 2.2, 0.13 ), ...leafAt( - 0.34, 0.22, 0.9, 0.12 ), ...leafAt( 0.28, 0.07, - 0.3, 0.15 ), ...leafAt( 0.32, 0.12, 1.7, 0.15 ), ...leafAt( 0.4, 0.19, 0.5, 0.11 ), ...leafAt( 0.38, 0.18, 1.7, 0.12 ), ...leafAt( 0.05, 0.2, 1.9, 0.15 ), ...leafAt( - 0.14, 0.2, 2.1, 0.14 ), ...leafAt( - 0.05, 0.24, 1.35, 0.13 ), ...leafAt( 0.13, 0.12, 0.8, 0.16 ),
		...put( peony( 1, h( 1 ) / 0.185, 1 ), - 0.06, 0.05, 0.3, 0.185 ), ...put( peony( 1, h( 0.9 ) / 0.12, 5 ), 0.2, - 0.13, 1.1, 0.12 ), ...put( peony( 1, h( 0.8 ) / 0.085, 9 ), - 0.37, - 0.03, 0.4, 0.085 ), ...put( peony( 1, h( 0.75 ) / 0.07, 12 ), 0.22, 0.24, 2, 0.07 ),
	];

}

/** Rolling waves that break in crests over standing rocks: the foot of a dragon wall or a court robe. `wide` by `tall`, its foot at 0. */
export function seaAndRocks( wide: number, tall: number, high: number, { water, foam, rock }: { water: number; foam: number; rock: number } ): Stroke[] {

	const out: Stroke[] = [], r = tall * 0.3, rows = 5;
	for ( const [ x, up ] of [ [ - 0.3, 0.8 ], [ 0.02, 1.25 ], [ 0.33, 0.9 ] ] ) for ( const [ dx, k ] of [ [ - 0.075, 0.7 ], [ 0.08, 0.76 ], [ 0, 1 ] ] ) {

		const at = ( x + dx ) * wide, h = up * k * tall, w = 0.05 * wide;
		out.push( ...dyed( [ { line: [ [ at - w, 0 ], [ at - 0.8 * w, 0.5 * h ], [ at - 0.45 * w, 0.62 * h ], [ at - 0.34 * w, 0.86 * h ], [ at, h ], [ at, h ], [ at + 0.36 * w, 0.84 * h ], [ at + 0.5 * w, 0.6 * h ], [ at + 0.82 * w, 0.46 * h ], [ at + w, 0 ] ], filled: true, high: 0.9 * high, over: 0.5 * w, lift: 0.3 } ], rock ), ...[ - 0.4, 0.05, 0.45 ].map( ( t ): Stroke => ( { line: [ [ at + t * w, 0.1 * h ], [ at + 0.6 * t * w, 0.75 * h * ( 1 - 0.3 * Math.abs( t ) ) ] ], wide: 0.05 * w, high: 0.4 * high, cut: true, swell: 'crest' } ) ) );

	}
	for ( let j = rows; j >= 0; j -- ) for ( let i = 0; i <= Math.ceil( wide / ( 2 * r ) ) + 1; i ++ ) {

		const x = ( i + ( j % 2 ) / 2 ) * 2 * r - wide / 2 - r, y = j * 0.42 * r - 0.6 * r;
		out.push( ...dyed( [ disc( x, y, r, { high: ( 0.55 - 0.05 * j ) * high + 0.1 * high, over: 0.6 * r, lift: 0.35 } ) ], water ), ...dyed( [ { line: Array.from( { length: 9 }, ( _, k ): Point => { const a = 0.35 + k / 8 * 2.45; return [ x + 0.93 * r * Math.cos( a ), y + 0.93 * r * Math.sin( a ) ]; } ), wide: 0.05 * r, high: 0.12 * high, on: true } ], foam ), ...[ 0.7, 0.45 ].map( ( k ): Stroke => ( { line: Array.from( { length: 9 }, ( _, e ): Point => { const a = 0.1 + e / 8 * 2.94; return [ x + k * r * Math.cos( a ), y + k * r * Math.sin( a ) ]; } ), wide: 0.05 * r, high: 0.16 * high, cut: true, swell: 'crest' } ) ) );

	}
	// (where a wave breaks its crest rolls over and throws drops)
	for ( let i = 0; i < 5; i ++ ) {

		const x = ( i / 4 - 0.5 ) * 0.86 * wide, s = i % 2 ? 1 : - 1;
		out.push( ...laid( dyed( [ curl( [ - 0.9, - 0.5 ], [ 0.1, 0.35 ], 0.3, - 1, 0.24, { high: 0.9 * high / ( 0.42 * tall ) } ), curl( [ - 0.6, - 0.6 ], [ 0.4, 0 ], 0.2, - 1, 0.18, { high: 0.8 * high / ( 0.42 * tall ) } ), disc( 0.55, 0.75, 0.07, { high: 0.5 * high / ( 0.42 * tall ) } ), disc( 0.8, 0.5, 0.055, { high: 0.5 * high / ( 0.42 * tall ) } ), disc( 0.2, 0.95, 0.05, { high: 0.5 * high / ( 0.42 * tall ) } ) ], foam ), { at: [ x, 0.62 * tall ], size: 0.42 * tall, flip: s < 0 } ) );

	}
	return out;

}

/** A dragon over the sea, for a wall 1.44 broad and 0.84 high, in the numbers of the colours. */
export const WALL_DRAGON: Stroke[] = [
	...[ [ - 0.58, 0.31, 0 ], [ - 0.2, 0.36, 0.1 ], [ 0.33, 0.35, 0 ], [ 0.62, 0.1, 0.2 ], [ - 0.63, - 0.1, 0 ], [ 0.05, - 0.08, 0 ], [ 0.6, - 0.13, 0 ] ].flatMap( ( [ x, y, a ], k ) => laid( dyed( cloud( 0.14, 0.022, 0.7 ), 3 ), { at: [ x, y ], turn: a, size: 0.14, flip: k % 2 > 0 } ) ),
	...laid( seaAndRocks( 1.44, 0.2, 0.024, { water: 2, foam: 3, rock: 5 } ), { at: [ 0, - 0.42 ] } ),
	...dragon( [ [ 0.22, 0.13 ], [ 0.08, 0.27 ], [ - 0.13, 0.26 ], [ - 0.27, 0.08 ], [ - 0.18, - 0.13 ], [ 0.03, - 0.19 ], [ 0.25, - 0.13 ], [ 0.43, - 0.19 ], [ 0.52, - 0.07 ], [ 0.45, 0.04 ] ], { thick: 0.052, high: 0.034, back: 1, head: 4.9, claws: 5, legs: [ [ 0.12, - 1.15, 1 ], [ 0.2, 1.1, 0.95 ], [ 0.5, - 1.2, 0.9 ], [ 0.62, 1.1, 0.9 ] ], paints: { body: 1, fin: 4, mane: 4, eye: 3 } } ),
	...laid( dyed( pearl( 0.036, 0.03 ), 3 ), { at: [ 0.6, 0.27 ] } ),
];

/** Written signs as lines in a square of 1: Hongwu, tenth year, made by. */
const SIGNS: Record<string, Point[][]> = {
	hong: [ [ [ 0.08, 0.88 ], [ 0.2, 0.78 ] ], [ [ 0.03, 0.6 ], [ 0.15, 0.52 ] ], [ [ 0.05, 0.08 ], [ 0.22, 0.36 ] ], [ [ 0.5, 0.92 ], [ 0.5, 0.3 ] ], [ [ 0.74, 0.92 ], [ 0.74, 0.3 ] ], [ [ 0.34, 0.7 ], [ 0.92, 0.7 ] ], [ [ 0.28, 0.32 ], [ 0.98, 0.32 ] ], [ [ 0.48, 0.24 ], [ 0.34, 0.03 ] ], [ [ 0.72, 0.24 ], [ 0.9, 0.04 ] ] ],
	wu: [ [ [ 0.1, 0.86 ], [ 0.52, 0.86 ] ], [ [ 0.02, 0.66 ], [ 0.94, 0.68 ] ], [ [ 0.34, 0.6 ], [ 0.34, 0.12 ] ], [ [ 0.36, 0.38 ], [ 0.54, 0.38 ] ], [ [ 0.14, 0.46 ], [ 0.14, 0.12 ] ], [ [ 0.03, 0.08 ], [ 0.56, 0.16 ] ], [ [ 0.62, 0.96 ], [ 0.68, 0.45 ], [ 0.8, 0.14 ], [ 0.96, 0.04 ], [ 0.98, 0.22 ] ], [ [ 0.78, 0.94 ], [ 0.9, 0.84 ] ] ],
	ten: [ [ [ 0.05, 0.56 ], [ 0.95, 0.56 ] ], [ [ 0.5, 0.96 ], [ 0.5, 0.04 ] ] ],
	year: [ [ [ 0.3, 0.98 ], [ 0.1, 0.7 ] ], [ [ 0.24, 0.84 ], [ 0.88, 0.84 ] ], [ [ 0.26, 0.56 ], [ 0.84, 0.56 ] ], [ [ 0.26, 0.56 ], [ 0.26, 0.28 ] ], [ [ 0.02, 0.28 ], [ 0.98, 0.28 ] ], [ [ 0.56, 0.84 ], [ 0.56, 0 ] ] ],
	made: [ [ [ 0.48, 0.96 ], [ 0.38, 0.78 ] ], [ [ 0.44, 0.84 ], [ 0.86, 0.84 ] ], [ [ 0.34, 0.66 ], [ 0.96, 0.66 ] ], [ [ 0.64, 0.98 ], [ 0.64, 0.66 ] ], [ [ 0.46, 0.52 ], [ 0.84, 0.52 ], [ 0.84, 0.24 ], [ 0.46, 0.24 ], [ 0.46, 0.52 ] ], [ [ 0.1, 0.92 ], [ 0.2, 0.8 ] ], [ [ 0.04, 0.58 ], [ 0.2, 0.58 ], [ 0.14, 0.2 ] ], [ [ 0.04, 0.04 ], [ 0.16, 0.18 ], [ 0.4, 0.06 ], [ 0.98, 0.04 ] ] ],
	man: [ [ [ 0.5, 0.96 ], [ 0.42, 0.5 ], [ 0.04, 0.03 ] ], [ [ 0.46, 0.56 ], [ 0.68, 0.24 ], [ 0.97, 0.03 ] ] ],
	hand: [ [ [ 0.16, 0.8 ], [ 0.84, 0.8 ] ], [ [ 0.05, 0.52 ], [ 0.95, 0.52 ] ], [ [ 0.5, 0.98 ], [ 0.42, 0.45 ], [ 0.05, 0.03 ] ], [ [ 0.5, 0.5 ], [ 0.7, 0.22 ], [ 0.97, 0.03 ] ] ],
	wang: [ [ [ 0.12, 0.9 ], [ 0.88, 0.9 ] ], [ [ 0.16, 0.52 ], [ 0.84, 0.52 ] ], [ [ 0.03, 0.06 ], [ 0.97, 0.06 ] ], [ [ 0.5, 0.9 ], [ 0.5, 0.06 ] ] ],
	two: [ [ [ 0.18, 0.8 ], [ 0.82, 0.8 ] ], [ [ 0.03, 0.14 ], [ 0.97, 0.14 ] ] ],
};

/** The stamp of a brick maker, `long` by `tall`, turned as it stands in a wall: a sunk field, a line round it, and in it who made it and when. */
export function stamped( long: number, tall: number, deep: number ): Stroke[] {

	const h = tall / 2, l = long / 2, size = 0.62 * tall, names = [ 'hong', 'wu', 'ten', 'year', 'made', 'man', 'hand', 'wang', 'two' ], step = ( long - 0.25 * tall ) / names.length;
	return [
		{ line: [ [ - l, - h ], [ l, - h ], [ l, h ], [ - l, h ] ], straight: true, filled: true, high: deep, over: 0.0016, cut: true, swell: 'flat' }, { line: [ [ - l + 0.004, - h + 0.004 ], [ l - 0.004, - h + 0.004 ], [ l - 0.004, h - 0.004 ], [ - l + 0.004, h - 0.004 ], [ - l + 0.004, - h + 0.004 ] ], straight: true, wide: 0.0011, high: 0.9 * deep, on: true },
		// (the brick lies on its side: the line that was written downward runs from one end to the other)
		...names.flatMap( ( name, k ) => laid( SIGNS[ name ].map( ( line ): Stroke => ( { line: line.map( ( [ x, y ] ): Point => [ x - 0.5, y - 0.5 ] ), wide: 0.045, high: 0.95 * deep / size, on: true } ) ), { at: [ - l + 0.125 * tall + ( k + 0.5 ) * step, 0 ], turn: Math.PI / 2, size: Math.min( size, 0.86 * step ) } ) ),
	];

}
