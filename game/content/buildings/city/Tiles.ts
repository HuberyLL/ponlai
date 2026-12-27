// The bricks and tiles a modern city is faced with: red bricks from a machine, the small oblong tiles of
// apartment houses, mosaic on a column, white glazed tiles, blocks of glass.
//
// What leaves a machine is all of one size, so the differences lie in how it was laid and in what came
// after: no two tiles lie in quite one plane, so each mirrors another piece of the sky; the joints have
// gone dark; rain has run down from a sill; one tile is gone and one is newer than the rest.
//
// Sizes: the brick 215 by 65 mm with a joint of 10; the facing tile 95 by 45 with a joint of 5; the mosaic
// 20 square in sheets of fifteen by fifteen, 327 mm; the wall tile 152 square; the glass block 190 square
// and 80 thick with a joint of 10.
import type { MasonryBlock as Block, Carved, Colour, PartMaterial, Point, DrawnStroke as Stroke, Structure, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { growBlock, growCarved, growPane } from '../../../../packages/render/building.ts';
import { noise3, smoothstep } from '../../../../packages/render/data.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, block, carved, jog } from '../Laying.ts';
import { GLAZE, METAL, type Mineral, RUST, TONES, bright, outward } from '../Making.ts';

type Mesh = Parameters<typeof growPane>[ 0 ];
type Skin = Block[ 'skin' ];
const { brick, mortar } = COMMON, clay = COMMON.materials.clay as Mineral, lime = COMMON.materials.lime as Mineral, NONE = { ...lime.weathering.lichen, share: 0 };
const pressed = { ...clay.grain, rough: { length: 0.004, high: 0.00009, fall: 0.7 }, grains: [ { size: 0.0007, high: 0.00006, differ: 0.16, share: 0.7 }, { size: 0.0016, high: 0.00008, differ: 0.22, share: 0.12 } ], pits: [ { every: 0.006, radius: [ 0.0002, 0.0007 ], deep: 0.7, share: 0.25 } ], shade: 0.2, stain: 0.05 } as const satisfies Mineral[ 'grain' ];

const MATERIALS: Record<string, PartMaterial> = {
	brick: { ...clay, grain: pressed, weathering: { ...clay.weathering, grime: { colour: [ 0.07, 0.055, 0.045 ], open: 0.1, low: 0.5 }, lichen: NONE, moss: 0.2 } },
	// cement and sand, in the joints and behind the tiles
	cement: { ...lime, shine: 0.2, weathering: { ...lime.weathering, grime: { colour: [ 0.075, 0.068, 0.055 ], open: 0.16, low: 0.5 }, lichen: NONE, moss: 0.25 } },
	// a glaze that is nearly dull, as on the tiles of a front
	satin: { ...GLAZE, finish: { shine: 0.5, grain: 0.2 }, weathering: { ...GLAZE.weathering, grime: { colour: [ 0.1, 0.09, 0.075 ], open: 0.12, low: 0.5 }, lichen: NONE, moss: 0.1 } },
	white: { ...GLAZE, finish: { shine: 0.8, grain: 0 }, weathering: { ...GLAZE.weathering, grime: { colour: [ 0.2, 0.17, 0.12 ], open: 0.03, low: 0.4 }, lichen: NONE, moss: 0 } },
	tessera: { ...GLAZE, finish: { shine: 0.75, grain: 0.05 }, weathering: { ...GLAZE.weathering, grime: { colour: [ 0.12, 0.11, 0.09 ], open: 0.07, low: 0.5 }, lichen: NONE, moss: 0 } },
	steel: METAL.steel,
	// (its sides, which the joints hide, are coated white in the works: that is the pale rim one sees in it)
	glass: { kind: 'glass', clear: [ 0.12, 0.6, 0.42 ], bends: 1.52, weathering: { dust: { colour: [ 0.6, 0.68, 0.64 ], open: 0.1, rim: 3 } } },
};

// ---- what has come over a wall since it was put up

/** What lies over a place: how much of it, its colour, how rough it is. */
export type Soil = readonly [ share: number, colour: Colour, rough: number ];
/** The mesh a part is grown into, with a stain laid over what is written: a stain that runs from one tile onto the next belongs to the wall and to no single tile. */
export function soiled( mesh: Mesh, soil: ( p: Readonly<Vec>, look: Readonly<Vec> ) => readonly Soil[] ): Mesh {

	type Vertex = Parameters<ReturnType<Mesh[ 'surface' ]>[ 'vertex' ]>;
	return { surface: ( name: string ) => {

		const out = mesh.surface( name );
		return { index: out.index, get count() {

			return out.count;

		}, vertex: ( ...[ p, look, u, v, tone, a, b, c ]: Vertex ) => {

			const it: [ number, number, number, number ] = [ tone[ 0 ], tone[ 1 ], tone[ 2 ], tone[ 3 ] ];
			let gone = v;
			for ( const [ share, colour, rough ] of soil( p, look ) ) {

				for ( let k = 0; k < 3; k ++ ) it[ k ] += ( colour[ k ] - it[ k ] ) * share;
				it[ 3 ] += ( rough - it[ 3 ] ) * share;
				gone = Math.max( gone, 0.8 * share );

			}
			out.vertex( p, look, u, gone, it, a, b, c );

		} };

	} } as unknown as Mesh;

}

/** Water that comes down a wall from one place again and again: where it begins, how far it gets, how broad it is, metres, and how dark its trace. */
export interface Run { x: number; top: number; long: number; wide: number; most: number }
/** How much of a trace lies at a place of the wall, 0 to 1: many thin threads in a broad one, that fade out below. */
export function ranDown( runs: readonly Run[], x: number, y: number ): number {

	let all = 0;
	for ( const { x: x0, top, long, wide, most } of runs ) {

		const t = ( top - y ) / long;
		if ( t < - 0.03 || t > 1 || Math.abs( x - x0 ) > 3 * wide ) continue;
		const off = ( x - x0 - 0.35 * wide * noise3( y / 0.3, 7 * x0, 1.7 ) ) / wide, threads = 0.55 + 0.75 * noise3( x / 0.011 + 9 * x0, y / 0.5, 3.1 ) + 0.4 * noise3( x / 0.0035, y / 0.22, 5.7 + x0 );
		all = Math.max( all, most * Math.exp( - off * off * ( 1 + 1.5 * t ) ) * smoothstep( - 0.03, 0.02, t ) * ( 1 - t ) ** 0.8 * Math.max( 0, Math.min( 1.2, threads ) ) );

	}
	return Math.min( 1, all );

}

// ---- bricks

const SKIN: Skin = { ...brick.skin, grime: { colour: [ 0.075, 0.045, 0.035 ], most: 0.6, from: 0.22 }, edge: 0.1 };
const WALL = { long: 0.215, high: 0.065, joint: 0.01, across: 7, up: 13 };
/** Pressed out of a die in an endless bar and cut with a wire: its face has the fine upright lines of the die. It grows standing, so that these run along it. */
const MACHINE: Block = {
	...brick, surface: 'brick', size: [ WALL.high, WALL.long, 0.045 ], differ: 0.004, askew: 0.003, bowed: 0.0003, twisted: 0.003, edge: [ 0.0005, 0.0022 ], ragged: { size: 0.003, high: 0.00035 },
	chips: { per: 5, deep: [ 0.0005, 0.0055 ], long: [ 3, 8 ], corners: 0.1, corner: [ 0.001, 0.008 ], broken: 0 }, cracks: undefined, grit: undefined, burnt: undefined,
	face: { grain: { length: 0.04, high: 0.0004, fall: 0.7, least: 0.0014 }, pits: [ { every: 0.017, radius: [ 0.0005, 0.0017 ], deep: 0.6, share: 0.14, crowd: 0.05 } ] },
	marks: [ { kind: 'drawn', on: [ 'sides' ], apart: 0.0026, long: 0.07, high: 0.00028, grit: { per: 55, long: 0.03, deep: 0.0006 } } ],
	skin: { ...SKIN, beds: [ [ 0.29, 0.092, 0.053 ], [ 0.25, 0.076, 0.046 ], [ 0.325, 0.118, 0.07 ], [ 0.27, 0.084, 0.05 ], [ 0.225, 0.074, 0.048 ] ], differ: 0.16, drift: [ 0.07, 0.14 ], mottle: [ [ 0.014, 0.07 ], [ 0.004, 0.1 ] ], coats: [ { colour: [ [ 0.15, 0.066, 0.046 ], [ 0.105, 0.054, 0.04 ] ], share: 0.3, cover: 0.45, length: 0.07, roughness: 0.9 }, { colour: [ [ 0.4, 0.27, 0.205 ], [ 0.45, 0.34, 0.27 ] ], share: 0.16, cover: 0.3, length: 0.05, gather: [ 0.15, 0.8 ], roughness: 0.94 } ] },
	fresh: { colour: [ 0.42, 0.14, 0.07 ], share: 0.7 }, fine: 0.0011,
};
const BRICKWORK = {
	plain: MACHINE,
	// one in eight stood where the kiln was hottest
	dark: { ...MACHINE, skin: { ...MACHINE.skin, beds: [ [ 0.165, 0.062, 0.04 ], [ 0.19, 0.066, 0.041 ], [ 0.13, 0.056, 0.039 ] ] } } as Block,
	// salts that the wet has carried out of the wall and left on its face
	bloomed: { ...MACHINE, skin: { ...MACHINE.skin, coats: [ { colour: [ [ 0.42, 0.3, 0.24 ], [ 0.6, 0.53, 0.47 ] ], share: 0.42, cover: 0.42, length: 0.075, gather: [ 0.14, 0.5 ], roughness: 0.96 }, { colour: [ [ 0.62, 0.56, 0.5 ], [ 0.7, 0.66, 0.61 ] ], share: 0.3, cover: 0.45, length: 0.013, gather: [ 0.06, 0.9 ], roughness: 0.97 } ] } } as Block,
};
const CEMENT: Skin = { ...mortar.skin, beds: [ [ 0.35, 0.335, 0.305 ], [ 0.3, 0.287, 0.262 ], [ 0.4, 0.382, 0.35 ] ], grime: { colour: [ 0.09, 0.08, 0.065 ], most: 0.6, from: 0.2 }, coats: [ { colour: [ [ 0.2, 0.185, 0.16 ], [ 0.15, 0.14, 0.12 ] ], share: 0.3, cover: 0.45, length: 0.07, roughness: 0.94 }, { colour: [ [ 0.56, 0.54, 0.5 ], [ 0.62, 0.6, 0.56 ] ], share: 0.2, cover: 0.5, length: 0.05, roughness: 0.95 } ] };
/** A slab of mortar whose face is drawn: the joints stand on it, and are struck hollow with a round iron. */
const SLAB: Omit<Carved, 'form'> = { surface: 'cement', skin: CEMENT, face: { grain: { length: 0.03, high: 0.0007, fall: 0.7, least: 0.0018 }, pits: [ { every: 0.011, radius: [ 0.0006, 0.0017 ], deep: 0.7, share: 0.3, crowd: 0.05 } ] }, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.38, 0.34 ], share: 0 }, edge: 0.0015, wears: 0.05, fine: 0.0018 };
const line = ( a: Point, b: Point, more: Partial<Stroke> ): Stroke => ( { line: [ a, b ], straight: true, high: 0.002, ...more } );
const BRICK_BED: Carved = ( () => {

	const { long, high, joint, across, up } = WALL, step = long + joint, row = high + joint, wide = ( across - 0.5 ) * step, tall = up * row, lines: Array<[ Point, Point ]> = [], struck: Array<[ Point, Point ]> = [], short = 0.0062;
	for ( let j = 0; j <= up; j ++ ) {

		lines.push( [ [ - wide / 2, j * row - tall / 2 ], [ wide / 2, j * row - tall / 2 ] ] );
		struck.push( lines[ lines.length - 1 ] );

	}
	for ( let j = 0; j < up; j ++ ) for ( let i = 0; i <= across; i ++ ) {

		const x = ( i + ( j % 2 ? 0 : 0.5 ) ) * step - ( across / 2 ) * step;
		if ( Math.abs( x ) > wide / 2 ) continue;
		lines.push( [ [ x, j * row - tall / 2 ], [ x, ( j + 1 ) * row - tall / 2 ] ] );
		// (no further than the level joint, or the iron would have gone over that place twice)
		struck.push( [ [ x, j * row - tall / 2 + short ], [ x, ( j + 1 ) * row - tall / 2 - short ] ] );

	}
	return { ...SLAB, warped: { length: 0.04, high: 0.0005 }, form: { kind: 'box', size: [ wide, tall, 0.03 ] }, carved: [ { on: 'front', of: [ ...lines.map( ( [ a, b ] ) => line( a, b, { wide: 0.0066, high: 0.003, swell: 'flat' } ) ), ...struck.map( ( [ a, b ] ) => line( a, b, { wide: 0.0052, high: 0.0034, cut: true, swell: 'round' } ) ) ] } ] };

} )();

// ---- tiles

/** A coat of glaze a third of a millimetre thick. Burnt on in a works it does not flake: only a chip takes it off. */
const glaze = ( beds: readonly Colour[], { rough = 0.1, differ = 0.05, craze = 0, coats = [] }: { rough?: number; differ?: number; craze?: number; coats?: Skin[ 'coats' ] } = {} ): NonNullable<Block[ 'layers' ]> => [ {
	thick: 0.0003, off: { share: 0, flake: 0.004, length: 0.05 }, ...craze > 0 && { cracks: { size: 0.013, wide: 0.0003, share: craze, even: 0.05 } },
	skin: { beds, band: 40, differ, drift: [ 0.06, 0.04 ], mottle: [ [ 0.02, 0.012 ], [ 0.004, 0.006 ] ], grime: { colour: [ 0.16, 0.14, 0.11 ], most: 0.35, from: 0.25 }, edge: 0.03, top: 0, coats, roughness: [ rough, 0.05 ] },
} ];
/** Clay dust pressed dry in a steel mould: level, sharp, its sides square. */
const PRESSED: Block = {
	...MACHINE, marks: [], differ: 0.0015, askew: 0.0012, bowed: 0.0002, twisted: 0.0012, edge: [ 0.0005, 0.0013 ], ragged: undefined, chips: { per: 0.8, deep: [ 0.0004, 0.0028 ], long: [ 3, 7 ], corners: 0.02, corner: [ 0.001, 0.005 ], broken: 0 },
	face: { grain: { length: 0.04, high: 0.00016, fall: 0.9, least: 0.006 } }, torn: { grain: { length: 0.006, high: 0.0003, fall: 0.6, least: 0.001 } }, skin: { ...SKIN, beds: [ [ 0.52, 0.41, 0.3 ], [ 0.47, 0.36, 0.26 ] ], coats: [] }, fresh: { colour: [ 0.55, 0.45, 0.34 ], share: 0.8 },
};

const STRIP = { long: 0.095, high: 0.045, joint: 0.005, across: 14, up: 21 };
/** The tiles that are gone ( column and row ), and those that somebody has put in anew. */
const STRIP_GONE: readonly Point[] = [ [ 9, 12 ], [ 10, 12 ], [ 9, 11 ] ], STRIP_NEW: readonly Point[] = [ [ 4, 7 ], [ 5, 7 ], [ 4, 6 ] ];
const stripAt = ( i: number, j: number ): Point => [ ( i - STRIP.across / 2 + ( j % 2 ? 0.75 : 0.25 ) ) * ( STRIP.long + STRIP.joint ), ( j + 0.5 ) * ( STRIP.high + STRIP.joint ) ];
const STRIPS = {
	tile: { ...PRESSED, surface: 'satin', size: [ STRIP.long, STRIP.high, 0.008 ], face: { grain: { length: 0.03, high: 0.0003, fall: 0.8, least: 0.004 } }, layers: glaze( [ [ 0.41, 0.265, 0.165 ], [ 0.36, 0.225, 0.14 ], [ 0.46, 0.315, 0.205 ], [ 0.31, 0.185, 0.115 ], [ 0.42, 0.285, 0.185 ] ], { rough: 0.28, differ: 0.12 } ), fine: 0.0016 } as Block,
	fresh: { ...PRESSED, surface: 'satin', size: [ STRIP.long, STRIP.high, 0.008 ], layers: glaze( [ [ 0.49, 0.41, 0.32 ], [ 0.47, 0.39, 0.3 ] ], { rough: 0.24 } ), fine: 0.0016 } as Block,
	/** (where a tile has come off, the ridges of the toothed trowel stand in its place) */
	bed: { ...SLAB, skin: { ...CEMENT, beds: [ [ 0.2, 0.193, 0.178 ], [ 0.165, 0.16, 0.148 ], [ 0.235, 0.227, 0.21 ] ], coats: [ CEMENT.coats[ 0 ] ] }, fine: 0.0017, form: { kind: 'box', size: [ STRIP.across * 0.1 - 0.055, STRIP.up * 0.05, 0.03 ] }, carved: [ { on: 'front', of: STRIP_GONE.flatMap( ( [ i, j ] ): Stroke[] => {

		const [ x, y ] = stripAt( i, j ), h = STRIP.up * 0.025, a = STRIP.long / 2, b = STRIP.high / 2, u = x, v = y - h;
		return [ { line: [ [ u - a, v - b ], [ u + a, v - b ], [ u + a, v + b ], [ u - a, v + b ] ], straight: true, filled: true, cut: true, high: 0.0065, swell: 'flat', over: 0.0012 }, ...Array.from( { length: 13 }, ( _, k ) => line( [ u - a + 0.006 + k * 0.007, v - b + 0.002 ], [ u - a + 0.004 + k * 0.007, v + b - 0.002 ], { wide: 0.0022, high: 0.0028 * ( 0.75 + 0.35 * Math.sin( 7 * k + i ) ), on: true } ) ) ];

	} ) } ] } as Carved,
	dirt: [ { x: - 0.44, top: 1.06, long: 0.75, wide: 0.035, most: 0.85 }, { x: - 0.36, top: 1.06, long: 0.42, wide: 0.05, most: 0.65 }, { x: 0.3, top: 1.06, long: 0.95, wide: 0.028, most: 0.95 }, { x: 0.36, top: 1.06, long: 0.5, wide: 0.06, most: 0.65 }, { x: 0.0, top: 1.07, long: 0.28, wide: 0.24, most: 0.5 }, { x: 0.58, top: 1.06, long: 0.34, wide: 0.06, most: 0.6 } ] as Run[],
	// lime washed out of the open bed
	salt: [ { x: 0.27, top: 0.555, long: 0.42, wide: 0.012, most: 0.65 }, { x: 0.33, top: 0.6, long: 0.3, wide: 0.008, most: 0.5 }, { x: - 0.17, top: 0.42, long: 0.22, wide: 0.007, most: 0.4 } ] as Run[],
};

const MOSAIC = { side: 0.02, step: 0.0218, sheet: 0.3275, radius: 0.21, up: 45, round: 60 };
/** which stones of the column are gone: by their place round it, counted from the front, and their row */
const MOSAIC_GONE: readonly Point[] = [ [ - 6, 27 ], [ - 5, 27 ], [ - 6, 28 ], [ - 7, 28 ], [ - 5, 26 ], [ - 6, 26 ], [ - 4, 26 ], [ - 5, 25 ], [ 4, 12 ], [ 3, 38 ], [ 8, 30 ], [ 8, 31 ] ];
const tessera = ( beds: readonly Colour[] ): Block => ( { ...PRESSED, surface: 'tessera', size: [ MOSAIC.side, MOSAIC.side, 0.0042 ], differ: 0.006, askew: 0.006, edge: [ 0.0005, 0.0014 ], chips: { ...PRESSED.chips, per: 3, deep: [ 0.0003, 0.0018 ] }, face: { grain: { length: 0.012, high: 0.00022, fall: 0.9, least: 0.004 } }, layers: glaze( beds, { rough: 0.13, differ: 0.1 } ), fine: 0.0009 } );
const onColumn = ( i: number, j: number ): readonly [ number, number ] => [ ( i + 0.5 ) / MOSAIC.round * 2 * Math.PI, ( j + 0.5 ) * MOSAIC.step + 0.0006 * Math.floor( j / 15 ) ];
const TESSERAE = {
	// (as often as they stand in the list)
	shades: [ [ [ 0.1, 0.245, 0.235 ], [ 0.085, 0.215, 0.21 ] ], [ [ 0.055, 0.15, 0.155 ], [ 0.045, 0.13, 0.14 ] ], [ [ 0.19, 0.36, 0.33 ], [ 0.17, 0.33, 0.31 ] ], [ [ 0.38, 0.5, 0.45 ], [ 0.43, 0.54, 0.49 ] ] ].map( ( beds ) => tessera( beds as unknown as Colour[] ) ), often: [ 0, 0, 0, 0, 1, 1, 2, 2, 2, 3 ],
	core: { ...SLAB, skin: { ...CEMENT, beds: [ [ 0.43, 0.42, 0.39 ], [ 0.37, 0.36, 0.33 ], [ 0.49, 0.475, 0.44 ] ] }, face: { grain: { length: 0.02, high: 0.0003, fall: 0.7, least: 0.0018 } }, fine: 0.0016, form: { kind: 'turned', straight: true, line: [ [ - 0.495, MOSAIC.radius - 0.0011 ], [ 0.495, MOSAIC.radius - 0.0011 ] ] }, carved: [ { on: 'round', of: MOSAIC_GONE.map( ( [ i, j ] ): Stroke => {

		const [ a, y ] = onColumn( i, j ), u = a * ( MOSAIC.radius - 0.0011 ), v = y - 0.495, h = 0.0103;
		return { line: [ [ u - h, v - h ], [ u + h, v - h ], [ u + h, v + h ], [ u - h, v + h ] ], straight: true, filled: true, cut: true, high: 0.0032, swell: 'flat', over: 0.001 };

	} ) } ] } as Carved,
};

const WHITES = { side: 0.152, joint: 0.0028, across: 8, up: 6, cracked: [ 5, 2 ], replaced: [ 2, 3 ], screw: [ - 0.3096, 0.62 ] } as const;
const WHITE: Block = {
	...PRESSED, surface: 'white', size: [ WHITES.side, WHITES.side, 0.006 ], bowed: 0.00025, edge: [ 0.0008, 0.0015 ], chips: { per: 0.5, deep: [ 0.0005, 0.003 ], long: [ 3, 7 ], corners: 0.03, corner: [ 0.0015, 0.007 ], broken: 0 },
	// (the glaze has flowed: a slow swell that bends what it mirrors, and never quite even)
	face: { grain: { length: 0.07, high: 0.00026, fall: 1.2, least: 0.026 } }, layers: glaze( [ [ 0.77, 0.765, 0.72 ], [ 0.75, 0.74, 0.69 ], [ 0.785, 0.78, 0.745 ] ], { rough: 0.03, differ: 0.025 } ), fine: 0.0015,
};
/** the crack through one of them, from its upper edge down to its side */
const CRACK: readonly Point[] = [ [ - 0.021, 0.076 ], [ - 0.013, 0.05 ], [ - 0.019, 0.031 ], [ 0.004, 0.006 ], [ 0.012, - 0.018 ], [ 0.037, - 0.032 ], [ 0.05, - 0.052 ], [ 0.076, - 0.061 ] ];
const shard = ( outline: readonly Point[] ): Carved => {

	const { size: _size, edge: _edge, chips: _chips, ragged: _ragged, ...rest } = WHITE;
	return { ...rest, edge: 0.0003, chips: { per: 5, deep: [ 0.0002, 0.0011 ], long: [ 2, 6 ] }, form: { kind: 'sawn', straight: true, thick: 0.006, line: outline } };

};
const WHITE_WALL = {
	tile: WHITE, crazed: { ...WHITE, layers: glaze( [ [ 0.74, 0.725, 0.66 ], [ 0.72, 0.7, 0.63 ] ], { rough: 0.045, craze: 0.75 } ) } as Block, replaced: { ...WHITE, layers: glaze( [ [ 0.76, 0.785, 0.785 ] ], { rough: 0.03 } ) } as Block,
	shards: [ shard( [ ...CRACK, [ 0.076, 0.076 ] ] ), shard( [ ...CRACK.map( ( [ x, y ] ): Point => [ Math.max( - 0.076, x - 0.0008 ), Math.max( - 0.076, y - 0.0008 ) ] ), [ 0.076, - 0.076 ], [ - 0.076, - 0.076 ], [ - 0.076, 0.076 ] ] ) ],
	bed: { ...SLAB, skin: { ...CEMENT, beds: [ [ 0.31, 0.275, 0.215 ], [ 0.22, 0.19, 0.145 ], [ 0.38, 0.345, 0.28 ] ], drift: [ 0.12, 0.25 ], grime: { colour: [ 0.09, 0.075, 0.055 ], most: 0.6, from: 0.3 }, coats: [ { colour: [ [ 0.17, 0.145, 0.105 ], [ 0.1, 0.085, 0.065 ] ], share: 0.45, cover: 0.75, length: 0.09, roughness: 0.93 } ] }, face: { grain: { length: 0.02, high: 0.0003, fall: 0.7, least: 0.002 } }, fine: 0.002, form: { kind: 'box', size: [ WHITES.across * ( WHITES.side + WHITES.joint ), WHITES.up * ( WHITES.side + WHITES.joint ), 0.02 ] } } as Carved,
	screw: { ...bright( TONES.steel, { gone: 0.5, flake: 0.002, length: 0.02, under: RUST } ), face: {}, torn: {}, marks: [], fresh: { colour: [ 0.2, 0.08, 0.03 ], share: 0 }, edge: 0.0003, wears: 0.01, fine: 0.0004, form: { kind: 'joined', of: [ outward( [ [ - 0.012, 0.0022 ], [ 0.0015, 0.0022 ], [ 0.0018, 0.0044 ], [ 0.0032, 0.0036 ], [ 0.0038, 0 ] ] ), { form: { kind: 'box', size: [ 0.0012, 0.01, 0.003 ] }, at: [ 0, 0, 0.0042 ], turn: [ 0, 0, 0.6 ], less: true } ] } } as Carved,
	rust: [ { x: - 0.309, top: 0.618, long: 0.4, wide: 0.01, most: 0.95 }, { x: - 0.3, top: 0.61, long: 0.17, wide: 0.02, most: 0.6 } ] as Run[],
	lime: [ { x: 0.18, top: 0.93, long: 0.6, wide: 0.03, most: 0.4 }, { x: 0.45, top: 0.93, long: 0.4, wide: 0.05, most: 0.35 }, { x: - 0.52, top: 0.93, long: 0.7, wide: 0.03, most: 0.4 } ] as Run[],
};

// ---- glass

/** `wall`: how thick its glass is; `round` and `within`: how far its edges are rounded outside and in the hollow, metres; the patterns are pressed on the inside: `waves` clouds, `ribs` upright flutes in front and level ones behind. */
interface GlassBlock { surface: string; half: Vec; wall: number; round: number; within: number; waves: { length: number; high: number }; ribs: { apart: number; high: number }; cell: number }
const GLASS_BLOCK: GlassBlock = { surface: 'glass', half: [ 0.095, 0.095, 0.04 ], wall: 0.0085, round: 0.004, within: 0.014, waves: { length: 0.032, high: 0.0025 }, ribs: { apart: 0.019, high: 0.0013 }, cell: 0.002 };
/** The skin of a box with rounded edges, `up` how far its two broad sides stand out at a place; `hollow`: it is seen from within. */
function growShell( mesh: Mesh, name: string, half: Readonly<Vec>, r: number, cell: number, hollow: boolean, up: ( x: number, y: number, side: number ) => number ): void {

	const out = mesh.surface( name ), e = 0.0005;
	for ( let a = 0; a < 3; a ++ ) for ( const s of [ 1, - 1 ] ) {

		const u = ( a + 1 ) % 3, v = ( a + 2 ) % 3, nu = Math.ceil( 2 * half[ u ] / cell ), nv = Math.ceil( 2 * half[ v ] / cell ), first = out.count, way = s * ( hollow ? - 1 : 1 );
		for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i <= nu; i ++ ) {

			const q: Vec = [ 0, 0, 0 ];
			q[ a ] = s * half[ a ];
			q[ u ] = way * ( 2 * i / nu - 1 ) * half[ u ];
			q[ v ] = ( 2 * j / nv - 1 ) * half[ v ];
			const core = q.map( ( c, k ) => Math.max( r - half[ k ], Math.min( half[ k ] - r, c ) ) ), d = q.map( ( c, k ) => c - core[ k ] ), l = Math.hypot( ...d ), n = d.map( ( c ) => c / l ), p = core.map( ( c, k ) => c + r * n[ k ] ) as Vec, flat = smoothstep( 0.75, 0.98, Math.abs( n[ 2 ] ) );
			if ( flat > 0 ) {

				const side = Math.sign( n[ 2 ] ), at = ( x: number, y: number ) => up( x, y, side ), gx = ( at( p[ 0 ] + e, p[ 1 ] ) - at( p[ 0 ] - e, p[ 1 ] ) ) / ( 2 * e ), gy = ( at( p[ 0 ], p[ 1 ] + e ) - at( p[ 0 ], p[ 1 ] - e ) ) / ( 2 * e );
				p[ 2 ] += side * flat * at( p[ 0 ], p[ 1 ] );
				n[ 0 ] -= flat * gx;
				n[ 1 ] -= flat * gy;

			}
			const k = ( hollow ? - 1 : 1 ) / Math.hypot( ...n ), rim = smoothstep( 0.75, 0.2, Math.abs( n[ 2 ] ) );
			out.vertex( p, [ n[ 0 ] * k, n[ 1 ] * k, n[ 2 ] * k ], p[ 0 ], p[ 1 ], [ rim, 1, 0, 0.5 ], 0, 0, 0.5 );

		}
		out.grid( first, nv, nu );

	}

}
/** Two halves pressed in a mould and melted together: a hollow block of glass. */
function growGlassBlock( mesh: Mesh, n: GlassBlock, ribbed: boolean, seed: number ): void {

	const own = seed % 977, inner = n.half.map( ( h ) => h - n.wall ) as Vec, { waves, ribs } = n;
	growShell( mesh, n.surface, n.half, n.round, n.cell, false, ( x, y, side ) => 0.00022 * noise3( x / 0.06 + own, y / 0.06, side ) );
	growShell( mesh, n.surface, inner, n.within, n.cell, true, ribbed ? ( x, y, side ) => ribs.high * Math.cos( 2 * Math.PI * ( side > 0 ? x : y ) / ribs.apart ) : ( x, y, side ) => {

		// (clouds that run aslant, one side's across the other's)
		const a = ( x + side * 0.5 * y ) / waves.length, b = ( y - side * 0.5 * x ) / waves.length / 1.7;
		return waves.high * ( noise3( a + own, b, 3 * side ) + 0.42 * noise3( 2.1 * a, 2.1 * b + own, 5 * side ) );

	} );

}
const GLASS_WALL = { across: 6, up: 5, step: 0.2 };
/** Mortar between them, set back behind their faces, and round them all. */
const GRID: Carved = ( () => {

	const { across, up, step } = GLASS_WALL, w = across * step / 2, h = up * step / 2, bar = ( a: Point, b: Point, wide = 0.0052 ) => line( a, b, { wide, high: 0.0012, swell: 'flat', over: 0.002 } );
	return { ...SLAB, skin: { ...CEMENT, beds: [ [ 0.6, 0.585, 0.54 ], [ 0.53, 0.515, 0.47 ], [ 0.65, 0.635, 0.59 ] ], coats: [ { colour: [ [ 0.33, 0.31, 0.265 ], [ 0.25, 0.23, 0.19 ] ], share: 0.3, cover: 0.5, length: 0.08, roughness: 0.93 } ] }, edge: 0.0012, fine: 0.0018, form: { kind: 'pierced', thick: 0.069, of: [
		...Array.from( { length: across - 1 }, ( _, i ) => ( i + 1 ) * step - w ).map( ( x ) => bar( [ x, - h ], [ x, h ] ) ), ...Array.from( { length: up - 1 }, ( _, j ) => ( j + 1 ) * step - h ).map( ( y ) => bar( [ - w, y ], [ w, y ] ) ),
		bar( [ - w - 0.02, - h - 0.0148 ], [ w + 0.02, - h - 0.0148 ], 0.02 ), bar( [ - w - 0.02, h + 0.0148 ], [ w + 0.02, h + 0.0148 ], 0.02 ), bar( [ - w - 0.0148, - h ], [ - w - 0.0148, h ], 0.02 ), bar( [ w + 0.0148, - h ], [ w + 0.0148, h ], 0.02 ),
	] } };

} )();

export const CITY_TILES = { materials: MATERIALS, brickwork: BRICKWORK, brickBed: BRICK_BED, strips: STRIPS, tesserae: TESSERAE, whites: WHITE_WALL, glassBlock: GLASS_BLOCK, grid: GRID };

const has = ( list: readonly Point[], i: number, j: number ) => list.some( ( [ a, b ] ) => a === i && b === j );
/** A tile that belongs to one place of a wall, grown with what has run over it there. */
const placed = ( s: Structure, name: string, n: Block, i: number, j: number, soil: ( x: number, y: number ) => readonly Soil[], at: Point ) => s.kind( name, [ i, j ], 1, ( mesh, own ) => growBlock( soiled( mesh, ( p, look ) => look[ 2 ] > 0.1 ? soil( p[ 0 ] + at[ 0 ], p[ 1 ] + at[ 1 ] ) : [] ), n, own ) );
const DIRT: Colour = [ 0.085, 0.078, 0.065 ], SALT: Colour = [ 0.66, 0.65, 0.61 ];

export const CITY_TILE_SAMPLES: Readonly<Record<string, Sample<typeof CITY_TILES>>> = {
	// each course the half of a brick further than the one below, the joints struck hollow
	machinebrick: ( build, { brickwork, brickBed }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.04 }, seed ), { long, high, joint, across, up } = WALL, step = long + joint, row = high + joint, wide = ( across - 0.5 ) * step, tall = up * row;
		s.place( carved( s, 'bed', brickBed, 1 ), [ 0, tall / 2, - 0.0182 ], X, Y );
		for ( let j = 0; j < up; j ++ ) for ( let i = - 1; i <= across; i ++ ) {

			const x = ( i + ( j % 2 ? 0.5 : 1 ) ) * step - across / 2 * step, y = ( j + 0.5 ) * row, left = Math.max( - wide / 2, x - long / 2 ), right = Math.min( wide / 2, x + long / 2 );
			if ( right - left < 0.05 ) continue;
			// (the salts stand low on the wall, in clouds)
			const cloud = 0.8 * noise3( x / 0.33 + 4, y / 0.24, seed ) + 0.75 * ( 0.4 - y ), name = cloud > 0.36 ? 'bloomed' : s.rng() < 0.13 ? 'dark' : 'plain', whole = right - left > long - 0.001, size: Vec = [ high, whole ? long : Math.round( 1e4 * ( right - left ) ) / 1e4, 0.045 ], e = s.rng() < 0.5 ? 1 : - 1;
			s.place( block( s, `${ name } brick`, { ...brickwork[ name ], size }, whole ? name === 'plain' ? 18 : 8 : 3 ), [ ( left + right ) / 2 + jog( s, 0.001 ), y + jog( s, 0.0008 ), - 0.0225 + jog( s, 0.0008 ) ], [ jog( s, 0.003 ), e, jog( s, 0.006 ) ], [ - e, 0, jog( s, 0.004 ) ], { older: jog( s, 0.15 ) } );

		}

	},
	striptiles: ( build, { strips }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.03 }, seed ), { across, up, high, joint } = STRIP, tall = up * ( high + joint ), edge = across * 0.05 - 0.0275;
		const soil = ( x: number, y: number ): Soil[] => [ [ ranDown( strips.dirt, x, y ), DIRT, 0.85 ], [ ranDown( strips.salt, x, y ), SALT, 0.92 ] ];
		s.place( s.kind( 'bed', [], 1, ( mesh, own ) => growCarved( soiled( mesh, ( p, look ) => look[ 2 ] > 0.1 ? soil( p[ 0 ], p[ 1 ] + tall / 2 ) : [] ), strips.bed, own ) ), [ 0, tall / 2, - 0.018 ], X, Y );
		for ( let j = 0; j < up; j ++ ) for ( let i = - 1; i <= across; i ++ ) {

			const [ x, y ] = stripAt( i, j );
			const left = Math.max( - edge, x - STRIP.long / 2 ), right = Math.min( edge, x + STRIP.long / 2 ), mid = ( left + right ) / 2;
			if ( has( STRIP_GONE, i, j ) || right - left < 0.012 ) continue;
			// (at the ends of the wall they were cut to fit)
			const anew = has( STRIP_NEW, i, j ), whole = anew ? strips.fresh : strips.tile;
			s.place( placed( s, anew ? 'new tile' : 'tile', { ...whole, size: [ right - left, STRIP.high, whole.size[ 2 ] ] }, i, j, soil, [ mid, y ] ), [ mid + jog( s, 0.0005 ), y + jog( s, 0.0004 ), - 0.004 + jog( s, 0.0004 ) + ( anew ? 0.0006 : 0 ) ], [ 1, jog( s, 0.003 ), jog( s, 0.006 ) ], [ 0, 1, jog( s, 0.009 ) ], { older: anew ? - 0.3 : jog( s, 0.12 ) } );

		}

	},
	// a round column of an arcade
	mosaic: ( build, { tesserae }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.03 }, seed ), { round, up, radius } = MOSAIC;
		s.place( carved( s, 'core', tesserae.core, 1 ), [ 0, 0.495, 0 ], Y, [ - 1, 0, 0 ] );
		const sheets = Array.from( { length: 12 }, () => [ jog( s, 0.0012 ), jog( s, 0.0008 ), jog( s, 0.003 ) ] );
		for ( let j = 0; j < up; j ++ ) for ( let i = - round / 2; i < round / 2; i ++ ) {

			if ( has( MOSAIC_GONE, i, j ) ) continue;
			// (a sheet lies askew as a whole)
			const [ a, y ] = onColumn( i, j ), [ along, down, askew ] = sheets[ Math.floor( j / 15 ) * 4 + Math.floor( ( i + round / 2 ) / 15 ) ], turn = a + along / radius, c = Math.cos( turn ), d = Math.sin( turn ), r = radius - 0.0021 + jog( s, 0.0003 ), t = askew + jog( s, 0.012 ), lean = jog( s, 0.016 ), shade = tesserae.often[ Math.floor( s.rng() * tesserae.often.length ) ];
			s.place( block( s, `stone ${ shade }`, tesserae.shades[ shade ], 24 ), [ r * d, y + down + askew * ( ( i + round / 2 ) % 15 - 7 ) * 0.02 + jog( s, 0.0003 ), r * c ], [ c + lean * d, t, - d + lean * c ], [ - t * c + jog( s, 0.014 ) * d, 1, jog( s, 0.014 ) ], { older: jog( s, 0.2 ) } );

		}

	},
	whitetiles: ( build, { whites }, seed ) => {

		const s = build.structure( { age: 0.25, damp: 0 }, seed ), { side, joint, across, up, cracked, replaced, screw } = WHITES, step = side + joint;
		const soil = ( x: number, y: number ): Soil[] => [ [ ranDown( whites.lime, x, y ), [ 0.6, 0.56, 0.47 ], 0.5 ], [ ranDown( whites.rust, x, y ), [ 0.36, 0.15, 0.045 ], 0.6 ] ];
		s.place( carved( s, 'bed', whites.bed, 1 ), [ 0, up * step / 2, - 0.0114 ], X, Y );
		for ( let j = 0; j < up; j ++ ) for ( let i = 0; i < across; i ++ ) {

			const x = ( i + 0.5 - across / 2 ) * step + jog( s, 0.0004 ), y = ( j + 0.5 ) * step + jog( s, 0.0004 ), at: Vec = [ x, y, - 0.003 + jog( s, 0.00035 ) ], along: Vec = [ 1, jog( s, 0.0012 ), jog( s, 0.007 ) ], upward: Vec = [ 0, 1, jog( s, 0.007 ) ];
			if ( i === cracked[ 0 ] && j === cracked[ 1 ] ) {

				// (the two pieces have moved a hair against one another)
				whites.shards.forEach( ( n, k ) => s.place( carved( s, `shard ${ k }`, n, 1 ), [ at[ 0 ], at[ 1 ], at[ 2 ] - 0.0003 * k ], [ 1, 0.001 * k, 0.003 * k ], upward ) );
				continue;

			}
			const name = i === replaced[ 0 ] && j === replaced[ 1 ] ? 'replaced' : s.rng() < 0.22 ? 'crazed' : 'tile';
			s.place( placed( s, name, whites[ name ], i, j, soil, [ x, y ] ), at, along, upward, { older: jog( s, 0.1 ) } );

		}
		s.place( carved( s, 'screw', whites.screw, 1 ), [ screw[ 0 ], screw[ 1 ], 0 ], X, Y );

	},
	// clouded blocks, and two columns of ribbed ones
	glassblocks: ( build, { glassBlock, grid }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0 }, seed ), { across, up, step } = GLASS_WALL, foot = 0.036;
		s.place( carved( s, 'grid', grid, 1 ), [ 0, foot + up * step / 2, 0 ], X, Y );
		for ( let j = 0; j < up; j ++ ) for ( let i = 0; i < across; i ++ ) {

			const ribbed = i === 1 || i === 4;
			s.place( s.kind( ribbed ? 'ribbed block' : 'clouded block', [], ribbed ? 2 : 6, ( mesh, own ) => growGlassBlock( mesh, glassBlock, ribbed, own ) ), [ ( i + 0.5 - across / 2 ) * step + jog( s, 0.0006 ), foot + ( j + 0.5 ) * step + jog( s, 0.0006 ), jog( s, 0.0008 ) ], [ 1, jog( s, 0.003 ), jog( s, 0.004 ) ], [ 0, 1, jog( s, 0.004 ) ], { older: jog( s, 0.1 ) } );

		}

	},
};
