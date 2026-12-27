// The mason's parts: white marble carved for a terrace, what a column stands on, slabs and steps worn by
// feet, a pair of drum stones at a door, a rock out of a lake for a garden, pebbles laid in patterns.
//
// Sizes are those of the Qing and Song rules: a post two elevenths of its height square, its head four; a
// moulded plinth of 51 parts, 10, 8, 7, 10, 7 and 9 of them to its courses; a base twice its column's
// breadth.
import type { MasonryBlock as Block, Carved, Carving, Colour, Form, PartMaterial, Placed, Point, DrawnStroke as Stroke, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { cloud, disc, laid, lobedPetal, peony, peonyLeaf, petal, ring, scroll, vine } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, bedded, block, carved, jog, lying, spot, way } from '../Laying.ts';
import { LION, crouching, sized, spout } from './Beasts.ts';
import { ENDS } from './Patterns.ts';

const { dressed, slab, mortar, greyTile } = COMMON;
const stone = COMMON.materials.stone as Extract<PartMaterial, { kind: 'mineral' }>;

const MATERIALS: Record<string, PartMaterial> = {
	stone, clay: COMMON.materials.clay, lime: COMMON.materials.lime, earth: COMMON.materials.earth,
	// marble, dull and a little like sugar where the rain has been at it
	marble: { ...stone, shine: 0.45, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00012, fall: 0.75 }, grains: [ { size: 0.0008, high: 0.00007, differ: 0.07, share: 0.9 }, { size: 0.0021, high: 0.00006, differ: 0.045, share: 0.3 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0011 ], deep: 0.7, share: 0.16 } ], shade: 0.16, stain: 0.08 }, weathering: { grime: { colour: [ 0.17, 0.155, 0.125 ], open: 0.12, low: 0.7 }, lichen: { colours: [ [ 0.3, 0.32, 0.25 ], [ 0.42, 0.4, 0.3 ] ], share: 0.12 }, soaked: [ 0.62, 0.6, 0.57 ], slick: 0.3, moss: 0.6 } },
	// black and white and rust grains side by side
	granite: { ...stone, shine: 0.45, grain: { ...stone.grain, side: 0.16, rough: { length: 0.008, high: 0.0004, fall: 0.8 }, grains: [ { size: 0.0024, high: 0.0003, differ: 0.62, share: 0.85 }, { size: 0.0042, high: 0.0003, differ: 0.4, share: 0.4 }, { size: 0.0012, high: 0.00015, differ: 0.5, share: 0.5 } ], pits: [ { every: 0.007, radius: [ 0.0003, 0.0015 ], deep: 0.7, share: 0.25 } ] } },
	// a dense blue-grey limestone, rubbed on the heights by hands and sleeves
	bluestone: { ...stone, shine: 0.5, weathering: { ...stone.weathering, lichen: { ...stone.weathering.lichen, share: 0.22 * stone.weathering.lichen.share } }, grain: { ...stone.grain, rough: { length: 0.006, high: 0.00014, fall: 0.7 }, grains: [ { size: 0.0008, high: 0.00008, differ: 0.12, share: 0.7 } ], pits: [ { every: 0.009, radius: [ 0.0002, 0.0009 ], deep: 0.7, share: 0.2 } ], shade: 0.3, stain: 0.12 }, finish: { shine: 0.3, grain: 0.5 } },
};

type Marks = Block[ 'marks' ];
/** fine rows of the axe, or of the chisel, all one way */
const STROKED = ( apart: number, deep: number, on: Marks[ number ][ 'on' ] = [ 'top', 'under', 'sides', 'ends' ], way = 1.5 ): Marks => [ { kind: 'strokes', on, way, apart, long: 0.07, deep, sure: 0.55, share: 0.7 } ];

const WHITE: Carved[ 'skin' ] = {
	beds: [ [ 0.59, 0.55, 0.455 ], [ 0.53, 0.495, 0.415 ], [ 0.63, 0.595, 0.505 ], [ 0.465, 0.44, 0.38 ] ], band: 0.22, differ: 0.07, drift: [ 0.2, 0.1 ], mottle: [ [ 0.04, 0.06 ], [ 0.012, 0.05 ] ], iron: { colour: [ 0.55, 0.42, 0.26 ], share: 0.18, length: 0.16 },
	grime: { colour: [ 0.2, 0.185, 0.15 ], most: 0.72, from: 0.1 }, edge: 0.1, top: 0.05,
	// (soot and algae lie where the rain does not wash, and run down from every ledge)
	coats: [
		{ colour: [ [ 0.17, 0.165, 0.15 ], [ 0.09, 0.088, 0.082 ] ], share: 0.32, cover: 0.62, length: 0.11, streak: 0.35, sharp: 1.6, gather: [ 0.45, 0.8 ], hollow: 0.5, roughness: 0.93 },
		{ colour: [ [ 0.42, 0.37, 0.28 ], [ 0.34, 0.29, 0.21 ] ], share: 0.3, cover: 0.42, length: 0.09, hollow: 0.5, roughness: 0.92 },
	],
	roughness: [ 0.8, 0.35 ],
};
const MARBLE = {
	surface: 'marble', edge: 0.0028, warped: { length: 0.16, high: 0.0012 }, wears: 0.09, chips: { per: 2.2, deep: [ 0.0008, 0.011 ], long: [ 3, 8 ] }, cracks: { size: 0.4, wide: 0.0008, deep: 0.003, share: 0.1 }, fine: 0.0016,
	face: { grain: { length: 0.03, high: 0.0007, fall: 0.7, least: 0.002 }, pits: [ { every: 0.02, radius: [ 0.0008, 0.0035 ], deep: 0.6, share: 0.2, crowd: 0.1 } ] }, torn: { grain: { length: 0.01, high: 0.0008, fall: 0.6, least: 0.002 } }, marks: [], skin: WHITE, fresh: { colour: [ 0.64, 0.62, 0.565 ], share: 0.6 },
} as const satisfies Omit<Carved, 'form'>;

/** A field sunk into a face, its corners drawn in: what the masons call a pool. */
function pool( wide: number, high: number, deep: number, bite = 0.028 ): Stroke[] {

	const x = wide / 2, y = high / 2, corner = ( a: 1 | - 1, b: 1 | - 1 ): Point[] => { const c: Point[] = [ [ x, y - bite ], [ x, y - bite ], [ x - 0.45 * bite, y - 0.9 * bite ], [ x - 0.9 * bite, y - 0.45 * bite ], [ x - bite, y ], [ x - bite, y ] ]; return ( a * b > 0 ? c : [ ...c ].reverse() ).map( ( [ u, v ] ): Point => [ a * u, b * v ] ); };
	const line = [ ...corner( 1, 1 ), ...corner( - 1, 1 ), ...corner( - 1, - 1 ), ...corner( 1, - 1 ) ];
	return [ { line, filled: true, high: deep, over: 0.6 * deep, cut: true, swell: 'flat' } ];

}

const box = ( size: Vec, at: Vec, carving?: Carving[] ): Placed => ( { form: { kind: 'box', size }, at, carved: carving } );
/** A post of a terrace, standing along x: a square shaft with a pool on each side, a lotus, and a drum of clouds with a dragon in them. */
const HEAD = 0.098;
const POST: Carved = {
	...MARBLE, form: { kind: 'joined', soft: 0.002, of: [
		box( [ 0.83, 0.2, 0.2 ], [ 0.415, 0, 0 ], ( [ 'front', 'back', 'top', 'under' ] as const ).map( ( on ) => ( { on, of: laid( [ ...pool( 0.13, 0.62, 0.007, 0.022 ), ...pool( 0.1, 0.585, - 0.0035, 0.018 ) ], { turn: Math.PI / 2, at: [ 0.03, 0 ] } ) } ) ) ),
		{ form: { kind: 'turned', line: [ [ 0.82, 0.09 ], [ 0.82, 0.09 ], [ 0.84, 0.098 ], [ 0.856, 0.09 ], [ 0.862, 0.078 ], [ 0.872, 0.078 ], [ 0.885, 0.092 ], [ 0.905, 0.1 ], [ 0.925, 0.098 ], [ 0.93, 0.09 ], [ 0.93, 0.09 ], [ 0.94, HEAD - 0.004 ], [ 0.95, HEAD ], [ 1.0, HEAD ], [ 1.1, HEAD ], [ 1.2, HEAD ], [ 1.222, HEAD - 0.006 ], [ 1.24, HEAD - 0.03 ], [ 1.246, 0.045 ], [ 1.25, 0 ] ] }, carved: [
			{ on: 'round', times: 12, of: laid( lobedPetal( 0, 1, 0.5, 0.17 ), { at: [ 0, 0.878 ], size: 0.05 } ) },
			// (two dragons back to back, each in a round, clouds above and below and between them)
			{ on: 'round', times: 2, of: [ ...[ [ 0.128, 0.97, 0.07, 1 ], [ - 0.128, 0.985, 0.066, - 1 ], [ 0.14, 1.05, 0.075, - 1 ], [ - 0.135, 1.075, 0.078, 1 ], [ 0.118, 1.13, 0.07, 1 ], [ - 0.12, 1.16, 0.07, - 1 ], [ 0.13, 1.2, 0.072, - 1 ], [ 0.0, 0.962, 0.075, 1 ], [ - 0.03, 1.2, 0.07, 1 ], [ 0.06, 1.205, 0.06, - 1 ], [ - 0.07, 0.968, 0.06, - 1 ] ].flatMap( ( [ x, y, size, f ] ) => laid( cloud( 0.17, 0.045, 0.35 ), { at: [ x, y ], size, flip: f < 0 } ) ), ...laid( ENDS.coiled.slice( 8 * 5 ), { at: [ 0, 1.08 ], size: 0.125 } ) ] },
		] },
	] },
};

/** What is put over the head of a post that goes on past everything it holds, along x from where it sits: the drum of a rail's post, as great as that one needs; and the board of cloud that goes through it under that, one side of it, along x from the post's middle outward. */
const HOOD: Carved = { ...MARBLE, form: { kind: 'joined', soft: 0.004, of: [ { ...( POST.form as Extract<Carved[ 'form' ], { kind: 'joined' }> ).of[ 1 ], at: [ - 0.82, 0, 0 ] } ] } };
const CLOUD_BOARD: Carved = {
	...MARBLE, fine: 0.003, form: { kind: 'sawn', thick: 0.15, line: [ [ 0, - 0.13 ], [ 0, - 0.13 ], [ 0.2, - 0.15 ], [ 0.34, - 0.09 ], [ 0.46, - 0.13 ], [ 0.6, - 0.1 ], [ 0.67, - 0.02 ], [ 0.82, - 0.03 ], [ 0.95, 0.05 ], [ 0.97, 0.15 ], [ 0.88, 0.2 ], [ 0.78, 0.16 ], [ 0.7, 0.22 ], [ 0.58, 0.23 ], [ 0.5, 0.17 ], [ 0.4, 0.21 ], [ 0.28, 0.18 ], [ 0.2, 0.12 ], [ 0, 0.13 ], [ 0, 0.13 ] ] },
	// (what is carved on the back is written as one sees it from there)
	carved: ( [ [ 'front', 1 ], [ 'back', - 1 ] ] as const ).map( ( [ on, e ] ) => ( { on, of: ( [ [ 0.86, 0.09, 0.2, 1 ], [ 0.6, 0.08, 0.26, - 1 ], [ 0.52, - 0.05, 0.22, 1 ], [ 0.33, 0.06, 0.28, 1 ], [ 0.18, - 0.03, 0.24, - 1 ] ] as const ).flatMap( ( [ x, y, size, f ] ) => laid( cloud( 0.17, 0.05, 0.35 ), { at: [ e * x, y ], size, flip: e * f < 0 } ) ) } ) ),
};

/** What stands between two posts: a rail on small vases with clouds under it, and a slab with two pools. */
const PANEL = { long: 1.1, high: 0.56, thick: 0.13 };
const vase = ( x: number ): Placed[] => [
	{ form: { kind: 'turned', line: [ [ 0, 0.034 ], [ 0, 0.034 ], [ 0.008, 0.042 ], [ 0.02, 0.05 ], [ 0.045, 0.053 ], [ 0.068, 0.043 ], [ 0.08, 0.031 ], [ 0.092, 0.036 ], [ 0.1, 0.036 ], [ 0.1, 0.036 ] ] }, at: [ x, 0.315, 0 ], turn: [ 0, 0, Math.PI / 2 ] },
	{ form: { kind: 'sawn', thick: 0.075, line: [ [ - 0.03, 0 ], [ - 0.05, 0.012 ], [ - 0.085, 0.01 ], [ - 0.105, 0.028 ], [ - 0.098, 0.048 ], [ - 0.12, 0.06 ], [ - 0.13, 0.08 ], [ - 0.13, 0.09 ], [ - 0.13, 0.09 ], [ 0.13, 0.09 ], [ 0.13, 0.09 ], [ 0.13, 0.08 ], [ 0.12, 0.06 ], [ 0.098, 0.048 ], [ 0.105, 0.028 ], [ 0.085, 0.01 ], [ 0.05, 0.012 ], [ 0.03, 0 ] ] }, at: [ x, 0.405, 0 ], carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: [ ...[ 1, - 1 ].flatMap( ( e ): Stroke[] => [ { line: scroll( e * 0.072, 0.044, 0.027, 0.007, e > 0 ? - 2.4 : - 0.74, e * 1.3 ), wide: 0.0045, high: 0.006 }, { line: [ [ e * 0.012, 0.012 ], [ e * 0.03, 0.03 ], [ e * 0.05, 0.03 ] ], wide: [ 0.004, 0.004, 0.003 ], high: 0.006 } ] ), ...laid( cloud( 0.2, 0.05, 0 ), { at: [ 0, 0.055 ], size: 0.06 } ) ] } ) ) },
];
const panelStone = ( long: number ): Carved => ( {
	...MARBLE, form: { kind: 'joined', soft: 0.003, of: [
		{ form: { kind: 'run', long, straight: true, line: [ [ - 0.028, 0.485 ], [ 0.028, 0.485 ], [ 0.05, 0.503 ], [ 0.05, 0.543 ], [ 0.03, 0.56 ], [ - 0.03, 0.56 ], [ - 0.05, 0.543 ], [ - 0.05, 0.503 ] ] } },
		...[ - 0.5 * long + 0.02, ...long > 0.75 ? [ 0 ] : [], 0.5 * long - 0.02 ].flatMap( vase ),
		{ form: { kind: 'run', long, line: [ [ - 0.05, 0.29 ], [ - 0.05, 0.29 ], [ 0.05, 0.29 ], [ 0.05, 0.29 ], [ 0.062, 0.297 ], [ 0.058, 0.31 ], [ 0.045, 0.318 ], [ 0.045, 0.318 ], [ - 0.045, 0.318 ], [ - 0.045, 0.318 ], [ - 0.058, 0.31 ], [ - 0.062, 0.297 ] ] } },
		box( [ long, 0.3, 0.1 ], [ 0, 0.15, 0 ], ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: ( long > 0.75 ? [ - 0.25 * long / 1.1, 0.25 * long / 1.1 ] : [ 0 ] ).flatMap( ( x ) => { const wide = long > 0.75 ? 0.5 * long - 0.11 : long - 0.16; return laid( [ ...pool( wide, 0.21, 0.008 ), ...pool( wide - 0.045, 0.165, - 0.005, 0.024 ) ], { at: [ x, 0 ] } ); } ) } ) ) ),
	] },
} ), PANEL_STONE = panelStone( PANEL.long );
const PANELS = new Map<number, Carved>( [ [ PANEL.long, PANEL_STONE ] ] );
/** The same slab as long as the room between two posts wants it. */
export function panelOf( long: number ): Carved { const l = Math.round( long * 50 ) / 50; let one = PANELS.get( l ); if ( ! one ) PANELS.set( l, one = panelStone( l ) ); return one; }
const SILL: Carved = { ...MARBLE, chips: { per: 5, deep: [ 0.001, 0.014 ], long: [ 3, 8 ] }, marks: STROKED( 0.007, 0.0008 ), form: { kind: 'box', size: [ 1.32, 0.12, 0.27 ] } };

/** The moulded plinth of a hall or a throne, in 51 parts of its height, as four stones laid on one another. */
export const PART = 0.0148;
const PLINTH = ( () => {

	const at = ( z: number, y: number ): Point => [ z * PART, y * PART ], sharp = ( ...p: Point[] ): Point[] => p.flatMap( ( q ) => [ q, q ] ), long = 0.98, runs = ( line: Point[] ): Form => ( { kind: 'run', long, line } ), v = ( tall: number, high: number, up: number, every: number ): Carving => ( { on: 'front', every, of: laid( vine( every, tall, { high, wide: 0.0042, bloom: true } ), { at: [ 0, up ] } ) } );
	const petals = ( up: number, size: number, turn: number, n: number, high = 0.14 ): Carving => ( { on: 'front', every: long / n, of: [ ...laid( lobedPetal( 0, 0.94, 0.42, 0.6 * high ), { at: [ - long / n / 2, up ], turn, size } ), ...laid( lobedPetal( 0, 0.94, 0.42, 0.6 * high ), { at: [ long / n / 2, up ], turn, size } ), ...laid( lobedPetal( 0, 1, 0.47, high ), { at: [ 0, up ], turn, size } ) ] } );
	return {
		long,
		foot: { ...MARBLE, form: runs( [ ...sharp( at( - 9, 0 ), at( 10, 0 ), at( 10, 7 ) ), at( 9.6, 9 ), ...sharp( at( 8.6, 10 ), at( - 9, 10 ) ) ] ), carved: [ { on: 'front', every: long / 2, of: [ ...pool( 0.3, 0.06, 0.012, 0.02 ).map( ( s ) => ( { ...s, line: s.line.map( ( [ x, y ] ): Point => [ x, y + 0.026 ] ) } ) ), ...[ 1, - 1 ].flatMap( ( e ) => laid( [ { line: scroll( 0, 0, 0.042, 0.008, - 1.6, 1.5 ), wide: 0.007, high: 0.008 }, { line: [ [ 0, - 0.042 ], [ 0.05, - 0.036 ], [ 0.085, - 0.05 ] ], wide: [ 0.007, 0.006, 0.003 ], high: 0.007 } ], { at: [ e * 0.205, 0.072 ], flip: e > 0 } ) ) ] } ] },
		lower: { ...MARBLE, form: runs( [ ...sharp( at( - 9, 0 ), at( 8.5, 0 ), at( 8.5, 7.6 ) ), ...sharp( at( 7.8, 8 ) ), at( 7.6, 9.4 ), at( 6.6, 11.6 ), at( 4.9, 13.2 ), at( 3.8, 13.8 ), ...sharp( at( 3.4, 14 ), at( 3.4, 15 ), at( - 9, 15 ) ) ] ), carved: [ v( 0.034, 0.006, 3.9 * PART, long / 7 ), petals( 13.9 * PART, 0.094, Math.PI, 11 ) ] },
		waist: { ...MARBLE, form: runs( sharp( at( - 9, 0 ), at( 2.2, 0 ), at( 2.2, 10 ), at( - 9, 10 ) ) ), carved: [ { on: 'front', of: [ { line: [ [ - 0.4, 0.074 ], [ 0.4, 0.074 ] ], wide: 0.05, filled: false, high: 0.0001 }, ...[ - 0.3, - 0.12, 0.12, 0.3 ].flatMap( ( x ) => laid( vine( 0.18, 0.046, { high: 0.012, wide: 0.0055, bloom: Math.abs( x ) > 0.2 } ), { at: [ x, 0.074 ] } ) ), ...[ 0.7, 2.4, 3.8, 5.6 ].flatMap( ( a ) => laid( peonyLeaf( 0.22 ), { at: [ 0.035 * Math.cos( a ), 0.074 + 0.03 * Math.sin( a ) ], turn: a, size: 0.048 } ) ), ...laid( peony( 1, 0.3, 4 ), { at: [ 0, 0.074 ], size: 0.054 } ) ] } ] },
		upper: { ...MARBLE, form: runs( [ ...sharp( at( - 9, 0 ), at( 3.4, 0 ), at( 3.4, 1 ) ), at( 3.8, 1.2 ), at( 4.9, 1.8 ), at( 6.6, 3.4 ), at( 7.6, 5.6 ), ...sharp( at( 7.8, 7 ), at( 8.5, 7.4 ), at( 8.5, 16 ), at( - 9, 16 ) ) ] ), carved: [ v( 0.04, 0.0065, 11.8 * PART, long / 6 ), petals( 1.1 * PART, 0.094, 0, 11 ) ] },
	} as const satisfies Record<string, Carved | number>;

} )();

/** A petal of the lotus under a column, hanging with its tip on the ground: broad and full, a rim round it, two swellings side by side, and the tip turned up. */
const BROAD_PETAL: Stroke[] = [
	{ line: petal( 0.092, 0.003, 0.08, 0.72, 0.72 ), filled: true, high: 0.0155, over: 0.03, swell: 'round', lift: 0.42 },
	{ line: petal( 0.092, 0.013, 0.066, 0.62, 0.7 ), filled: true, high: 0.0035, over: 0.004, swell: 'flat', cut: true },
	...[ 1, - 1 ].map( ( e ): Stroke => ( { line: [ [ e * 0.006, 0.088 ], [ e * 0.007, 0.05 ], [ e * 0.012, 0.028 ], [ e * 0.034, 0.03 ], [ e * 0.052, 0.048 ], [ e * 0.052, 0.07 ], [ e * 0.045, 0.09 ] ], filled: true, high: 0.0085, over: 0.02, swell: 'round', on: true } ) ),
	{ line: [ [ - 0.022, 0.013 ], [ 0, 0.004 ], [ 0.022, 0.013 ] ], wide: [ 0.001, 0.0055, 0.001 ], high: 0.006, on: true },
];
/** What a column of 300 mm stands on: the plain swelling of the Qing, the lotus of the Tang and Song, the drum of the south. */
const BASES: Carved[] = [
	{ ...MARBLE, marks: STROKED( 0.006, 0.0005 ), form: { kind: 'joined', of: [ { form: { kind: 'turned', line: [ [ 0, 0.27 ], [ 0, 0.27 ], [ 0.01, 0.262 ], [ 0.03, 0.225 ], [ 0.055, 0.196 ], [ 0.08, 0.182 ], [ 0.093, 0.181 ], [ 0.098, 0.176 ], [ 0.098, 0.176 ], [ 0.098, 0 ] ] }, turn: [ 0, 0, Math.PI / 2 ] }, box( [ 0.6, 0.09, 0.6 ], [ 0, - 0.043, 0 ] ) ] } },
	{ ...MARBLE, form: { kind: 'joined', soft: 0.002, of: [ { form: { kind: 'turned', line: [ [ 0, 0.285 ], [ 0, 0.285 ], [ 0.02, 0.283 ], [ 0.05, 0.262 ], [ 0.075, 0.222 ], [ 0.088, 0.196 ], [ 0.088, 0.196 ], [ 0.098, 0.204 ], [ 0.112, 0.2 ], [ 0.118, 0.19 ], [ 0.118, 0.19 ], [ 0.118, 0 ] ] }, turn: [ 0, 0, Math.PI / 2 ], carved: [ { on: 'round', times: 10, of: [ ...laid( BROAD_PETAL, { at: [ 0.0895, 0 ] } ), ...BROAD_PETAL ] } ] }, box( [ 0.6, 0.09, 0.6 ], [ 0, - 0.043, 0 ] ) ] } },
	{ ...MARBLE, marks: [], form: { kind: 'joined', of: [ { form: { kind: 'turned', line: [ [ 0, 0.196 ], [ 0, 0.196 ], [ 0.03, 0.216 ], [ 0.07, 0.234 ], [ 0.12, 0.241 ], [ 0.17, 0.234 ], [ 0.21, 0.216 ], [ 0.24, 0.196 ], [ 0.24, 0.196 ], [ 0.24, 0 ] ] }, turn: [ 0, 0, Math.PI / 2 ], carved: [ { on: 'round', times: 26, of: [ disc( 0, 0.028, 0.0115, { high: 0.009 } ), disc( 0, 0.212, 0.0115, { high: 0.009 } ) ] }, { on: 'round', times: 8, of: [ ...[ 0.047, 0.193 ].map( ( x ): Stroke => ( { line: [ [ - 0.2, x ], [ 0.2, x ] ], wide: 0.0035, high: 0.005, swell: 'flat' } ) ), ...laid( vine( 2 * Math.PI * 0.241 / 8, 0.054, { high: 0.009, wide: 0.005, bloom: true } ), { at: [ 0, 0.12 ] } ) ] } ] }, box( [ 0.56, 0.09, 0.56 ], [ 0, - 0.043, 0 ] ) ] } },
];

/** Slabs of a street: blue-grey, their faces cut in rows once and trodden smooth since. */
const BLUE: Block[ 'skin' ] = {
	...slab.skin, beds: [ [ 0.235, 0.24, 0.235 ], [ 0.19, 0.198, 0.2 ], [ 0.285, 0.283, 0.268 ], [ 0.21, 0.205, 0.19 ], [ 0.255, 0.245, 0.215 ] ], band: 0.3, differ: 0.2, iron: { colour: [ 0.3, 0.21, 0.12 ], share: 0.25, length: 0.16 }, edge: 0.14,
	coats: [ { colour: [ [ 0.34, 0.31, 0.25 ], [ 0.27, 0.24, 0.185 ] ], share: 0.35, cover: 0.45, length: 0.12, hollow: 0.5, roughness: 0.9 }, { colour: [ [ 0.11, 0.108, 0.1 ], [ 0.08, 0.078, 0.07 ] ], share: 0.25, cover: 0.45, length: 0.1, roughness: 0.8 } ], roughness: [ 0.6, 0.3 ],
};
const FLAGSTONE: Block = {
	...dressed, surface: 'bluestone', size: [ 0.72, 0.09, 0.36 ], differ: 0, askew: 0.004, bowed: - 0.004, twisted: 0.004, edge: [ 0.0035, 0.012 ], wears: 0.05, ragged: { size: 0.035, high: 0.0016 }, chips: { per: 5, deep: [ 0.0015, 0.013 ], long: [ 3, 9 ], corners: 0.4, corner: [ 0.006, 0.035 ] },
	face: { dishes: [ { size: 0.19, deep: 0.0034, worn: 0.6 } ], grain: { length: 0.12, high: 0.0016, fall: 0.9, least: 0.002 }, pits: [ { every: 0.03, radius: [ 0.001, 0.005 ], deep: 0.6, share: 0.25, crowd: 0.12 } ] },
	marks: [ { kind: 'strokes', on: [ 'top' ], way: 1.2, apart: 0.012, long: 0.08, deep: 0.0011, sure: 0.35, share: 0.2 } ], cracks: { size: 0.45, wide: 0.0014, deep: 0.004, share: 0.25 }, skin: BLUE, fresh: { colour: [ 0.33, 0.33, 0.32 ], share: 0.4 }, fine: 0.0019,
};
const JOINT_EARTH: Block = { ...mortar, surface: 'earth', size: [ 1, 1, 0.09 ], face: { grain: { length: 0.05, high: 0.007, fall: 0.8, least: 0.002 } }, skin: { ...mortar.skin, beds: [ [ 0.2, 0.15, 0.1 ], [ 0.15, 0.11, 0.075 ], [ 0.25, 0.195, 0.135 ] ] } };

/** Long stones of granite, faced with the axe in close rows, hollow where people tread. */
const GRANITE: Block[ 'skin' ] = {
	...dressed.skin, beds: [ [ 0.335, 0.3, 0.24 ], [ 0.285, 0.26, 0.215 ], [ 0.38, 0.34, 0.275 ], [ 0.33, 0.27, 0.195 ] ], band: 40, differ: 0.13, drift: [ 0.3, 0.1 ], mottle: [ [ 0.006, 0.1 ], [ 0.0024, 0.16 ] ], iron: { colour: [ 0.4, 0.26, 0.145 ], share: 0.34, length: 0.2 }, edge: 0.16, top: 0.12,
	coats: [ { colour: [ [ 0.15, 0.13, 0.1 ], [ 0.095, 0.085, 0.068 ] ], share: 0.5, cover: 0.55, length: 0.05, streak: 3, sharp: 0.8, gather: [ 0.35, 0.6 ], up: - 0.8, hollow: 0.4, roughness: 0.92 }, { colour: [ [ 0.33, 0.28, 0.2 ], [ 0.26, 0.215, 0.15 ] ], share: 0.25, cover: 0.4, length: 0.1, roughness: 0.92 } ],
};
const STEP: Block = {
	...dressed, surface: 'granite', size: [ 0.8, 0.128, 0.4 ], differ: 0, askew: 0.002, bowed: 0.002, edge: [ 0.003, 0.012 ], wears: 0.06, chips: { per: 7, deep: [ 0.0015, 0.016 ], long: [ 3, 8 ], corners: 0.4, corner: [ 0.005, 0.03 ] }, face: { dishes: [ { size: 0.34, deep: 0.003, worn: 0.5 } ], grain: { length: 0.09, high: 0.0012, fall: 0.8, least: 0.002 }, pits: [ { every: 0.02, radius: [ 0.001, 0.004 ], deep: 0.6, share: 0.2, crowd: 0.1 } ] },
	marks: STROKED( 0.0062, 0.0013 ), cracks: undefined, skin: GRANITE, fresh: { colour: [ 0.43, 0.4, 0.34 ], share: 0.6 }, fine: 0.0018,
};
/** the sloping stone beside them, its foot let into the ground */
const RISE = 0.128, TREAD = 0.32;
const CHEEK: Carved = { ...MARBLE, surface: 'granite', skin: GRANITE, fresh: STEP.fresh, marks: STROKED( 0.0062, 0.0011, [ 'top', 'under', 'sides', 'ends' ], 1.2 ), chips: { per: 5, deep: [ 0.001, 0.014 ], long: [ 3, 8 ] }, edge: 0.004, fine: 0.0019, form: { kind: 'sawn', straight: true, thick: 0.28, line: [ [ - 3 * TREAD - 0.13, 0 ], [ - 3 * TREAD - 0.13, 0.055 ], [ - 0.02, 3 * RISE + 0.036 ], [ 0.2, 3 * RISE + 0.036 ], [ 0.2, 0 ] ] } };

/** The stone a door turns on, its outer end carved: a drum on a rolled leaf on a plinth with a cloth over it, a small lion asleep on the top. */
const DARK: Carved[ 'skin' ] = {
	...BLUE, beds: [ [ 0.075, 0.078, 0.08 ], [ 0.06, 0.063, 0.066 ], [ 0.095, 0.097, 0.097 ] ], differ: 0.03, drift: [ 0.14, 0.12 ], iron: undefined, grime: { colour: [ 0.3, 0.29, 0.265 ], most: 0.85, from: 0.04 }, edge: 0.05,
	coats: [ { colour: [ [ 0.36, 0.35, 0.32 ], [ 0.27, 0.26, 0.235 ] ], share: 0.3, cover: 0.5, length: 0.05, hollow: 1.3, roughness: 0.92 } ], roughness: [ 0.38, 0.2 ],
};
const TURN: Vec = [ 0, - Math.PI / 2, 0 ];
const DRUM = ( () => {

	const r = 0.185, wide = 0.165, y = 0.48;
	const leafLine: Point[] = [ [ - 0.25, 0.262 ], [ - 0.225, 0.236 ], [ - 0.185, 0.24 ], [ - 0.165, 0.268 ], [ - 0.12, 0.288 ], [ - 0.06, 0.278 ], [ 0, 0.27 ], [ 0.06, 0.278 ], [ 0.12, 0.288 ], [ 0.165, 0.268 ], [ 0.185, 0.24 ], [ 0.225, 0.236 ], [ 0.25, 0.262 ], [ 0.246, 0.306 ], [ 0.205, 0.33 ], [ 0.16, 0.332 ], [ 0.1, 0.33 ], [ 0, 0.31 ], [ - 0.1, 0.33 ], [ - 0.16, 0.332 ], [ - 0.205, 0.33 ], [ - 0.246, 0.306 ] ];
	const sides = ( of: Stroke[] ): Carving[] => [ { on: 'front', of }, { on: 'back', of } ], field = 0.115;
	return {
		...MARBLE, surface: 'bluestone', skin: DARK, fresh: { colour: [ 0.3, 0.3, 0.29 ], share: 0.7 }, chips: { per: 1.4, deep: [ 0.0006, 0.009 ], long: [ 3, 8 ] }, edge: 0.0022, fine: 0.0014,
		form: { kind: 'joined', soft: 0.0015, of: [
			box( [ 0.44, 0.19, 0.21 ], [ 0, 0.095, 0 ], [ ...sides( [ ...[ 0.012, 0.03 ].map( ( v ): Stroke => ( { line: [ [ - 0.205, - 0.08 + v ], [ 0.205, - 0.08 + v ] ], wide: 0.0035, high: 0.004, swell: 'flat' } ) ), ...pool( 0.38, 0.115, 0.007, 0.012 ).map( ( s ) => ( { ...s, line: s.line.map( ( [ a, b ] ): Point => [ a, b + 0.022 ] ) } ) ), ...[ - 0.085, 0.085 ].flatMap( ( x ) => laid( vine( 0.17, 0.044, { high: 0.007, wide: 0.0042, bloom: true } ), { at: [ x, 0.022 ] } ) ) ] ), { on: 'near', of: [ ...pool( 0.15, 0.13, 0.006, 0.012 ), ...laid( peony( 1, 0.2, 2 ), { size: 0.05 } ), ...[ 0.8, 2.3, 3.9, 5.5 ].flatMap( ( a ) => laid( peonyLeaf( 0.16 ), { at: [ 0.035 * Math.cos( a ), 0.03 * Math.sin( a ) ], turn: a, size: 0.04 } ) ) ] } ] ),
			box( [ 0.475, 0.02, 0.24 ], [ 0, 0.2, 0 ] ), box( [ 0.45, 0.02, 0.22 ], [ 0, 0.218, 0 ] ), box( [ 0.41, 0.04, 0.185 ], [ 0, 0.24, 0 ] ),
			{ form: { kind: 'sawn', thick: 0.19, line: leafLine }, carved: sides( [ ...[ 1, - 1 ].map( ( e ): Stroke => ( { line: scroll( e * 0.203, 0.284, 0.034, 0.006, e > 0 ? 2.4 : 0.74, - e * 1.4 ), wide: 0.0038, high: 0.005 } ) ), { line: [ [ - 0.17, 0.316 ], [ - 0.1, 0.314 ], [ 0, 0.294 ], [ 0.1, 0.314 ], [ 0.17, 0.316 ] ], wide: 0.003, high: 0.004 } ] ) },
			{ form: { kind: 'turned', line: [ [ - wide / 2, 0 ], [ - wide / 2, r - 0.022 ], [ - wide / 2, r - 0.022 ], [ - wide / 2 + 0.006, r - 0.01 ], [ - wide / 2 + 0.02, r ], [ - 0.03, r + 0.006 ], [ 0, r + 0.007 ], [ 0.03, r + 0.006 ], [ wide / 2 - 0.02, r ], [ wide / 2 - 0.006, r - 0.01 ], [ wide / 2, r - 0.022 ], [ wide / 2, r - 0.022 ], [ wide / 2, 0 ] ] }, at: [ 0, y, 0 ], turn: TURN, carved: [
				{ on: 'round', times: 24, of: [ - 0.055, 0.055 ].map( ( x ) => disc( 0, x, 0.0115, { high: 0.0075 } ) ) }, { on: 'round', times: 11, of: [ ...[ - 0.036, 0.036 ].map( ( x ): Stroke => ( { line: [ [ - 0.2, x ], [ 0.2, x ] ], wide: 0.0025, high: 0.0035, swell: 'flat' } ) ), ...laid( vine( 2 * Math.PI * ( r + 0.007 ) / 11, 0.028, { high: 0.006, wide: 0.0032 } ), {} ) ] },
				...( [ 'far', 'near' ] as const ).map( ( on ): Carving => ( { on, of: [ ring( 0.146, { wide: 0.0045, high: 0.005 } ), { line: Array.from( { length: 24 }, ( _, k ): Point => [ ( field + 0.012 ) * Math.cos( k / 12 * Math.PI ), ( field + 0.012 ) * Math.sin( k / 12 * Math.PI ) ] ), filled: true, high: 0.009, over: 0.007, cut: true, swell: 'flat' }, ...laid( [ ...[ 0.4, 1.35, 2.3, 3.25, 4.2, 5.15, 6 ].flatMap( ( a, k ) => laid( peonyLeaf( 0.2 ), { at: [ 0.5 * Math.cos( a ), 0.5 * Math.sin( a ) ], turn: a + ( k % 2 ? 0.35 : - 0.35 ), size: 0.52 } ) ), ...laid( peony( 1, 0.2, on === 'far' ? 3 : 7 ), { at: [ 0.03, 0.05 ], size: 0.56 } ), ...laid( peony( 1, 0.2, 11 ), { at: [ - 0.52, - 0.42 ], size: 0.3 } ) ], { size: field } ) ] } ) ),
			] },
			...crouching( 0.125, [ 0, y + r - 0.004, 0 ] ),
		] },
	} as Carved;

} )();

/** Limestone the water of a lake has eaten through: ridges, hollows and holes, taller than broad. */
function lakeStone( tall: number, own: number ): Carved {

	const r = ( k: number ) => { const v = Math.sin( ( k + 1 ) * 91.7 + own * 47.3 ) * 43758.5453; return v - Math.floor( v ); }, of: Placed[] = [];
	// (a leaning body of lumps that swells toward its top)
	const rows = 9;
	for ( let i = 0; i < rows; i ++ ) {

		const t = i / ( rows - 1 ), y = ( 0.06 + 0.86 * t ) * tall, broad = tall * ( 0.17 + 0.13 * Math.sin( 2.4 * t + 0.4 ) + 0.09 * t * ( 1 - t ) * 4 * ( r( i ) - 0.3 ) ), lean = tall * ( 0.1 * Math.sin( 3.1 * t + 0.6 ) - 0.02 );
		for ( let k = 0; k < 3; k ++ ) {

			const n = 20 + i * 7 + k, a = ( k + r( n ) ) * 2.1, s = tall * ( 0.17 + 0.1 * r( n + 1 ) );
			of.push( { form: { kind: 'ball', size: [ s * ( 1 + 0.8 * r( n + 2 ) ), s * ( 0.8 + 0.8 * r( n + 3 ) ), s * ( 0.7 + 0.4 * r( n + 4 ) ) ] }, at: [ lean + broad * 0.62 * Math.cos( a ), y + tall * 0.05 * ( r( n + 5 ) - 0.5 ), 0.42 * broad * Math.sin( a ) ], turn: [ r( n + 6 ) * 0.8 - 0.4, r( n + 7 ) * 2, r( n + 8 ) * 1.6 - 0.8 ] } );

		}

	}
	// (holes right through, and dishes bitten in from both sides, their rims left as ridges)
	for ( let k = 0; k < 10; k ++ ) {

		const n = 300 + k * 9, t = 0.16 + 0.74 * ( k + 0.8 * r( n ) ) / 10, s = tall * ( 0.035 + 0.07 * r( n + 1 ) ), lean = tall * ( 0.1 * Math.sin( 3.1 * t + 0.6 ) - 0.02 ), x = lean + tall * 0.36 * ( r( n + 2 ) - 0.5 );
		of.push( { less: true, soft: 0.03 * tall, form: { kind: 'limb', flat: 1, line: [ [ - 0.02 * tall, 0, - 0.4 * tall, s * 0.75 ], [ 0.01 * tall, 0.01 * tall, 0, s * 0.48 ], [ 0, 0.02 * tall, 0.4 * tall, s * 0.8 ] ] }, at: [ x, t * tall, 0 ], turn: [ 0.7 * ( r( n + 3 ) - 0.5 ), 1.1 * ( r( n + 4 ) - 0.5 ), 0 ] } );

	}
	for ( let k = 0; k < 64; k ++ ) {

		const n = 700 + k * 9, t = 0.06 + 0.9 * r( n ), s = tall * ( 0.035 + 0.07 * r( n + 1 ) ), side = k % 2 ? 1 : - 1, lean = tall * ( 0.1 * Math.sin( 3.1 * t + 0.6 ) - 0.02 );
		of.push( { less: true, soft: 0.018 * tall, form: { kind: 'ball', size: [ s * ( 0.8 + 0.9 * r( n + 2 ) ), s * ( 0.9 + 1.1 * r( n + 3 ) ), s * 1.1 ] }, at: [ lean + tall * 0.46 * ( r( n + 4 ) - 0.5 ), t * tall, side * tall * ( 0.145 + 0.05 * r( n + 5 ) ) ], turn: [ 0, 0, r( n + 6 ) * 3 ] } );

	}
	return {
		...MARBLE, surface: 'stone', edge: 0.004, warped: { length: 0.09, high: 0.009 }, wears: 0.06, chips: { per: 0.6, deep: [ 0.001, 0.01 ], long: [ 3, 8 ] }, form: { kind: 'joined', soft: 0.07 * tall, of },
		face: { dishes: [ { size: 0.05, deep: 0.0052, worn: 1 }, { size: 0.018, deep: 0.0016, worn: 1 } ], grain: { length: 0.05, high: 0.0022, fall: 0.8, least: 0.002 }, pits: [ { every: 0.024, radius: [ 0.0015, 0.006 ], deep: 0.8, share: 0.35, crowd: 0.1 } ] },
		skin: { ...WHITE, beds: [ [ 0.42, 0.41, 0.375 ], [ 0.34, 0.335, 0.31 ], [ 0.49, 0.475, 0.43 ], [ 0.29, 0.285, 0.265 ] ], band: 0.2, differ: 0.02, grime: { colour: [ 0.1, 0.093, 0.075 ], most: 0.85, from: 0.05 }, edge: 0.18, coats: [ { colour: [ [ 0.13, 0.13, 0.12 ], [ 0.085, 0.085, 0.078 ] ], share: 0.34, cover: 0.6, length: 0.12, streak: 0.3, gather: [ 0.3, 0.8 ], hollow: 0.5, roughness: 0.94 }, { colour: [ [ 0.33, 0.29, 0.21 ], [ 0.27, 0.23, 0.16 ] ], share: 0.3, cover: 0.45, length: 0.09, roughness: 0.93 } ], roughness: [ 0.86, 0.35 ] },
		fine: 0.0024,
	};

}

/** Pebbles sorted by their colour, set on end in lime between tiles on edge. */
const pebble = ( beds: Colour[] ): Carved => ( { ...MARBLE, surface: 'stone', edge: 0.001, warped: { length: 0.024, high: 0.0024 }, wears: 0.02, chips: undefined, cracks: undefined, marks: [], face: { grain: { length: 0.012, high: 0.0002, fall: 0.8, least: 0.001 }, pits: [ { every: 0.008, radius: [ 0.0003, 0.0011 ], deep: 0.5, share: 0.2, crowd: 0.02 } ] }, form: { kind: 'ball', size: [ 0.035, 0.036, 0.018 ] }, skin: { ...BLUE, beds, band: 0.03, differ: 0.34, drift: [ 0.03, 0.1 ], mottle: [ [ 0.005, 0.08 ], [ 0.0018, 0.07 ] ], iron: undefined, coats: [], grime: { colour: [ 0.2, 0.17, 0.125 ], most: 0.3, from: 0.4 }, edge: 0, roughness: [ 0.55, 0.12 ] }, fine: 0.0011 } );
const PEBBLES = {
	pale: pebble( [ [ 0.56, 0.52, 0.44 ], [ 0.62, 0.59, 0.52 ], [ 0.5, 0.44, 0.35 ] ] ), dark: pebble( [ [ 0.085, 0.088, 0.09 ], [ 0.12, 0.12, 0.118 ], [ 0.06, 0.062, 0.065 ] ] ), red: pebble( [ [ 0.34, 0.17, 0.115 ], [ 0.29, 0.135, 0.09 ], [ 0.4, 0.24, 0.165 ] ] ),
	bed: { ...mortar, skin: { ...mortar.skin, beds: [ [ 0.37, 0.335, 0.27 ], [ 0.31, 0.28, 0.225 ] ] } } as Block, edge: { ...greyTile, bent: undefined, size: [ 0.17, 0.012, 0.06 ], chips: { ...greyTile.chips, broken: 0 }, fine: 0.001 } as Block,
};

/** The lion of a gate on its block, a cloth hung over the block's edge; and the spout of a terrace. */
const GATE_LION: Carved = {
	...MARBLE, chips: { per: 0.8, deep: [ 0.0008, 0.01 ], long: [ 3, 8 ] }, marks: STROKED( 0.0055, 0.0005 ), fine: 0.0021, form: { kind: 'joined', soft: 0.012, of: [
		box( [ 0.46, 0.1, 0.6 ], [ 0, 0.35, - 0.02 ] ), ...sized( LION, 0.72, [ 0, 0.395, 0 ] ),
		{ form: { kind: 'box', size: [ 0.54, 0.05, 0.68 ] }, at: [ 0, 0.29, - 0.02 ], soft: 0.001 }, { form: { kind: 'box', size: [ 0.5, 0.2, 0.64 ] }, at: [ 0, 0.17, - 0.02 ], soft: 0.001, carved: [ { on: 'front', of: [ ...pool( 0.4, 0.13, 0.008, 0.016 ), ...[ - 0.09, 0.09 ].flatMap( ( x ) => laid( vine( 0.18, 0.05, { high: 0.009, wide: 0.005, bloom: true } ), { at: [ x, 0 ] } ) ) ] }, ...( [ 'far', 'near' ] as const ).map( ( on ): Carving => ( { on, of: [ ...pool( 0.54, 0.13, 0.008, 0.016 ), ...[ - 0.16, 0, 0.16 ].flatMap( ( x ) => laid( vine( 0.16, 0.05, { high: 0.009, wide: 0.005, bloom: true } ), { at: [ x, 0 ] } ) ) ] } ) ) ] }, { form: { kind: 'box', size: [ 0.56, 0.08, 0.7 ] }, at: [ 0, 0.04, - 0.02 ], soft: 0.001 },
	] },
};
const SPOUT: Carved = { ...MARBLE, chips: { per: 1.4, deep: [ 0.0008, 0.01 ], long: [ 3, 8 ] }, fine: 0.0016,
	// (lichen as black as ink sits in specks wherever water stands, and runs together in the hollows)
	skin: { ...WHITE, grime: { colour: [ 0.13, 0.115, 0.09 ], most: 0.75, from: 0.1 }, coats: [ WHITE.coats[ 1 ], { colour: [ [ 0.06, 0.06, 0.055 ], [ 0.035, 0.035, 0.032 ] ], share: 0.13, cover: 0.8, length: 0.007, sharp: 2.6, gather: [ 0.12, 0.7 ], up: 0.5, hollow: 0.9, roughness: 0.95 } ] },
	 form: { kind: 'joined', soft: 0.008, of: sized( spout(), 0.36 ) } };

export const STONES = { materials: MATERIALS, post: POST, hood: HOOD, cloudBoard: CLOUD_BOARD, panel: PANEL_STONE, sill: SILL, plinth: PLINTH, bases: BASES, flagstone: FLAGSTONE, earth: JOINT_EARTH, step: STEP, cheek: CHEEK, drum: DRUM, lion: GATE_LION, spout: SPOUT, lake: [ lakeStone( 1.35, 1 ), lakeStone( 0.62, 5 ) ], pebbles: PEBBLES, column: { ...MARBLE, surface: 'granite', form: { kind: 'box', size: [ 1, 1, 1 ] } } as Carved };

export const STONE_SAMPLES: Readonly<Record<string, Sample<typeof STONES>>> = {
	// two posts with their panel, on the sill that carries them
	marble: ( build, { post, panel, sill }, seed ) => {

		const s = build.structure( { age: 0.65, damp: 0.12 }, seed ), foot = 0.12;
		for ( const e of [ - 1, 1 ] ) {

			s.place( carved( s, 'sill', sill, 2 ), [ e * 0.662, foot / 2, 0 ], [ e, 0, 0 ], Y );
			s.place( carved( s, 'post', post, 2 ), [ e * ( PANEL.long / 2 + 0.1 ), foot, 0 ], [ jog( s, 0.003 ), 1, jog( s, 0.003 ) ], [ 0, 0, 1 ], { older: jog( s, 0.1 ) } );

		}
		s.place( carved( s, 'panel', panel, 1 ), [ 0, foot, 0 ], X, Y );

	},
	plinth: ( build, { plinth }, seed ) => {

		const s = build.structure( { age: 0.55, damp: 0.1 }, seed ), { long, foot, lower, waist, upper } = plinth;
		for ( const e of [ - 0.5, 0.5 ] ) ( [ [ foot, 0 ], [ lower, 10 ], [ waist, 25 ], [ upper, 35 ] ] as Array<[ Carved, number ]> ).forEach( ( [ part, y ], k ) => s.place( carved( s, `course ${ k }`, part, 2 ), [ e * ( long + 0.002 ), y * PART + 0.0006 * k, jog( s, 0.001 ) ], [ 1, 0, jog( s, 0.0008 ) ], Y, { older: jog( s, 0.12 ) } ) );

	},
	bases: ( build, { bases }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.08 }, seed );
		bases.forEach( ( part, k ) => s.place( carved( s, `base ${ k }`, part, 1 ), [ ( k - 1 ) * 0.72, 0.045, k === 1 ? 0.14 : 0 ], [ Math.cos( 0.1 * ( k - 1 ) ), 0, Math.sin( 0.1 * ( k - 1 ) ) ], Y ) );

	},
	flagstones: ( build, { flagstone, earth }, seed ) => {

		const s = build.structure( { age: 0.75, damp: 0.5 }, seed ), p = lying( [ 0, 0, 1 ] ), wide = 2.6;
		bedded( s, p, earth, wide, 2, 0.013 );
		for ( let b = 0; b < 2; ) {

			const deep = 0.3 + 0.12 * Math.round( 3 * s.rng() ) / 3;
			for ( let a = - wide / 2 - 0.3 * s.rng(); a < wide / 2; ) {

				const long = 0.5 + 0.44 * Math.round( 4 * s.rng() ) / 4, sign = s.rng() < 0.5 ? 1 : - 1;
				s.place( block( s, 'flagstone', { ...flagstone, size: [ long, flagstone.size[ 1 ], deep ] }, 24 ), spot( p, a + long / 2, b + deep / 2, - flagstone.size[ 1 ] / 2 + jog( s, 0.004 ) ), way( p, sign, jog( s, 0.006 ), jog( s, 0.007 ) ), way( p, 0, jog( s, 0.01 ), 1 ), { older: jog( s, 0.2 ) } );
				a += long + 0.007;

			}
			b += deep + 0.007;

		}

	},
	steps: ( build, { step, cheek }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.18 }, seed ), wide = 1.5;
		for ( let k = 0; k < 4; k ++ ) for ( let i = 0; i < 2; i ++ ) {

			// (their joints do not meet; each lies a little under the next)
			const cut = ( k % 2 ? 0.11 : - 0.14 ), long = wide / 2 + ( i ? - cut : cut ) - 0.0015, deep = k < 3 ? TREAD + 0.05 : 0.46;
			s.place( block( s, 'step', { ...step, size: [ long, RISE - 0.001, deep ] }, 1 ), [ i ? wide / 2 - long / 2 : - wide / 2 + long / 2, ( k + 0.5 ) * RISE, 0.3 - k * TREAD - deep / 2 + 0.36 + jog( s, 0.0015 ) ], [ s.rng() < 0.5 ? 1 : - 1, jog( s, 0.0012 ), jog( s, 0.0012 ) ], Y, { older: jog( s, 0.15 ) } );

		}
		// (the cheeks begin where the lowest step does)
		for ( const e of [ - 1, 1 ] ) s.place( carved( s, 'cheek', cheek, 2 ), [ e * ( wide / 2 + 0.142 ), RISE, 0.66 - 3 * TREAD ], [ 0, 0, - 1 ], Y );
		for ( const e of [ - 1, 1 ] ) s.place( block( s, 'curb', { ...step, size: [ TREAD * 3 + 0.36, RISE - 0.002, 0.3 ] }, 2 ), [ e * ( wide / 2 + 0.152 ), RISE / 2, 0.66 - ( TREAD * 3 + 0.36 ) / 2 + 0.17 ], Z, Y );

	},
	drumstone: ( build, { drum }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.05 }, seed );
		s.place( carved( s, 'drum stone', drum, 1 ), [ 0, 0, 0 ], X, Y );

	},
	lion: ( build, { lion }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.12 }, seed );
		s.place( carved( s, 'gate lion', lion, 1 ), [ 0, 0, 0 ], X, Y );

	},
	// at the corner of a terrace, over the plinth's upper course
	spout: ( build, { spout: head, plinth }, seed ) => {

		const s = build.structure( { age: 0.65, damp: 0.2 }, seed ), y = 0.2;
		for ( const e of [ - 0.5, 0.5 ] ) {

			s.place( carved( s, 'course below', plinth.waist, 2 ), [ e * ( plinth.long + 0.002 ), y, 0 ], X, Y );
			s.place( carved( s, 'course', plinth.upper, 2 ), [ e * ( plinth.long + 0.002 ), y + 0.148, 0 ], X, Y );

		}
		for ( const e of [ - 0.42, 0.42 ] ) s.place( carved( s, 'spout', head, 2 ), [ e, y + 0.148 + 0.237 + 0.062, 0.06 ], [ 0, 0, 1 ], Y );
		s.place( carved( s, 'floor', { ...plinth.waist, carved: undefined, form: { kind: 'box', size: [ 0.72, 0.11, 0.3 ] } }, 1 ), [ 0, y + 0.148 + 0.237 + 0.056, - 0.04 ], X, Y );

	},
	taihu: ( build, { lake }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.25 }, seed );
		s.place( carved( s, 'lake stone', lake[ 0 ], 1 ), [ 0, - 0.04, 0 ], X, Y );
		s.place( carved( s, 'small lake stone', lake[ 1 ], 1 ), [ 0.52, - 0.05, 0.12 ], [ 0.7, 0, 0.7 ], [ 0.12, 1, 0 ] );

	},
	// a garden's path: eight-sided fields and small squares drawn with tiles on edge, each filled with one colour
	pebbles: ( build, { pebbles }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.3 }, seed ), p = lying( [ 0, 0, 0.62 ] ), side = 0.17, cell = side * ( 1 + Math.SQRT2 ), wide = 1.5, deep = 1.24, half = cell / 2, h = side / 2;
		bedded( s, p, pebbles.bed, wide + 0.04, deep + 0.04, 0.011 );
		const lines: Array<[ Point, Point ]> = [], fields: Array<{ at: Point; square: boolean; tone: 'pale' | 'dark' | 'red' }> = [];
		for ( let i = - 3; i <= 3; i ++ ) for ( let j = - 1; j <= 3; j ++ ) {

			const x = i * cell, y = ( j + 0.5 ) * cell;
			fields.push( { at: [ x, y ], square: false, tone: 'pale' }, { at: [ x + half, y + half ], square: true, tone: 'dark' } );
			lines.push( [ [ x - h, y + half ], [ x + h, y + half ] ], [ [ x + half, y - h ], [ x + half, y + h ] ], ...( [ [ 1, 1 ], [ 1, - 1 ], [ - 1, 1 ], [ - 1, - 1 ] ] as Point[] ).map( ( [ a, b ] ): [ Point, Point ] => [ [ x + a * half, y + b * h ], [ x + a * h, y + b * half ] ] ) );
			// (a flower of red ones in the middle of a field)
			lines.push( ...[ 0, 1, 2, 3 ].map( ( q ): [ Point, Point ] => { const a = ( q + 0.5 ) * Math.PI / 2, b = a + Math.PI / 2, r = 0.098; return [ [ x + r * Math.cos( a ), y + r * Math.sin( a ) ], [ x + r * Math.cos( b ), y + r * Math.sin( b ) ] ]; } ) );

		}
		const inside = ( x: number, y: number, d: number ) => Math.abs( x ) < wide / 2 - d && y > d && y < deep - d;
		for ( const [ a, b ] of lines ) {

			const x = ( a[ 0 ] + b[ 0 ] ) / 2, y = ( a[ 1 ] + b[ 1 ] ) / 2, l = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] );
			if ( ! inside( x, y, 0 ) ) continue;
			const u = ( b[ 0 ] - a[ 0 ] ) / l, v = ( b[ 1 ] - a[ 1 ] ) / l;
			s.place( block( s, 'tile on edge', { ...pebbles.edge, size: [ l - 0.004, 0.012, 0.06 ] }, 14 ), spot( p, x, y, - 0.03 + jog( s, 0.0016 ) ), way( p, u, v, jog( s, 0.008 ) ), way( p, - v, u, jog( s, 0.03 ) ), { older: jog( s, 0.2 ) } );

		}
		// (set on edge, ring within ring round the middle of its field; then small ones wherever there is room left)
		const laidAt: Point[] = [], room = ( x: number, y: number, r: number ) => lines.every( ( [ a, b ] ) => { const ex = b[ 0 ] - a[ 0 ], ey = b[ 1 ] - a[ 1 ], t = Math.max( 0, Math.min( 1, ( ( x - a[ 0 ] ) * ex + ( y - a[ 1 ] ) * ey ) / ( ex * ex + ey * ey ) ) ); return Math.hypot( x - a[ 0 ] - t * ex, y - a[ 1 ] - t * ey ) > r; } );
		const lay = ( x: number, y: number, t: number, size: number, tone: 'pale' | 'dark' | 'red', apart: number ): void => {

			if ( ! inside( x, y, 0.008 ) || ! laidAt.every( ( [ a, b ] ) => ( a - x ) ** 2 + ( b - y ) ** 2 > apart * apart ) || ! room( x, y, 0.0125 * size ) ) return;
			laidAt.push( [ x, y ] );
			s.place( carved( s, `${ tone } pebble`, pebbles[ tone ], 14 ), spot( p, x, y, - 0.0135 + jog( s, 0.002 ) ), way( p, Math.cos( t ), Math.sin( t ), jog( s, 0.2 ) ), way( p, jog( s, 0.2 ), jog( s, 0.2 ), 1 ), { size, older: jog( s, 0.2 ) } );

		};
		const toneAt = ( { at: [ x0, y0 ], square, tone }: ( typeof fields )[ number ], x: number, y: number ) => ! square && Math.max( Math.abs( x - x0 ), Math.abs( y - y0 ) ) < 0.0693 ? 'red' : tone;
		for ( const f of fields ) for ( let r = 0.011; r < ( f.square ? 0.62 * side : 0.54 * cell ); r += 0.0188 ) for ( let count = Math.max( 2, Math.round( 2 * Math.PI * r / 0.0345 ) ), k = 0, a = s.rng() * 6; k < count; k ++, a += 2 * Math.PI / count ) {

			const x = f.at[ 0 ] + ( r + jog( s, 0.0012 ) ) * Math.cos( a ), y = f.at[ 1 ] + ( r + jog( s, 0.0012 ) ) * Math.sin( a );
			lay( x, y, a + Math.PI / 2 + jog( s, 0.12 ), 0.9 + 0.16 * s.rng(), toneAt( f, x, y ), 0.0162 );

		}
		for ( let tries = 0; tries < 24000; tries ++ ) {

			const x = ( s.rng() - 0.5 ) * wide, y = s.rng() * deep, f = fields.reduce( ( a, b ) => Math.hypot( x - a.at[ 0 ], y - a.at[ 1 ] ) / ( a.square ? side : cell ) < Math.hypot( x - b.at[ 0 ], y - b.at[ 1 ] ) / ( b.square ? side : cell ) ? a : b );
			lay( x, y, Math.atan2( y - f.at[ 1 ], x - f.at[ 0 ] ) + Math.PI / 2 + jog( s, 0.3 ), 0.5 + 0.2 * s.rng(), toneAt( f, x, y ), 0.0145 );

		}

	},
};
