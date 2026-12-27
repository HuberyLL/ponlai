// The bricklayer's parts: bricks of a city wall, bricks rubbed to fit without a joint, the great square ones
// of a palace floor, bricks pressed, carved and glazed, and what a mason of the south lays out of tiles.
//
// Sizes are those of the Qing rules and of measured walls: `large` 480 by 240 by 128 mm, the rubbed facing
// brick 288 by 144 by 64, the "gold" brick of the hall 640 square and 96 thick.
import type { MasonryBlock as Block, Carved, Colour, Form, PartMaterial, DrawnStroke as Stroke, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { beads, disc, fret, growCoat, laid, ring } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, Z, bedded, block, carved, jog, laidInCourses, lying, spot, standing, way } from '../Laying.ts';
import { LOTUS_FLOOR, WALL_DRAGON, bordered, peonyBranch, stamped } from './Patterns.ts';
import { TILES } from './Tiles.ts';

const { greyBrick, greyTile, mortar } = COMMON;
const clay = COMMON.materials.clay as Extract<PartMaterial, { kind: 'mineral' }>;

const MATERIALS: Record<string, PartMaterial> = {
	clay, lime: COMMON.materials.lime, glaze: TILES.materials.glaze,
	// brick rubbed smooth on stone, its holes filled with its own dust
	rubbed: { ...clay, shine: 0.3, weathering: { ...clay.weathering, lichen: { ...clay.weathering.lichen, share: 0.25 * clay.weathering.lichen.share } }, grain: { ...clay.grain, rough: { length: 0.004, high: 0.00009, fall: 0.7 }, grains: [ { size: 0.0007, high: 0.00008, differ: 0.14, share: 0.7 }, { size: 0.0019, high: 0.0001, differ: 0.2, share: 0.1 } ], pits: [ { every: 0.007, radius: [ 0.0002, 0.0008 ], deep: 0.7, share: 0.2 } ] } },
	// soaked in tung oil until it takes no more, and polished by feet
	oiled: { ...clay, shine: 0.5, grain: { ...clay.grain, rough: { length: 0.01, high: 0.00004, fall: 0.6 }, grains: [ { size: 0.0007, high: 0.00002, differ: 0.1, share: 0.6 } ], pits: [ { every: 0.012, radius: [ 0.0002, 0.0007 ], deep: 0.6, share: 0.12 } ] }, finish: { shine: 0.65, grain: 0.25 }, weathering: { ...clay.weathering, grime: { colour: [ 0.1, 0.085, 0.065 ], open: 0.1, low: 0.6 }, lichen: { ...clay.weathering.lichen, share: 0 } } },
};

/** The brick of a city wall: thick, coarse, and out in the weather for six hundred years. */
const CITY: Block = {
	...greyBrick, size: [ 0.44, 0.118, 0.215 ], differ: 0.012, askew: 0.008, bowed: 0.002, twisted: 0.008, edge: [ 0.002, 0.011 ], wears: 0.06, ragged: { size: 0.008, high: 0.0014 },
	chips: { per: 13, deep: [ 0.001, 0.016 ], long: [ 3, 9 ], corners: 0.55, corner: [ 0.004, 0.035 ], broken: 0 }, cracks: { size: 0.12, wide: 0.0014, deep: 0.004, share: 0.25 },
	face: { grain: { length: 0.07, high: 0.0013, fall: 0.6, least: 0.0016 }, pits: [ { every: 0.018, radius: [ 0.0008, 0.0042 ], deep: 0.7, share: 0.3, crowd: 0.07 } ] },
	skin: {
		...greyBrick.skin, beds: [ [ 0.2, 0.196, 0.18 ], [ 0.145, 0.145, 0.14 ], [ 0.27, 0.262, 0.236 ], [ 0.175, 0.17, 0.155 ], [ 0.3, 0.27, 0.215 ] ], differ: 0.26, drift: [ 0.11, 0.2 ],
		coats: [ { colour: [ [ 0.46, 0.45, 0.4 ], [ 0.58, 0.565, 0.51 ] ], share: 0.3, cover: 0.72, length: 0.07, sharp: 2.4, gather: [ 0.4, 0.9 ], roughness: 0.95 }, { colour: [ [ 0.075, 0.073, 0.068 ], [ 0.05, 0.05, 0.047 ] ], share: 0.34, cover: 0.62, length: 0.11, sharp: 1.4, gather: [ 0.5, 0.9 ], roughness: 0.93 }, { colour: [ [ 0.25, 0.225, 0.18 ], [ 0.2, 0.17, 0.125 ] ], share: 0.22, cover: 0.5, length: 0.06, roughness: 0.93 } ],
	},
	fine: 0.0016,
};
/** One of them with the stamp of who made it, as the law asked for. */
const STAMPED: Carved = {
	...CITY, form: { kind: 'box', size: CITY.size }, edge: 0.005, warped: { length: 0.18, high: 0.0022 }, chips: { per: 9, deep: [ 0.001, 0.014 ], long: [ 3, 9 ] }, marks: [], fine: 0.0012,
	carved: [ { on: 'front', of: stamped( 0.31, 0.066, 0.0042 ) } ], skin: { ...CITY.skin, beds: [ [ 0.33, 0.315, 0.275 ], [ 0.29, 0.28, 0.25 ], [ 0.36, 0.34, 0.29 ] ] },
};
const CITY_BED: Block = { ...mortar, size: [ 1, 1, 0.12 ], face: { grain: { length: 0.05, high: 0.005, fall: 0.7, least: 0.002 }, pits: [ { every: 0.014, radius: [ 0.0008, 0.004 ], deep: 0.8, share: 0.4, crowd: 0.05 } ] }, skin: { ...mortar.skin, beds: [ [ 0.5, 0.47, 0.39 ], [ 0.42, 0.39, 0.32 ], [ 0.56, 0.53, 0.45 ] ] } };

/** A facing brick, cut and rubbed on five sides and laid without a joint to be seen. */
const FITTED: Block = {
	...greyBrick, surface: 'rubbed', size: [ 0.283, 0.0615, 0.12 ], differ: 0, askew: 0, bowed: 0, twisted: 0, edge: [ 0.0003, 0.0012 ], ragged: { size: 0.003, high: 0.0003 }, chips: { per: 1.4, deep: [ 0.0003, 0.0016 ], long: [ 4, 9 ], corners: 0.02, corner: [ 0.001, 0.004 ] },
	face: { grain: { length: 0.07, high: 0.00025, fall: 0.5, least: 0.0012 }, pits: [ { every: 0.02, radius: [ 0.0004, 0.0016 ], deep: 0.7, share: 0.16, crowd: 0.06 } ] }, marks: [], cracks: undefined, grit: undefined, burnt: undefined,
	skin: { ...greyBrick.skin, beds: [ [ 0.225, 0.222, 0.208 ], [ 0.195, 0.196, 0.19 ], [ 0.258, 0.25, 0.228 ], [ 0.17, 0.174, 0.172 ] ], differ: 0.24, drift: [ 0.07, 0.11 ], mottle: [ [ 0.012, 0.08 ], [ 0.003, 0.07 ] ], edge: 0.06, coats: [ { colour: [ [ 0.36, 0.345, 0.3 ], [ 0.42, 0.405, 0.355 ] ], share: 0.3, cover: 0.42, length: 0.13, streak: 0.4, roughness: 0.93 }, { colour: [ [ 0.115, 0.112, 0.1 ], [ 0.085, 0.084, 0.078 ] ], share: 0.3, cover: 0.42, length: 0.12, streak: 0.4, gather: [ 0.4, 0.5 ], roughness: 0.92 } ], roughness: [ 0.82, 0.3 ] },
	fresh: { colour: [ 0.27, 0.275, 0.27 ], share: 0.7 }, fine: 0.0012,
};
const SLURRY: Block = { ...mortar, size: [ 1, 1, 0.06 ], skin: { ...mortar.skin, beds: [ [ 0.24, 0.24, 0.235 ], [ 0.2, 0.2, 0.2 ] ] } };

/** The brick of a palace floor, so dense that it rings: two years in the making. */
const GOLD_BRICK: Block = {
	...FITTED, surface: 'oiled', size: [ 0.64, 0.64, 0.09 ], edge: [ 0.0001, 0.0005 ], chips: { per: 1.6, deep: [ 0.0006, 0.006 ], long: [ 3, 8 ], corners: 0.12, corner: [ 0.002, 0.012 ] }, face: { grain: { length: 0.22, high: 0.0007, fall: 0.8, least: 0.004 } }, cracks: { size: 0.4, wide: 0.0007, deep: 0.0012, share: 0.12 },
	skin: { ...FITTED.skin, beds: [ [ 0.062, 0.062, 0.06 ], [ 0.05, 0.051, 0.051 ], [ 0.076, 0.074, 0.069 ] ], differ: 0.22, drift: [ 0.16, 0.14 ], coats: [], roughness: [ 0.9, 0.5 ] },
	// (rubbed and oiled until it shines all over; what is dull is the paste in the joints, and it covers the rims)
	fresh: { colour: [ 0.075, 0.073, 0.068 ], share: 0.8 }, layers: [ { thick: 0.00005, off: { share: 0, flake: 0.003, length: 0.1 }, skin: { beds: [ [ 0.05, 0.05, 0.048 ], [ 0.041, 0.042, 0.042 ], [ 0.06, 0.058, 0.054 ] ], band: 40, differ: 0.18, drift: [ 0.2, 0.16 ], mottle: [ [ 0.03, 0.06 ] ], grime: { colour: [ 0.12, 0.1, 0.075 ], most: 0.6, from: 0.1 }, edge: 0.02, top: 0, coats: [ { colour: [ [ 0.13, 0.12, 0.1 ], [ 0.1, 0.09, 0.075 ] ], share: 0.3, cover: 0.24, length: 0.24, roughness: 0.4 } ], roughness: [ 0.17, 0.06 ] } } ], fine: 0.0016,
};
/** Their joints are filled with a paste of oil and lime, black with the oil and level with the floor. */
const OIL_PASTE: Block = { ...mortar, size: [ 1, 1, 0.06 ], face: { grain: { length: 0.03, high: 0.0002, fall: 0.6, least: 0.002 } }, skin: { ...mortar.skin, beds: [ [ 0.042, 0.04, 0.036 ], [ 0.034, 0.033, 0.03 ] ], coats: [] } };

/** Bricks of the yard: rough, trodden hollow, and moss between them. */
const YARD: Block = { ...greyBrick, size: [ 0.27, 0.058, 0.13 ], edge: [ 0.002, 0.009 ], chips: { ...greyBrick.chips, per: 14, corners: 0.6, corner: [ 0.003, 0.02 ], broken: 0 }, skin: { ...CITY.skin, beds: greyBrick.skin.beds }, fine: 0.0013 };

const PRESSED = { ...greyTile, marks: [], burnt: { colour: [ 0.1, 0.1, 0.098 ] as Colour, share: 0.3, shaded: 0.2 }, edge: 0.002, wears: 0.06, warped: { length: 0.16, high: 0.0012 }, chips: { per: 5, deep: [ 0.0006, 0.009 ], long: [ 3, 9 ] }, cracks: { size: 0.12, wide: 0.001, deep: 0.0024, share: 0.2 }, fine: 0.0011 } as const satisfies Omit<Carved, 'form'>;
/** A paving brick of the Tang, trodden for a thousand years. */
const LOTUS: Carved = { ...PRESSED, form: { kind: 'box', size: [ 0.3, 0.3, 0.056 ] }, carved: [ { on: 'front', of: laid( LOTUS_FLOOR, { size: 0.15 } ) } ], skin: { ...greyTile.skin, beds: [ [ 0.25, 0.235, 0.205 ], [ 0.205, 0.196, 0.178 ], [ 0.3, 0.28, 0.24 ] ], grime: { colour: [ 0.13, 0.105, 0.075 ], most: 0.8, from: 0.05 } } };

/** A long brick of a Han tomb, its side pressed with a pattern of lozenges and coins. */
const lozenges = ( long: number, tall: number, high: number ): Stroke[] => {

	const n = 5, w = long / n, h = tall / 2;
	return [ bordered( [ [ - long / 2, - h ], [ - long / 2, - h ], [ long / 2, - h ], [ long / 2, - h ], [ long / 2, h ], [ long / 2, h ], [ - long / 2, h ], [ - long / 2, h ] ], 0.0016, high ), ...Array.from( { length: n }, ( _, k ) => k ).flatMap( ( k ): Stroke[] => {

		const x = ( k + 0.5 ) * w - long / 2, half = w / 2;
		return k % 2 ? [ ...[ 1, 0.68, 0.36 ].map( ( e ): Stroke => ( { line: [ [ x - e * half, 0 ], [ x, e * h ], [ x + e * half, 0 ], [ x, - e * h ], [ x - e * half, 0 ] ], straight: true, wide: 0.0015, high } ) ), disc( x, 0, 0.004, { high } ) ]
			: [ ring( 0.8 * h, { wide: 0.0017, high } ), { line: [ [ 0.24 * h, 0.24 * h ], [ - 0.24 * h, 0.24 * h ], [ - 0.24 * h, - 0.24 * h ], [ 0.24 * h, - 0.24 * h ], [ 0.24 * h, 0.24 * h ] ], straight: true, wide: 0.0014, high } as Stroke, ...[ 0, 1, 2, 3 ].map( ( q ): Stroke => ( { line: [ [ 0.24 * h * Math.SQRT2 * Math.cos( ( q + 0.5 ) * Math.PI / 2 ), 0.24 * h * Math.SQRT2 * Math.sin( ( q + 0.5 ) * Math.PI / 2 ) ], [ 0.78 * h * Math.cos( ( q + 0.5 ) * Math.PI / 2 ), 0.78 * h * Math.sin( ( q + 0.5 ) * Math.PI / 2 ) ] ], wide: 0.0012, high } ) ) ].map( ( s ): Stroke => ( { ...s, line: s.line.map( ( [ a, b ] ) => [ a + x, b ] as const ) } ) );

	} ) ];

};
const TOMB: Carved = { ...PRESSED, form: { kind: 'box', size: [ 0.36, 0.06, 0.17 ] }, carved: [ { on: 'front', of: lozenges( 0.35, 0.052, 0.0026 ) } ], skin: LOTUS.skin, edge: 0.0025, chips: { per: 9, deep: [ 0.0006, 0.01 ], long: [ 3, 9 ] } };

/** Carved out of fine brick for a gate or a screen: peonies in a frame of mouldings, a fret round them. */
const CARVED_PANEL: Carved = {
	...PRESSED, surface: 'rubbed', edge: 0.0012, chips: { per: 1.2, deep: [ 0.0005, 0.006 ], long: [ 3, 8 ] }, warped: undefined, cracks: undefined, burnt: undefined, skin: { ...FITTED.skin, beds: [ [ 0.215, 0.215, 0.205 ], [ 0.195, 0.196, 0.19 ], [ 0.235, 0.232, 0.217 ] ], differ: 0.05, grime: { colour: [ 0.07, 0.066, 0.058 ], most: 0.75, from: 0.08 } }, fine: 0.0011,
	form: { kind: 'box', size: [ 0.62, 0.46, 0.05 ] }, carved: [ { on: 'front', of: [ { line: [ [ - 0.29, - 0.21 ], [ 0.29, - 0.21 ], [ 0.29, 0.21 ], [ - 0.29, 0.21 ] ], straight: true, filled: true, high: 0.018, over: 0.004, cut: true, swell: 'flat' }, ...laid( peonyBranch( 0.046 ), { at: [ 0, - 0.005 ], size: 0.54 } ) ] } ],
};
const mould = ( long: number, line: ReadonlyArray<readonly [ number, number ]> ): Form => ( { kind: 'run', long, line, straight: false } );
/** The frame round it: a quarter round, a fillet, a hollow. */
const FRAME = { ...CARVED_PANEL, carved: undefined, form: mould( 0.1, [ [ - 0.05, 0 ], [ - 0.05, 0 ], [ 0.012, 0 ], [ 0.012, 0 ], [ 0.012, 0.008 ], [ 0.012, 0.008 ], [ 0.02, 0.012 ], [ 0.0275, 0.021 ], [ 0.03, 0.033 ], [ 0.03, 0.033 ], [ 0.036, 0.033 ], [ 0.036, 0.033 ], [ 0.036, 0.066 ], [ 0.036, 0.066 ], [ 0.03, 0.07 ], [ - 0.05, 0.07 ], [ - 0.05, 0.07 ] ] ) } as Carved;
/** Courses that step out under an eave: a board, a half round, a wave, a row of teeth, a lid. */
const CORNICE: Array<{ part: Carved; high: number; out: number }> = [
	{ high: 0.062, out: 0.03, line: [ [ - 0.12, 0 ], [ - 0.12, 0 ], [ 0.03, 0 ], [ 0.03, 0 ], [ 0.03, 0.06 ], [ 0.03, 0.06 ], [ - 0.12, 0.06 ], [ - 0.12, 0.06 ] ] },
	{ high: 0.052, out: 0.055, line: [ [ - 0.12, 0 ], [ - 0.12, 0 ], [ 0.032, 0 ], [ 0.032, 0 ], [ 0.05, 0.008 ], [ 0.057, 0.025 ], [ 0.05, 0.042 ], [ 0.032, 0.05 ], [ 0.032, 0.05 ], [ - 0.12, 0.05 ], [ - 0.12, 0.05 ] ] },
	{ high: 0.062, out: 0.1, line: [ [ - 0.12, 0 ], [ - 0.12, 0 ], [ 0.045, 0 ], [ 0.045, 0 ], [ 0.055, 0.02 ], [ 0.075, 0.032 ], [ 0.094, 0.042 ], [ 0.1, 0.06 ], [ 0.1, 0.06 ], [ - 0.12, 0.06 ], [ - 0.12, 0.06 ] ] },
	{ high: 0.062, out: 0.14, line: [ [ - 0.12, 0 ], [ - 0.12, 0 ], [ 0.108, 0 ], [ 0.108, 0 ], [ 0.108, 0.06 ], [ 0.108, 0.06 ], [ - 0.12, 0.06 ], [ - 0.12, 0.06 ] ] },
	{ high: 0.062, out: 0.17, line: [ [ - 0.12, 0 ], [ - 0.12, 0 ], [ 0.165, 0 ], [ 0.165, 0 ], [ 0.17, 0.006 ], [ 0.17, 0.054 ], [ 0.165, 0.06 ], [ 0.165, 0.06 ], [ - 0.12, 0.06 ], [ - 0.12, 0.06 ] ] },
].map( ( { high, out, line } ) => ( { high, out, part: { ...CARVED_PANEL, carved: undefined, chips: { per: 4, deep: [ 0.0005, 0.007 ], long: [ 3, 8 ] }, form: mould( 0.286, line as Array<[ number, number ]> ) } as Carved } ) );
const RAFTER: Carved = { ...CARVED_PANEL, chips: { per: 6, deep: [ 0.0005, 0.007 ], long: [ 3, 8 ] }, form: { kind: 'box', size: [ 0.05, 0.05, 0.16 ] }, carved: [ { on: 'front', of: [ ring( 0.017, { wide: 0.0016, high: 0.002 } ), disc( 0, 0, 0.007, { high: 0.003 } ), ...beads( 8, 0.0122, 0.0021, { high: 0.002 } ) ] } ] };
const FRET_BRICK: Carved = { ...CARVED_PANEL, form: { kind: 'box', size: [ 0.286, 0.062, 0.12 ] }, chips: { per: 4, deep: [ 0.0005, 0.005 ], long: [ 3, 8 ] }, carved: [ { on: 'front', every: 0.0572, of: fret( 0.0511, 0.0032, 0.004 ) } ] };

/** The wall of dragons: a relief cut into tiles while it was soft, each tile glazed in its own colours. */
const GLAZED_WALL = { across: 4, up: 3, wide: 1.44, high: 0.84, paints: [ { colour: [ 0.016, 0.16, 0.19 ] }, { colour: [ 0.54, 0.25, 0.022 ] }, { colour: [ 0.014, 0.036, 0.19 ] }, { colour: [ 0.6, 0.56, 0.42 ] }, { colour: [ 0.026, 0.155, 0.058 ] }, { colour: [ 0.075, 0.018, 0.045 ] } ] as Array<{ colour: Colour }> };
const glazedTile = ( i: number, j: number ): Carved => {

	const { across, up, wide, high, paints } = GLAZED_WALL, w = wide / across, h = high / up;
	return { ...TILES.glazes.turquoise, marks: [], chips: { per: 2.5, deep: [ 0.0005, 0.007 ], long: [ 3, 9 ] }, edge: 0.002, fine: 0.0014, form: { kind: 'box', size: [ w - 0.0025, h - 0.0025, 0.07 ] }, carved: [ { on: 'front', of: laid( WALL_DRAGON, { at: [ - ( i + 0.5 - across / 2 ) * w, - ( j + 0.5 - up / 2 ) * h ] } ), paints, ground: 0 } ] };

};
const DRAGON_TILES: Carved[][] = Array.from( { length: GLAZED_WALL.up }, ( _, j ) => Array.from( { length: GLAZED_WALL.across }, ( _, i ) => glazedTile( i, j ) ) );

export const BRICKS = { materials: MATERIALS, city: CITY, stamped: STAMPED, cityBed: CITY_BED, fitted: FITTED, slurry: SLURRY, gold: GOLD_BRICK, paste: OIL_PASTE, yard: YARD, lotus: LOTUS, tomb: TOMB, panel: CARVED_PANEL, frame: FRAME, cornice: CORNICE, rafter: RAFTER, fret: FRET_BRICK, dragons: DRAGON_TILES, tile: { ...greyTile, bent: { radius: 0.115, narrows: 0 }, chips: { ...greyTile.chips, broken: 0, corners: 0.1, per: 9 } } as Block, white: { ...COMMON.lime, off: { ...COMMON.lime.off, share: 0.02 } } };

export const BRICK_SAMPLES: Readonly<Record<string, Sample<typeof BRICKS>>> = {
	// a piece of a city wall, the seventh brick in it stamped
	citybrick: ( build, { city, stamped: named, cityBed }, seed ) => {

		const s = build.structure( { age: 0.75, damp: 0.22 }, seed ), p = standing(), bond = { wide: 1.75, high: 1.06, joint: 0.013, bed: 0.014, as: 'flemish', loose: [ 0.004, 0.005, 0.01 ], variants: 14, older: 0.25 } as const, at: Array<[ number, number ]> = [];
		bedded( s, p, cityBed, 1.75, 1.06, 0.009 );
		laidInCourses( s, p, 'city brick', city, bond, ( a, b, row, long ) => {

			const mine = long > 0.3 && ( row === 4 && Math.abs( a - 0.12 ) < 0.33 || row === 2 && Math.abs( a + 0.42 ) < 0.33 ) && ! at.some( ( q ) => q[ 1 ] === b );
			if ( mine ) at.push( [ a, b ] );
			return mine;

		} );
		for ( const [ a, b ] of at ) s.place( carved( s, 'stamped brick', named, 2 ), [ a, b, - city.size[ 2 ] / 2 + 0.002 ], X, Y );

	},
	fittedbrick: ( build, { fitted, slurry }, seed ) => {

		const s = build.structure( { age: 0.16, damp: 0.03 }, seed ), p = standing();
		bedded( s, p, slurry, 1.5, 0.95, 0.005 );
		laidInCourses( s, p, 'fitted brick', fitted, { wide: 1.5, high: 0.95, joint: 0.0012, loose: [ 0.0002, 0.0002, 0.001 ], variants: 18, older: 0.2 } );

	},
	goldbrick: ( build, { gold, paste }, seed ) => {

		const s = build.structure( { age: 0.2, damp: 0 }, seed ), p = lying( [ 0, 0, 1.3 ] );
		// (the half bricks of every second course run on under the wall)
		bedded( s, p, paste, 2.56, 2.56, 0.0011 );
		laidInCourses( s, p, 'gold brick', gold, { wide: 2.6, high: 2.6, joint: 0.0014, shift: 0.499, loose: [ 0.0002, 0.0002, 0.0005 ], variants: 5, older: 0.15 } );
		// (the paste that is left on the bricks' rims when it is wiped off: along every joint, then across each course)
		const pitch = gold.size[ 0 ] + 0.0014, up = 1.3 - 0.0007, thread = ( name: string, long: number ) => block( s, name, { ...paste, size: [ long, 0.0016, 0.0042 ], fine: 0.0014 }, 3 );
		for ( let row = 1; row < 4; row ++ ) s.place( thread( 'joint along', 2.56 ), [ 0, - 0.0005, up - row * pitch ], X, Y );
		for ( let row = 0; row < 4; row ++ ) for ( let k = 0; k < 5; k ++ ) {

			const x = - 1.3 + k * pitch - 0.0007 - ( row % 2 ? 0.499 * pitch : 0 );
			if ( Math.abs( x ) < 1.28 ) s.place( thread( 'joint across', gold.size[ 0 ] - 0.003 ), [ x, - 0.0005, up - ( row + 0.5 ) * pitch ], [ 0, 0, 1 ], Y );

		}

	},
	// the yard of a house: bricks on edge, laid slantwise into one another
	yardbrick: ( build, { yard, cityBed }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.5 }, seed ), p = lying( [ 0, 0, 0.75 ] ), [ , tall, broad ] = yard.size, step = broad + 0.007, l = 2 * step - 0.007;
		bedded( s, p, { ...cityBed, skin: { ...cityBed.skin, beds: [ [ 0.16, 0.12, 0.08 ], [ 0.12, 0.09, 0.06 ] ] } }, 1.7, 1.5, 0.012 );
		// (a herringbone: each lies across the end of the last)
		for ( let i = - 12; i <= 12; i ++ ) for ( let j = - 12; j <= 12; j ++ ) {

			const turn = ( i - j + 40 ) % 4, across = turn === 3;
			if ( turn !== 0 && ! across ) continue;
			const u = ( i + ( across ? 0.5 : 1 ) ) * step, v = ( j + ( across ? 1 : 0.5 ) ) * step, a = ( u - v ) * Math.SQRT1_2, b = 0.75 + ( u + v ) * Math.SQRT1_2;
			if ( Math.abs( a ) > 0.86 || b < - 0.05 || b > 1.55 ) continue;
			const t = ( across ? 3 : 1 ) * Math.PI / 4 + jog( s, 0.012 );
			s.place( block( s, 'yard brick', { ...yard, size: [ l, tall, broad ] }, 16 ), spot( p, a + jog( s, 0.002 ), b + jog( s, 0.002 ), - tall / 2 + jog( s, 0.0035 ) ), way( p, Math.cos( t ), Math.sin( t ), jog( s, 0.01 ) ), way( p, jog( s, 0.012 ), jog( s, 0.012 ), 1 ), { older: jog( s, 0.3 ) } );

		}

	},
	lotusbrick: ( build, { lotus, slurry }, seed ) => {

		const s = build.structure( { age: 0.6, damp: 0.12 }, seed ), p = lying( [ 0, 0, 0.47 ] ), quarter: Vec[] = [ X, Y, [ - 1, 0, 0 ], [ 0, - 1, 0 ] ];
		bedded( s, p, slurry, 0.94, 0.94, 0.012 );
		for ( let i = 0; i < 3; i ++ ) for ( let j = 0; j < 3; j ++ ) {

			const q = quarter[ Math.floor( s.rng() * 4 ) ], along = way( p, q[ 0 ], q[ 1 ], jog( s, 0.006 ) ), r: Vec = [ - q[ 1 ], q[ 0 ], 0 ];
			s.place( carved( s, 'lotus brick', lotus, 6 ), spot( p, ( i - 1 ) * 0.308 + jog( s, 0.0015 ), 0.47 + ( j - 1 ) * 0.308 + jog( s, 0.0015 ), - 0.028 + jog( s, 0.002 ) ), along, way( p, r[ 0 ], r[ 1 ], jog( s, 0.006 ) ), { older: jog( s, 0.25 ) } );

		}

	},
	// the side of a tomb's chamber
	tombbrick: ( build, { tomb, slurry }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.1 }, seed );
		bedded( s, standing(), slurry, 1.14, 0.6, 0.02 );
		for ( let row = 0; row < 9; row ++ ) for ( let i = 0; i < 4; i ++ ) s.place( carved( s, 'tomb brick', tomb, 7 ), [ ( i - 1.5 + ( row % 2 ? 0.25 : - 0.25 ) ) * 0.366 + jog( s, 0.002 ), 0.033 + row * 0.0645 + jog( s, 0.001 ), - 0.085 + jog( s, 0.003 ) ], [ 1, jog( s, 0.006 ), jog( s, 0.008 ) ], Y, { older: jog( s, 0.25 ) } );

	},
	brickcarving: ( build, { panel, frame, fitted, slurry }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.05 }, seed ), w = 0.31, h = 0.23, y = 0.42, side = 0.072, long = ( l: number ): Carved => ( { ...frame, form: { ...frame.form as Extract<Form, { kind: 'run' }>, long: l } } );
		s.place( carved( s, 'panel', panel, 1 ), [ 0, y, - 0.015 ], X, Y );
		// (the frame's four pieces, their mouldings toward the panel)
		for ( const e of [ 1, - 1 ] ) {

			s.place( carved( s, `rail ${ e }`, long( 2 * w + 2 * side ), 1 ), [ 0, y + e * h, 0 ], [ e, 0, 0 ], [ 0, e, 0 ] );
			s.place( carved( s, `post ${ e }`, long( 2 * h ), 1 ), [ e * w, y, 0 ], [ 0, - e, 0 ], [ e, 0, 0 ] );

		}
		bedded( s, standing( [ 0, 0, - 0.06 ] ), slurry, 1.2, 0.86, 0 );
		laidInCourses( s, standing( [ 0, 0, 0.012 ] ), 'fitted brick', fitted, { wide: 1.2, high: 0.86, joint: 0.0012, loose: [ 0.0002, 0.0002, 0.001 ], variants: 14, older: 0.15 }, ( a, b ) => Math.abs( b - y ) < h + side + 0.02 && Math.abs( a ) < w + side + 0.1 );
		for ( const e of [ 1, - 1 ] ) for ( let k = 0; k < 10; k ++ ) s.place( block( s, 'closer', { ...fitted, size: [ 0.118, 0.0615, 0.12 ] }, 8 ), [ e * ( w + side + 0.061 ), y - h - side + 0.0305 + k * 0.0627, 0.012 - 0.06 ], X, Y, { older: jog( s, 0.15 ) } );

	},
	// what carries an eave where no rafter comes through the wall
	brickcornice: ( build, { cornice, rafter, fret: band, fitted, slurry }, seed ) => {

		const s = build.structure( { age: 0.5, damp: 0.12 }, seed ), long = 0.2872, n = 4;
		let y = 0.26;
		bedded( s, standing( [ 0, 0, - 0.02 ] ), slurry, long * n, 0.72, 0 );
		laidInCourses( s, standing(), 'fitted brick', fitted, { wide: long * n, high: 0.26, joint: 0.0012, loose: [ 0.0002, 0.0002, 0.001 ], variants: 12 } );
		for ( let i = 0; i < n; i ++ ) s.place( carved( s, 'fret', band, 3 ), [ ( i - ( n - 1 ) / 2 ) * long, y + 0.031, - 0.045 ], X, Y );
		y += 0.0632;
		cornice.forEach( ( { part, high }, k ) => {

			if ( k === 3 ) {

				// (a row of rafters' ends, cut in brick)
				for ( let i = 0; i < 12; i ++ ) s.place( carved( s, 'brick rafter', rafter, 4 ), [ ( i - 5.5 ) * long * n / 12, y + 0.026, 0.055 ], X, Y );
				y += 0.053;

			}
			for ( let i = 0; i < n + ( k % 2 ); i ++ ) s.place( carved( s, `course ${ k }`, part, 3 ), [ ( i - ( n - 1 + k % 2 ) / 2 ) * long, y, 0 ], X, Y, { older: jog( s, 0.15 ) } );
			y += high;

		} );

	},
	// an opening in a garden wall, filled with roof tiles on end: scales, each on the backs of two
	tilewindow: ( build, { tile, white, fitted }, seed ) => {

		const s = build.structure( { age: 0.45, damp: 0.12 }, seed ), wide = 0.96, high = 0.66, foot = 0.2, { radius } = tile.bent!, half = tile.size[ 2 ] / 2 / radius, chord = 2 * radius * Math.sin( half ), rise = radius * ( 1 - Math.cos( half ) ), step = rise + tile.size[ 1 ] * 1.02, columns = Math.round( wide / chord );
		for ( let row = 0; row * step < high - 0.02; row ++ ) for ( let i = 0; i <= columns; i ++ ) {

			const x = ( i - columns / 2 + ( row % 2 ? 0 : 0.5 ) ) * chord;
			if ( Math.abs( x ) < wide / 2 + 0.01 ) s.place( block( s, 'tile', { ...tile, size: [ 0.12, tile.size[ 1 ], tile.size[ 2 ] ] }, 14 ), [ x + jog( s, 0.0015 ), foot + row * step + rise + 0.006 + jog( s, 0.001 ), - 0.07 + jog( s, 0.003 ) ], [ jog( s, 0.012 ), jog( s, 0.01 ), s.rng() < 0.5 ? 1 : - 1 ], [ jog( s, 0.02 ), 1, 0 ], { older: jog( s, 0.2 ) } );

		}
		// (the frame of rubbed brick round it, and the white wall)
		for ( const e of [ 1, - 1 ] ) {

			for ( let k = 0; k < 4; k ++ ) s.place( block( s, 'sill', { ...fitted, size: [ ( wide + 0.1 ) / 4 - 0.001, 0.05, 0.16 ] }, 4 ), [ ( k - 1.5 ) * ( wide + 0.1 ) / 4, foot + high / 2 + e * ( high / 2 + 0.025 ), - 0.068 ], X, Y );
			for ( let k = 0; k < 3; k ++ ) s.place( block( s, 'jamb', { ...fitted, size: [ high / 3 - 0.001, 0.05, 0.16 ] }, 4 ), [ e * ( wide / 2 + 0.025 ), foot + ( k + 0.5 ) * high / 3, - 0.068 ], Y, X );

		}
		// (what stands clear of the frame is bare)
		const all = foot + high + 0.21, up = foot + high / 2 - all / 2, clear = ( x: number, z: number ) => Math.abs( x ) < wide / 2 + 0.028 && Math.abs( - z - up ) < high / 2 + 0.028 ? 9 : - 0.2;
		s.place( s.kind( 'white wall', [], 1, ( mesh, own ) => growCoat( mesh, white, wide + 0.7, all, own, clear ) ), [ 0, all / 2, - 0.012 ], X, Z );

	},
	glazedwall: ( build, { dragons }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.04 }, seed ), { across, up, wide, high } = GLAZED_WALL;
		dragons.forEach( ( row, j ) => row.forEach( ( part, i ) => s.place( carved( s, `tile ${ i } ${ j }`, part, 1 ), [ ( i + 0.5 - across / 2 ) * wide / across, ( j + 0.5 ) * high / up, - 0.035 + jog( s, 0.0012 ) ], [ 1, jog( s, 0.001 ), jog( s, 0.002 ) ], Y, { older: jog( s, 0.15 ) } ) ) );

	},
};
