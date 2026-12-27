// The brickmaker's and the tiler's parts of medieval Europe: walls and floors.
//
// Three crafts: the great red bricks of the Baltic coast with their black glazed headers and moulded
// courses, the small bricks that fill an oak frame, and floor tiles with a pattern of white clay pressed
// into the red one under a lead glaze.
import type { MasonryBlock as Block, Carved, Carving, Paint, PartMaterial, Point, DrawnStroke as Stroke, Timber, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { arc, disc, growCarved, laid, ringed } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Plane, type Sample, X, Y, bedded, block, carved, jog, lying, spot, standing, timber, way } from '../Laying.ts';
import { ADZED, GREAT_STEM, GLAZE, JOINER, type Mineral, OAK, glazed, kept } from '../Making.ts';

const { brick, mortar } = COMMON, clay = COMMON.materials.clay as Mineral;

const MATERIALS: Record<string, PartMaterial> = {
	// brick high on a wall: little grows on it
	clay: { ...clay, weathering: { ...clay.weathering, lichen: { ...clay.weathering.lichen, share: 0.02 } } },
	lime: COMMON.materials.lime, glaze: { ...GLAZE, finish: { shine: 0.7, grain: 0.08 } },
	// a glaze that feet have walked dull
	trodden: { ...GLAZE, finish: { shine: 0.42, grain: 0.2 }, weathering: { ...GLAZE.weathering, grime: { colour: [ 0.1, 0.08, 0.055 ], open: 0.1, low: 0.6 }, lichen: { ...GLAZE.weathering.lichen, share: 0 } } },
	oak: kept( OAK[ 0 ] ), oakEnd: kept( OAK[ 1 ] ),
};

/** The brick of a northern church, 285 by 140 by 95 mm: clay thrown into a sanded box by hand and struck off, from orange to violet by its place in the kiln. */
const GOTHIC: Block = {
	...brick, size: [ 0.285, 0.095, 0.138 ], differ: 0.011, askew: 0.007, bowed: 0.0016, twisted: 0.008, edge: [ 0.0016, 0.0062 ], ragged: { size: 0.006, high: 0.0009 },
	chips: { per: 4, deep: [ 0.0006, 0.0058 ], long: [ 3, 9 ], corners: 0.12, corner: [ 0.002, 0.009 ], broken: 0 }, cracks: { size: 0.09, wide: 0.0011, deep: 0.003, share: 0.22 },
	face: { grain: { length: 0.06, high: 0.0012, fall: 0.65, least: 0.0014 }, pits: [ { every: 0.016, radius: [ 0.0007, 0.0042 ], deep: 0.8, share: 0.34, crowd: 0.06 } ] },
	marks: [ { kind: 'folds', on: [ 'sides', 'ends' ], apart: 0.02, long: 0.07, deep: 0.0013, share: 0.42 } ], grit: { every: 0.0017, size: 0.0009, colour: [ 0.42, 0.25, 0.17 ], share: 0.3 },
	skin: {
		...brick.skin, beds: [ [ 0.295, 0.092, 0.05 ], [ 0.262, 0.082, 0.047 ], [ 0.32, 0.114, 0.062 ], [ 0.21, 0.07, 0.047 ], [ 0.285, 0.105, 0.064 ], [ 0.305, 0.098, 0.05 ] ], differ: 0.1, drift: [ 0.07, 0.12 ],
		grime: { colour: [ 0.08, 0.045, 0.034 ], most: 0.7, from: 0.2 }, edge: 0.14,
		coats: [
			{ colour: [ [ 0.5, 0.38, 0.3 ], [ 0.6, 0.52, 0.43 ] ], share: 0.08, cover: 0.3, length: 0.06, gather: [ 0.3, 0.8 ], roughness: 0.95 }, { colour: [ [ 0.13, 0.07, 0.055 ], [ 0.09, 0.055, 0.045 ] ], share: 0.34, cover: 0.42, length: 0.08, gather: [ 0.3, 0.6 ], roughness: 0.92 },
			// (soot smeared over it, and crumbs of yellow marl that were in the clay)
			{ colour: [ [ 0.16, 0.135, 0.12 ], [ 0.095, 0.085, 0.08 ] ], share: 0.42, cover: 0.45, length: 0.035, hollow: 0.5, gather: [ 0.2, 0.6 ], roughness: 0.93 }, { colour: [ [ 0.5, 0.37, 0.19 ], [ 0.6, 0.5, 0.31 ] ], share: 0.11, cover: 0.75, length: 0.0065, sharp: 2.4, gather: [ 0.05, 0.6 ], roughness: 0.94 },
		],
	},
	burnt: { colour: [ 0.14, 0.05, 0.045 ], share: 0.16, shaded: 0 }, fresh: { colour: [ 0.38, 0.12, 0.058 ], share: 0.7 }, fine: 0.0012,
};
const HEADER: Block = { ...GOTHIC, size: [ 0.138, 0.095, 0.2 ] };
/** black with iron and manganese, green or brown where it ran thin over an edge */
const BLACK = glazed( [ [ 0.0145, 0.0125, 0.0095 ], [ 0.021, 0.019, 0.011 ], [ 0.012, 0.0125, 0.0105 ], [ 0.026, 0.018, 0.0105 ] ], [ 0.7, 0.7, 0.7 ], [ 3.4, 2.6, 1.6 ], 0.05 );
const DIPPED = { surface: BLACK.surface, layers: BLACK.layers, skin: GOTHIC.skin, burnt: undefined, cracks: undefined, grit: undefined, marks: [], face: { grain: { length: 0.05, high: 0.0009, fall: 0.8, least: 0.002 }, pits: [ { every: 0.013, radius: [ 0.0004, 0.0014 ], deep: 0.6, share: 0.2, crowd: 0.05 } ] } } as const;
const GOTHIC_BED: Block = { ...mortar, size: [ 1, 1, 0.1 ], skin: { ...mortar.skin, beds: [ [ 0.38, 0.345, 0.285 ], [ 0.33, 0.3, 0.245 ], [ 0.43, 0.39, 0.325 ] ], grime: { ...mortar.skin.grime, most: 0.5 } }, face: { grain: { length: 0.04, high: 0.0026, fall: 0.75, least: 0.002 }, pits: [ { every: 0.013, radius: [ 0.0007, 0.0026 ], deep: 0.7, share: 0.3, crowd: 0.05 } ] } };
/** A course that steps out: a hollow under a round, pressed in a box of that shape. */
const ROLL: Carved = {
	...GOTHIC, edge: 0.0028, warped: { length: 0.12, high: 0.0014 }, chips: { per: 3.5, deep: [ 0.0008, 0.008 ], long: [ 3, 9 ] },
	form: { kind: 'run', long: 0.285, line: [ [ - 0.12, 0 ], [ - 0.12, 0 ], [ 0.002, 0 ], [ 0.002, 0 ], [ 0.006, 0.014 ], [ 0.018, 0.025 ], [ 0.032, 0.029 ], [ 0.032, 0.029 ], [ 0.032, 0.035 ], [ 0.032, 0.035 ], [ 0.05, 0.041 ], [ 0.059, 0.06 ], [ 0.051, 0.079 ], [ 0.032, 0.088 ], [ 0.012, 0.095 ], [ 0.012, 0.095 ], [ - 0.12, 0.095 ], [ - 0.12, 0.095 ] ] },
};

/** The brick between timbers, thin and long: four of its thicknesses with their joints make its length, so that it lies in a herringbone. */
const SMALL: Block = {
	...GOTHIC, size: [ 0.224, 0.047, 0.108 ], differ: 0.012, bowed: 0.001, twisted: 0.005, edge: [ 0.0012, 0.004 ], ragged: { size: 0.006, high: 0.0006 }, chips: { ...GOTHIC.chips, per: 5, deep: [ 0.0005, 0.0036 ], corner: [ 0.002, 0.006 ] },
	skin: { ...GOTHIC.skin, beds: [ [ 0.33, 0.112, 0.06 ], [ 0.37, 0.145, 0.08 ], [ 0.27, 0.09, 0.055 ], [ 0.35, 0.125, 0.066 ], [ 0.38, 0.17, 0.1 ] ] },
};
const NOGGING_BED: Block = { ...GOTHIC_BED, skin: { ...GOTHIC_BED.skin, beds: [ [ 0.38, 0.325, 0.24 ], [ 0.33, 0.28, 0.2 ], [ 0.42, 0.36, 0.275 ] ] } };
const POST: Timber = { ...JOINER, wood: 'oak', end: 'oakEnd', stem: { ...GREAT_STEM, radius: 0.24, strays: 0.02, bends: 1.1 }, size: [ 1, 0.15, 0.14 ], heart: { up: [ - 0.05, 0.05 ], across: [ - 0.05, 0.05 ] }, broad: ADZED, narrow: ADZED, bowed: 0.003, wound: 0.008, edge: [ 0.0018, 0.0075 ], checks: { per: 3, long: [ 0.12, 0.8 ], wide: [ 0.0008, 0.0045 ], deep: [ 0.2, 0.8 ] }, fine: [ 0.0028, 0.0013 ] };
const PEG: Timber = { ...POST, size: [ 0.06, 0.024, 0.024 ], form: { kind: 'turned', straight: true, line: [ [ - 0.03, 0.0115 ], [ - 0.03, 0.0115 ], [ 0.027, 0.0112 ], [ 0.03, 0.0095 ] ] }, broad: { kind: 'split', long: 0.05, wide: 0.004, high: 0.0004 }, checks: { ...POST.checks, per: 0 }, fine: [ 0.0014, 0.0009 ] };

// ---- the floor: every drawing fills a square from - 1 to 1

const WHITE = 1, INLAID = { high: 0.0035, cut: true, swell: 'flat', paint: [ [ WHITE, 1 ] ] } as const, CLAY = { high: 0.0035, cut: true, swell: 'flat', paint: [ [ 0, 1 ] ] } as const;
const inlay = ( line: Point[], more: Partial<Stroke> = {} ): Stroke => ( { line, filled: true, ...INLAID, ...more } ), band = ( line: Point[], wide: number | number[], more: Partial<Stroke> = {} ): Stroke => ( { line, wide, ...INLAID, ...more } );
const mirrored = ( strokes: Stroke[] ): Stroke[] => [ ...strokes, ...laid( strokes, { flip: true } ) ];
/** A lily: a spear between two leaves that turn over, tied across, its feet below. */
const LILY: Stroke[] = [
	inlay( [ [ 0, 0.86 ], [ 0, 0.86 ], [ 0.12, 0.66 ], [ 0.2, 0.42 ], [ 0.17, 0.16 ], [ 0.08, - 0.13 ], [ - 0.08, - 0.13 ], [ - 0.17, 0.16 ], [ - 0.2, 0.42 ], [ - 0.12, 0.66 ] ] ),
	...mirrored( [
		inlay( [ [ 0.14, - 0.13 ], [ 0.14, - 0.13 ], [ 0.23, 0.12 ], [ 0.31, 0.36 ], [ 0.47, 0.51 ], [ 0.66, 0.48 ], [ 0.77, 0.3 ], [ 0.75, 0.1 ], [ 0.63, - 0.03 ], [ 0.5, - 0.02 ], [ 0.47, 0.09 ], [ 0.56, 0.14 ], [ 0.57, 0.25 ], [ 0.48, 0.27 ], [ 0.39, 0.14 ], [ 0.31, - 0.13 ], [ 0.31, - 0.13 ] ] ),
		inlay( [ [ 0.1, - 0.29 ], [ 0.1, - 0.29 ], [ 0.26, - 0.29 ], [ 0.26, - 0.29 ], [ 0.32, - 0.42 ], [ 0.46, - 0.46 ], [ 0.5, - 0.58 ], [ 0.38, - 0.66 ], [ 0.23, - 0.58 ], [ 0.14, - 0.44 ] ] ),
	] ),
	band( [ [ - 0.36, - 0.21 ], [ 0.36, - 0.21 ] ], 0.05 ),
	inlay( [ [ - 0.06, - 0.29 ], [ - 0.06, - 0.29 ], [ 0.06, - 0.29 ], [ 0.06, - 0.29 ], [ 0.13, - 0.6 ], [ 0, - 0.86 ], [ 0, - 0.86 ], [ - 0.13, - 0.6 ] ] ),
];
/** A quarter of a disc in each corner: four tiles make a round of them. */
const CORNERS: Stroke[] = [ 0, 1, 2, 3 ].flatMap( ( q ) => laid( [ inlay( [ [ - 1.05, - 1.05 ], [ - 1.05, - 1.05 ], ...arc( - 1, - 1, 0.3, 0, Math.PI / 2, 6 ) ] ) ], { turn: q * Math.PI / 2 } ) );
/** A lion that walks and looks at you, one paw up, his tail over his back. */
const LION: Stroke[] = [
	band( [ [ 0.47, 0.12 ], [ 0.68, 0.3 ], [ 0.62, 0.56 ], [ 0.38, 0.6 ], [ 0.14, 0.5 ], [ - 0.02, 0.62 ] ], [ 0.05, 0.045, 0.04, 0.036, 0.04, 0.03 ] ),
	inlay( [ [ - 0.02, 0.5 ], [ - 0.02, 0.5 ], [ - 0.16, 0.6 ], [ - 0.14, 0.74 ], [ 0.02, 0.82 ], [ 0.02, 0.82 ], [ 0.1, 0.68 ] ] ),
	band( [ [ - 0.36, 0.1 ], [ - 0.12, 0.06 ], [ 0.14, 0.09 ], [ 0.4, 0.07 ] ], [ 0.2, 0.15, 0.12, 0.17 ] ),
	band( [ [ - 0.4, 0 ], [ - 0.62, - 0.1 ], [ - 0.76, 0.02 ], [ - 0.87, 0.05 ] ], [ 0.1, 0.075, 0.06, 0.06 ] ),
	band( [ [ - 0.3, - 0.05 ], [ - 0.32, - 0.34 ], [ - 0.3, - 0.6 ], [ - 0.42, - 0.66 ] ], [ 0.11, 0.072, 0.06, 0.055 ] ),
	band( [ [ 0.32, 0 ], [ 0.16, - 0.24 ], [ 0.24, - 0.42 ], [ 0.16, - 0.62 ], [ 0.04, - 0.66 ] ], [ 0.12, 0.09, 0.062, 0.058, 0.052 ] ),
	band( [ [ 0.45, 0 ], [ 0.5, - 0.24 ], [ 0.64, - 0.4 ], [ 0.58, - 0.61 ], [ 0.46, - 0.66 ] ], [ 0.13, 0.1, 0.064, 0.058, 0.052 ] ),
	...Array.from( { length: 9 }, ( _, k ): Stroke => { const a = 0.4 + k / 9 * 2 * Math.PI; return inlay( [ [ - 0.5 + 0.2 * Math.cos( a - 0.34 ), 0.42 + 0.2 * Math.sin( a - 0.34 ) ], [ - 0.5 + 0.2 * Math.cos( a + 0.34 ), 0.42 + 0.2 * Math.sin( a + 0.34 ) ], [ - 0.5 + 0.35 * Math.cos( a + 0.2 ), 0.42 + 0.35 * Math.sin( a + 0.2 ) ] ] ); } ),
	disc( - 0.5, 0.42, 0.215, INLAID ), disc( - 0.58, 0.47, 0.034, CLAY ), disc( - 0.42, 0.47, 0.034, CLAY ),
	band( [ [ - 0.5, 0.43 ], [ - 0.5, 0.35 ], [ - 0.56, 0.32 ] ], 0.017, CLAY ), band( [ [ - 0.57, 0.27 ], [ - 0.43, 0.27 ] ], 0.015, CLAY ),
	band( [ [ - 0.33, 0.2 ], [ - 0.22, 0.02 ], [ - 0.28, - 0.1 ] ], 0.016, CLAY ), band( [ [ 0.24, 0.16 ], [ 0.27, 0 ], [ 0.36, - 0.09 ] ], 0.016, CLAY ),
];
const ROSE: Stroke[] = [
	band( arc( 0, 0, 0.88, 0, 2 * Math.PI, 36 ), 0.05 ),
	...ringed( [ inlay( [ [ 0.045, 0.27 ], [ 0.12, 0.42 ], [ 0.22, 0.6 ], [ 0.17, 0.73 ], [ 0, 0.69 ], [ - 0.17, 0.73 ], [ - 0.22, 0.6 ], [ - 0.12, 0.42 ], [ - 0.045, 0.27 ] ] ) ], 8 ),
	disc( 0, 0, 0.2, INLAID ), disc( 0, 0, 0.09, CLAY ), ...CORNERS,
];
/** A quarter of a round that four tiles make: its middle is their common corner, a flower there, a ring of beads between two lines, a sprig outside. */
const ROUND: Stroke[] = [
	band( arc( - 1, - 1, 1.72, - 0.1, Math.PI / 2 + 0.1, 24 ), 0.052 ), band( arc( - 1, - 1, 1.32, - 0.1, Math.PI / 2 + 0.1, 20 ), 0.042 ),
	...Array.from( { length: 8 }, ( _, k ) => { const a = ( k + 0.5 ) / 8 * Math.PI / 2; return disc( - 1 + 1.52 * Math.cos( a ), - 1 + 1.52 * Math.sin( a ), 0.075, INLAID ); } ),
	inlay( [ [ - 1.05, - 1.05 ], [ - 1.05, - 1.05 ], ...arc( - 1, - 1, 0.24, 0, Math.PI / 2, 6 ) ] ),
	...[ 0.25, 0.75 ].flatMap( ( t ) => laid( [ inlay( [ [ 0.05, 0.36 ], [ 0.17, 0.62 ], [ 0.24, 0.86 ], [ 0.13, 1.04 ], [ 0, 1.16 ], [ 0, 1.16 ], [ - 0.13, 1.04 ], [ - 0.24, 0.86 ], [ - 0.17, 0.62 ], [ - 0.05, 0.36 ] ] ), band( [ [ 0, 0.5 ], [ 0, 0.95 ] ], [ 0.034, 0.02 ], CLAY ) ], { at: [ - 1, - 1 ], turn: ( t - 1 ) * Math.PI / 2 } ) ),
	...laid( [ inlay( [ [ 0, 0.36 ], [ 0, 0.36 ], [ 0.1, 0.22 ], [ 0.07, 0.04 ], [ - 0.07, 0.04 ], [ - 0.1, 0.22 ] ] ), ...mirrored( [ inlay( [ [ 0.08, 0 ], [ 0.2, 0.14 ], [ 0.35, 0.12 ], [ 0.36, - 0.02 ], [ 0.24, - 0.08 ], [ 0.12, - 0.06 ] ] ) ] ), band( [ [ 0, 0.06 ], [ 0, - 0.17 ] ], [ 0.05, 0.03 ] ) ], { at: [ 0.62, 0.62 ], turn: - Math.PI / 4, size: 0.95 } ),
];

const TILE_SIDE = 0.132, TILE_PAINTS: Paint[] = [ { colour: [ 0.2, 0.056, 0.022 ] }, { colour: [ 0.5, 0.31, 0.105 ] } ];
/** the square itself, so that the red lies wherever nothing is drawn */
const FIELD: Stroke = { line: [ [ - 1.1, - 1.1 ], [ 1.1, - 1.1 ], [ 1.1, 1.1 ], [ - 1.1, 1.1 ] ], straight: true, filled: true, high: 0, paint: [ [ 0, 1 ] ] };
/** A floor tile: red clay, a stamp's hollow filled with white, a lead glaze that makes it brown and honey; `gone`: how much of the glaze feet have taken. */
const floorTile = ( of: readonly Stroke[], gone: number ): Carved => {

	const glaze = glazed( [ [ 0.2, 0.056, 0.022 ], [ 0.235, 0.074, 0.028 ], [ 0.165, 0.046, 0.02 ], [ 0.21, 0.066, 0.022 ] ], [ 0.75, 0.7, 0.65 ], [ 1.15, 1.2, 1.25 ], gone ), layer = glaze.layers![ 0 ], drawing: Carving = { on: 'top', of: laid( [ FIELD, ...of ], { size: TILE_SIDE / 2 } ), paints: TILE_PAINTS, ground: 0 };
	return {
		...glaze, surface: 'trodden', marks: [], form: { kind: 'box', size: [ TILE_SIDE, 0.022, TILE_SIDE ] }, carved: [ drawing ], edge: 0.0016, wears: 0.05, warped: { length: 0.05, high: 0.0008 }, chips: { per: 5, deep: [ 0.0005, 0.0055 ], long: [ 3, 8 ] }, cracks: { size: 0.1, wide: 0.0007, deep: 0.0015, share: 0.1 },
		face: { grain: { length: 0.06, high: 0.0005, fall: 0.8, least: 0.0014 }, pits: [ { every: 0.012, radius: [ 0.0004, 0.0014 ], deep: 0.6, share: 0.2, crowd: 0.05 } ] },
		skin: { ...GOTHIC.skin, beds: [ [ 0.27, 0.088, 0.045 ], [ 0.24, 0.078, 0.042 ], [ 0.3, 0.105, 0.055 ] ], coats: [], grime: { colour: [ 0.1, 0.07, 0.048 ], most: 0.7, from: 0.1 } }, fresh: { colour: [ 0.3, 0.1, 0.05 ], share: 0.4 },
		layers: [ { ...layer, thick: 0.0002, cracks: { size: 0.014, wide: 0.0002, share: 0.12 }, off: { share: gone, flake: 0.005, length: 0.07, ragged: 0.9, rubbed: 0.9 }, skin: { ...layer.skin, differ: 0.2, drift: [ 0.05, 0.16 ], mottle: [ [ 0.014, 0.1 ], [ 0.004, 0.09 ] ], coats: [ { colour: [ [ 0.2, 0.13, 0.08 ], [ 0.26, 0.18, 0.115 ] ], share: 0.3 + 0.8 * gone, cover: 0.34, length: 0.035, gather: [ 0.2, 0.6 ], roughness: 0.72 } ], roughness: [ 0.2, 0.08 ] } } ],
		fine: 0.0009,
	};

};
const DRAWINGS = { lily: [ ...LILY, ...CORNERS ], lion: LION, rose: ROSE, round: ROUND };
const FLOOR = Object.fromEntries( Object.entries( DRAWINGS ).map( ( [ name, of ] ) => [ name, [ floorTile( of, 0.1 ), floorTile( of, 0.34 ) ] ] ) ) as Record<keyof typeof DRAWINGS, Carved[]>;
const FLOOR_BED: Block = { ...mortar, size: [ 1, 1, 0.04 ], skin: { ...mortar.skin, beds: [ [ 0.23, 0.185, 0.13 ], [ 0.18, 0.145, 0.1 ], [ 0.28, 0.225, 0.16 ] ] } };

export const EUROPE_BRICKS = {
	materials: MATERIALS,
	gothic: { stretcher: GOTHIC, header: HEADER, glazed: { ...HEADER, ...DIPPED } as Block, roll: ROLL, glazedRoll: { ...ROLL, ...DIPPED } as Carved, bed: GOTHIC_BED },
	small: { brick: SMALL, bed: NOGGING_BED, post: POST, peg: PEG },
	floor: FLOOR, floorBed: FLOOR_BED,
};

/** What of a polygon lies within a rectangle. */
function clipped( line: readonly Point[], low: Point, high: Point ): Point[] {

	let out = [ ...line ];
	for ( const [ axis, side, at ] of [ [ 0, 1, low[ 0 ] ], [ 0, - 1, high[ 0 ] ], [ 1, 1, low[ 1 ] ], [ 1, - 1, high[ 1 ] ] ] as const ) {

		const last = out;
		out = [];
		last.forEach( ( b, i ) => {

			const a = last[ ( i + last.length - 1 ) % last.length ], p = side * ( a[ axis ] - at ), q = side * ( b[ axis ] - at );
			if ( p * q < 0 ) out.push( [ a[ 0 ] + ( b[ 0 ] - a[ 0 ] ) * p / ( p - q ), a[ 1 ] + ( b[ 1 ] - a[ 1 ] ) * p / ( p - q ) ] );
			if ( q >= 0 ) out.push( b );

		} );

	}
	return out;

}

/** Bricks in a herringbone that fill a field of a frame, their points up: whole ones, and by the timbers what the mason cut to fit. The plane's place is the middle of the field's foot. */
function herringbone( s: Parameters<typeof jog>[ 0 ], p: Plane, n: Block, wide: number, high: number, joint: number ): void {

	const [ l, , deep ] = n.size, L = l + joint, w = L / 4, c = Math.SQRT1_2, low: Point = [ - wide / 2 + 0.005, 0.005 ], top: Point = [ wide / 2 - 0.005, high - 0.005 ], tall = w - joint, reach = Math.ceil( ( wide + high ) / w ) + 6;
	const lay = ( x: number, y: number, upright: boolean ) => {

		// (the pattern is laid out level and then turned by an eighth)
		const a = ( x - y ) * c, b = ( x + y ) * c + high / 2, turned = ( upright ? 3 : 1 ) * Math.PI / 4, C = Math.cos( turned ), S = Math.sin( turned );
		if ( Math.abs( a ) > wide / 2 + l || b < - l || b > high + l ) return;
		const corners = ( [ [ - 1, - 1 ], [ 1, - 1 ], [ 1, 1 ], [ - 1, 1 ] ] as const ).map( ( [ i, j ] ): Point => [ a + i * l / 2 * C - j * tall / 2 * S, b + i * l / 2 * S + j * tall / 2 * C ] ), left = clipped( corners, low, top );
		if ( left.length < 3 ) return;
		const area = Math.abs( left.reduce( ( sum, q, i ) => { const r = left[ ( i + 1 ) % left.length ]; return sum + q[ 0 ] * r[ 1 ] - r[ 0 ] * q[ 1 ]; }, 0 ) ) / 2;
		// (nobody sets a splinter: the mortar fills that)
		if ( area < 0.0009 ) return;
		const lean = jog( s, 0.012 ), at = spot( p, a + jog( s, 0.0012 ), b + jog( s, 0.0012 ), - deep / 2 + jog( s, 0.0022 ) ), along = way( p, Math.cos( turned + lean ), Math.sin( turned + lean ), jog( s, 0.008 ) ), up = way( p, - Math.sin( turned + lean ), Math.cos( turned + lean ) ), older = { older: jog( s, 0.2 ) };
		if ( area > 0.995 * l * tall ) {

			const e = s.rng() < 0.5 ? 1 : - 1;
			s.place( block( s, 'small brick', { ...n, size: [ l, tall, deep ] }, 16 ), at, along.map( ( v ) => e * v ) as Vec, up, older );
			return;

		}
		const line = left.map( ( [ x1, y1 ] ): Point => [ Math.round( 1e4 * ( ( x1 - a ) * C + ( y1 - b ) * S ) ) / 1e4, Math.round( 1e4 * ( ( y1 - b ) * C - ( x1 - a ) * S ) ) / 1e4 ] ), { size: _size, chips, edge, ...rest } = n;
		s.place( s.kind( 'cut brick', line.flat(), 6, ( mesh, own ) => growCarved( mesh, { ...rest, chips: { per: chips.per, deep: chips.deep, long: chips.long }, edge: 0.6 * edge[ 1 ], form: { kind: 'sawn', straight: true, line, thick: deep } }, own ) ), at, along, up, older );

	};
	for ( let i = - reach; i <= reach; i ++ ) for ( let k = - 4; k <= 4; k ++ ) {

		// (a lying one, and the upright one that stands against its end)
		const x = i * w + 2 * L * k, y = i * w;
		lay( x + L / 2, y + w / 2, false );
		lay( x + L + w / 2, y + w - L / 2, true );

	}

}

export const EUROPE_BRICK_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE_BRICKS>>> = {
	// two stretchers and a header by turns, each header over the joint of the two stretchers below
	gothicbrick: ( build, { gothic }, seed ) => {

		const s = build.structure( { age: 0.42, damp: 0.06 }, seed ), p = standing(), { stretcher, header } = gothic, [ long, tall, deep ] = stretcher.size, short = header.size[ 0 ], joint = 0.0135, wide = 1.44, rows = 10, step = tall + joint, period = 2 * long + short + 3 * joint, shaped = 7;
		bedded( s, p, gothic.bed, wide, rows * step, 0.0062 );
		for ( let row = 0; row < rows; row ++ ) {

			const b = joint / 2 + row * step;
			if ( row === shaped ) {

				for ( let i = 0; i < 5; i ++ ) {

					const a = ( i - 2 ) * ( long + joint );
					if ( Math.abs( a ) < wide / 2 ) s.place( i % 2 ? carved( s, 'roll', gothic.roll, 4 ) : carved( s, 'glazed roll', gothic.glazedRoll, 4 ), spot( p, a + jog( s, 0.0015 ), b, jog( s, 0.0015 ) ), way( p, 1, jog( s, 0.005 ), jog( s, 0.005 ) ), Y, { older: jog( s, 0.15 ) } );

				}
				continue;

			}
			const start = - 1.5 * period + ( row % 2 ? period / 2 : 0 ) + 0.1;
			for ( let k = - 1; k < 4; k ++ ) for ( const [ offset, l ] of [ [ 0, long ], [ long + joint, long ], [ 2 * ( long + joint ), short ] ] ) {

				const a = start + k * period + offset + l / 2, sign = s.rng() < 0.5 ? 1 : - 1;
				if ( Math.abs( a ) > wide / 2 ) continue;
				const kind = l === long ? block( s, 'stretcher', stretcher, 20 ) : block( s, 'glazed header', gothic.glazed, 12 );
				s.place( kind, spot( p, a + jog( s, 0.0022 ), b + tall / 2 + jog( s, 0.0014 ), - ( l === long ? deep : header.size[ 2 ] ) / 2 + jog( s, 0.0022 ) ), way( p, sign, jog( s, 0.006 ), jog( s, 0.007 ) ), way( p, 0, s.rng() < 0.6 ? 1 : - 1, jog( s, 0.007 ) ), { older: jog( s, 0.2 ) } );

			}

		}

	},
	nogging: ( build, { small }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.05 }, seed ), wide = 0.5, high = 0.78, broad = 0.145, rail = 0.15, foot = 0.02, { post, peg, brick: n, bed } = small, deep = post.size[ 1 ], side = ( wide + broad );
		for ( const e of [ - 1, 1 ] ) {

			const p: Plane = { ...standing(), at: [ e * side / 2, foot + rail, - 0.008 ] };
			bedded( s, p, { ...bed, size: [ 1, 1, 0.08 ] }, wide + 0.02, high + 0.02, 0.0052 );
			herringbone( s, p, n, wide, high, 0.012 );

		}
		const piece = ( long: number, b: number, at: Vec, along: Vec ) => s.place( timber( s, 'timber', { ...post, size: [ long, deep, b ] }, 1000 ), [ at[ 0 ], at[ 1 ], - deep / 2 + jog( s, 0.0015 ) ], along, [ jog( s, 0.006 ), 0, 1 ], { older: jog( s, 0.08 ) } );
		piece( 3 * broad + 2 * wide + 0.12, rail, [ 0, foot + rail / 2, 0 ], X );
		piece( 3 * broad + 2 * wide + 0.12, rail, [ 0, foot + rail * 1.5 + high, 0 ], [ - 1, 0, 0 ] );
		for ( const k of [ - 1, 0, 1 ] ) {

			piece( high, broad, [ k * side, foot + rail + high / 2, 0 ], [ 0, 1, 0 ] );
			// (its tenons are held by two pegs above and two below)
			for ( const y of [ foot + rail * 0.55, foot + rail * 1.45 + high ] ) for ( const e of [ - 1, 1 ] ) s.place( timber( s, 'peg', peg, 6 ), [ k * side + e * 0.034 + jog( s, 0.004 ), y + jog( s, 0.008 ), - 0.022 + 0.004 * s.rng() ], [ jog( s, 0.05 ), jog( s, 0.05 ), 1 ], [ jog( s, 1 ), 1, 0 ] );

		}

	},
	// a corner of a chapel's floor: strips of single tiles between bands of rounds
	inlaidtiles: ( build, { floor, floorBed }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.02 }, seed ), across = 7, up = 6, step = TILE_SIDE + 0.0032, p = lying( [ 0, 0, up * step / 2 ] ), quarter: Array<readonly [ number, number ]> = [ [ 1, 0 ], [ 0, 1 ], [ - 1, 0 ], [ 0, - 1 ] ], strip = [ 'lily', 'lion', 'rose' ] as const;
		bedded( s, p, floorBed, across * step, up * step, 0.0046 );
		for ( let i = 0; i < across; i ++ ) for ( let j = 0; j < up; j ++ ) {

			// (a round's quarter is turned so that its corner meets the other three)
			const single = i % 3 === 0, right = i % 3 === 2, high = j % 2 === 1, name = single ? strip[ ( j + i / 3 ) % 3 ] : 'round', q = single ? 0 : right ? high ? 0 : 3 : high ? 1 : 2, [ x, y ] = quarter[ q ];
			// (most is gone where people walk, along the middle)
			const walked = Math.exp( - ( ( ( i - 3.4 + 0.3 * ( j - 2.5 ) ) / 1.5 ) ** 2 ) ), worn = s.rng() < 0.12 + 0.6 * walked ? 1 : 0, r = [ x + jog( s, 0.007 ), y + jog( s, 0.007 ) ];
			s.place( carved( s, `${ name } ${ worn }`, floor[ name ][ worn ], single ? 2 : 5 ), spot( p, ( i - ( across - 1 ) / 2 ) * step + jog( s, 0.0009 ), ( j + 0.5 ) * step + jog( s, 0.0009 ), - 0.011 - 0.0014 * walked + jog( s, 0.0008 ) ), way( p, r[ 0 ], r[ 1 ], jog( s, 0.006 ) ), way( p, jog( s, 0.006 ), jog( s, 0.006 ), 1 ), { older: jog( s, 0.15 ) } );

		}

	},
};
