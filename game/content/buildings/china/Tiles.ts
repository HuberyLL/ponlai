// The tiler's parts, as numbers: the round tile and the hollow one it covers the joint of, their ends at
// the eave, grey as they came out of a drenched kiln or glazed for a palace.
//
// Sizes are those of the Qing rules (a foot of 320 mm): grey tiles of the second number, glazed ones of
// the seventh grade. Every tile lies along x, its lower end at 0 and its upper toward x, its round
// side toward y and the top of that at 0.
import type { MasonryBlock as Block, StructureBuild as Build, Carved, Carving, Colour, Form, PartMaterial, Point, DrawnStroke as Stroke, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { cloud, flower, laid, lobedPetal, peony, peonyLeaf, vine } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, block, carved, from, jog } from '../Laying.ts';
import { FIRED, GLAZE, glazed } from '../Making.ts';
import { RIDGE_BEASTS, hornedBeast, ridgeEater, sized } from './Beasts.ts';
import { ENDS, TONGUES, bordered, fanLine, tongueLine } from './Patterns.ts';

const { greyTile } = COMMON;

const MATERIALS: Record<string, PartMaterial> = {
	clay: COMMON.materials.clay, lime: COMMON.materials.lime,
	glaze: GLAZE,
};

/** A round tile: how long it is without its neck, its radius and how thick it is, metres. */
const roundTile = ( long: number, r: number, t: number, neck = 0.022 ): Form => ( { kind: 'turned', arc: Math.PI, straight: true, line: [ [ 0, r ], [ long, r ], [ long, r - 0.8 * t ], [ long + neck, r - 0.9 * t ], [ long + neck, r - 1.8 * t ], [ long - 0.4 * neck, r - 1.7 * t ], [ long - neck, r - t ], [ 0, r - t ] ] } );
/** A hollow tile: how long and how broad at its lower end, how high it is bent, how thick, and how much narrower its upper end is. */
function hollowTile( long: number, wide: number, high: number, t: number, narrows: number ): { form: Form; radius: number; arc: number } {

	const radius = ( wide * wide / 4 + high * high ) / ( 2 * high ), arc = 2 * Math.asin( wide / 2 / radius ), less = narrows / arc;
	return { form: { kind: 'turned', arc, straight: true, line: [ [ 0, radius ], [ long, radius - less ], [ long, radius - less - t ], [ 0, radius - t ] ] }, radius, arc };

}

const DRAWN = greyTile.marks;
/** what is pressed or carved has lost less: it was looked after, and a broken one was changed */
const SPARING = { per: 3.5, deep: [ 0.0004, 0.005 ], long: [ 3, 8 ] } as const;

/** `edge`: tiles of another glaze along the eave, so far up from it. `pan`: the rows are of tiles in one piece, a trough with a roll along its right side that covers the next one's edge, the last of a row with the face it turns to the street; the others then serve only along the ridges and over the gables. */
export interface TileSet { edge?: { set: TileSet; wide: number }; pan?: { tile: Carved; eave: Carved }; /** what is drawn over each joint of the round tiles, and how wide it is */ joint?: { of: Carved; wide: number }; cover: Carved; under: Carved; end: Carved; drip: Carved; cap: Carved; fill: Carved; row: { long: number; radius: number; /** how long a hollow one is */ under: number; shown: number; /** how much of a covering one is seen, where they lap instead of meeting end to end */ bare?: number; thick: number; apart: number; lifted: number; hollow: number } }

/** All the tiles of one roof. `of`: what they are made of; the drawings are those of the round end and of the tongue. */
function tiles( of: Omit<Carved, 'form' | 'marks'>, { long, r, t, underLong, wide, high, drop, apart, shown, lifted }: { long: number; r: number; t: number; underLong: number; wide: number; high: number; drop: number; apart: number; shown: number; lifted: number }, end: readonly Stroke[], tongue: readonly Stroke[], fill: { skin: Carved[ 'skin' ] } ): TileSet {

	const { form: hollow, radius, arc } = hollowTile( underLong, wide, high, t, 0.018 ), half = wide / 2, low = radius * Math.cos( arc / 2 ), line = tongueLine( high / half, ( high + drop ) / half );
	// (as it hangs: along the tile's end, read from outside)
	const HANGS: Vec = [ Math.PI, Math.PI / 2, 0.16 ], sized = ( k: readonly Stroke[], size: number ) => laid( k, { size } ), down = ( p: Point ): Point => [ p[ 0 ] * half, p[ 1 ] * half ];
	const onTongue: Carving = { on: 'front', of: sized( [ bordered( line.map( ( [ x, y ] ): Point => [ x * 0.96, y * 0.965 - 0.01 ] ), 0.03, 0.045 ), ...laid( tongue, { at: [ 0, - 0.35 * high / half ] } ) ], half ) }, R = r + 0.0015, thick = 1.25 * t;
	return {
		cover: { ...of, marks: DRAWN, form: { kind: 'joined', of: [ { form: roundTile( long, r, t ), at: [ 0, - r, 0 ] } ] } },
		under: { ...of, marks: DRAWN, form: { kind: 'joined', of: [ { form: hollow, at: [ 0, - radius, 0 ] } ] } },
		// (the hole for the nail that holds the row lies under a cap)
		cap: { ...of, marks: [], fine: 0.0009, form: { kind: 'turned', straight: false, line: [ [ - 0.004, 0.027 ], [ - 0.004, 0.027 ], [ 0.006, 0.0275 ], [ 0.022, 0.0255 ], [ 0.038, 0.019 ], [ 0.047, 0.0085 ], [ 0.049, 0 ] ] } },
		end: { ...of, marks: DRAWN, chips: SPARING, fine: 0.0008, form: { kind: 'joined', soft: 0.004, of: [ { form: roundTile( long, r, t ), at: [ 0, - r, 0 ] }, { form: { kind: 'turned', straight: true, line: [ [ - thick, 0 ], [ - thick, R ], [ 0.002, R ], [ 0.002, 0 ] ] }, at: [ 0, - r, 0 ], carved: [ { on: 'near', of: sized( end, R ) } ] } ] } },
		drip: { ...of, marks: DRAWN, chips: SPARING, fine: 0.0009, form: { kind: 'joined', soft: 0.004, of: [ { form: hollow, at: [ 0, - radius, 0 ] }, { form: { kind: 'sawn', line: line.map( down ), thick: 1.1 * t }, at: [ 0.003, low - radius, 0 ], turn: HANGS, carved: [ onTongue ] } ] } },
		// the lime a round tile is bedded in, struck off flush under its edges
		fill: { ...of, surface: 'lime', marks: [], burnt: undefined, layers: undefined, skin: fill.skin, face: { grain: { length: 0.03, high: 0.0016, fall: 0.7, least: 0.002 }, pits: [ { every: 0.012, radius: [ 0.0007, 0.003 ], deep: 0.8, share: 0.3, crowd: 0.05 } ] }, torn: { grain: { length: 0.01, high: 0.0008, fall: 0.6, least: 0.002 } }, chips: { per: 6, deep: [ 0.001, 0.006 ], long: [ 3, 8 ] }, cracks: { size: 0.05, wide: 0.0011, deep: 0.004, share: 0.45 }, fine: 0.0018, form: { kind: 'run', straight: true, long, line: [ [ - r - 0.004, - 0.006 ], [ - r + 0.003, lifted + 0.004 ], [ 0, lifted + 0.6 * r ], [ r - 0.003, lifted + 0.004 ], [ r + 0.004, - 0.006 ] ] } },
		row: { long, radius: r, under: underLong, shown, thick: t, apart, lifted, hollow: radius },
	};

}

/** grey lime with soot in it, and lime reddened with iron earth */
const greyLime: Carved[ 'skin' ] = { ...COMMON.mortar.skin, beds: [ [ 0.22, 0.215, 0.2 ], [ 0.28, 0.27, 0.25 ], [ 0.17, 0.165, 0.155 ] ] };
const redLime: Carved[ 'skin' ] = { ...COMMON.mortar.skin, beds: [ [ 0.42, 0.2, 0.14 ], [ 0.36, 0.16, 0.11 ], [ 0.46, 0.26, 0.19 ] ] };

const GREY = tiles( FIRED, { long: 0.19, r: 0.055, t: 0.0125, underLong: 0.18, wide: 0.18, high: 0.034, drop: 0.046, apart: 0.196, shown: 0.072, lifted: 0.03 }, ENDS.beast, TONGUES.flower, { skin: greyLime } );

/** The glazes by the metal in them: iron makes yellow and black, copper green, and with saltpetre turquoise, cobalt blue, manganese the purple of an aubergine. */
const GLAZES = {
	yellow: glazed( [ [ 0.54, 0.235, 0.016 ], [ 0.59, 0.285, 0.026 ], [ 0.47, 0.18, 0.01 ] ], [ 0.6, 0.4, 0.3 ], [ 1.12, 1.2, 1.5 ], 0.07 ),
	green: glazed( [ [ 0.028, 0.165, 0.062 ], [ 0.045, 0.21, 0.08 ], [ 0.018, 0.115, 0.045 ] ], [ 0.4, 0.55, 0.5 ], [ 2.6, 1.5, 1.6 ], 0.16 ),
	turquoise: glazed( [ [ 0.012, 0.24, 0.27 ], [ 0.02, 0.3, 0.31 ], [ 0.008, 0.17, 0.215 ] ], [ 0.4, 0.55, 0.62 ], [ 4, 1.35, 1.25 ], 0.1 ),
	blue: glazed( [ [ 0.014, 0.034, 0.17 ], [ 0.02, 0.05, 0.225 ], [ 0.01, 0.022, 0.115 ] ], [ 0.5, 0.5, 0.55 ], [ 2.6, 2, 1.3 ], 0.12 ),
	purple: glazed( [ [ 0.072, 0.018, 0.045 ], [ 0.1, 0.028, 0.062 ], [ 0.045, 0.012, 0.032 ] ], [ 0.5, 0.45, 0.5 ], [ 2, 2.2, 1.7 ], 0.13 ),
	black: glazed( [ [ 0.012, 0.0105, 0.0105 ], [ 0.017, 0.014, 0.013 ], [ 0.009, 0.0085, 0.009 ] ], [ 0.7, 0.7, 0.75 ], [ 3.6, 2.6, 1.7 ], 0.1 ),
	white: glazed( [ [ 0.62, 0.6, 0.5 ], [ 0.68, 0.655, 0.56 ], [ 0.55, 0.54, 0.45 ] ], [ 0.82, 0.86, 0.72 ], [ 1.05, 1.02, 0.98 ], 0.12 ),
	brown: glazed( [ [ 0.17, 0.052, 0.014 ], [ 0.21, 0.07, 0.02 ], [ 0.125, 0.036, 0.01 ] ], [ 0.5, 0.42, 0.4 ], [ 1.8, 2.2, 2.4 ], 0.12 ),
} as const;

const SEVENTH = { long: 0.288, r: 0.064, t: 0.013, underLong: 0.32, wide: 0.224, high: 0.0416, drop: 0.054, apart: 0.238, shown: 0.112, lifted: 0.035 };
const YELLOW = tiles( GLAZES.yellow, SEVENTH, ENDS.coiled, TONGUES.dragon, { skin: redLime } );

/** A tile's end as it comes out of the ground: the disc, with a stub of the tile it was pressed onto. */
function found( of: Omit<Carved, 'form' | 'marks'>, drawing: readonly Stroke[], radius: number ): { part: Carved; radius: number; stub: number } {

	const r = radius - 0.002, t = 0.0145, stub = 0.036;
	return { radius, stub, part: { ...of, marks: DRAWN, fine: 0.0008, chips: { per: 9, deep: [ 0.0005, 0.009 ], long: [ 3, 8 ] }, form: { kind: 'joined', soft: 0.005, of: [
		{ form: { kind: 'turned', arc: Math.PI * 0.94, straight: true, line: [ [ 0, r ], [ stub, r ], [ stub, r - t ], [ 0, r - t ] ] } },
		{ form: { kind: 'turned', straight: true, line: [ [ - 0.017, 0 ], [ - 0.017, radius ], [ 0.002, radius ], [ 0.002, 0 ] ] }, carved: [ { on: 'near', of: laid( drawing, { size: radius } ) } ] },
	] } } };

}
/** grey clay that lay in the ground for two thousand years: buff, with the earth still on it */
const DUG = { ...FIRED, burnt: { colour: [ 0.13, 0.125, 0.115 ], share: 0.35, shaded: 0 }, skin: { ...greyTile.skin, beds: [ [ 0.32, 0.29, 0.235 ], [ 0.27, 0.25, 0.21 ], [ 0.38, 0.34, 0.27 ] ], grime: { colour: [ 0.26, 0.19, 0.115 ], most: 0.75, from: 0.05 }, coats: [ { colour: [ [ 0.42, 0.33, 0.215 ], [ 0.35, 0.26, 0.16 ] ], share: 0.4, cover: 0.6, length: 0.03, hollow: 0.8, roughness: 0.95 } ] } } as const satisfies Omit<Carved, 'form' | 'marks'>;
const FOUND = [ found( DUG, ENDS.clouds, 0.079 ), found( DUG, ENDS.words, 0.082 ), found( FIRED, ENDS.lotus, 0.068 ), found( FIRED, ENDS.beast, 0.06 ), found( GLAZES.yellow, ENDS.coiled, 0.08 ), found( GLAZES.green, ENDS.lotus, 0.072 ) ];

/** The small tile of the south, and what ends its rows: a fan that hangs from the covering one, a tongue from the hollow one. */
const SMALL_BENT = { long: 0.185, wide: 0.176, high: 0.041, t: 0.011 };
function small(): { end: Carved; drip: Carved } {

	const { long, wide, high, t } = SMALL_BENT, { form, radius, arc: round } = hollowTile( long, wide, high, t, 0.016 ), half = wide / 2, line = tongueLine( high / half, 1.02 ), low = radius * Math.cos( round / 2 ), fan = fanLine( radius, round / 2, 0.052 );
	return {
		end: { ...FIRED, marks: DRAWN, chips: SPARING, fine: 0.0009, form: { kind: 'joined', soft: 0.003, of: [ { form, at: [ 0, - radius, 0 ] }, { form: { kind: 'sawn', line: fan, thick: 0.011 }, at: [ 0.002, - radius, 0 ], turn: [ 0, - Math.PI / 2, 0 ], carved: [ { on: 'front', of: [ bordered( fanLine( radius - 0.003, round / 2 - 0.035, 0.045 ), 0.0016, 0.0022 ), ...laid( flower( 1, [ 8, 6 ], 0.3 ), { at: [ 0, radius - 0.025 ], size: 0.014 } ), ...[ - 1, 1 ].flatMap( ( k ) => laid( vine( 1, 0.26, { high: 0.07, wide: 0.022 } ), { at: [ k * 0.045, radius - 0.034 ], turn: - k * 0.4, size: 0.056, flip: k < 0 } ) ) ] } ] } ] } },
		drip: { ...FIRED, marks: DRAWN, chips: SPARING, fine: 0.0009, form: { kind: 'joined', soft: 0.003, of: [ { form, at: [ 0, - radius, 0 ] }, { form: { kind: 'sawn', line: line.map( ( p ): Point => [ p[ 0 ] * half, p[ 1 ] * half ] ), thick: 0.011 }, at: [ 0.003, low - radius, 0 ], turn: [ Math.PI, Math.PI / 2, 0.12 ], carved: [ { on: 'front', of: laid( [ bordered( line.map( ( [ x, y ] ): Point => [ x * 0.955, y * 0.96 - 0.012 ] ), 0.022, 0.035 ), ...laid( TONGUES.flower, { at: [ 0, - 0.3 * high / half ] } ) ], { size: half } ) } ] } ] } },
	};

}

/** The same as a set for a whole roof: both layers are one tile, the upper one lying on its hollow side, lapped like the lower. */
function smallSet(): TileSet {

	const { long, wide, high, t } = SMALL_BENT, { form, radius } = hollowTile( long, wide, high, t, 0.016 ), one: Carved = { ...FIRED, marks: DRAWN, form: { kind: 'joined', of: [ { form, at: [ 0, - radius, 0 ] } ] } }, half = wide / 2;
	return {
		...GREY, ...small(), cover: one, under: one,
		fill: { ...GREY.fill, form: { kind: 'run', straight: true, long, line: [ [ - half + 0.002, - 0.006 ], [ - half + 0.008, 0.022 ], [ 0, 0.05 ], [ half - 0.008, 0.022 ], [ half - 0.002, - 0.006 ] ] } },
		row: { long, radius: high, under: long, shown: 0.06, bare: 0.06, thick: t, apart: 0.232, lifted: 0.024, hollow: radius },
	};

}

/** A ridge of the north-west: blocks with mouldings above and below and peonies in relief between them, each flower and leaf in its own glaze. */
const GREENS: Colour = [ 0.026, 0.15, 0.058 ], GOLDS: Colour = [ 0.55, 0.27, 0.03 ], PALE: Colour = [ 0.62, 0.57, 0.42 ], BLUES: Colour = [ 0.013, 0.13, 0.2 ];
const inColour = ( strokes: readonly Stroke[], colour: number ): Stroke[] => strokes.map( ( k ) => ( { ...k, paint: [ [ colour, 1 ] ] } ) );
const PEONIES: Stroke[] = [
	...inColour( vine( 0.4, 0.062, { high: 0.012, wide: 0.0048 } ), 0 ),
	...[ - 1, 1 ].flatMap( ( k ) => [ ...[ 0.5, 1.5, 2.5, 3.6, 4.6, 5.6 ].flatMap( ( a, i ) => inColour( laid( peonyLeaf( 0.2 ), { at: [ k * 0.1 + 0.03 * Math.cos( a ), k * 0.004 + 0.03 * Math.sin( a ) ], turn: a + 0.25 * k, size: 0.042 + 0.006 * ( i % 2 ) } ), 0 ) ), ...inColour( laid( peony( 1, 0.42, 3 + k ), { at: [ k * 0.1, k * 0.004 ], size: 0.047 } ), k > 0 ? 2 : 1 ) ] ),
];
const RIDGE = {
	block: { ...GLAZES.green, marks: [], chips: SPARING, fine: 0.0014, form: { kind: 'run', long: 0.4, line: [ [ - 0.075, 0 ], [ - 0.075, 0 ], [ 0.075, 0 ], [ 0.075, 0 ], [ 0.08, 0.012 ], [ 0.075, 0.026 ], [ 0.064, 0.032 ], [ 0.064, 0.032 ], [ 0.057, 0.043 ], [ 0.057, 0.043 ], [ 0.057, 0.177 ], [ 0.057, 0.177 ], [ 0.064, 0.188 ], [ 0.064, 0.188 ], [ 0.077, 0.195 ], [ 0.081, 0.21 ], [ 0.077, 0.224 ], [ 0.05, 0.23 ], [ 0.05, 0.23 ], [ - 0.05, 0.23 ], [ - 0.05, 0.23 ], [ - 0.077, 0.224 ], [ - 0.081, 0.21 ], [ - 0.077, 0.195 ], [ - 0.064, 0.188 ], [ - 0.064, 0.188 ], [ - 0.057, 0.177 ], [ - 0.057, 0.177 ], [ - 0.057, 0.043 ], [ - 0.057, 0.043 ], [ - 0.064, 0.032 ], [ - 0.064, 0.032 ], [ - 0.075, 0.026 ], [ - 0.08, 0.012 ] ] }, carved: [ { on: 'front', of: laid( PEONIES, { at: [ 0, 0.11 ] } ), every: 0.4, paints: [ { colour: GREENS }, { colour: GOLDS }, { colour: PALE }, { colour: BLUES } ], ground: 3 } ] },
	strip: { ...GLAZES.yellow, marks: [], chips: SPARING, fine: 0.0014, form: { kind: 'run', long: 0.4, line: [ [ - 0.1, 0 ], [ - 0.1, 0 ], [ 0.1, 0 ], [ 0.1, 0 ], [ 0.106, 0.012 ], [ 0.1, 0.026 ], [ 0.085, 0.031 ], [ 0.085, 0.031 ], [ - 0.085, 0.031 ], [ - 0.085, 0.031 ], [ - 0.1, 0.026 ], [ - 0.106, 0.012 ] ] } },
	// what shuts the hollow between two rows of round tiles under the ridge
	plug: { ...GLAZES.green, marks: [], chips: SPARING, fine: 0.0014, form: { kind: 'sawn', thick: 0.016, line: [ [ - 0.118, 0.01 ], [ - 0.118, 0.01 ], [ - 0.118, - 0.03 ], [ - 0.118, - 0.03 ], [ - 0.1, - 0.032 ], [ - 0.075, - 0.052 ], [ - 0.062, - 0.082 ], [ - 0.055, - 0.1 ], [ 0, - 0.118 ], [ 0.055, - 0.1 ], [ 0.062, - 0.082 ], [ 0.075, - 0.052 ], [ 0.1, - 0.032 ], [ 0.118, - 0.03 ], [ 0.118, - 0.03 ], [ 0.118, 0.01 ], [ 0.118, 0.01 ] ] } },
} as const satisfies Record<string, Carved>;

/** What closes the top of a round roof: a ball on a lotus, turned in one line. */
const FINIAL: Carved = {
	...GLAZES.yellow, marks: [], chips: SPARING, fine: 0.0014, form: { kind: 'turned', line: [ [ 0, 0.2 ], [ 0, 0.2 ], [ 0.035, 0.2 ], [ 0.035, 0.2 ], [ 0.045, 0.187 ], [ 0.055, 0.186 ], [ 0.07, 0.189 ], [ 0.1, 0.186 ], [ 0.122, 0.168 ], [ 0.13, 0.14 ], [ 0.13, 0.14 ], [ 0.14, 0.142 ], [ 0.147, 0.136 ], [ 0.15, 0.122 ], [ 0.15, 0.122 ], [ 0.165, 0.112 ], [ 0.19, 0.112 ], [ 0.2, 0.122 ], [ 0.2, 0.122 ], [ 0.204, 0.136 ], [ 0.21, 0.142 ], [ 0.22, 0.14 ], [ 0.22, 0.14 ], [ 0.23, 0.17 ], [ 0.255, 0.187 ], [ 0.285, 0.189 ], [ 0.3, 0.18 ], [ 0.3, 0.18 ], [ 0.31, 0.11 ], [ 0.335, 0.088 ], [ 0.35, 0.095 ], [ 0.35, 0.095 ], [ 0.375, 0.135 ], [ 0.43, 0.172 ], [ 0.5, 0.176 ], [ 0.56, 0.146 ], [ 0.6, 0.095 ], [ 0.625, 0.05 ], [ 0.66, 0.022 ], [ 0.69, 0 ] ] },
	carved: [
		{ on: 'round', times: 14, of: laid( lobedPetal( 0, 1, 0.56, 0.15 ), { at: [ 0, 0.232 ], size: 0.062 } ) }, { on: 'round', times: 14, of: laid( lobedPetal( 0, 1, 0.52, 0.15 ), { at: [ 0, 0.118 ], turn: Math.PI, size: 0.066 } ) },
	],
};

/** The file of beasts, each on the piece of round tile it was made with; the horned one behind them; what swallows the ridge's end. */
// (two hundred years on a roof: the glaze gone to amber, soot and dust lying in every fold)
const OLD_YELLOW = GLAZES.yellow.layers!.map( ( l ) => ( { ...l, ran: { low: [ 0.4, 0.23, 0.14 ] as Colour, high: [ 1.15, 1.25, 1.5 ] as Colour }, skin: { ...l.skin, beds: [ [ 0.44, 0.172, 0.012 ], [ 0.5, 0.225, 0.02 ], [ 0.36, 0.128, 0.009 ] ] as Colour[], grime: { colour: [ 0.05, 0.034, 0.02 ] as Colour, most: 0.88, from: 0.07 }, coats: [ { colour: [ [ 0.24, 0.17, 0.095 ], [ 0.13, 0.092, 0.055 ] ] as [ Colour, Colour ], share: 0.34, cover: 0.5, length: 0.06, hollow: 1, roughness: 0.72 } ] } } ) );
const MODELLED = { ...GLAZES.yellow, layers: OLD_YELLOW, marks: [], chips: { per: 1.2, deep: [ 0.0004, 0.004 ], long: [ 3, 8 ] }, edge: 0.0022, fine: 0.0013 } as const satisfies Omit<Carved, 'form'>;
const TALL = 0.27, BEASTS = {
	file: ( [ 'rider', 'dragon', 'phoenix', 'lion', 'horse' ] as const ).map( ( name ): Carved => ( { ...MODELLED, form: { kind: 'joined', soft: 0.004, of: sized( RIDGE_BEASTS[ name ], name === 'rider' ? 1.1 * TALL : TALL ) } } ) ),
	horned: { ...MODELLED, form: { kind: 'joined', soft: 0.005, of: [ ...sized( hornedBeast(), 0.44, [ 0, 0.05, 0 ] ), { form: { kind: 'box', size: [ 0.27, 0.075, 0.14 ] }, at: [ 0, 0.03, 0 ], carved: ( [ 'front', 'back' ] as const ).map( ( on ) => ( { on, of: [ - 0.062, 0.062 ].flatMap( ( x ) => laid( cloud( 0.007, 0.0045 ), { at: [ x, - 0.004 ], size: 0.8 } ) ) } ) ) } ] } } as Carved,
	eater: { ...MODELLED, fine: 0.0021, edge: 0.004, form: { kind: 'joined', soft: 0.01, of: ridgeEater() } } as Carved,
};

export const TILES = { beasts: BEASTS, materials: MATERIALS, grey: GREY, yellow: YELLOW, glazes: GLAZES, found: FOUND, small: greyTile, smallEnds: small(), smallSet: smallSet(), ridge: RIDGE, finial: FINIAL };

/** A roof seen at its eave: `across` rows of tiles, `up` round ones to a row. */
function eave( build: Build, set: TileSet, seed: number, across: number, up: number, bearing: { age: number; damp: number }, { pitch = 0.46, capped = false } = {} ): void {

	const s = build.structure( bearing, seed ), { row } = set, U: Vec = [ 0, Math.sin( pitch ), - Math.cos( pitch ) ], O: Vec = [ 0, Math.cos( pitch ), Math.sin( pitch ) ], IN: Vec = [ 0, - O[ 1 ], - O[ 2 ] ], base: Vec = [ 0, 0.5, 0 ];
	const deep = up * row.long, tilt = row.thick * 1.12 / row.shown;
	for ( let i = 0; i <= across; i ++ ) {

		const x = ( i - across / 2 ) * row.apart, own = jog( s, 0.002 );
		// the hollow ones, each on the back of the one below it
		if ( i < across ) for ( let k = 0, at = - 0.05; at < deep; k ++, at += row.shown ) {

			const way = from( U, O, - tilt + jog( s, 0.008 ) ), place = from( from( base, X, x + row.apart / 2 + own + jog( s, 0.0025 ) ), U, at + jog( s, 0.003 ), O, jog( s, 0.0008 ) );
			s.place( k ? carved( s, 'hollow tile', set.under, 8 ) : carved( s, 'drip tile', set.drip, 5 ), place, [ way[ 0 ] + jog( s, 0.012 ), way[ 1 ], way[ 2 ] ], IN, { older: jog( s, 0.15 ) } );

		}
		for ( let k = 0; k < up; k ++ ) {

			const at = k * row.long - 0.035, high = row.lifted + row.radius + 0.004, place = from( from( base, X, x + own + jog( s, 0.0012 ) ), U, at, O, high + jog( s, 0.0012 ) );
			s.place( k ? carved( s, 'round tile', set.cover, 8 ) : carved( s, 'end tile', set.end, 5 ), place, [ U[ 0 ] + jog( s, 0.008 ), U[ 1 ], U[ 2 ] ], [ jog( s, 0.03 ), O[ 1 ], O[ 2 ] ], { older: jog( s, 0.15 ) } );
			s.place( carved( s, 'bed', set.fill, 4 ), from( from( base, X, x + own ), U, at + row.long / 2 + 0.004, O, 0 ), U, O );
			if ( capped && k === 0 ) s.place( carved( s, 'cap', set.cap, 4 ), from( from( base, X, x + own ), U, at + 0.16, O, high - 0.001 ), O, U );

		}

	}

}

/** The eave of a house in the south: small tiles hollow side up, others hollow side down over the joints, three deep everywhere. */
function smallEave( build: Build, tile: Block, { end, drip }: { end: Carved; drip: Carved }, seed: number, across: number, up: number, pitch = 0.47 ): void {

	const s = build.structure( { age: 0.65, damp: 0.2 }, seed ), U: Vec = [ 0, Math.sin( pitch ), - Math.cos( pitch ) ], O: Vec = [ 0, Math.cos( pitch ), Math.sin( pitch ) ], IN: Vec = [ 0, - O[ 1 ], - O[ 2 ] ], base: Vec = [ 0, 0.5, 0 ], { long, t, high } = SMALL_BENT, apart = 0.232, shown = 0.06, tilt = 1.08 * t / shown;
	const tileOf = () => block( s, 'small tile', tile, 24 );
	for ( let i = 0; i <= across; i ++ ) for ( let k = 0; k < up; k ++ ) {

		const x = ( i - across / 2 ) * apart, at = k * shown - 0.03, lean = - tilt + jog( s, 0.02 ), way = from( U, O, lean, X, jog( s, 0.03 ) ), older = { older: jog( s, 0.25 ) };
		// (the thin end of a hollow one lies below, of a covering one above; a tile is laid by its middle, an end piece by its lower end)
		if ( i < across ) {

			const low = from( from( base, X, x + apart / 2 + jog( s, 0.004 ) ), U, at + jog( s, 0.005 ), O, jog( s, 0.0015 ) );
			if ( k ) s.place( tileOf(), from( low, way, long / 2, O, 0 ), [ - way[ 0 ], - way[ 1 ], - way[ 2 ] ], IN, older );
			else s.place( carved( s, 'small drip', drip, 5 ), from( low, U, - 0.012 ), way, IN, older );

		}
		const top = from( from( base, X, x + jog( s, 0.004 ) ), U, at - 0.012 + jog( s, 0.005 ), O, high + 0.021 + jog( s, 0.0015 ) );
		if ( k ) s.place( tileOf(), from( top, way, long / 2, O, 0 ), way, O, older );
		else s.place( carved( s, 'small end', end, 5 ), from( top, U, - 0.012 ), way, O, older );

	}

}

export const TILE_SAMPLES: Readonly<Record<string, Sample<typeof TILES>>> = {
	greyroof: ( build, { grey }, seed ) => eave( build, grey, seed, 5, 4, { age: 0.6, damp: 0.12 } ),
	yellowroof: ( build, { yellow }, seed ) => eave( build, yellow, seed, 4, 3, { age: 0.4, damp: 0.03 }, { capped: true } ),
	// eight round tiles, each from another kiln
	glazes: ( build, { yellow, glazes }, seed ) => {

		const s = build.structure( { age: 0.15, damp: 0 }, seed );
		Object.entries( glazes ).forEach( ( [ name, glaze ], k ) => {

			const lie = 0.1 + jog( s, 0.02 ), way: Vec = [ jog( s, 0.03 ), 0.02, - 1 ];
			s.place( carved( s, `${ name } tile`, { ...yellow.cover, ...glaze }, 2 ), [ ( k - 3.5 ) * 0.142 + jog( s, 0.003 ), yellow.row.radius, 0.14 + lie * 0.1 ], way, [ jog( s, 0.03 ), 1, 0 ] );

		} );

	},
	// what is left of six roofs, from the Han to the Qing, laid out on a table: each rests on its rim and its stub
	tileends: ( build, { found: all }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0 }, seed );
		all.forEach( ( { part, radius, stub }, k ) => {

			const lean = Math.atan( stub / 2 / radius ) + 0.02, turned = jog( s, 0.12 ), c = Math.cos( turned ), n = Math.sin( turned );
			s.place( carved( s, `end ${ k }`, part, 1 ), [ ( k % 3 - 1 ) * 0.19 + jog( s, 0.006 ), radius * Math.sin( lean ) + 0.002, ( Math.floor( k / 3 ) - 0.5 ) * 0.19 + jog( s, 0.006 ) ], [ - n * Math.sin( lean ), - Math.cos( lean ), - c * Math.sin( lean ) ], [ - n * Math.cos( lean ), Math.sin( lean ), - c * Math.cos( lean ) ] );

		} );

	},
	smalltiles: ( build, { small: tile, smallEnds }, seed ) => smallEave( build, tile, smallEnds, seed, 6, 13 ),
	ridge: ( build, { ridge, yellow }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.05 }, seed ), pitch = 0.62, D: Vec = [ 0, - Math.sin( pitch ), Math.cos( pitch ) ], U: Vec = [ 0, - D[ 1 ], - D[ 2 ] ], O: Vec = [ 0, Math.cos( pitch ), Math.sin( pitch ) ], { row } = yellow, top = 0.42, rows = 6;
		for ( let i = 0; i < 4; i ++ ) {

			const x = ( i - 1.5 ) * 0.402;
			s.place( carved( s, 'ridge strip', ridge.strip, 3 ), [ x + 0.05, top, 0 ], [ 1, jog( s, 0.003 ), jog( s, 0.003 ) ], Y );
			s.place( carved( s, 'ridge block', ridge.block, 4 ), [ x, top + 0.032, jog( s, 0.0015 ) ], [ 1, jog( s, 0.003 ), jog( s, 0.003 ) ], Y );

		}
		for ( let i = 0; i < 6; i ++ ) s.place( carved( s, 'round tile', yellow.cover, 8 ), [ - 0.8 + i * row.long, top + 0.032 + 0.23 + row.radius - 0.004, 0 ], [ 1, jog( s, 0.003 ), jog( s, 0.004 ) ], Y );
		for ( let i = 0; i <= rows; i ++ ) {

			const x = ( i - rows / 2 ) * row.apart, head: Vec = [ x, top - 0.006, 0.075 ];
			for ( let k = 0; k < 2; k ++ ) s.place( carved( s, 'round tile', yellow.cover, 8 ), from( from( head, D, ( k + 1 ) * row.long ), O, jog( s, 0.001 ) ), U, O, { older: jog( s, 0.15 ) } );
			if ( i === rows ) continue;
			s.place( carved( s, 'ridge plug', ridge.plug, 3 ), [ x + row.apart / 2, top - 0.002, 0.088 ], X, [ 0, 1, 0.12 ] );
			for ( let k = 0; k < 6; k ++ ) s.place( carved( s, 'hollow tile', yellow.under, 8 ), from( from( head, X, row.apart / 2 ), D, 0.02 + k * row.shown + row.shown, O, - row.lifted - row.radius - 0.004 ), from( U, O, - row.thick * 1.12 / row.shown ), [ 0, - O[ 1 ], - O[ 2 ] ], { older: jog( s, 0.15 ) } );

		}

	},
	finial: ( build, { finial }, seed ) => { const s = build.structure( { age: 0.3, damp: 0 }, seed ); s.place( carved( s, 'finial', finial, 1 ), [ 0, 0, 0 ], Y, Z ); },
	// the end of a hip, seen from the side: the file of beasts on its crest
	beasts: ( build, { beasts, yellow, ridge }, seed ) => {

		const s = build.structure( { age: 0.3, damp: 0.03 }, seed ), slope = 0.2, D: Vec = [ Math.cos( slope ), - Math.sin( slope ), 0 ], O: Vec = [ Math.sin( slope ), Math.cos( slope ), 0 ], U: Vec = [ - D[ 0 ], - D[ 1 ], 0 ], base: Vec = [ 0, 0.42, 0 ], { row } = yellow, far = 0.76;
		for ( let i = 0; i < 6; i ++ ) s.place( i ? carved( s, 'round tile', yellow.cover, 6 ) : carved( s, 'end tile', yellow.end, 2 ), from( base, D, far - i * row.long, O, 0.034 + row.radius ), U, O, { older: jog( s, 0.1 ) } );
		for ( let i = 0; i < 5; i ++ ) s.place( carved( s, 'ridge strip', ridge.strip, 3 ), from( base, D, far - 0.22 - i * 0.402, O, 0.003 ), D, O, { older: jog( s, 0.1 ) } );
		for ( let i = 0; i < 5; i ++ ) s.place( carved( s, 'ridge foot', { ...ridge.strip, form: { kind: 'box', size: [ 0.4, 0.09, 0.13 ] } }, 3 ), from( base, D, far - 0.26 - i * 0.402, O, - 0.044 ), D, O );
		beasts.file.forEach( ( part, k ) => s.place( carved( s, `beast ${ k }`, part, 1 ), from( base, D, far - 0.1 - k * 0.205, O, 0.034 + row.radius - 0.008 ), [ jog( s, 0.03 ), 0, - 1 ], O ) );
		s.place( carved( s, 'horned', beasts.horned, 1 ), from( base, D, far - 1.27, O, 0.034 + row.radius - 0.012 ), D, O );

	},
	ridgeend: ( build, { beasts, ridge, yellow }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.04 }, seed ), { row } = yellow, foot = 0.2;
		s.place( carved( s, 'eater', beasts.eater, 1 ), [ - 0.47, foot, 0 ], X, Y );
		for ( let i = 0; i < 5; i ++ ) s.place( carved( s, 'ridge strip', ridge.strip, 3 ), [ - 0.66 + i * 0.402, foot - 0.032, 0 ], X, Y );
		for ( let i = 0; i < 3; i ++ ) s.place( carved( s, 'ridge block', ridge.block, 3 ), [ 0.13 + i * 0.402, foot, 0 ], X, Y );
		for ( let i = 0; i < 4; i ++ ) s.place( carved( s, 'round tile', yellow.cover, 6 ), [ - 0.02 + i * row.long, foot + 0.23 + row.radius - 0.004, 0 ], X, Y );

	},
};
