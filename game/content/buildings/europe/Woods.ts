// The carpenter's and the carver's parts of medieval Europe: a frame of oak with panels of limed daub, the
// joints that hold it, a corner post with a dragon on it, a door of planks, panels carved like folded
// linen, a floor, a screen with tracery and a painted ceiling.
//
// A post is 170 to 240 mm square, a stud 150 to 200 broad; a peg is an inch thick and its hole in the tenon
// is bored 3 mm nearer the shoulder, so that it draws the joint shut. A panel of linenfold is about 0.41 by
// 0.33 m, a door's planks 25 to 32 mm thick, a floor's 200 to 320 broad.
import type { MasonryBlock as Block, Carved, PlasterCoat as Coat, Colour, Form, Paint, PartMaterial, Placed, Point, DrawnStroke as Stroke, Structure, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, disc, growCoat, growNail, laid, ringed } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, block, carved, jog, timber } from '../Laying.ts';
import { ADZED, GREAT_STEM, JOINER, type Mineral, OAK, PLANED, SAWN, box, forged, hoop, outward, sharp } from '../Making.ts';

const { lime, mudBrick, mortar, nail, dressed } = COMMON, clay = COMMON.materials.clay as Mineral;

const MATERIALS: Record<string, PartMaterial> = {
	oak: OAK[ 0 ], oakEnd: OAK[ 1 ], earth: COMMON.materials.earth, lime: COMMON.materials.lime, stone: COMMON.materials.stone, iron: COMMON.materials.iron,
	// colours ground in size and laid on chalk: they are as dull as dust
	distemper: { ...clay, shine: 0.14, grain: { ...clay.grain, rough: { length: 0.006, high: 0.00006, fall: 0.7 }, grains: [ { size: 0.0006, high: 0.00004, differ: 0.1, share: 0.6 } ], pits: [ { every: 0.008, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.12 } ], shade: 0.2, stain: 0.05 }, weathering: { ...clay.weathering, grime: { colour: [ 0.075, 0.056, 0.04 ], open: 0.2, low: 0.5 }, lichen: { ...clay.weathering.lichen, share: 0 }, moss: 0 } },
};

// ---- ornament

type Dye = number;
/** A leaf of the vine as the carvers of the fourteenth century cut it: five lobes that swell between their veins. It leaves ( 0, 0 ) along x and is about 1 long. */
export function vineLeaf( high: number, dye?: Dye, line?: Dye ): Stroke[] {

	const half: Point[] = [ [ 0.88, 0.085 ], [ 0.79, 0.19 ], [ 0.66, 0.15 ], [ 0.66, 0.15 ], [ 0.72, 0.31 ], [ 0.65, 0.5 ], [ 0.65, 0.5 ], [ 0.48, 0.44 ], [ 0.36, 0.27 ], [ 0.36, 0.27 ], [ 0.27, 0.41 ], [ 0.07, 0.44 ], [ 0.07, 0.44 ], [ 0.02, 0.28 ], [ 0.07, 0.1 ] ], paint = dye === undefined ? undefined : line === undefined ? [ [ dye, 1 ] ] as const : [ [ line, 0.035 ], [ dye, 1 ] ] as const, vein = { high: 0.36 * high, cut: true, swell: 'crest', ...line !== undefined && { paint: [ [ line, 1 ] ] as const } } as const;
	return [
		{ line: [ [ 1, 0 ], [ 1, 0 ], ...half, [ 0, 0 ], ...[ ...half ].reverse().map( ( [ x, y ] ): Point => [ x, - y ] ) ], filled: true, high, over: 0.13, lift: 0.3, paint, round: high ? { deep: 0.14 * high, wide: 0.05 } : undefined },
		{ line: [ [ 0, 0 ], [ 0.9, 0 ] ], wide: [ 0.022, 0.007 ], ...vein },
		...[ 1, - 1 ].flatMap( ( s ): Stroke[] => [ { line: [ [ 0.12, 0 ], [ 0.38, s * 0.22 ], [ 0.6, s * 0.43 ] ], wide: [ 0.018, 0.015, 0.006 ], ...vein }, { line: [ [ 0.05, 0 ], [ 0.08, s * 0.2 ], [ 0.1, s * 0.37 ] ], wide: [ 0.017, 0.013, 0.006 ], ...vein } ] ),
	];

}
/** Grapes or berries, a heap of rounds that hangs along x. */
const berries = ( r: number, high: number, dye?: Dye ): Stroke[] => ( [ [ 0, - 1 ], [ 0, 1 ], [ 0.9, - 2 ], [ 0.9, 0 ], [ 0.9, 2 ], [ 1.8, - 1 ], [ 1.8, 1 ], [ 2.7, 0 ] ] as const ).map( ( [ x, y ] ) => disc( 1.9 * r * x, 1.05 * r * y, r, { high, over: r, lift: 0.2, paint: dye === undefined ? undefined : [ [ dye, 1 ] ] } ) );
export interface Trailing { high: number; wide: number; fruit?: boolean; dyes?: { stem: Dye; leaf: Dye; line?: Dye; fruit?: Dye } }
/** One wave of a trail, `long` from crest to crest and to either side `tall` of its middle: the stem swings up and down, and a leaf hangs in every hollow, a bunch of berries beside it. Laid side by side the waves run on. */
export function trail( long: number, tall: number, { high, wide, fruit = true, dyes }: Trailing ): Stroke[] {

	const q = long / 4, A = 0.7 * tall, stem: Point[] = Array.from( { length: 17 }, ( _, k ): Point => [ ( k / 16 - 0.5 ) * long, A * Math.sin( ( k / 16 - 0.5 ) * 2 * Math.PI ) ] ), size = Math.min( 1.58 * tall, 1.9 * q ), green = dyes && { paint: [ [ dyes.stem, 1 ] ] as const };
	const half: Stroke[] = [
		// (each leaf's stalk leaves the stem before the bend and turns back into it)
		{ line: [ [ - 0.6 * q, 0.58 * A ], [ - 0.3 * q, 0.76 * A ], [ - 0.06 * q, 0.74 * A ], [ 0.04 * q, 0.5 * A ] ], wide: 0.72 * wide, high: 0.8 * high, ...green },
		...laid( vineLeaf( high / size, dyes?.leaf, dyes?.line ), { at: [ 0.04 * q, 0.62 * A ], turn: - Math.PI / 2 - 0.1, size } ),
		...fruit ? [ { line: [ [ 0.55 * q, 0.58 * A ], [ 0.72 * q, 0.1 * A ], [ 0.86 * q, - 0.35 * A ] ], wide: 0.5 * wide, high: 0.6 * high, ...green } satisfies Stroke, ...laid( berries( 0.085 * tall, 0.75 * high, dyes?.fruit ), { at: [ 0.82 * q, - 0.3 * A ], turn: - 1.25 } ) ] : [],
	];
	return [ { line: stem, wide, high: 0.85 * high, ...green }, ...laid( half, { at: [ q, 0 ] } ), ...laid( half, { at: [ - q, 0 ], turn: Math.PI } ) ];

}
/** A pointed arch over an opening `w` to either side of 0, its feet at y = 0, its point at `rise`; with `cusps` on each side so many points stand in, `deep` metres. */
export function pointed( w: number, rise: number, cusps = 0, deep = 0 ): Point[] {

	const R = ( w * w + rise * rise ) / ( 2 * w ), top = Math.atan2( rise, R - w ), steps = cusps ? 12 * cusps : 14, side: Point[] = [];
	for ( let k = 0; k <= steps; k ++ ) {

		const t = k / steps, a = Math.PI - t * ( top === 0 ? Math.PI / 2 : top ), r = R - deep * ( cusps ? 1 - Math.abs( Math.cos( cusps * Math.PI * t ) ) ** 0.62 : 0 );
		side.push( [ R - w + r * Math.cos( a ), r * Math.sin( a ) ] );

	}
	return [ ...side, ...side.slice( 0, - 1 ).reverse().map( ( [ x, y ] ): Point => [ - x, y ] ) ];

}
/** A ring with so many lobes in it, as tracery has them. */
export const foiled = ( r: number, lobes: number, deep: number, start = 0 ): Point[] => Array.from( { length: 12 * lobes + 1 }, ( _, k ): Point => { const a = start + k / 12 / lobes * 2 * Math.PI, q = r - deep * ( 1 - Math.abs( Math.cos( lobes * ( a - start ) / 2 ) ) ** 0.62 ); return [ q * Math.cos( a ), q * Math.sin( a ) ]; } );
const moved = ( line: Point[], x: number, y: number ): Point[] => line.map( ( p ): Point => [ p[ 0 ] + x, p[ 1 ] + y ] );

// ---- oak

const of = { wood: 'oak', end: 'oakEnd' } as const;
/** A piece of a frame, squared with the axe out of a tree not much thicker than itself, so that here and there a corner is the tree's own round. */
const HEWN: Timber = {
	...COMMON.beam, ...of, stem: { ...GREAT_STEM, radius: 0.17, year: 0.0014, strays: 0.011, knots: { per: 1.6, radius: [ 0.006, 0.02 ], slope: [ 0.15, 0.5 ] } }, size: [ 1, 0.15, 0.18 ], differ: [ 0, 0, 0.02 ], heart: { up: [ - 0.03, 0 ], across: [ - 0.025, 0.025 ] }, broad: { kind: 'hewn', long: 0.075, wide: 0.1, deep: 0.0014, torn: 0.2 }, narrow: { ...ADZED, deep: 0.0012 },
	askew: 0.004, bowed: 0.004, wound: 0.012, edge: [ 0.002, 0.011 ], wears: 0.16, checks: { per: 9, long: [ 0.12, 1.1 ], wide: [ 0.0007, 0.006 ], deep: [ 0.2, 0.85 ] }, fine: [ 0.003, 0.0014 ],
};
/** a piece as a joiner planes it, for panels and screens */
const PIECE: Timber = { ...JOINER, ...of, stem: { ...GREAT_STEM, year: 0.0019, knots: { per: 0.4, radius: [ 0.004, 0.011 ], slope: [ 0.15, 0.5 ] } }, checks: { per: 1.6, long: [ 0.05, 0.35 ], wide: [ 0.0004, 0.0018 ], deep: [ 0.1, 0.5 ] } };
/** split out of a billet and shaved to eight sides, `r` in radius */
const PEG: Timber = { ...PIECE, form: { kind: 'run', long: 0.05, straight: true, line: Array.from( { length: 8 }, ( _, k ): Point => { const a = ( k + 0.5 ) * Math.PI / 4, r = 0.0132 * ( 1 + 0.05 * Math.sin( 5 * k ) ); return [ r * Math.cos( a ), r * Math.sin( a ) ]; } ) }, broad: { kind: 'split', long: 0.05, wide: 0.01, high: 0.0004 }, narrow: { kind: 'split', long: 0.05, wide: 0.01, high: 0.0004 }, edge: [ 0.0012, 0.002 ], checks: { ...PIECE.checks, per: 0 }, bowed: 0, wound: 0, fine: [ 0.0014, 0.0009 ] };

/** Clay, chopped straw and dung on a woven lath, smoothed and limed again every few years. */
export const DAUB: Coat = {
	...lime, surface: 'earth', thick: 0.024, waves: { length: 0.24, high: 0.006 }, off: { piece: 0.05, share: 0, length: 0.3, ragged: 0.004 }, skim: { thick: 0.0004, back: 0.008, share: 0 }, edge: 0.004,
	face: { grain: { length: 0.09, high: 0.0014, fall: 0.8, least: 0.002 }, pits: [ { every: 0.024, radius: [ 0.0008, 0.003 ], deep: 0.6, share: 0.22, crowd: 0.09 } ] }, torn: mudBrick.torn, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.1, long: 0.32, high: 0.0007, lines: { apart: 0.006, deep: 0.0005 } } ],
	cracks: { size: 0.16, wide: 0.0018, deep: 0.004, share: 0.36, even: 0.06 }, straw: { per: 5200, long: [ 0.012, 0.075 ], wide: [ 0.001, 0.0034 ], colours: mudBrick.straw!.colours }, skin: { ...mudBrick.skin, beds: [ [ 0.37, 0.27, 0.175 ], [ 0.32, 0.23, 0.148 ], [ 0.42, 0.315, 0.21 ] ] }, fresh: { colour: [ 0.32, 0.225, 0.14 ], share: 0.4 }, fine: 0.0015,
	layers: [ { thick: 0.0018, levels: 0.55, off: { share: 0.06, flake: 0.02, length: 0.24, ragged: 0.85, rubbed: 0.3 }, cracks: { size: 0.12, wide: 0.0006, share: 0.2, even: 0.06 }, skin: { ...lime.skin, beds: [ [ 0.74, 0.69, 0.59 ], [ 0.7, 0.645, 0.54 ], [ 0.77, 0.73, 0.64 ] ], drift: [ 0.16, 0.07 ], coats: [
		{ colour: [ [ 0.58, 0.5, 0.38 ], [ 0.5, 0.42, 0.3 ] ], share: 0.26, cover: 0.45, length: 0.2, streak: 1.6, roughness: 0.94 }, { colour: [ [ 0.42, 0.37, 0.29 ], [ 0.33, 0.29, 0.225 ] ], share: 0.22, cover: 0.45, length: 0.05, streak: 7, gather: [ 0.3, 0.7 ], roughness: 0.94 },
	] } } ],
};

/** Iron that hands and weather have kept black, the rust only where water stands on it. */
const BLACK: NonNullable<Carved[ 'skin' ]> = { beds: [ [ 0.052, 0.042, 0.036 ], [ 0.04, 0.034, 0.031 ], [ 0.07, 0.052, 0.041 ] ], band: 40, differ: 0.1, drift: [ 0.1, 0.12 ], mottle: [ [ 0.012, 0.16 ], [ 0.003, 0.18 ] ], grime: { colour: [ 0.03, 0.019, 0.013 ], most: 0.6, from: 0.14 }, edge: 0.12, top: 0, coats: [ { colour: [ [ 0.15, 0.066, 0.03 ], [ 0.11, 0.051, 0.027 ] ], share: 0.3, cover: 0.6, length: 0.018, roughness: 0.95 } ], roughness: [ 0.7, 0.3 ] };
/** the grey stone that a house's timbers stand on */
const FOOT: Block = { ...dressed, skin: { ...dressed.skin, beds: [ [ 0.37, 0.33, 0.26 ], [ 0.33, 0.29, 0.225 ], [ 0.41, 0.37, 0.295 ] ] } };

// ---- the frame of a house

/** A brace cut from a bent bough, drawn where it stands and laid along its own grain: its foot on the sill, its head against the post. */
const BRACE_AT = ( () => {

	const curve = ( a: Point, b: Point, c: Point ): Point[] => Array.from( { length: 9 }, ( _, k ): Point => { const t = k / 8, u = 1 - t; return [ u * u * a[ 0 ] + 2 * u * t * b[ 0 ] + t * t * c[ 0 ], u * u * a[ 1 ] + 2 * u * t * b[ 1 ] + t * t * c[ 1 ] ]; } );
	const upper = curve( [ - 0.608, 1.3 ], [ - 0.27, 1.02 ], [ - 0.12, 0.352 ] ), lower = curve( [ - 0.33, 0.352 ], [ - 0.42, 0.86 ], [ - 0.608, 1.06 ] ), line = [ upper[ 0 ], ...upper, upper[ 8 ], lower[ 0 ], ...lower, lower[ 8 ] ], mid: Point = [ - 0.365, 0.8 ], turn = Math.atan2( 0.352 - 1.18, 0.383 ), c = Math.cos( turn ), s = Math.sin( turn );
	return { mid, along: [ c, s, 0 ] as Vec, up: [ - s, c, 0 ] as Vec, line: line.map( ( [ x, y ] ): Point => [ ( x - mid[ 0 ] ) * c + ( y - mid[ 1 ] ) * s, - ( x - mid[ 0 ] ) * s + ( y - mid[ 1 ] ) * c ] ) };

} )();
const cutLine = { high: 0.0024, cut: true, swell: 'crest', wide: 0.0018 } as const;
const FRAME = {
	beam: HEWN,
	// (its ends bear the carpenter's number, four strokes of a chisel)
	brace: { ...HEWN, form: { kind: 'sawn', line: BRACE_AT.line, thick: 0.12 }, carved: [ { on: 'front', of: [ - 0.33, - 0.315, - 0.3, - 0.285 ].map( ( x ): Stroke => ( { line: [ [ x, 0.055 ], [ x + 0.005, 0.1 ] ], ...cutLine } ) ) } ], stem: { ...HEWN.stem, strays: 0.07 }, narrow: HEWN.broad, edge: [ 0.004, 0.009 ] } as Timber,
	brace_at: BRACE_AT,
	peg: PEG, panel: DAUB, within: { ...mortar, surface: 'earth', skin: { ...mudBrick.skin }, size: [ 1, 1, 0.05 ] } as Block,
	foot: { ...FOOT, size: [ 0.42, 0.13, 0.22 ], differ: 0.05, edge: [ 0.004, 0.014 ] } as Block,
};

// ---- its joints

const JOINT = ( () => {

	const fresh: Timber = { ...HEWN, stem: { ...HEWN.stem, radius: 0.3, knots: { per: 0.8, radius: [ 0.005, 0.014 ], slope: [ 0.15, 0.5 ] } }, heart: { up: [ - 0.05, 0.05 ], across: [ 0.02, 0.1 ] }, broad: { ...ADZED, deep: 0.0012 }, narrow: { ...ADZED, deep: 0.0012 }, bowed: 0, wound: 0, edge: [ 0.0014, 0.006 ], checks: { per: 3, long: [ 0.06, 0.4 ], wide: [ 0.0006, 0.0032 ], deep: [ 0.1, 0.5 ] }, fine: [ 0.0022, 0.0013 ] };
	const bore = ( from: Vec, to: Vec ): Placed => ( { less: true, form: { kind: 'limb', line: [ [ ...from, 0.0128 ], [ ...to, 0.0128 ] ] } } );
	const h = 0.075, reach = 0.24, butt = 0.03, slope = Math.atan2( h - butt, reach ) * 0.5;
	// (one half of the scarf: a long splay between two square ends that stand a little under it)
	const half = sharp( [ - 0.62, - h ], [ reach, - h ], [ reach + 0.006, - h + butt ], [ - reach, h - butt ], [ - reach - 0.006, h ], [ - 0.62, h ] );
	const numbered = ( x: number, y: number ): Stroke[] => [ ...[ 0, 0.016 ].map( ( d ): Stroke => ( { line: [ [ x + d, y - 0.022 ], [ x + d + 0.002, y + 0.022 ] ], ...cutLine } ) ), { line: [ [ x + 0.03, y - 0.022 ], [ x + 0.052, y + 0.022 ] ], ...cutLine }, { line: [ [ x + 0.052, y - 0.022 ], [ x + 0.03, y + 0.022 ] ], ...cutLine } ];
	return {
		// it stands along x; the mortise is in its upper side
		post: { ...fresh, form: { kind: 'joined', of: [ { ...box( [ 0.66, 0.17, 0.18 ], [ 0.33, 0, 0 ] ), carved: [ { on: 'back', of: numbered( 0.2, - 0.02 ) } ] }, box( [ 0.151, 0.125, 0.043 ], [ 0.42, 0.045, 0 ], true ), bore( [ 0.388, 0.04, - 0.12 ], [ 0.388, 0.04, 0.12 ] ), bore( [ 0.452, 0.04, - 0.12 ], [ 0.452, 0.04, 0.12 ] ) ] } } as Timber,
		rail: { ...fresh, form: { kind: 'joined', of: [ { ...box( [ 0.5, 0.175, 0.15 ], [ 0.25, 0, 0 ] ), carved: [ { on: 'front', of: numbered( - 0.2, 0.0 ) } ] }, box( [ 0.108, 0.149, 0.0405 ], [ - 0.054, 0, 0 ] ), bore( [ - 0.042, - 0.032, - 0.12 ], [ - 0.042, - 0.032, 0.12 ] ), bore( [ - 0.042, 0.032, - 0.12 ], [ - 0.042, 0.032, 0.12 ] ) ] } } as Timber,
		scarf: { ...fresh, form: { kind: 'joined', of: [ { form: { kind: 'sawn', straight: true, thick: 0.15, line: half } }, box( [ 0.034, 0.034, 0.2 ], [ 0, 0, 0 ], true, [ 0, 0, slope ] ), ...[ - 0.17, - 0.09, 0.09, 0.17 ].map( ( x, k ) => bore( [ x, - 0.12, k % 2 ? 0.032 : - 0.032 ], [ x, 0.12, k % 2 ? 0.032 : - 0.032 ] ) ) ] } } as Timber,
		// (driven in, it bends round the step between the two holes)
		peg: { ...PEG, form: undefined, size: [ 0.25, 0.026, 0.026 ], tapers: [ 0.42, 0.42 ], differ: [ 0.05, 0, 0 ], broad: { kind: 'split', long: 0.09, wide: 0.012, high: 0.0006 }, narrow: { kind: 'split', long: 0.09, wide: 0.012, high: 0.0006 }, edge: [ 0.0045, 0.008 ], bowed: 0.002 } as Timber,
		key: { ...PEG, form: undefined, size: [ 0.19, 0.031, 0.03 ], tapers: [ 0.45, 0 ], broad: PLANED, narrow: PLANED, edge: [ 0.001, 0.003 ] } as Timber,
		block: { ...fresh, size: [ 0.332, 0.17, 0.16 ] } as Timber,
	};

} )();

// ---- a corner post

/** The head of a dragon, looking along z, y up, about 0.2 long: brows, a snout, jaws half open, ears laid back. */
const DRAGON_HEAD: Placed[] = ( () => {

	const ball = ( at: Vec, size: Vec, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'ball', size }, at, ...more } ), limb = ( line: ReadonlyArray<readonly [ number, number, number, number ]>, more: Partial<Placed> = {}, flat = 1 ): Placed => ( { form: { kind: 'limb', line, flat }, ...more } ), both = ( of: ( e: 1 | - 1 ) => Placed[] ) => [ ...of( 1 ), ...of( - 1 ) ];
	return [
		ball( [ 0, 0.004, - 0.005 ], [ 0.112, 0.1, 0.13 ] ), limb( [ [ 0, 0.008, 0.03, 0.042 ], [ 0, 0.004, 0.08, 0.034 ], [ 0, 0.004, 0.135, 0.03 ] ], { soft: 0.02 } ), ball( [ 0, 0.02, 0.152 ], [ 0.066, 0.036, 0.04 ], { soft: 0.01 } ),
		limb( [ [ 0, - 0.036, 0.0, 0.034 ], [ 0, - 0.066, 0.05, 0.026 ], [ 0, - 0.084, 0.108, 0.02 ], [ 0, - 0.08, 0.134, 0.012 ] ], { soft: 0.012 } ), limb( [ [ 0, - 0.04, 0.04, 0.012 ], [ 0, - 0.056, 0.1, 0.011 ], [ 0, - 0.054, 0.15, 0.005 ] ], { soft: 0.004 } ),
		...both( ( e ) => [
			// a heavy brow over a round eye, a nostril, a wrinkle along the lip
			limb( [ [ e * 0.014, 0.034, 0.078, 0.01 ], [ e * 0.036, 0.052, 0.05, 0.016 ], [ e * 0.06, 0.044, 0.012, 0.013 ], [ e * 0.064, 0.026, - 0.02, 0.008 ] ], { soft: 0.007 } ), ball( [ e * 0.041, 0.025, 0.052 ], [ 0.031, 0.031, 0.031 ], { soft: 0.0015 } ), ball( [ e * 0.046, 0.024, 0.068 ], [ 0.009, 0.009, 0.009 ], { less: true, soft: 0.001 } ), ball( [ e * 0.02, 0.026, 0.171 ], [ 0.017, 0.012, 0.016 ], { less: true, soft: 0.002 } ),
			limb( [ [ e * 0.03, - 0.012, 0.142, 0.006 ], [ e * 0.036, - 0.014, 0.1, 0.007 ], [ e * 0.048, - 0.02, 0.05, 0.008 ], [ e * 0.052, - 0.04, 0.022, 0.006 ] ], { soft: 0.004 } ),
			// its ears laid back along the neck
			limb( [ [ e * 0.046, 0.034, - 0.03, 0.014 ], [ e * 0.068, 0.05, - 0.062, 0.018 ], [ e * 0.082, 0.07, - 0.11, 0.005 ] ], { soft: 0.007 } ), ball( [ e * 0.082, 0.056, - 0.058 ], [ 0.02, 0.022, 0.056 ], { less: true, soft: 0.004 } ),
			...[ 0.07, 0.092, 0.114, 0.136 ].flatMap( ( z, k ): Placed[] => [ limb( [ [ e * ( 0.029 - 0.002 * k ), - 0.02, z, 0.0066 ], [ e * ( 0.028 - 0.002 * k ), - 0.038 - 0.003 * ( k % 2 ), z + 0.002, 0.0022 ] ], { soft: 0.002 } ), limb( [ [ e * 0.017, - 0.064 - 0.002 * k, z - 0.012, 0.0055 ], [ e * 0.018, - 0.044 - 0.003 * k, z - 0.011, 0.002 ] ], { soft: 0.002 } ) ] ),
			...[ 0, 1, 2 ].map( ( k ) => limb( [ [ e * ( 0.048 - 0.006 * k ), - 0.012 - 0.024 * k, - 0.012 - 0.004 * k, 0.013 ], [ e * ( 0.064 - 0.006 * k ), - 0.034 - 0.026 * k, - 0.036 - 0.006 * k, 0.0125 ], [ e * ( 0.062 - 0.004 * k ), - 0.066 - 0.024 * k, - 0.044 - 0.004 * k, 0.004 ] ], { soft: 0.005 } ) ),
		] ),
	];

} )();
/** A bat's wing drawn flat: it hangs from its shoulder at ( 0, 0 ), its fingers spread up along x and out along y. */
const wingOf = ( high: number ): Stroke[] => {

	const tips: Point[] = [ [ 0.44, 0.02 ], [ 0.4, 0.115 ], [ 0.27, 0.165 ], [ 0.12, 0.15 ], [ - 0.02, 0.08 ] ], between = tips.flatMap( ( p, k ): Point[] => { if ( k === tips.length - 1 ) return [ p, p ]; const n = tips[ k + 1 ]; return [ p, p, [ 0.44 * ( p[ 0 ] + n[ 0 ] ), 0.44 * ( p[ 1 ] + n[ 1 ] ) ] ]; } );
	return [ { line: [ [ 0, 0 ], [ 0, 0 ], ...between ], filled: true, high: 0.62 * high, over: 0.012, lift: 0.45, swell: 'flat' }, ...tips.map( ( [ x, y ] ): Stroke => ( { line: [ [ 0, 0 ], [ 0.52 * x + 0.012, 0.52 * y - 0.004 ], [ x, y ] ], wide: [ 0.0085, 0.0062, 0.0028 ], high } ) ) ];

};
const CORNER = ( () => {

	const side = 0.25, foot = 0.3, top = 1.78, arris = side / Math.SQRT2, limb = ( line: ReadonlyArray<readonly [ number, number, number, number ]>, more: Partial<Placed> = {} ): Placed => ( { form: { kind: 'limb', line }, ...more } );
	// each of its two faces: a trail of vine that climbs in a sunk field, a wing over it. `e`: which edge the dragon sits on
	const field: Stroke[] = [ { line: [ [ 0.35, - 0.092 ], [ 0.93, - 0.092 ], [ 0.96, 0 ], [ 0.93, 0.092 ], [ 0.35, 0.092 ] ].flatMap( ( [ x, y ] ): Point[] => [ [ x, y ], [ x, y ] ] ), straight: true, filled: true, high: 0.017, over: 0.008, cut: true, swell: 'flat' } ];
	const face = ( e: 1 | - 1 ): Stroke[] => [ ...field, ...laid( trail( 0.29, 0.078, { high: 0.02, wide: 0.0056 } ), { at: [ 0.49, 0 ] } ).map( lifted ), ...laid( trail( 0.29, 0.078, { high: 0.02, wide: 0.0056 } ), { at: [ 0.78, 0 ] } ).map( lifted ), ...laid( wingOf( 0.036 ), { at: [ 1.2, 0 ], size: 0.86 } ).map( ( s ): Stroke => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ x, e * ( y - 0.034 ) ] ) } ) ) ];
	function lifted( s: Stroke ): Stroke { return s.cut ? s : { ...s, high: s.high - 0.004 }; }
	const coil = Array.from( { length: 34 }, ( _, k ): readonly [ number, number, number, number ] => { const t = k / 33, a = 1.2 + 2.6 * 2 * Math.PI * t, r = 0.028 + 0.034 * t; return [ 0.4 + 0.58 * t ** 0.92, r * Math.sin( a ), arris + r * Math.cos( a ), 0.0055 + 0.026 * t ** 0.8 ]; } ), end = coil[ 33 ];
	const scales: Stroke[] = Array.from( { length: 12 }, ( _, j ) => j ).flatMap( ( j ) => Array.from( { length: 9 }, ( _, i ) => disc( 0.985 + 0.026 * j, ( i - 4 + 0.5 * ( j % 2 ) ) * 0.02, 0.0125, { high: 0.0036, over: 0.012, lift: 0.1, swell: 'flat' } ) ) );
	const form: Form = { kind: 'joined', of: [
		{ form: { kind: 'box', size: [ top - foot + 0.02, side, side ] }, at: [ ( top + foot ) / 2, 0, 0 ], turn: [ Math.PI / 4, 0, 0 ], carved: [ { on: 'front', of: laid( face( - 1 ), { at: [ - ( top + foot ) / 2, 0 ] } ) }, { on: 'top', of: laid( face( 1 ), { at: [ - ( top + foot ) / 2, 0 ] } ) } ] },
		// the foot: eight-sided, stepped in with a moulding
		{ form: { kind: 'turned', straight: true, line: [ [ 0, 0 ], [ 0, 0.2 ], [ 0.23, 0.2 ], [ 0.25, 0.185 ], [ 0.27, 0.185 ], [ 0.31, 0.15 ] ] } }, ...[ 0, 1, 2, 3 ].map( ( k ): Placed => ( { less: true, form: { kind: 'box', size: [ 0.6, 0.2, 0.6 ] }, at: [ 0.1, 0.275 * Math.cos( k * Math.PI / 2 ), 0.275 * Math.sin( k * Math.PI / 2 ) ], turn: [ k * Math.PI / 2, 0, 0 ] } ) ),
		// a shaft on the corner, its base and its cap
		limb( [ [ 0.3, 0, arris - 0.004, 0.026 ], [ 1.25, 0, arris - 0.004, 0.026 ] ] ), ...[ [ 0.325, 0.042 ], [ 0.352, 0.035 ] ].map( ( [ x, r ] ): Placed => ( { form: { kind: 'ball', size: [ 0.03, 2.1 * r, 2.1 * r ] }, at: [ x, 0, arris - 0.004 ] } ) ),
		// the bracket that carries the storey above, out over the street
		{ form: { kind: 'sawn', thick: 0.18, line: [ ...sharp( [ 1.24, 0 ] ), [ 1.24, 0.17 ], [ 1.24, 0.17 ], [ 1.34, 0.182 ], [ 1.46, 0.222 ], [ 1.57, 0.3 ], [ 1.635, 0.4 ], [ 1.655, 0.47 ], [ 1.655, 0.47 ], [ 1.69, 0.485 ], [ 1.69, 0.485 ], ...sharp( [ top, 0.485 ], [ top, 0 ] ) ] }, turn: [ Math.PI / 2, 0, 0 ], soft: 0.004, carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: bracketLeaf( on === 'back' ) } ) ) },
		// the dragon: its tail wound round the shaft, its body on it, its head out under the bracket
		limb( coil, { soft: 0.004 } ),
		{ ...limb( [ end, [ 1.0, 0.024, arris + 0.066, 0.046 ], [ 1.06, 0.014, arris + 0.076, 0.056 ], [ 1.13, - 0.004, arris + 0.078, 0.06 ], [ 1.2, - 0.012, arris + 0.076, 0.052 ], [ 1.27, - 0.008, arris + 0.082, 0.044 ], [ 1.33, 0, arris + 0.102, 0.043 ], [ 1.365, 0, arris + 0.13, 0.043 ] ], { soft: 0.006 } ), carved: [ { on: 'front', of: scales } ] },
		// (it has two legs, as such beasts have, and clutches the corner with both; its wings leave the shoulders)
		...[ 1, - 1 ].flatMap( ( e ): Placed[] => [
			{ form: { kind: 'ball', size: [ 0.15, 0.07, 0.11 ] }, at: [ 1.035, e * 0.054, arris + 0.05 ], turn: [ 0, 0, e * 0.35 ], soft: 0.012 }, limb( [ [ 1.0, e * 0.07, arris + 0.05, 0.026 ], [ 0.955, e * 0.088, arris + 0.03, 0.019 ], [ 0.915, e * 0.08, arris - 0.006, 0.0145 ], [ 0.9, e * 0.074, arris - 0.024, 0.014 ] ], { soft: 0.01 } ),
			...[ - 0.022, 0, 0.022 ].map( ( d ): Placed => limb( [ [ 0.912, e * ( 0.078 + 0.3 * d ), arris - 0.008, 0.0105 ], [ 0.876, e * ( 0.078 + d ), arris - 0.012 - 0.6 * ( 0.022 + d ), 0.0095 ], [ 0.85, e * ( 0.078 + 1.2 * d ), arris - 0.03 - 0.6 * ( 0.022 + d ), 0.0095 ], [ 0.828, e * ( 0.078 + 1.25 * d ), arris - 0.045 - 0.6 * ( 0.022 + d ), 0.004 ] ], { soft: 0.004 } ) ),
			limb( [ [ 1.16, e * 0.03, arris + 0.07, 0.03 ], [ 1.2, e * 0.075, arris + 0.02, 0.024 ], [ 1.2, e * 0.105, arris - 0.06, 0.016 ], [ 1.26, e * 0.14, arris - 0.115, 0.012 ] ], { soft: 0.012 } ),
		] ),
		{ form: { kind: 'joined', of: DRAGON_HEAD }, at: [ 1.4, 0, arris + 0.15 ], turn: [ 0.36, 0, - Math.PI / 2 ], soft: 0.01 },
	] };
	function bracketLeaf( back: boolean ): Stroke[] {

		const of: Stroke[] = [ { line: [ [ 1.27, 0.15 ], [ 1.38, 0.17 ], [ 1.5, 0.215 ], [ 1.6, 0.3 ], [ 1.655, 0.42 ] ], wide: 0.005, high: 0.006, cut: true, swell: 'crest' }, ...laid( vineLeaf( 0.09 ), { at: [ 1.5, 0.12 ], turn: 0.95, size: 0.19 } ), { line: [ [ 1.3, 0.11 ], [ 1.4, 0.08 ], [ 1.5, 0.12 ] ], wide: 0.006, high: 0.012 } ];
		return back ? of.map( ( s ): Stroke => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ - x, y ] ) } ) ) : of;

	}
	const beam = ( long: number ): Timber => ( { ...HEWN, form: { kind: 'run', long, line: [ ...sharp( [ - 0.09, 0.1 ], [ - 0.09, - 0.1 ], [ 0.045, - 0.1 ] ), [ 0.05, - 0.085 ], [ 0.066, - 0.078 ], [ 0.066, - 0.078 ], [ 0.078, - 0.07 ], [ 0.082, - 0.056 ], [ 0.074, - 0.042 ], [ 0.066, - 0.038 ], [ 0.066, - 0.038 ], ...sharp( [ 0.09, - 0.03 ], [ 0.09, 0.1 ] ) ] }, carved: [ { on: 'front', every: 0.2, of: [ { line: [ [ - 1, - 0.018 ], [ 1, - 0.018 ], [ 1, 0.088 ], [ - 1, 0.088 ] ], straight: true, filled: true, high: 0.014, over: 0.006, cut: true, swell: 'flat' }, ...laid( trail( 0.2, 0.05, { high: 0.012, wide: 0.0042 } ), { at: [ 0, 0.035 ] } ) ] } ], fine: [ 0.0022, 0.0014 ], bowed: 0, wound: 0, edge: [ 0.003, 0.008 ] } );
	return {
		post: { ...HEWN, form, stem: { ...HEWN.stem, radius: 0.95, year: 0.0015 }, heart: { up: [ - 0.02, 0.02 ], across: [ - 0.14, - 0.1 ] }, broad: { ...ADZED, deep: 0.0004 }, narrow: { ...ADZED, deep: 0.0004 }, bowed: 0, wound: 0, edge: [ 0.0022, 0.005 ], checks: { per: 7, long: [ 0.2, 0.9 ], wide: [ 0.001, 0.0055 ], deep: [ 0.2, 0.7 ] }, fine: [ 0.002, 0.0015 ] } as Timber,
		beam: beam( 0.78 ), diagonal: { ...HEWN, size: [ 0.8, 0.2, 0.18 ] } as Timber, pad: { ...FOOT, size: [ 0.5, 0.16, 0.5 ], edge: [ 0.004, 0.014 ] } as Block, high: top,
	};

} )();

// ---- a door

const DOOR = ( () => {

	const high = 1.95, thick = 0.03, breadths = [ 0.262, 0.2, 0.248, 0.21 ], wide = breadths.reduce( ( a, b ) => a + b, 0 ) + 0.002 * 3;
	const board = ( w: number, own: number ): Timber => {

		const at = ( k: number ) => { const v = Math.sin( ( k + 1 ) * 78.233 + own * 37.7 ) * 43758.5453; return v - Math.floor( v ); };
		// (the splash of the rain has eaten the soft wood at its foot, and a boot or two the edge)
		const eaten = Array.from( { length: 15 }, ( _, k ): Stroke => { const y = ( at( 3 * k ) - 0.5 ) * w, l = 0.03 + 0.17 * at( 3 * k + 1 ) ** 2; return { line: [ [ - high / 2 - 0.01, y ], [ - high / 2 + 0.5 * l, y + 0.002 ], [ - high / 2 + l, y + 0.004 * ( at( 3 * k + 2 ) - 0.5 ) ] ], wide: [ 0.0042, 0.0026, 0.0007 ], high: 0.0016 + 0.0034 * at( 3 * k + 2 ), cut: true, swell: 'crest' }; } );
		return { ...HEWN, form: { kind: 'run', long: high, straight: true, line: [ [ - w / 2, - thick / 2 ], [ w / 2, - thick / 2 ], [ w / 2, thick / 2 - 0.006 ], [ w / 2 - 0.007, thick / 2 ], [ - w / 2 + 0.007, thick / 2 ], [ - w / 2, thick / 2 - 0.006 ] ] }, carved: [ { on: 'top', of: eaten } ], stem: { ...GREAT_STEM, radius: 0.34, year: 0.0017, knots: { per: 1, radius: [ 0.006, 0.017 ], slope: [ 0.15, 0.5 ] } }, heart: { up: [ - 0.12, - 0.05 ], across: [ - 0.09, 0.09 ] }, broad: { ...ADZED, long: 0.08, wide: 0.07, deep: 0.0007 }, narrow: PLANED, bowed: 0.001, wound: 0.002, edge: [ 0.0014, 0.004 ], checks: { per: 5, long: [ 0.1, 0.9 ], wide: [ 0.0006, 0.0036 ], deep: [ 0.1, 0.5 ] }, fine: [ 0.0028, 0.0013 ] };

	};
	const jamb: Timber = { ...HEWN, form: { kind: 'run', long: 1.96, straight: true, line: [ [ - 0.08, - 0.06 ], [ 0.08, - 0.06 ], [ 0.08, 0.025 ], [ 0.045, 0.06 ], [ - 0.08, 0.06 ] ] }, bowed: 0.002, wound: 0.002, edge: [ 0.0025, 0.008 ] }, half = wide / 2 - 0.03, arch: Point[] = Array.from( { length: 13 }, ( _, k ): Point => { const t = k / 6 - 1; return [ half * t, - 0.14 + 0.115 * ( 1 - Math.abs( t ) ** 2.6 ) ]; } );
	return {
		high, thick, wide, breadths, boards: breadths.map( board ), jamb, ledge: { ...HEWN, size: [ wide - 0.05, 0.034, 0.13 ], stem: { ...GREAT_STEM, radius: 0.3 }, edge: [ 0.002, 0.007 ], bowed: 0.001, wound: 0.002 } as Timber,
		// a flat arch is cut out of the head's lower side, its edge splayed
		head: { ...HEWN, form: { kind: 'sawn', thick: 0.12, line: [ ...sharp( [ - wide / 2 - 0.13, - 0.14 ] ), arch[ 0 ], ...arch, arch[ 12 ], ...sharp( [ wide / 2 + 0.13, - 0.14 ], [ wide / 2 + 0.13, 0.12 ], [ - wide / 2 - 0.13, 0.12 ] ) ] }, carved: [ { on: 'front', of: [ { line: arch, wide: 0.034, high: 0.034, cut: true, swell: 'crest' } ] } ], narrow: { ...ADZED, deep: 0.0008 }, bowed: 0, wound: 0, edge: [ 0.0025, 0.008 ], fine: [ 0.0024, 0.0014 ] } as Timber,
		sill: { ...FOOT, size: [ wide + 0.3, 0.13, 0.4 ], edge: [ 0.005, 0.016 ] } as Block,
		// four blows make a nail's head a low pyramid
		nail: { ...nail, skin: BLACK, long: 0.05, thick: [ 0.007, 0.004 ], head: { wide: 0.024, high: 0.0085, blows: 4 }, fine: 0.0005 } as typeof nail,
		clench: { ...forged( { kind: 'limb', line: [ [ 0, - 0.006, 0, 0.0032 ], [ 0.002, 0.003, 0, 0.0032 ], [ 0.012, 0.0036, 0.001, 0.003 ], [ 0.034, 0.002, 0.003, 0.0014 ] ] } ), skin: BLACK },
		strap: { ...forged( { kind: 'joined', soft: 0.001, of: [ { form: { kind: 'sawn', straight: true, thick: 0.0055, line: [ [ - 0.36, - 0.026 ], [ 0.31, - 0.014 ], [ 0.31, 0.014 ], [ - 0.36, 0.026 ] ] } }, ...[ 1, - 1 ].map( ( e ): Placed => ( { form: { kind: 'limb', flat: 0.5, line: [ [ 0.3, 0, 0, 0.0065 ], [ 0.335, e * 0.012, 0, 0.0065 ], [ 0.36, e * 0.036, 0, 0.0062 ], [ 0.35, e * 0.058, 0, 0.0058 ], [ 0.328, e * 0.054, 0, 0.0052 ], [ 0.326, e * 0.04, 0, 0.005 ] ] }, soft: 0.004 } ) ), { form: { kind: 'limb', flat: 0.5, line: [ [ 0.31, 0, 0, 0.007 ], [ 0.36, 0, 0, 0.009 ], [ 0.385, 0, 0, 0.002 ] ] }, soft: 0.003 }, { form: { kind: 'limb', line: [ [ - 0.366, - 0.034, 0.004, 0.0115 ], [ - 0.366, 0.034, 0.004, 0.0115 ] ] } } ] } ), skin: BLACK },
		ring: { ...forged( { kind: 'joined', of: [ outward( [ [ - 0.001, 0.044 ], [ 0.003, 0.044 ], [ 0.005, 0.036 ], [ 0.007, 0.022 ], [ 0.016, 0.014 ], [ 0.02, 0 ] ] ), { form: hoop( 0.05, 0.0062 ), at: [ 0, - 0.044, 0.021 ], turn: [ 0.1, 0, 0 ] } ] } ), skin: BLACK },
	};

} )();

// ---- panels like folded linen

const FOLD = { wide: 0.252, high: 0.44, stile: 0.078, rail: 0.092 };
/** A cloth folded back on itself again and again, seen from its edge: each fold stands a step over the last, a roll along its sides, and shows its hem in a double curve at both ends. x runs up the panel. */
function linen( w: number, h: number ): Stroke[] {

	const out: Stroke[] = [], roll = 0.0082, folds: ReadonlyArray<readonly [ half: number, reach: number, bend: number, high: number ]> = [ [ 0.455, 0.432, - 0.017, 0.0045 ], [ 0.285, 0.45, 0.016, 0.0095 ], [ 0.112, 0.44, 0.021, 0.0145 ] ];
	folds.forEach( ( [ share, reach, bend, high ], k ) => {

		const b = share * w, l = reach * h, last = k === folds.length - 1, end = ( e: 1 | - 1 ): Point[] => [ - 1, - 0.8, - 0.55, - 0.28, 0, 0.28, 0.55, 0.8, 1 ].map( ( t ): Point => [ e * ( l + bend * Math.cos( Math.PI * t ) ), t * b ] ), up = end( 1 ), down = end( - 1 ).reverse();
		out.push( { line: [ up[ 0 ], ...up, up[ 8 ], down[ 0 ], ...down, down[ 8 ] ], filled: true, high, over: 0.003, swell: 'round', lift: 0.3 } );
		if ( last ) {

			// the innermost fold is one round with a quirk down its middle
			out.push( { line: [ [ - l - 0.004, 0 ], [ l + 0.004, 0 ] ], wide: 0.6 * b, high: 0.0045, on: true, swell: 'round' }, { line: [ [ - l - 0.004, 0 ], [ l + 0.004, 0 ] ], wide: 0.0022, high: 0.0035, cut: true, swell: 'crest' } );
			return;

		}
		const inner = folds[ k + 1 ][ 0 ] * w, hollow = ( b - 2 * roll + inner ) / 2;
		for ( const e of [ 1, - 1 ] as const ) {

			// the cloth turns over in a roll at its side, and sinks between that and the next fold
			out.push( { line: [ [ - l + bend + roll, e * ( b - roll ) ], [ l - bend - roll, e * ( b - roll ) ] ], wide: roll, high: 0.0042, on: true, swell: 'round' }, { line: [ [ - l + 0.012, e * hollow ], [ - l + 0.05, e * hollow ], [ l - 0.05, e * hollow ], [ l - 0.012, e * hollow ] ], wide: [ 0.15, 1, 1, 0.15 ].map( ( f ) => f * ( ( b - 2 * roll - inner ) / 2 + 0.002 ) ), high: 0.0036, cut: true, swell: 'round' } );
			// its hem, pricked in threes along the end
			const next = inner / b;
			for ( const s of [ 1, - 1 ] ) for ( const t of [ 0.25, 0.5, 0.75 ].map( ( f ) => next + f * ( 1 - next ) ) ) out.push( disc( e * ( l - 0.0085 + bend * Math.cos( Math.PI * t ) ), s * t * b, 0.0017, { high: 0.0026, cut: true } ) );

		}

	} );
	return out;

}
const PANELS = ( () => {

	const plain: Timber = { ...PIECE, checks: { per: 0.8, long: [ 0.05, 0.3 ], wide: [ 0.0004, 0.0014 ], deep: [ 0.1, 0.4 ] } };
	// (a moulding run along both edges of an upright: a small round, a hollow, the flat)
	const edgeOf = ( b: number, e: 1 | - 1 ): Point[] => { const p: Point[] = [ [ e * b, 0.0045 ], [ e * b, 0.0045 ], [ e * ( b - 0.0025 ), 0.0085 ], [ e * ( b - 0.0065 ), 0.0085 ], [ e * ( b - 0.0085 ), 0.0052 ], [ e * ( b - 0.0085 ), 0.0052 ], [ e * ( b - 0.0125 ), 0.0062 ], [ e * ( b - 0.0165 ), 0.0105 ], [ e * ( b - 0.0175 ), 0.015 ], [ e * ( b - 0.0175 ), 0.015 ] ]; return e > 0 ? p : p.reverse(); };
	const upright = ( long: number ): Timber => ( { ...plain, form: { kind: 'run', long, line: [ ...sharp( [ - FOLD.stile / 2, - 0.015 ], [ FOLD.stile / 2, - 0.015 ] ), ...edgeOf( FOLD.stile / 2, 1 ), ...edgeOf( FOLD.stile / 2, - 1 ) ] }, edge: [ 0.0007, 0.002 ], fine: [ 0.0026, 0.0009 ] } );
	return {
		panel: { ...plain, form: { kind: 'box', size: [ FOLD.high + 0.016, FOLD.wide + 0.016, 0.016 ] }, carved: [ { on: 'front', of: linen( FOLD.wide, FOLD.high ) } ], stem: { ...PIECE.stem, knots: { ...PIECE.stem.knots, per: 0 } }, heart: { up: [ 0.17, 0.2 ], across: [ - 0.015, 0.015 ] }, narrow: { ...PLANED, deep: 0.00003 }, bowed: 0, wound: 0, edge: [ 0.0006, 0.002 ], fine: [ 0.0016, 0.0009 ] } as Timber,
		upright: upright( 2 * FOLD.high + 3 * FOLD.rail ), muntin: upright( FOLD.high ),
		// a rail is plain, its upper edge splayed so that no dust lies on it, one line scratched along it
		across: { ...plain, form: { kind: 'run', long: 3 * FOLD.wide + 2 * FOLD.stile, line: sharp( [ - FOLD.rail / 2, - 0.015 ], [ FOLD.rail / 2, - 0.015 ], [ FOLD.rail / 2, 0.015 ], [ - FOLD.rail / 2 + 0.013, 0.015 ], [ - FOLD.rail / 2, 0.0045 ] ) }, carved: [ { on: 'top', of: [ { line: [ [ - 1, - FOLD.rail / 2 + 0.011 ], [ 1, - FOLD.rail / 2 + 0.011 ] ], wide: 0.0015, high: 0.0016, cut: true, swell: 'crest' } ] } ], edge: [ 0.0008, 0.002 ], fine: [ 0.0026, 0.0011 ] } as Timber,
		peg: { ...PEG, form: { kind: 'run', long: 0.03, straight: true, line: Array.from( { length: 8 }, ( _, k ): Point => [ 0.0046 * Math.cos( ( k + 0.5 ) * Math.PI / 4 ), 0.0046 * Math.sin( ( k + 0.5 ) * Math.PI / 4 ) ] ) }, edge: [ 0.0007, 0.001 ], fine: [ 0.001, 0.0006 ] } as Timber,
	};

} )();

// ---- a floor

const FLOOR = ( () => {

	// (laid head to foot by turns, for a tree is broader below)
	const boards = ( [ [ 0.25, 0.215 ], [ 0.27, 0.31 ], [ 0.236, 0.2 ], [ 0.3, 0.33 ], [ 0.23, 0.215 ] ] as const ).map( ( [ a, b ], own ): Timber => {

		const long = 1.62, at = ( k: number ) => { const v = Math.sin( ( k + 1 ) * 78.233 + own * 21.3 ) * 43758.5453; return v - Math.floor( v ); }, m = Math.max( a, b ) / 2;
		return { ...HEWN, form: { kind: 'sawn', straight: true, thick: 0.034, line: [ [ - long / 2, - a / 2 ], [ long / 2, - b / 2 ], [ long / 2, b / 2 ], [ - long / 2, a / 2 ] ] }, carved: [ { on: 'front', of: [
			// where feet go it is worn hollow; what was dragged over it has left lines
			{ line: [ [ - 1, 0 ], [ 1, 0 ] ], wide: 0.62 * m, high: 0.0024, cut: true, swell: 'round' }, ...Array.from( { length: 7 }, ( _, k ): Stroke => { const x = ( at( 5 * k ) - 0.5 ) * 1.4, y = ( at( 5 * k + 1 ) - 0.5 ) * 1.5 * m, l = 0.03 + 0.16 * at( 5 * k + 2 ), t = 2.4 * ( at( 5 * k + 3 ) - 0.5 ); return { line: [ [ x, y ], [ x + l * Math.cos( t ), y + l * Math.sin( t ) ] ], wide: [ 0.0012, 0.0004 ], high: 0.0005 + 0.0006 * at( 5 * k + 4 ), cut: true, swell: 'crest' }; } ),
		] } ], stem: { ...GREAT_STEM, radius: 0.3, year: 0.0021, strays: 0.02, knots: { per: 1.4, radius: [ 0.007, 0.022 ], slope: [ 0.15, 0.5 ] } }, heart: { up: [ - 0.05, 0.05 ], across: [ - 0.12, - 0.05 ] }, narrow: { ...ADZED, long: 0.07, wide: 0.06, deep: 0.0005 }, broad: PLANED, bowed: 0.0015, wound: 0.004, edge: [ 0.003, 0.006 ], checks: { per: 1.8, long: [ 0.1, 0.7 ], wide: [ 0.0006, 0.0034 ], deep: [ 0.1, 0.45 ] }, fine: [ 0.0028, 0.0014 ] };

	} );
	return { boards, breadths: [ 0.236, 0.293, 0.221, 0.318, 0.226 ], joist: { ...HEWN, size: [ 1.36, 0.15, 0.2 ], stem: { ...HEWN.stem, radius: 0.15 }, heart: { up: [ - 0.02, 0.02 ], across: [ - 0.02, 0.02 ] }, ends: SAWN } as Timber, nail: { ...nail, skin: BLACK, long: 0.03, head: { wide: 0.0145, high: 0.0024, blows: 4 }, fine: 0.0004 } as typeof nail };

} )();

// ---- a screen

const SCREEN = ( () => {

	const w = 0.235, post = 0.066, head = 0.45, bar = ( line: Point[], wide: number, high = 0, straight = true ): Stroke => ( { line, straight, wide, high, over: 0.008, swell: 'round' } );
	const lancet = ( x: number, y: number, a: number, rise: number, deep: number ): Stroke[] => [ bar( moved( pointed( a - 0.004, rise, 2, deep ), x, y ), 0.0062, 0.001 ), bar( moved( pointed( a, rise ), x, y ), 0.0068, 0.005 ) ];
	// (what lies deeper is drawn first, so that the greater bar runs on over the ends of the smaller)
	const tracery: Stroke[] = [
		// slim lights in the corners, a wheel over two small arches, a great arch round all that
		...[ 1, - 1 ].flatMap( ( e ): Stroke[] => [ ...lancet( e * 0.195, 0.34, 0.04, 0.074, 0.013 ), ...lancet( e * 0.1165, 0.365, 0.0385, 0.058, 0.012 ), bar( [ [ e * 0.155, 0.25 ], [ e * 0.155, head ] ], 0.0056, 0.005 ), bar( [ [ e * 0.078, 0.33 ], [ e * 0.078, head ] ], 0.0056, 0.005 ), bar( [ [ e * 0.112, 0.166 ], [ e * 0.106, 0.215 ], [ e * 0.12, 0.262 ], [ e * 0.15, 0.285 ] ], 0.0058, 0.004, false ), bar( [ [ e * 0.106, 0.215 ], [ e * 0.085, 0.27 ], [ e * 0.045, 0.31 ], [ 0, 0.345 ] ], 0.0054, 0.003, false ) ] ),
		bar( moved( foiled( 0.066, 4, 0.026, Math.PI / 4 ), 0, 0.232 ), 0.0062, 0.001 ), bar( moved( arc( 0, 0, 0.07, 0, 2 * Math.PI, 40 ), 0, 0.232 ), 0.0074, 0.005 ), ...lancet( - w / 2, 0.012, w / 2, 0.165, 0.028 ), ...lancet( w / 2, 0.012, w / 2, 0.165, 0.028 ),
		bar( [ [ 0, 0.02 ], [ 0, - 0.03 ] ], 0.0088, 0.005 ), bar( moved( pointed( w, 0.39 ), 0, 0.012 ), 0.0115, 0.009 ), bar( [ [ - w, 0 ], [ - w, head - 0.004 ], [ w, head - 0.004 ], [ w, 0 ] ], 0.012, 0.009 ),
	];
	const fine: Timber = { ...PIECE, stem: { ...PIECE.stem, knots: { ...PIECE.stem.knots, per: 0 } }, edge: [ 0.0016, 0.003 ], checks: { per: 1, long: [ 0.04, 0.2 ], wide: [ 0.0003, 0.0011 ], deep: [ 0.1, 0.4 ] }, bowed: 0, wound: 0 };
	/** An upright with a fillet in front, a hollow to either side of it and a roll behind that, the same at its back. */
	const section = ( b: number, d: number ): Point[] => { const one = ( e: 1 | - 1 ): Point[] => [ [ d, e * 0.0085 ], [ d, e * 0.0085 ], [ d - 0.006, e * 0.009 ], [ d - 0.006, e * 0.009 ], [ d - 0.014, e * ( 0.011 + 0.1 * b ) ], [ d - 0.022, e * ( 0.55 * b + 0.004 ) ], [ d - 0.025, e * ( 0.72 * b ) ], [ d - 0.025, e * ( 0.72 * b ) ], [ d - 0.025, e * 0.92 * b ], [ d - 0.031, e * b ], [ d - 0.04, e * 0.98 * b ], [ d - 0.04, e * 0.98 * b ] ], front = one( 1 ), other = one( - 1 ); return [ ...other.reverse(), ...front, ...front.map( ( [ z, y ] ): Point => [ - z, y ] ).reverse(), ...other.map( ( [ z, y ] ): Point => [ - z, y ] ).reverse() ]; };
	const mullion = ( long: number, b: number, d: number ): Timber => ( { ...fine, form: { kind: 'run', long, line: section( b, d ) }, edge: [ 0.0009, 0.002 ], fine: [ 0.0026, 0.001 ] } );
	const low = 0.42, rail = ( b: number, long: number ): Timber => ( { ...fine, form: { kind: 'run', long, line: [ ...sharp( [ - 0.05, - b / 2 ], [ 0.03, - b / 2 ] ), [ 0.034, - b / 2 + 0.012 ], [ 0.046, - b / 2 + 0.02 ], [ 0.046, - b / 2 + 0.02 ], [ 0.055, - b / 2 + 0.024 ], [ 0.058, - b / 2 + 0.034 ], [ 0.053, - b / 2 + 0.043 ], [ 0.046, - b / 2 + 0.046 ], [ 0.046, - b / 2 + 0.046 ], [ 0.05, - b / 2 + 0.05 ], [ 0.05, - b / 2 + 0.05 ], ...sharp( [ 0.03, b / 2 ], [ - 0.05, b / 2 ] ) ] }, edge: [ 0.0009, 0.002 ], fine: [ 0.0026, 0.0011 ] } );
	return {
		w, post, head, low, tracery: { ...fine, form: { kind: 'pierced', thick: 0.02, of: tracery }, fine: [ 0.0013, 0.001 ] } as Timber,
		mullion: mullion( 1.665, post / 2, 0.048 ), slim: mullion( 0.63, 0.0125, 0.026 ), rail: rail( 0.085, 2 * ( 2 * w + post ) + post ),
		// the closed part below: the same small arches cut into a board whose grain stands
		board: { ...fine, form: { kind: 'box', size: [ low, 2 * w + 0.012, 0.024 ] }, carved: [ { on: 'front', of: laid( [
			{ line: [ [ - w + 0.012, - low / 2 + 0.02 ], [ w - 0.012, - low / 2 + 0.02 ], [ w - 0.012, low / 2 - 0.015 ], [ - w + 0.012, low / 2 - 0.015 ] ], straight: true, filled: true, high: 0.008, over: 0.004, cut: true, swell: 'flat' }, ...[ - 1.5, - 0.5, 0.5, 1.5 ].flatMap( ( k ) => lancet( k * w / 2.13, 0.055, w / 4.26, 0.085, 0.013 ).map( ( s ): Stroke => ( { ...s, high: 0.0075 } ) ) ),
			...[ - 2, - 1, 0, 1, 2 ].map( ( k ): Stroke => ( { line: [ [ k * w / 2.13, - low / 2 + 0.02 ], [ k * w / 2.13, 0.06 ] ], wide: 0.0058, high: 0.0075 } ) ), ...[ - 1.5, - 0.5, 0.5, 1.5 ].flatMap( ( k ): Stroke[] => [ { line: moved( foiled( 0.022, 4, 0.008, Math.PI / 4 ), k * w / 2.13, 0.168 ), straight: true, wide: 0.0032, high: 0.006 } ] ),
		], { turn: - Math.PI / 2 } ) } ], fine: [ 0.0015, 0.001 ] } as Timber,
		// the beam along its head, a trail of vine between two beads
		beam: { ...fine, form: { kind: 'box', size: [ 2 * ( 2 * w + post ) + post + 0.05, 0.13, 0.12 ] }, carved: [ { on: 'front', every: 0.17, of: [ { line: [ [ - 1, - 0.04 ], [ 1, - 0.04 ], [ 1, 0.04 ], [ - 1, 0.04 ] ], straight: true, filled: true, high: 0.015, over: 0.004, cut: true, swell: 'flat' }, ...laid( trail( 0.17, 0.038, { high: 0.009, wide: 0.0032 } ), {} ), ...[ 1, - 1 ].flatMap( ( e ): Stroke[] => [ { line: [ [ - 1, e * 0.0445 ], [ 1, e * 0.0445 ] ], wide: 0.0045, high: 0.004 }, { line: [ [ - 1, e * 0.052 ], [ 1, e * 0.052 ] ], wide: 0.003, high: 0.004, cut: true } ] ) ] } ], fine: [ 0.0014, 0.0011 ] } as Timber,
	};

} )();

// ---- a painted ceiling

/** the colours of a ceiling by number: earths, verdigris, lamp black, chalk */
const DYES = { red: 0, ochre: 1, green: 2, black: 3, white: 4, pink: 5, blue: 6 } as const;
const PAINTS: Paint[] = ( [ [ 0.2, 0.06, 0.038 ], [ 0.34, 0.205, 0.075 ], [ 0.105, 0.14, 0.09 ], [ 0.03, 0.026, 0.023 ], [ 0.46, 0.39, 0.285 ], [ 0.33, 0.175, 0.115 ], [ 0.095, 0.115, 0.14 ] ] as Colour[] ).map( ( colour ) => ( { colour } ) );
const flat = { high: 0, filled: true } as const, fill = ( line: Point[], dye: Dye, straight = true ): Stroke => ( { line, straight, paint: [ [ dye, 1 ] ], ...flat } ), stripe = ( y: number, wide: number, dye: Dye ): Stroke => ( { line: [ [ - 2, y ], [ 2, y ] ], straight: true, wide, high: 0, paint: [ [ dye, 1 ] ] } );
/** A shield with a black rim, 1 high: what is on it by number. */
const shield = ( kind: number, a: Dye, b: Dye ): Stroke[] => {

	const rim: Point[] = [ [ - 0.42, 0.5 ], [ - 0.42, 0.5 ], [ 0, 0.5 ], [ 0.42, 0.5 ], [ 0.42, 0.5 ], [ 0.41, 0.1 ], [ 0.28, - 0.25 ], [ 0, - 0.55 ], [ 0, - 0.55 ], [ - 0.28, - 0.25 ], [ - 0.41, 0.1 ] ], on: Stroke[] = kind === 0 ? [ { line: [ [ - 0.32, - 0.17 ], [ 0, 0.16 ], [ 0.32, - 0.17 ] ], straight: true, wide: 0.085, high: 0, paint: [ [ b, 1 ] ] } ] : kind === 1 ? [ { line: [ [ - 0.33, 0.42 ], [ 0.26, - 0.2 ] ], straight: true, wide: 0.1, high: 0, paint: [ [ b, 1 ] ] } ] : [ { line: [ [ 0, 0.42 ], [ 0, - 0.43 ] ], straight: true, wide: 0.075, high: 0, paint: [ [ b, 1 ] ] }, { line: [ [ - 0.35, 0.13 ], [ 0.35, 0.13 ] ], straight: true, wide: 0.075, high: 0, paint: [ [ b, 1 ] ] } ];
	return [ { line: rim, paint: [ [ DYES.black, 0.045 ], [ a, 1 ] ], ...flat }, ...on, { line: rim.concat( [ rim[ 0 ] ] ), wide: 0.03, high: 0, paint: [ [ DYES.black, 1 ] ] } ];

};
/** A stem of the painters' scroll: it winds into a round in every half wave, leaves of three lobes on it, all drawn round in black. */
export function rinceau( long: number, tall: number, dyes: { stem: Dye; leaf: Dye; other: Dye; line: Dye } ): Stroke[] {

	const q = long / 4, r = 0.62 * tall, lobe = ( dye: Dye ): Stroke => ( { line: [ [ 0, 0 ], [ 0, 0 ], [ 0.14, 0.2 ], [ 0.1, 0.44 ], [ 0.36, 0.46 ], [ 0.5, 0.2 ], [ 0.5, 0.2 ], [ 0.72, 0.24 ], [ 1, 0 ], [ 1, 0 ], [ 0.72, - 0.24 ], [ 0.5, - 0.2 ], [ 0.5, - 0.2 ], [ 0.36, - 0.46 ], [ 0.1, - 0.44 ], [ 0.14, - 0.2 ] ], paint: [ [ dyes.line, 0.075 ], [ dye, 1 ] ], ...flat } ), drawn = ( line: Point[], wide: number ): Stroke[] => [ { line, wide: wide * 1.55, high: 0, paint: [ [ dyes.line, 1 ] ] }, { line, wide, high: 0, paint: [ [ dyes.stem, 1 ] ] } ];
	const stem: Point[] = Array.from( { length: 17 }, ( _, k ): Point => [ ( k / 16 - 0.5 ) * long, 0.78 * tall * Math.sin( ( k / 16 - 0.5 ) * 2 * Math.PI ) ] ), wind: Point[] = [ [ - 0.86 * q, 0.2 * tall ], [ - 0.55 * q, - 0.35 * tall ], ...arc( 0.02 * q, - 0.12 * tall, r, - 2.3, 1.7, 9 ), [ - 0.28 * q, 0.1 * tall ], [ - 0.16 * q, - 0.2 * tall ] ], w = 0.045 * tall;
	const half = [ ...drawn( wind, w ), ...laid( [ lobe( dyes.leaf ) ], { at: [ - 0.17 * q, - 0.1 * tall ], turn: - 0.15, size: 0.72 * tall } ), ...( [ [ 0.62, - 0.42, - 0.7, 0.34 ], [ 0.02, - 0.72, - 1.9, 0.26 ], [ - 0.62, 0.62, 2.0, 0.34 ], [ 0.62, 0.34, 0.5, 0.3 ] ] as const ).map( ( [ x, y, turn, size ], k ) => laid( [ lobe( k % 2 ? dyes.leaf : dyes.other ) ], { at: [ x * q, y * tall ], turn, size: size * tall } )[ 0 ] ) ];
	return [ ...drawn( stem, w ), ...laid( half, { at: [ q, 0 ] } ), ...laid( half, { at: [ - q, 0 ], turn: Math.PI } ) ];

}
/** What the painters' ground and colours have become in some hundred years of smoke: `gone` the share of the colours that is off. */
const faded = ( gone: number ): NonNullable<Carved[ 'layers' ]> => [
	{ thick: 0.00035, levels: 0.3, off: { share: 0.8 * gone, flake: 0.012, length: 0.2, ragged: 0.9, rubbed: 0.5 }, skin: { beds: [ [ 0.3, 0.235, 0.16 ], [ 0.25, 0.19, 0.125 ] ], band: 40, differ: 0.05, drift: [ 0.12, 0.14 ], mottle: [ [ 0.02, 0.08 ], [ 0.005, 0.08 ] ], grime: { colour: [ 0.08, 0.06, 0.04 ], most: 0.6, from: 0.12 }, edge: 0.06, top: 0, coats: [], roughness: [ 0.93, 0.3 ] } },
	{ thick: 0.00012, off: { share: gone, flake: 0.006, length: 0.14, ragged: 0.95, rubbed: 0.7 }, skin: { beds: [ [ 0.5, 0.5, 0.5 ] ], band: 40, differ: 0, drift: [ 0.16, 0.18 ], mottle: [ [ 0.03, 0.09 ], [ 0.006, 0.08 ] ], grime: { colour: [ 0.06, 0.045, 0.032 ], most: 0.55, from: 0.1 }, edge: 0.06, top: 0, coats: [ { colour: [ [ 0.2, 0.145, 0.095 ], [ 0.13, 0.092, 0.06 ] ], share: 0.5, cover: 0.55, length: 0.13, roughness: 0.92 }, { colour: [ [ 0.42, 0.35, 0.26 ], [ 0.36, 0.29, 0.21 ] ], share: 0.3, cover: 0.3, length: 0.05, roughness: 0.94 } ], roughness: [ 0.92, 0.3 ] } },
];
const PAINTED = ( () => {

	const bare: Omit<Carved, 'form'> = {
		surface: 'distemper', face: { grain: { length: 0.16, high: 0.0012, fall: 0.7, least: 0.003 } }, torn: { grain: { length: 0.02, high: 0.0008, fall: 0.6, least: 0.002 } }, marks: [ { kind: 'drawn', on: [ 'sides', 'top', 'under' ], apart: 0.0034, long: 0.4, high: 0.0004, grit: { per: 26, long: 0.34, deep: 0.0019 } } ], fresh: { colour: [ 0.2, 0.13, 0.078 ], share: 0.4 },
		skin: { beds: [ [ 0.165, 0.105, 0.062 ], [ 0.13, 0.082, 0.048 ], [ 0.2, 0.13, 0.078 ] ], band: 0.006, differ: 0.12, drift: [ 0.2, 0.16 ], mottle: [ [ 0.012, 0.08 ], [ 0.003, 0.08 ] ], grime: { colour: [ 0.03, 0.022, 0.016 ], most: 0.8, from: 0.12 }, edge: 0.14, top: 0, coats: [], roughness: [ 0.86, 0.3 ] },
		edge: 0.007, wears: 0.3, chips: { per: 3, deep: [ 0.001, 0.007 ], long: [ 4, 14 ] }, layers: faded( 0.24 ), fine: 0.0012,
	}, { red, ochre, green, black, white, pink, blue } = DYES;
	const long = 1.62, high = 0.25, deep = 0.24, h = high / 2, wave = 0.3;
	const front: Stroke[] = [ ...[ - 1, 0, 1 ].flatMap( ( k ) => laid( rinceau( wave, 0.076, { stem: white, leaf: white, other: ochre, line: black } ), { at: [ k * 0.54 + 0.12, 0 ] } ) ), ...[ - 1.5, - 0.5, 0.5, 1.5 ].flatMap( ( k, i ): Stroke[] => { const x = k * 0.54 + 0.12; return [ disc( x, 0, 0.088, { ...flat, paint: [ [ black, 0.004 ], [ white, 0.008 ], [ [ green, blue, green, blue ][ i ], 1 ] ] } ), ...laid( shield( i % 3, [ white, ochre, ochre, white ][ i ], [ red, black, red, red ][ i ] ), { at: [ x, 0.004 ], size: 0.118 } ) ]; } ), ...[ 1, - 1 ].flatMap( ( e ) => [ stripe( e * ( h - 0.009 ), 0.0095, ochre ), stripe( e * ( h - 0.0205 ), 0.0024, black ), stripe( e * ( h - 0.026 ), 0.003, white ) ] ) ];
	const under: Stroke[] = [ ...Array.from( { length: 15 }, ( _, k ) => ( k - 7 ) * 0.115 ).flatMap( ( x ): Stroke[] => [ { line: [ [ x - 0.05, - 0.085 ], [ x, 0 ], [ x - 0.05, 0.085 ] ], straight: true, wide: 0.0135, high: 0, paint: [ [ black, 0.0028 ], [ white, 1 ] ] }, { line: [ [ x + 0.008, - 0.085 ], [ x + 0.058, 0 ], [ x + 0.008, 0.085 ] ], straight: true, wide: 0.0135, high: 0, paint: [ [ black, 0.0028 ], [ red, 1 ] ] } ] ), ...[ 1, - 1 ].flatMap( ( e ) => [ fill( [ [ - 2, e * 0.085 ], [ 2, e * 0.085 ], [ 2, e * 0.13 ], [ - 2, e * 0.13 ] ], red ), stripe( e * 0.085, 0.003, black ) ] ) ];
	const J = { wide: 0.115, high: 0.13, long: 0.92 }, waves: Stroke[] = [ { line: Array.from( { length: 17 }, ( _, k ): Point => [ ( k / 16 - 0.5 ) * 0.16, 0.018 * Math.sin( ( k / 16 - 0.5 ) * 2 * Math.PI ) ] ), wide: 0.0032, high: 0, paint: [ [ black, 1 ] ] }, ...[ 1, - 1 ].map( ( e ) => disc( - e * 0.04, e * 0.006, 0.0125, { ...flat, paint: [ [ black, 0.0022 ], [ red, 1 ] ] } ) ) ], flowers: Stroke[] = laid( [ ...ringed( [ { line: [ [ 0.16, 0 ], [ 0.4, 0.26 ], [ 0.8, 0.28 ], [ 1, 0 ], [ 0.8, - 0.28 ], [ 0.4, - 0.26 ] ], paint: [ [ black, 0.06 ], [ white, 1 ] ], ...flat } ], 6 ), disc( 0, 0, 0.2, { ...flat, paint: [ [ black, 0.05 ], [ ochre, 1 ] ] } ) ], { size: 0.036 } );
	const joist = ( side: Dye, below: Dye ): Carved => ( { ...bare, form: { kind: 'box', size: [ J.long, J.high, J.wide ] }, layers: faded( 0.28 ), carved: [ ...( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, every: 0.16, paints: PAINTS, ground: side, of: [ ...waves, ...[ 1, - 1 ].flatMap( ( e ) => [ stripe( e * ( J.high / 2 - 0.012 ), 0.0125, e > 0 ? red : below ), stripe( e * ( J.high / 2 - 0.027 ), 0.0022, black ) ] ) ] } ) ), { on: 'under', every: 0.12, paints: PAINTS, ground: below, of: [ ...flowers, ...[ 1, - 1 ].map( ( e ) => stripe( e * 0.045, 0.0026, white ) ) ] } ] } );
	return {
		long, high, deep, joists: J, beam: { ...bare, form: { kind: 'box', size: [ long, high, deep ] }, carved: [ { on: 'front', paints: PAINTS, ground: red, of: front }, { on: 'under', paints: PAINTS, ground: ochre, of: under } ] } as Carved,
		joist: [ joist( ochre, red ), joist( pink, green ) ], board: { ...HEWN, size: [ long, 0.026, 0.22 ], stem: { ...GREAT_STEM, radius: 0.34 }, heart: { up: [ - 0.1, - 0.04 ], across: [ - 0.06, 0.06 ] }, broad: PLANED, narrow: PLANED, edge: [ 0.001, 0.004 ], bowed: 0.001 } as Timber,
	};

} )();

export const EUROPE_WOODS = { materials: MATERIALS, frame: FRAME, joint: JOINT, corner: CORNER, door: DOOR, fold: { ...FOLD, ...PANELS }, floor: FLOOR, screen: SCREEN, painted: PAINTED };

type Numbers = typeof EUROPE_WOODS;

/** A nail driven in at a place, its head toward `out`. */
const driven = ( s: Structure, n: typeof nail, at: Vec, out: Vec = Z ): void => { const [ x, y, z ] = out, a = 6.28 * s.rng(), side: Vec = [ Math.cos( a ), Math.sin( a ), 0.3 ]; s.place( s.kind( 'nail', [ n.long ], 9, ( mesh, own ) => growNail( mesh, n, own ) ), at, [ - x + jog( s, 0.05 ), - y + jog( s, 0.05 ), - z + jog( s, 0.05 ) ], side, { older: jog( s, 0.15 ) } ); };

export const EUROPE_WOOD_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	// two bays of a wall on its stones: sill, posts, rails, a brace, and what fills them
	timberframe: ( build, { frame: { beam, brace, brace_at, peg, panel, within, foot } }, seed ) => {

		const s = build.structure( { age: 0.74, damp: 0.08 }, seed ), deep = 0.15, y0 = 0.13, sill = y0 + 0.22, top = 1.52, middle: Vec = [ 0.93, 1.095, 0 ];
		const put = ( name: string, x: number, y: number, long: number, wide: number, upright: boolean, back = 0, older = 0 ) => s.place( timber( s, name, { ...beam, size: [ long, deep, wide ] }, 1000 ), [ x, y, - deep / 2 - back ], upright ? [ jog( s, 0.006 ), 1, 0 ] : [ 1, jog( s, 0.004 ), 0 ], Z, { older: older + jog( s, 0.08 ) } ), pin = ( x: number, y: number ) => s.place( timber( s, 'peg', peg, 7 ), [ x, y, - 0.0225 + 0.01 * s.rng() ], [ jog( s, 0.04 ), jog( s, 0.04 ), 1 ], [ Math.cos( 6 * s.rng() ), 1, 0 ], { older: jog( s, 0.12 ) } );
		for ( let k = 0; k < 5; k ++ ) s.place( block( s, 'foot stone', foot, 5 ), [ ( k - 2 ) * 0.43 + jog( s, 0.01 ), y0 / 2, - 0.085 + jog( s, 0.006 ) ], [ s.rng() < 0.5 ? 1 : - 1, 0, jog( s, 0.02 ) ], Y, { older: jog( s, 0.15 ) } );
		put( 'sill', 0, ( y0 + sill ) / 2, 1.86, sill - y0, false, - 0.004, 0.1 );
		put( 'top rail', 0, top + 0.1, 1.86, 0.2, false );
		const posts = [ [ - 0.72, 0.225 ], [ 0, 0.17 ], [ 0.72, 0.195 ] ] as const;
		for ( const [ x, w ] of posts ) {

			put( 'post', x, ( sill + top ) / 2, top - sill, w, true, 0.001 );
			for ( const y of [ sill - 0.045, top + 0.045 ] ) for ( const e of [ - 1, 1 ] ) pin( x + e * 0.24 * w + jog( s, 0.006 ), y + jog( s, 0.008 ) );

		}
		const from = 0.0855, to = 0.622;
		put( 'rail', ( from + to ) / 2, ( middle[ 0 ] + middle[ 1 ] ) / 2, to - from, middle[ 1 ] - middle[ 0 ], false, 0.003 );
		for ( const x of [ from - 0.04, to + 0.04 ] ) for ( const y of [ 0.97, 1.05 ] ) pin( x, y );
		s.place( timber( s, 'brace', brace, 1 ), [ brace_at.mid[ 0 ], brace_at.mid[ 1 ], - 0.064 ], brace_at.along, brace_at.up );
		for ( const [ x, y ] of [ [ - 0.655, 1.21 ], [ - 0.645, 1.13 ], [ - 0.27, 0.305 ], [ - 0.19, 0.31 ] ] ) pin( x, y );
		// (each panel dried away from its frame by a hair)
		for ( const [ x0, x1, y0, y1 ] of [ [ - 0.6075, - 0.085, sill, top ], [ from, to, sill, middle[ 0 ] ], [ from, to, middle[ 1 ], top ] ] ) {

			const w = x1 - x0 - 0.005, h = y1 - y0 - 0.005, x = ( x0 + x1 ) / 2, y = ( y0 + y1 ) / 2;
			s.place( block( s, 'within', { ...within, size: [ w + 0.02, h + 0.02, 0.05 ] }, 1 ), [ x, y, - 0.068 ], X, Y );
			s.place( s.kind( 'panel', [ w, h ], 1000, ( mesh, own ) => growCoat( mesh, panel, w, h, own, ( a, b ) => - 0.3 + 0.4 * Math.max( 0, b / h + Math.abs( a ) / w - 0.72 ) ) ), [ x, y, - 0.035 ], X, [ 0, 0, 1 ], { older: jog( s, 0.15 ) } );

		}

	},
	// behind, a tenon half out of its mortise with the pegs that draw it home; before it the two halves of a scarf
	oakjoint: ( build, { joint: { post, rail, scarf, peg, key, block: trestle } }, seed ) => {

		const s = build.structure( { age: 0.27, damp: 0 }, seed ), x0 = - 0.42, z = - 0.16, face = x0 + 0.085, out = 0.085;
		s.place( timber( s, 'post', post, 1 ), [ x0, 0, z ], Y, X );
		s.place( timber( s, 'rail', rail, 1 ), [ face + out, 0.42, z ], X, Y );
		s.place( timber( s, 'trestle', trestle, 1 ), [ face + out + 0.37, 0.166, z ], Y, Z, { older: 0.3 } );
		// (one peg is started in the post, the other lies ready on the rail)
		s.place( timber( s, 'peg', peg, 4 ), [ x0 + 0.04, 0.452, z + 0.075 ], [ 0.015, - 0.02, - 1 ], Y );
		s.place( timber( s, 'peg', peg, 4 ), [ face + out + 0.27, 0.42 + 0.0875 + 0.0115, z + 0.01 ], [ 0.9, 0, 0.42 ], Y );
		s.place( timber( s, 'scarf', scarf, 1 ), [ - 0.06, 0.075, 0.23 ], X, Y );
		s.place( timber( s, 'other half', scarf, 2 ), [ 0.03, 0.075, 0.23 ], [ - 1, 0, 0 ], [ 0, - 1, 0 ] );
		s.place( timber( s, 'key', key, 3 ), [ - 0.16, 0.0155, 0.42 ], [ 0.93, 0, 0.3 ], Y );
		s.place( timber( s, 'key', key, 3 ), [ 0.08, 0.0155, 0.44 ], [ - 0.95, 0, 0.12 ], Y );
		s.place( timber( s, 'peg', peg, 4 ), [ 0.38, 0.0125, 0.42 ], [ 0.86, 0, - 0.4 ], Y );

	},
	// the corner of a house whose upper storey stands out over the street
	carvedpost: ( build, { corner: { post, beam, diagonal, pad, high } }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.06 }, seed ), foot = 0.14, r = Math.SQRT1_2, top = foot + high + 0.1, tip = 0.46;
		s.place( block( s, 'pad', pad, 1 ), [ 0, foot - 0.08, 0 ], [ 1, 0, 1 ], Y );
		s.place( timber( s, 'post', post, 1 ), [ 0, foot, 0 ], Y, [ - 1, 0, 0 ] );
		// (a beam over the bracket carries the corner of the floor)
		s.place( timber( s, 'diagonal', diagonal, 1 ), [ 0, top - 0.002, tip - 0.5 ], Z, Y );
		// (their outer faces meet over the bracket's end: one runs through, the other butts on it)
		s.place( timber( s, 'beam', beam, 2 ), [ - 0.3 * r, top, tip + 0.05 - 0.48 * r ], [ r, 0, r ], Y );
		s.place( timber( s, 'beam', beam, 2 ), [ 0.48 * r, top + 0.001, tip + 0.05 - 0.66 * r ], [ r, 0, - r ], Y );

	},
	oakdoor: ( build, { door: n }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.06 }, seed ), foot = 0.07, y = foot + 0.012 + n.high / 2, back = - 0.114, face = back + n.thick / 2;
		s.place( block( s, 'sill', n.sill, 1 ), [ 0, foot - 0.065, - 0.06 ], X, Y );
		for ( const e of [ 1, - 1 ] ) s.place( timber( s, 'jamb', n.jamb, 2 ), [ e * ( n.wide / 2 + 0.05 ), foot + 0.98, - 0.036 ], [ 0, - e, 0 ], Z );
		s.place( timber( s, 'head', n.head, 1 ), [ 0, foot + 1.96 - 0.01, - 0.036 ], X, Y );
		let x = - n.wide / 2;
		const middles = n.boards.map( ( board, k ) => {

			const w = n.breadths[ k ], at = x + w / 2;
			s.place( timber( s, `board ${ k }`, board, 1 ), [ at, y + jog( s, 0.003 ), back + jog( s, 0.0012 ) ], Y, Z, { older: jog( s, 0.12 ) } );
			x += w + 0.002;
			return at;

		} ), rows = [ - 0.77, - 0.34, 0.12, 0.55 ];
		// (a ledge behind every row of nails, and each nail's point beaten flat on it)
		for ( const row of rows ) {

			s.place( timber( s, 'ledge', n.ledge, 4 ), [ 0, y + row, back - n.thick / 2 - 0.017 ], X, [ 0, 0, - 1 ] );
			n.breadths.forEach( ( w, k ) => { for ( const e of [ - 1, 1 ] ) for ( const f of [ - 1, 1 ] ) {

				const at: Vec = [ middles[ k ] + e * ( 0.5 * w - 0.043 ) + jog( s, 0.006 ), y + row + f * 0.032 + jog( s, 0.005 ), face + 0.0004 ];
				driven( s, n.nail, at );
				s.place( carved( s, 'clench', n.clench, 4 ), [ at[ 0 ], at[ 1 ], back - n.thick / 2 - 0.0345 ], [ jog( s, 0.5 ), f * - 1, 0 ], [ 0, 0, - 1 ] );

			} } );

		}
		for ( const row of [ - 0.56, 0.35 ] ) {

			s.place( carved( s, 'strap', n.strap, 2 ), [ - n.wide / 2 + 0.385, y + row, face + 0.0032 ], [ 1, jog( s, 0.006 ), 0 ], Y );
			for ( const d of [ 0.07, 0.2, 0.34, 0.48, 0.62 ] ) driven( s, n.nail, [ - n.wide / 2 + d, y + row + jog( s, 0.002 ), face + 0.0062 ] );

		}
		s.place( carved( s, 'ring', n.ring, 1 ), [ middles[ 3 ] + 0.02, y - 0.1, face + 0.001 ], X, Y );

	},
	linenfold: ( build, { fold: n }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0 }, seed ), foot = 0.004, cell = n.wide + n.stile, high = 2 * n.high + 3 * n.rail, down: Vec = [ - 1, 0, 0 ], sides = ( 3 * n.wide + 3 * n.stile ) / 2;
		for ( const e of [ 1, - 1 ] ) s.place( timber( s, 'stile', n.upright, 3 ), [ e * sides, foot + high / 2, 0 ], Y, Z, { older: jog( s, 0.05 ) } );
		for ( let j = 0; j < 3; j ++ ) {

			const y = foot + n.rail / 2 + j * ( n.high + n.rail );
			s.place( timber( s, 'rail', n.across, 3 ), [ 0, y, - 0.0003 ], X, Z, { older: jog( s, 0.05 ) } );
			for ( const e of [ 1, - 1 ] ) for ( const f of [ 1, - 1 ] ) s.place( timber( s, 'peg', n.peg, 5 ), [ e * ( sides - 0.008 ) + jog( s, 0.002 ), y + f * 0.022, 0.0008 ], Z, [ s.rng(), 1, 0 ], { older: - 0.1 } );

		}
		for ( let j = 0; j < 2; j ++ ) {

			const y = foot + n.rail + n.high / 2 + j * ( n.high + n.rail );
			for ( let i = 0; i < 3; i ++ ) s.place( timber( s, 'panel', n.panel, 6 ), [ ( i - 1 ) * cell, y + jog( s, 0.0015 ), - 0.0065 ], Y, down, { older: jog( s, 0.07 ) } );
			for ( const e of [ 0.5, - 0.5 ] ) s.place( timber( s, 'muntin', n.muntin, 4 ), [ e * cell, y, 0 ], Y, Z, { older: jog( s, 0.06 ) } );

		}

	},
	// its near edge open, so that the joists show
	oakfloor: ( build, { floor: { boards, breadths, joist, nail: pin } }, seed ) => {

		const s = build.structure( { age: 0.22, damp: 0 }, seed ), y = 0.15, at = [ - 0.62, - 0.21, 0.2, 0.6 ], front = 0.62;
		at.forEach( ( x ) => s.place( timber( s, 'joist', joist, 4 ), [ x + jog( s, 0.01 ), y / 2, front - 0.02 - 0.68 + jog( s, 0.006 ) ], [ jog( s, 0.01 ), 0, 1 ], Y, { older: jog( s, 0.12 ) } ) );
		let z = front;
		boards.forEach( ( board, k ) => {

			const w = breadths[ k ], mid = z - w / 2;
			s.place( timber( s, `board ${ k }`, board, 1 ), [ jog( s, 0.012 ), y + 0.017 + jog( s, 0.0012 ), mid ], [ 1, 0, jog( s, 0.002 ) ], [ 0, 0, - 1 ], { older: jog( s, 0.12 ) } );
			for ( const x of at ) for ( const e of w > 0.28 ? [ - 1, 0, 1 ] : [ - 1, 1 ] ) driven( s, pin, [ x + jog( s, 0.03 ), y + 0.0335 - ( e ? 0 : 0.0018 ), mid + e * ( 0.5 * w - 0.045 ) + jog( s, 0.008 ) ], Y );
			z -= w + 0.0045;

		} );

	},
	woodscreen: ( build, { screen: n }, seed ) => {

		const s = build.structure( { age: 0.34, damp: 0 }, seed ), cell = 2 * n.w + n.post, foot = 0.09, rail = foot + n.low + 0.0425, sill = rail + 0.0425, spring = 1.66 - n.head, y = 0.004;
		for ( const k of [ - 1, 0, 1 ] ) s.place( timber( s, 'mullion', n.mullion, 3 ), [ k * cell, y + 0.8325, 0 ], Y, [ - 1, 0, 0 ], { older: jog( s, 0.05 ) } );
		s.place( timber( s, 'low rail', n.rail, 2 ), [ 0, y + foot - 0.0425, 0 ], X, Y );
		s.place( timber( s, 'rail', n.rail, 2 ), [ 0, y + rail, 0.002 ], X, Y );
		for ( const e of [ - 0.5, 0.5 ] ) {

			s.place( timber( s, 'board', n.board, 2 ), [ e * cell, y + foot + n.low / 2, - 0.012 ], Y, [ - 1, 0, 0 ] );
			s.place( timber( s, 'tracery', n.tracery, 2 ), [ e * cell, y + spring - 0.004, 0 ], X, Y );
			s.place( timber( s, 'slim mullion', n.slim, 2 ), [ e * cell, y + ( sill + spring ) / 2 - 0.018, 0 ], Y, [ - 1, 0, 0 ] );

		}
		s.place( timber( s, 'beam', n.beam, 1 ), [ 0, y + 1.62 + 0.065 + 0.034, 0 ], X, Y );

	},
	// seen from the floor of the hall
	paintedbeam: ( build, { painted: n }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0 }, seed ), y = 1.2, { joists: J } = n;
		s.place( carved( s, 'beam', n.beam, 1 ), [ 0, y, 0 ], X, Y );
		for ( let k = 0; k < 6; k ++ ) for ( const e of [ - 1, 1 ] ) s.place( carved( s, `joist ${ k % 2 }`, n.joist[ k % 2 ], 3 ), [ ( k - 2.5 ) * 0.285 + jog( s, 0.006 ), y + n.high / 2 + J.high / 2 - 0.02 + jog( s, 0.002 ), e * ( J.long / 2 + 0.02 ) ], Z, Y, { older: jog( s, 0.08 ) } );
		for ( let k = 0; k < 8; k ++ ) s.place( timber( s, 'board', n.board, 6 ), [ 0, y + n.high / 2 + J.high - 0.008 + jog( s, 0.001 ), ( k - 3.5 ) * 0.2185 ], X, Y, { older: jog( s, 0.1 ) } );

	},
};
