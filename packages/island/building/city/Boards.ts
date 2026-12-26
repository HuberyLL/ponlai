// The boards, floors and paints of modern rooms and fronts: plywood, an oak floor, a deck, a sprayed coat of
// coloured sand, old paint that peels, a hung ceiling.
//
// Sizes: plywood 18 mm of nine plies, its screws 150 mm apart; oak blocks 280 by 70 mm in a herringbone;
// deck boards 145 by 27 mm, 6 mm apart, two screws at every joist; fields of sprayed coat 480 by 340 mm with
// joints of 14; mineral fibre tiles 594 square and 15 thick in white bars that show 24 mm.
import type { Block, Carved, Coat, Colour, PartMaterial, Point, Stroke, Structure, ThinSheet, Timber, Vec } from '../../../render/building.ts';
import { disc, growCarved, growCoat, growSheet, ringed } from '../../../render/building.ts';
import { noise3, smoothstep } from '../../../render/data.ts';
import { COMMON } from '../Common.ts';
import { type Plane, type Sample, X, Y, Z, bedded, block, carved, jog, lying, spot, timber, way } from '../Laying.ts';
import { GREAT_STEM, JOINER, METAL, type Mineral, OAK, PLANED, TONES, type Wood, bright, enamelled, kept, plainSkin, sharp, wood } from '../Making.ts';
import { type Run, type Soil, ranDown, soiled } from './Tiles.ts';

const { mortar, lime } = COMMON, plaster = COMMON.materials.lime as Mineral, NONE = { ...plaster.weathering.lichen, share: 0 };
/** Varnish on wood: it fills the pores, and what is seen of the grain lies under it. */
const varnished = ( w: Wood, gloss: number, shine: number, fade = 0 ): Wood => {

	const pale = ( c: Colour ): Colour => [ c[ 0 ] + ( 0.33 - c[ 0 ] ) * fade, c[ 1 ] + ( 0.27 - c[ 1 ] ) * fade, c[ 2 ] + ( 0.2 - c[ 2 ] ) * fade ];
	return { ...w, gloss, shine, relief: { years: [ 0.00001, 0.00004 ], fibres: 0.00001 + 0.00005 * fade }, colours: { ...w.colours, sap: pale( w.colours.sap ), heart: pale( w.colours.heart ), streaks: 0.6 }, weathering: { ...w.weathering, moss: 0 } };

};
/** Oak has little between its years and much in its fibres: short dark pores, all one way. One block is honey, the next nearly the brown of smoke. */
const oakOf = ( sap: Colour, heart: Colour ): Wood => wood( sap, heart, [ 0.84, 0.78, 0.7 ], [ 0.1, 0.05, 0.025 ], { late: 0.5, streaks: 0.6, fibres: 70 } )[ 0 ];
const FLOOR_OAK = oakOf( [ 0.35, 0.21, 0.1 ], [ 0.27, 0.15, 0.068 ] ), SMOKED_OAK = oakOf( [ 0.175, 0.105, 0.058 ], [ 0.135, 0.08, 0.046 ] );
const VENEER = wood( [ 0.6, 0.43, 0.26 ], [ 0.56, 0.39, 0.23 ], [ 0.8, 0.71, 0.6 ], [ 0.2, 0.1, 0.05 ], { late: 0.3, proud: 0.4, streaks: 0.35, fibres: 120, gloss: 0.7, shine: 0.25 } ), LARCH = wood( [ 0.5, 0.34, 0.2 ], [ 0.42, 0.25, 0.13 ], [ 0.55, 0.4, 0.26 ], [ 0.15, 0.07, 0.035 ], { late: 0.4, streaks: 0.45 } );
/** a ply that shows its end: brown with the glue it has drunk */
const GLUED = wood( [ 0.29, 0.165, 0.085 ], [ 0.25, 0.14, 0.07 ], [ 0.8, 0.7, 0.6 ], [ 0.1, 0.05, 0.03 ], { streaks: 0.5, fibres: 150, gloss: 0.8, shine: 0.15 } )[ 0 ];
/** Larch that lies open to the sun and is walked on: an even pale grey, in which the years hardly show. */
const silvered = ( w: Wood ): Wood => {

	const k = kept( w );
	return { ...k, relief: { years: [ 0.0001, 0.00045 ], fibres: 0.00018 }, colours: { ...k.colours, streaks: 0.3 }, weathering: { ...k.weathering, strips: 0.1, greyed: { soft: [ 0.2, 0.185, 0.158 ], hard: [ 0.3, 0.282, 0.245 ] }, browned: { soft: [ 0.25, 0.185, 0.125 ], hard: [ 0.33, 0.25, 0.17 ] }, moss: 0.25 } };

};
const smooth = { ...plaster.grain, rough: { length: 0.004, high: 0.00004, fall: 0.8 }, grains: [ { size: 0.0008, high: 0.00003, differ: 0.08, share: 0.5 } ], pits: [], cracks: undefined, shade: 0.1, stain: 0.04 } as const satisfies Mineral[ 'grain' ];

const MATERIALS: Record<string, PartMaterial> = {
	veneer: VENEER[ 0 ], veneerEnd: VENEER[ 1 ], glued: GLUED, steel: METAL.steel, enamel: METAL.enamel, lime: plaster,
	oak: varnished( FLOOR_OAK, 0.24, 0.5 ), oakEnd: OAK[ 1 ], oakDull: varnished( FLOOR_OAK, 0.36, 0.42, 0.12 ), oakWorn: varnished( FLOOR_OAK, 0.56, 0.3, 0.34 ), oakSmoked: varnished( SMOKED_OAK, 0.3, 0.46 ),
	larch: silvered( LARCH[ 0 ] ), larchEnd: silvered( LARCH[ 1 ] ),
	// sand of three colours in a clear binder, thrown on with a spray gun
	sand: { ...plaster, shine: 0.4, grain: { ...plaster.grain, side: 0.13, rough: { length: 0.003, high: 0.00016, fall: 0.6 }, grains: [ { size: 0.0011, high: 0.00024, differ: 0.62, share: 0.85 }, { size: 0.0021, high: 0.0004, differ: 0.55, share: 0.5 } ], pits: [ { every: 0.004, radius: [ 0.0002, 0.0007 ], deep: 0.7, share: 0.3 } ], cracks: undefined, shade: 0.3, stain: 0.05 }, weathering: { ...plaster.weathering, grime: { colour: [ 0.1, 0.09, 0.075 ], open: 0.12, low: 0.45 }, lichen: NONE, moss: 0.2 } },
	// paint: on plaster dull and chalky, or a hard film of oil
	paint: { ...plaster, shine: 0.25, grain: smooth, weathering: { ...plaster.weathering, grime: { colour: [ 0.2, 0.165, 0.115 ], open: 0.1, low: 0.4 }, lichen: NONE, moss: 0 } },
	oil: { ...plaster, shine: 0.5, grain: smooth, weathering: { ...plaster.weathering, grime: { colour: [ 0.13, 0.115, 0.085 ], open: 0.1, low: 0.4 }, lichen: NONE, moss: 0 } },
	// mineral wool and starch, pressed into a board and brushed over with white
	fibre: { ...plaster, shine: 0.12, grain: { ...plaster.grain, rough: { length: 0.004, high: 0.00016, fall: 0.6 }, grains: [ { size: 0.0009, high: 0.00012, differ: 0.08, share: 0.7 } ], pits: [ { every: 0.0052, radius: [ 0.0003, 0.0009 ], deep: 1, share: 0.5 } ], cracks: undefined, shade: 0.4, stain: 0.04 }, weathering: { ...plaster.weathering, grime: { colour: [ 0.3, 0.27, 0.22 ], open: 0.06, low: 0.2 }, lichen: NONE, moss: 0 } },
};

/** A screw's head let into a face, a star in it; it looks along x. */
const screw = ( r: number, look: Pick<Carved, 'surface' | 'skin' | 'layers'> ): Carved => ( {
	...look, face: {}, torn: {}, marks: [], fresh: { colour: [ 0.3, 0.3, 0.3 ], share: 0 }, edge: 0.0002, wears: 0.01, fine: 0.0004,
	form: { kind: 'turned', line: [ ...sharp( [ - 0.006, 0 ], [ - 0.006, 0.4 * r ], [ - 0.0006, r ], [ 0, r ], [ 0, 0 ] ) ], straight: true }, carved: [ { on: 'far', of: [ disc( 0, 0, 0.34 * r, { high: 0.0016, cut: true, swell: 'flat', over: 0.0003 } ), ...ringed( [ disc( 0.38 * r, 0, 0.13 * r, { high: 0.0016, cut: true, swell: 'flat', over: 0.0003 } ) ], 6 ) ] } ],
} );

// ---- plywood

/** Peeled off a turning log in one long sheet: the knife follows the years, so they open into broad flames and islands. */
const PEELED: Timber[ 'stem' ] = { radius: 1.6, year: 0.0042, rises: 0.5, strays: 0.02, bends: 0.55, uneven: 0.022, sap: 100000, knots: { ...GREAT_STEM.knots, per: 0 } };
const LEVEL = { kind: 'sawn', every: 0.05, deep: 0.00002, lean: 0.02 } as const;
const VENEERS = ( () => {

	const sheet: Timber = { ...JOINER, wood: 'veneer', end: 'veneerEnd', stem: PEELED, heart: { up: [ - 1.12, - 1.0 ], across: [ - 0.12, 0.12 ] }, size: [ 0.95, 0.002, 0.6 ], broad: LEVEL, narrow: LEVEL, ends: LEVEL, bowed: 0, wound: 0, cupped: 0, edge: [ 0.0001, 0.0004 ], checks: { per: 0, long: [ 0, 0 ], wide: [ 0, 0 ], deep: [ 0, 0 ] }, fine: [ 0.003, 0.0008 ] };
	// (its edge: the plies lie by turns along it and across it, and those show their ends)
	const ply: Timber = { ...sheet, stem: { ...PEELED, radius: 0.4, uneven: 0.1 }, heart: { up: [ - 0.3, - 0.2 ], across: [ - 0.05, 0.05 ] }, fine: [ 0.003, 0.0006 ] };
	// (a knot was punched out and a boat of sound wood put in)
	const boat: Timber = { ...sheet, form: { kind: 'sawn', thick: 0.002, line: [ [ - 0.042, 0 ], [ - 0.042, 0 ], [ - 0.022, 0.0105 ], [ 0, 0.0145 ], [ 0.022, 0.0105 ], [ 0.042, 0 ], [ 0.042, 0 ], [ 0.022, - 0.0105 ], [ 0, - 0.0145 ], [ - 0.022, - 0.0105 ] ] }, stem: { ...PEELED, radius: 0.5 }, heart: { up: [ - 0.02, 0.02 ], across: [ - 0.42, - 0.32 ] }, fine: [ 0.0016, 0.0006 ] };
	return { sheet, along: { ...ply, wood: 'veneer' } as Timber, across: { ...ply, wood: 'glued' } as Timber, boat, screw: screw( 0.0042, bright( [ [ 0.52, 0.45, 0.26 ], [ 0.47, 0.41, 0.25 ], [ 0.56, 0.5, 0.31 ] ], { gone: 0.06, rough: 0.34 } ) ) };

} )();
/** A sheet of it, `long` along its grain and `broad`, its middle at the plane's place, its good side out: two faces, and between them the plies as they show at its four edges. */
function plywood( s: Structure, p: Plane, n: typeof VENEERS, long: number, broad: number, plies: number ): void {

	const t = 0.002, strip = 0.012, thick = plies * t;
	for ( const [ k, e ] of [ [ 0, 1 ], [ plies - 1, - 1 ] ] ) s.place( timber( s, 'face', { ...n.sheet, size: [ long, t, broad ] }, 40 ), spot( p, 0, 0, - ( k + 0.5 ) * t ), way( p, 1, 0 ), way( p, 0, 0, e ) );
	for ( let k = 1; k < plies - 1; k ++ ) {

		const cross = k % 2 === 1, c = - ( k + 0.5 ) * t;
		for ( const e of [ 1, - 1 ] ) {

			// (no two were trimmed quite flush)
			s.place( timber( s, cross ? 'end ply' : 'ply', { ...cross ? n.across : n.along, size: [ long, t * 0.93, strip ] }, 24 ), spot( p, 0, e * ( broad / 2 - strip / 2 - 0.0002 + jog( s, 0.00025 ) ), c ), way( p, 1, 0 ), way( p, 0, 0, 1 ), { older: cross ? 0.05 : 0 } );
			s.place( timber( s, cross ? 'ply' : 'end ply', { ...cross ? n.along : n.across, size: [ broad - 0.001, t * 0.93, strip ] }, 24 ), spot( p, e * ( long / 2 - strip / 2 - 0.0002 + jog( s, 0.00025 ) ), 0, c ), way( p, 0, 1 ), way( p, 0, 0, 1 ), { older: cross ? 0 : 0.05 } );

		}

	}
	if ( thick <= 0 ) throw new Error( 'a sheet has two faces at least' );

}

// ---- an oak floor

const BLOCK_SIZE: Vec = [ 0.28, 0.02, 0.07 ];
const PARQUET = ( () => {

	const oak: Timber = { ...JOINER, wood: 'oak', end: 'oakEnd', stem: { ...GREAT_STEM, radius: 0.45, year: 0.0022, strays: 0.012, knots: { ...GREAT_STEM.knots, per: 0 } }, size: BLOCK_SIZE, heart: { up: [ - 0.2, - 0.07 ], across: [ - 0.12, 0.12 ] }, broad: LEVEL, narrow: LEVEL, bowed: 0.0001, wound: 0.0006, edge: [ 0.0003, 0.0011 ], wears: 0.08, checks: { per: 0, long: [ 0, 0 ], wide: [ 0, 0 ], deep: [ 0, 0 ] }, fine: [ 0.0028, 0.0011 ] };
	const white = plainSkin( [ [ 0.74, 0.725, 0.68 ], [ 0.72, 0.705, 0.66 ] ], { grime: { colour: [ 0.3, 0.26, 0.2 ], most: 0.4, from: 0.2 }, roughness: [ 0.36, 0.2 ] } );
	return {
		oak, smoked: { ...oak, wood: 'oakSmoked' } as Timber, dull: { ...oak, wood: 'oakDull' } as Timber, worn: { ...oak, wood: 'oakWorn', edge: [ 0.0006, 0.0018 ] } as Timber,
		// (dust and wax have gone into the joints)
		under: { ...mortar, size: [ 1, 1, 0.02 ], skin: plainSkin( [ [ 0.05, 0.035, 0.022 ], [ 0.035, 0.025, 0.017 ] ] ), fine: 0.006 } as Block,
		skirting: { surface: 'oil', skin: white, face: { grain: { length: 0.05, high: 0.00025, fall: 0.8, least: 0.004 } }, torn: {}, marks: [ { kind: 'drawn', on: [ 'sides' ], apart: 0.0022, long: 0.12, high: 0.00005, grit: { per: 4, long: 0.05, deep: 0.0001 } } ], fresh: { colour: [ 0.45, 0.36, 0.24 ], share: 0.8 }, edge: 0.0008, wears: 0.1, chips: { per: 0.8, deep: [ 0.0004, 0.003 ], long: [ 3, 7 ] }, fine: 0.0018, form: { kind: 'run', long: 2.4, line: [ ...sharp( [ 0, 0 ], [ 0.016, 0 ], [ 0.016, 0.066 ] ), [ 0.0145, 0.073 ], [ 0.009, 0.078 ], ...sharp( [ 0.007, 0.084 ], [ 0.007, 0.09 ], [ 0, 0.09 ] ) ] } } as Carved,
		wall: { ...lime, surface: 'paint', thick: 0.012, waves: { length: 0.4, high: 0.0015 }, off: { ...lime.off, share: - 1 }, skim: { thick: 0.0001, back: 0.006, share: - 1 }, cracks: undefined, marks: [], face: { grain: { length: 0.01, high: 0.0003, fall: 0.7, least: 0.003 } }, skin: plainSkin( [ [ 0.72, 0.7, 0.64 ], [ 0.7, 0.68, 0.62 ] ] ), fine: 0.005 } as Coat,
	};

} )();

// ---- a deck

const DECK = ( () => {

	const wide = 0.145, thick = 0.027, grooves = 7, apart = 0.0176, line: Point[] = [ ...sharp( [ - wide / 2, - thick / 2 ] ), [ - wide / 2, thick / 2 - 0.003 ], [ - wide / 2 + 0.003, thick / 2 ] ];
	for ( let k = 0; k < grooves; k ++ ) {

		const z = ( k - ( grooves - 1 ) / 2 ) * apart;
		line.push( [ z - 0.0021, thick / 2 ], [ z - 0.0014, thick / 2 - 0.0024 ], [ z + 0.0014, thick / 2 - 0.0024 ], [ z + 0.0021, thick / 2 ] );

	}
	line.push( [ wide / 2 - 0.003, thick / 2 ], [ wide / 2, thick / 2 - 0.003 ], ...sharp( [ wide / 2, - thick / 2 ] ) );
	const board = ( long: number ): Timber => ( { ...JOINER, wood: 'larch', end: 'larchEnd', stem: { ...GREAT_STEM, radius: 0.24, year: 0.0026, strays: 0.02, knots: { per: 1.2, radius: [ 0.006, 0.013 ], slope: [ 0.15, 0.5 ] } }, heart: { up: [ - 0.12, 0.03 ], across: [ - 0.05, 0.05 ] }, broad: LEVEL, narrow: PLANED, form: { kind: 'run', straight: true, long, line }, size: [ long, thick, wide ], bowed: 0.0012, wound: 0.006, cupped: 0.0016, edge: [ 0.0006, 0.0006 ], checks: { per: 2.6, long: [ 0.04, 0.35 ], wide: [ 0.0005, 0.0022 ], deep: [ 0.06, 0.35 ] }, fine: [ 0.003, 0.001 ] } );
	return { wide, thick, boards: [ board( 1.6 ), board( 1.014 ), board( 0.58 ) ], joist: { ...JOINER, wood: 'larch', end: 'larchEnd', size: [ 1.4, 0.06, 0.045 ], fine: [ 0.005, 0.0025 ] } as Timber, screw: screw( 0.0048, bright( TONES.steel, { gone: 0.16, rough: 0.42 } ) ) };

} )();

// ---- a front sprayed with coloured sand

const FIELDS = { wide: 0.48, high: 0.34, joint: 0.014, across: 3, up: 3 };
const SPRAYED = ( () => {

	const speck: Colour = [ 0.1, 0.075, 0.058 ];
	return {
		field: {
			...lime, surface: 'sand', thick: 0.0045, waves: { length: 0.16, high: 0.0007 }, off: { piece: 0.028, share: - 0.4, length: 0.2, ragged: 0.004 }, skim: { thick: 0.0001, back: 0.004, share: - 1 }, edge: 0.0011,
			face: { dishes: [ { size: 0.0065, deep: - 0.0005, worn: 1 } ], grain: { length: 0.008, high: 0.0008, fall: 0.6, least: 0.0022 } }, torn: { grain: { length: 0.006, high: 0.0007, fall: 0.6, least: 0.002 } }, marks: [], cracks: undefined, grit: { every: 0.0042, size: 0.0022, colour: speck, share: 0.8 },
			skin: { beds: [ [ 0.47, 0.37, 0.265 ], [ 0.45, 0.35, 0.245 ], [ 0.49, 0.395, 0.29 ] ], band: 40, differ: 0.03, drift: [ 0.3, 0.05 ], mottle: [ [ 0.0045, 0.12 ], [ 0.0028, 0.14 ] ], grime: { colour: [ 0.16, 0.125, 0.09 ], most: 0.45, from: 0.2 }, edge: 0.1, top: 0, coats: [], roughness: [ 0.82, 0.3 ] }, fresh: { colour: [ 0.36, 0.27, 0.18 ], share: 0.7 }, fine: 0.0011,
		} as Coat,
		// (the paint under it, which stays bare in the joints and where the coat has let go)
		under: { ...mortar, surface: 'paint', size: [ 1, 1, 0.03 ], face: { grain: { length: 0.05, high: 0.0004, fall: 0.8, least: 0.003 } }, skin: plainSkin( [ [ 0.17, 0.13, 0.1 ], [ 0.15, 0.118, 0.09 ] ], { grime: { colour: [ 0.07, 0.06, 0.05 ], most: 0.5, from: 0.2 } } ), fine: 0.0024 } as Block,
		dirt: [ { x: - 0.51, top: 1.08, long: 0.85, wide: 0.03, most: 1 }, { x: - 0.44, top: 1.08, long: 0.5, wide: 0.05, most: 0.7 }, { x: 0.33, top: 1.08, long: 0.7, wide: 0.022, most: 0.95 }, { x: 0.4, top: 1.08, long: 0.45, wide: 0.05, most: 0.65 }, { x: 0.05, top: 1.08, long: 0.2, wide: 0.24, most: 0.6 } ] as Run[],
	};

} )();

// ---- paint that peels

/** One coat of paint as a thin film: over how much of the wall it has let go, how far its rims have curled off, metres, and at what heights it lies. */
interface Film { sheet: ThinSheet; gone: number; curl: number; low: number; high: number; out: number }
const PEELING = ( () => {

	const film = ( surface: string, beds: Colour[], rough: number, more: Partial<ThinSheet> = {} ): ThinSheet => ( { surface, thick: 0, waves: [ { long: 0.11, wide: 0.1, high: 0.0007 }, { long: 0.02, wide: 0.02, high: 0.00022 } ], face: { grain: { length: 0.012, high: 0.00022, fall: 0.8, least: 0.004 } }, torn: {}, marks: [], cracks: { size: 0.034, wide: 0.0011, deep: 0.0004, share: 0.34, even: 0.06 }, fresh: { colour: [ 0.6, 0.56, 0.48 ], share: 0 }, skin: plainSkin( beds, { drift: [ 0.25, 0.09 ], roughness: [ rough, 0.2 ], grime: { colour: [ 0.16, 0.13, 0.09 ], most: 0.55, from: 0.14 }, edge: 0.05 } ), fine: 0.0016, ...more } );
	const under = film( 'paint', [ [ 0.44, 0.52, 0.51 ], [ 0.41, 0.49, 0.485 ] ], 0.85 ), white = film( 'paint', [ [ 0.71, 0.69, 0.61 ], [ 0.69, 0.665, 0.58 ] ], 0.86 ), green = film( 'oil', [ [ 0.115, 0.215, 0.155 ], [ 0.105, 0.198, 0.143 ] ], 0.3, { marks: [ { kind: 'drawn', on: [ 'top' ], apart: 0.0026, long: 0.12, high: 0.00007, grit: { per: 5, long: 0.05, deep: 0.0001 } } ] } );
	return {
		films: [ { sheet: under, gone: 0.32, curl: 0.011, low: 0, high: 1.15, out: 0.0008 }, { sheet: white, gone: 0, curl: 0.02, low: 0.664, high: 1.15, out: 0.0024 }, { sheet: green, gone: 0, curl: 0.026, low: 0, high: 0.664, out: 0.0025 } ] as Film[],
		wall: {
			...lime, thick: 0.014, waves: { length: 0.3, high: 0.0007 }, off: { piece: 0.04, share: - 0.35, length: 0.2, ragged: 0.003 }, skim: { thick: 0.0011, back: 0.02, share: 0.42 }, cracks: { size: 0.3, wide: 0.0011, deep: 0.002, share: 0.3, even: 0.08 }, marks: [ { kind: 'swept', on: [ 'top' ], wide: 0.13, long: 0.5, high: 0.0002, lines: { apart: 0.003, deep: 0.0002 } } ],
			skin: { ...lime.skin, beds: [ [ 0.58, 0.545, 0.47 ], [ 0.54, 0.5, 0.425 ], [ 0.62, 0.59, 0.52 ] ], drift: [ 0.12, 0.16 ], coats: [ { colour: [ [ 0.36, 0.3, 0.21 ], [ 0.27, 0.22, 0.155 ] ], share: 0.42, cover: 0.55, length: 0.13, roughness: 0.94 }, { colour: [ [ 0.74, 0.73, 0.7 ], [ 0.8, 0.79, 0.77 ] ], share: 0.35, cover: 0.7, length: 0.03, sharp: 1.5, gather: [ 0.2, 0.8 ], to: [ 0.2, 0.7 ], roughness: 0.97 } ] }, fresh: { colour: [ 0.4, 0.365, 0.3 ], share: 0.8 }, fine: 0.0016,
		} as Coat,
	};

} )();
const PAINTED = { wide: 1.5, high: 1.15, cell: 0.002, piece: 0.038 };
/** How far a place lies inside what has gone of a film, metres, below 0 where it still lies. It has gone by whole pieces between cracks, first where the damp stands. */
function lettingGo( seed: number, gone: number ): ( x: number, y: number ) => number {

	const { wide, high, cell, piece } = PAINTED, own = seed % 89, m = Math.round( wide / cell ) + 1, r = Math.round( high / cell ) + 1, off = new Float32Array( m * r ), known = new Map<number, readonly [ number, number, boolean ]>(), far = 0.12;
	const at = ( i: number, j: number ) => {

		const k = i * 4096 + j, had = known.get( k );
		if ( had ) return had;
		const c = ( n: number ) => { const v = Math.sin( ( i + 71 ) * 12.9898 + ( j + 37 ) * 78.233 + n * 37.719 + own ) * 43758.5453; return v - Math.floor( v ); }, x = ( i + c( 1 ) ) * piece, y = ( j + c( 2 ) ) * piece;
		// (from the foot up to the knee most, and round one spot higher up where a pipe has leaked)
		const wet = 0.62 * smoothstep( 0.62, 0.1, y ) + 0.75 * Math.exp( - ( ( ( x - 0.42 ) / 0.2 ) ** 2 ) - ( ( y - 0.86 ) / 0.17 ) ** 2 ), g = 0.62 * noise3( x / 0.24 + own, y / 0.19, 2.2 ) + 0.3 * noise3( x / 0.08, y / 0.08 + own, 6.1 ) + 0.26 * ( c( 3 ) - 0.5 ) + wet - 0.42 - gone, cellOf = [ x, y, g > 0 ] as const;
		known.set( k, cellOf );
		return cellOf;

	};
	for ( let b = 0; b < r; b ++ ) for ( let a = 0; a < m; a ++ ) {

		const x0 = a * cell - wide / 2, y0 = b * cell, w = ( o: number ) => 0.0085 * noise3( x0 / 0.028 + o, y0 / 0.028, own ) + 0.0035 * noise3( x0 / 0.008, y0 / 0.008 + o, own ), x = x0 + w( 0 ), y = y0 + w( 9.3 ), I = Math.floor( x / piece ), J = Math.floor( y / piece );
		let best = Infinity, open = false;
		for ( let j = J - 1; j <= J + 1; j ++ ) for ( let i = I - 1; i <= I + 1; i ++ ) {

			const [ u, v, g ] = at( i, j ), d = ( u - x ) ** 2 + ( v - y ) ** 2;
			if ( d < best ) { best = d; open = g; }

		}
		off[ a + b * m ] = open ? 1 : - 1;

	}
	// (how far to the nearest place of the other kind, handed on from neighbour to neighbour, there and back)
	const dist = ( kind: number ): Float32Array => {

		const d = new Float32Array( m * r ), look = ( p: number, q: number, step: number ) => { if ( d[ q ] + step < d[ p ] ) d[ p ] = d[ q ] + step; }, D = cell * Math.SQRT2;
		for ( let p = 0; p < d.length; p ++ ) d[ p ] = off[ p ] === kind ? far : 0;
		for ( let b = 0; b < r; b ++ ) for ( let a = 0; a < m; a ++ ) {

			const p = a + b * m;
			if ( a > 0 ) look( p, p - 1, cell );
			if ( b > 0 ) look( p, p - m, cell );
			if ( a > 0 && b > 0 ) look( p, p - m - 1, D );
			if ( a < m - 1 && b > 0 ) look( p, p - m + 1, D );

		}
		for ( let b = r - 1; b >= 0; b -- ) for ( let a = m - 1; a >= 0; a -- ) {

			const p = a + b * m;
			if ( a < m - 1 ) look( p, p + 1, cell );
			if ( b < r - 1 ) look( p, p + m, cell );
			if ( a < m - 1 && b < r - 1 ) look( p, p + m + 1, D );
			if ( a > 0 && b < r - 1 ) look( p, p + m - 1, D );

		}
		return d;

	}, inside = dist( 1 ), without = dist( - 1 );
	let field = inside.map( ( v, p ) => v - without[ p ] );
	for ( let round = 0; round < 2; round ++ ) {

		const last = field;
		field = last.map( ( _, p ) => {

			const a = p % m, b = Math.floor( p / m );
			let sum = 0, n = 0;
			for ( let j = Math.max( 0, b - 1 ); j <= Math.min( r - 1, b + 1 ); j ++ ) for ( let i = Math.max( 0, a - 1 ); i <= Math.min( m - 1, a + 1 ); i ++ ) { sum += last[ i + j * m ]; n ++; }
			return sum / n;

		} );

	}
	return ( x, y ) => {

		const u = Math.max( 0, Math.min( m - 1.001, ( x + wide / 2 ) / cell ) ), v = Math.max( 0, Math.min( r - 1.001, y / cell ) ), i = Math.floor( u ), j = Math.floor( v ), a = u - i, b = v - j, p = i + j * m;
		return ( field[ p ] * ( 1 - a ) + field[ p + 1 ] * a ) * ( 1 - b ) + ( field[ p + m ] * ( 1 - a ) + field[ p + m + 1 ] * a ) * b;

	};

}
/** Where a place of a film comes to lie on the wall: its rims have dried and rolled up off it, here more and there not at all. */
function curled( far: ( x: number, y: number ) => number, { curl, out }: Film, own: number ): ( x: number, y: number ) => Vec {

	return ( x, y ) => {

		const reach = curl * smoothstep( - 0.3, 0.5, noise3( x / 0.07 + own, y / 0.055, 3.3 ) + 0.4 * noise3( x / 0.024, y / 0.024 + own, 8.1 ) ), s = Math.max( 0, - far( x, y ) );
		if ( s >= reach || reach < 0.002 ) return [ x, y, out ];
		// (rolled on a round from where it still holds to the rim)
		const e = 0.003, gx = ( far( x + e, y ) - far( x - e, y ) ) / ( 2 * e ), gy = ( far( x, y + e ) - far( x, y - e ) ) / ( 2 * e ), r = 0.004 + 0.75 * reach, free = reach - s, turn = free / r, back = r * Math.sin( turn ) - free;
		return [ x + gx * back, y + gy * back, out + r * ( 1 - Math.cos( turn ) ) ];

	};

}

// ---- a hung ceiling

const GRID = { step: 0.6, across: 4, deep: 3, high: 1.25 };
const CEILING = ( () => {

	const chance = ( k: number, own: number ): number => { const v = Math.sin( ( k + 1 ) * 127.1 + own * 311.7 ) * 43758.5453; return v - Math.floor( v ); };
	/** the tracks: short, bent, of any length, most of them one way */
	const tracks = ( own: number ): Stroke[] => Array.from( { length: 760 }, ( _, k ): Stroke => {

		const c = ( n: number ) => chance( 7 * k + n, own ), x = ( c( 0 ) - 0.5 ) * 0.585, y = ( c( 1 ) - 0.5 ) * 0.585, l = 0.004 + 0.017 * c( 2 ) ** 1.8, a = 0.9 * ( c( 3 ) - 0.5 ) + ( c( 6 ) < 0.12 ? 1.3 : 0 ), b = 0.35 * l * ( c( 4 ) - 0.5 ), w = 0.0009 + 0.0011 * c( 5 ), u = Math.cos( a ), v = Math.sin( a );
		return { line: [ [ x - l / 2 * u, y - l / 2 * v ], [ x - 0.15 * l * u - b * v, y - 0.15 * l * v + b * u ], [ x + 0.2 * l * u + 0.6 * b * v, y + 0.2 * l * v - 0.6 * b * u ], [ x + l / 2 * u, y + l / 2 * v ] ], wide: [ 0.5 * w, w, 0.8 * w, 0.4 * w ], high: 0.0035, cut: true, swell: 'flat', over: 0.0009 };

	} );
	const tile = ( own: number ): Carved => ( { surface: 'fibre', form: { kind: 'box', size: [ 0.594, 0.015, 0.594 ] }, carved: [ { on: 'under', of: tracks( own ) } ], face: { grain: { length: 0.05, high: 0.0004, fall: 0.8, least: 0.003 }, pits: [ { every: 0.012, radius: [ 0.0007, 0.0014 ], deep: 1.2, share: 0.6, crowd: 0.2 } ] }, torn: { grain: { length: 0.006, high: 0.0006, fall: 0.6, least: 0.002 } }, marks: [], skin: plainSkin( [ [ 0.74, 0.73, 0.69 ], [ 0.72, 0.71, 0.665 ], [ 0.75, 0.745, 0.71 ] ], { differ: 0.03, grime: { colour: [ 0.2, 0.18, 0.145 ], most: 0.8, from: 0.2 }, roughness: [ 0.95, 0.1 ] } ), fresh: { colour: [ 0.5, 0.46, 0.36 ], share: 0.8 }, edge: 0.0008, wears: 0.1, chips: { per: 0.8, deep: [ 0.0006, 0.006 ], long: [ 3, 7 ] }, fine: 0.0015 } );
	const bar = ( long: number ): Carved => ( { ...enamelled( [ [ 0.76, 0.755, 0.72 ], [ 0.745, 0.74, 0.7 ] ], { gone: 0, rough: 0.34 } ), face: { grain: { length: 0.08, high: 0.0002, fall: 0.8, least: 0.004 } }, torn: {}, marks: [], fresh: { colour: [ 0.4, 0.4, 0.4 ], share: 0 }, edge: 0.0004, wears: 0.1, fine: 0.0011, form: { kind: 'run', long, line: sharp( [ - 0.012, 0 ], [ 0.012, 0 ], [ 0.012, 0.0022 ], [ 0.0012, 0.0022 ], [ 0.0012, 0.036 ], [ - 0.0012, 0.036 ], [ - 0.0012, 0.0022 ], [ - 0.012, 0.0022 ] ) } } );
	return { tiles: [ tile( 1 ), tile( 2 ), tile( 3 ) ], main: bar( GRID.across * GRID.step ), cross: bar( GRID.step - 0.024 ), dark: { ...mortar, surface: 'paint', size: [ 1, 0.05, 1 ], face: {}, skin: plainSkin( [ [ 0.12, 0.115, 0.105 ] ] ), fine: 0.02 } as Block, floor: { ...mortar, surface: 'paint', size: [ 3.4, 0.12, 3.4 ], face: {}, skin: plainSkin( [ [ 0.62, 0.61, 0.58 ] ] ), fine: 0.03 } as Block, stain: { x: 0.09, z: - 0.07, r: 0.16 } };

} )();

export const CITY_BOARDS = { materials: MATERIALS, veneers: VENEERS, parquet: PARQUET, deck: DECK, sprayed: SPRAYED, peeling: PEELING, ceiling: CEILING };

export const CITY_BOARD_SAMPLES: Readonly<Record<string, Sample<typeof CITY_BOARDS>>> = {
	// two sheets screwed to a wall, and three that lie before them
	plywood: ( build, { veneers }, seed ) => {

		const s = build.structure( { age: 0.03, damp: 0 }, seed ), wide = 0.6, high = 0.95, foot = 0.004;
		for ( const e of [ - 1, 1 ] ) {

			const x = e * ( wide / 2 + 0.0015 ), z = 0.0006 * e;
			plywood( s, { at: [ x, foot + high / 2, z ], along: Y, up: [ - 1, 0, 0 ], out: Z }, veneers, high, wide, 9 );
			for ( const a of [ - 1, 0, 1 ] ) for ( let k = 0; k < 7; k ++ ) s.place( carved( s, 'screw', veneers.screw, 1 ), [ x + a * ( wide / 2 - 0.014 ) + jog( s, 0.0025 ), foot + 0.025 + k * 0.15 + jog( s, 0.006 ), z + 0.0003 - 0.0003 * s.rng() ], [ jog( s, 0.03 ), jog( s, 0.03 ), 1 ], [ Math.cos( 9 * s.rng() ), 1, 0 ] );

		}
		for ( const [ x, y ] of [ [ - 0.42, 0.68 ], [ 0.17, 0.42 ], [ 0.47, 0.79 ] ] ) s.place( timber( s, 'boat', veneers.boat, 6 ), [ x, y, - 0.0007 + 0.0006 * Math.sign( x ) ], [ jog( s, 0.04 ), 1, 0 ], [ 1, 0, 0 ], { older: 0.09 } );
		let y = foot;
		for ( const [ plies, x, z, turn, long, broad ] of [ [ 9, 0.03, 0.3, 0.05, 0.66, 0.3 ], [ 7, - 0.02, 0.29, - 0.06, 0.6, 0.29 ], [ 9, 0.05, 0.3, 0.13, 0.52, 0.27 ] ] ) {

			y += 0.002 * plies + 0.0006;
			plywood( s, { at: [ x, y, z ], along: [ Math.cos( turn ), 0, - Math.sin( turn ) ], up: [ - Math.sin( turn ), 0, - Math.cos( turn ) ], out: Y }, veneers, long, broad, plies );

		}

	},
	// a herringbone, dulled where people come through the room
	parquet: ( build, { parquet }, seed ) => {

		const s = build.structure( { age: 0.03, damp: 0 }, seed ), [ long, thick, broad ] = BLOCK_SIZE, w = broad + 0.0004, L = 4 * w, p = lying( [ 0, 0, 1 ] ), c = Math.SQRT1_2;
		bedded( s, lying( [ 0, 0, 1.2 ] ), parquet.under, 2.6, 2.3, 0.0065 );
		const lay = ( x: number, y: number, upright: boolean ) => {

			const a = ( x - y ) * c, b = ( x + y ) * c + 1;
			if ( Math.abs( a ) > 1.3 || b < - 0.2 || b > 2.06 ) return;
			// (the way goes slantwise through it; what lies beside it has kept its shine)
			const walked = Math.exp( - ( ( ( a + 0.55 * ( b - 0.9 ) - 0.12 ) / 0.36 ) ** 2 ) ) + 0.35 * noise3( a / 0.4, b / 0.4, 5 ) + jog( s, 0.16 ), name = walked > 0.86 ? 'worn' : s.rng() < 0.24 ? 'smoked' : walked > 0.42 ? 'dull' : 'oak', turned = ( upright ? 3 : 1 ) * Math.PI / 4, e = s.rng() < 0.5 ? 1 : - 1;
			s.place( timber( s, `${ name } block`, parquet[ name ], 26, long ), spot( p, a + jog( s, 0.0002 ), b + jog( s, 0.0002 ), - thick / 2 + jog( s, 0.00028 ) - ( name === 'worn' ? 0.0003 : 0 ) ), way( p, e * Math.cos( turned ), e * Math.sin( turned ), jog( s, 0.0016 ) ), way( p, jog( s, 0.004 ), jog( s, 0.004 ), 1 ), { older: jog( s, 0.03 ) } );

		};
		for ( let i = - 30; i <= 30; i ++ ) for ( let k = - 5; k <= 5; k ++ ) {

			const x = i * w + 2 * L * k, y = i * w;
			lay( x + L / 2, y + w / 2, false );
			lay( x + L + w / 2, y + w - L / 2, true );

		}
		// (the floor runs on under the skirting)
		s.place( carved( s, 'skirting', parquet.skirting, 1 ), [ 0, 0.0008, - 0.985 ], X, Y );
		s.place( s.kind( 'wall', [], 1, ( mesh, own ) => growCoat( mesh, parquet.wall, 2.4, 0.8, own, () => - 9 ) ), [ 0, 0.44, - 0.995 ], X, Z );

	},
	decking: ( build, { deck }, seed ) => {

		const s = build.structure( { age: 0.56, damp: 0.03 }, seed ), step = deck.wide + 0.006, p = lying( [ 0, 0.09, 0.6 ] ), joists = [ - 0.61, - 0.205, 0.2, 0.605 ];
		for ( const x of joists ) s.place( timber( s, 'joist', deck.joist, 4 ), [ x, 0.09 - deck.thick - 0.031, 0 ], [ 0, 0, 1 ], Y );
		const screws = ( x: number, b: number ) => { for ( const e of [ - 1, 1 ] ) s.place( carved( s, 'screw', deck.screw, 1 ), spot( p, x + jog( s, 0.004 ), b + e * 0.044 + jog( s, 0.0008 ), 0.0002 - 0.0005 * s.rng() ), way( p, jog( s, 0.04 ), jog( s, 0.04 ), 1 ), way( p, Math.cos( 9 * s.rng() ), 1 ) ); };
		for ( let k = 0; k < 8; k ++ ) {

			const b = ( k + 0.5 ) * step, butted = k === 3, e = s.rng() < 0.5 ? 1 : - 1;
			// (one row is of two pieces that meet on a joist)
			const pieces: Array<readonly [ number, number ]> = butted ? [ [ 1, - 0.8 + 0.507 ], [ 2, 0.8 - 0.29 ] ] : [ [ 0, 0 ] ];
			for ( const [ which, a ] of pieces ) s.place( timber( s, `board ${ which }`, deck.boards[ which ], 1000 ), spot( p, a + jog( s, 0.002 ), b + jog( s, 0.0012 ), - deck.thick / 2 + jog( s, 0.0008 ) ), way( p, e, jog( s, 0.0015 ) ), way( p, 0, jog( s, 0.004 ), 1 ), { older: jog( s, 0.13 ) } );
			for ( const x of joists ) if ( butted && x === 0.2 ) { screws( 0.197, b ); screws( 0.239, b ); } else screws( x, b );

		}

	},
	stucco: ( build, { sprayed }, seed ) => {

		const s = build.structure( { age: 0.4, damp: 0.03 }, seed ), { wide, high, joint, across, up } = FIELDS, W = across * ( wide + joint ) + joint, H = up * ( high + joint ) + joint;
		const soil = ( x: number, y: number ): Soil[] => [ [ ranDown( sprayed.dirt, x, y ), [ 0.085, 0.075, 0.06 ], 0.93 ] ];
		s.place( block( s, 'ground', { ...sprayed.under, size: [ W, H, 0.03 ] }, 1 ), [ 0, H / 2, - 0.015 ], X, Y );
		for ( let j = 0; j < up; j ++ ) for ( let i = 0; i < across; i ++ ) {

			const x = ( i - ( across - 1 ) / 2 ) * ( wide + joint ), y = joint + high / 2 + j * ( high + joint ), corner = i === 2 && j === 0;
			// (at the foot, where the wet stood behind it, a piece has let go)
			s.place( s.kind( 'field', [ i, j ], 1, ( mesh, own ) => growCoat( soiled( mesh, ( p ) => soil( p[ 0 ] + x, y - p[ 2 ] ) ), sprayed.field, wide, high, own, ( a, b ) => corner ? 1.5 - 5.2 * Math.hypot( ( a - 0.13 ) / 1.3, b - 0.19 ) : - 0.5 ) ), [ x + jog( s, 0.0008 ), y + jog( s, 0.0008 ), 0 ], X, Z );

		}

	},
	// a wall painted green to the height of the chest and white above it, on an older blue
	peelingpaint: ( build, { peeling }, seed ) => {

		const s = build.structure( { age: 0.35, damp: 0.03 }, seed ), { wide, high } = PAINTED;
		const soil = ( _x: number, y: number ): Soil[] => [ [ 0.55 * smoothstep( 0.4, 0.0, y + 0.09 * noise3( _x / 0.16, y / 0.2, 4 ) ), [ 0.2, 0.17, 0.12 ], 0.9 ] ];
		s.place( s.kind( 'plaster', [], 1, ( mesh, own ) => growCoat( soiled( mesh, ( p ) => soil( p[ 0 ], high / 2 - p[ 2 ] ) ), peeling.wall, wide, high, own, () => - 0.3 ) ), [ 0, high / 2, - 0.014 ], X, Z );
		peeling.films.forEach( ( film, k ) => {

			const far = lettingGo( seed, film.gone ), lies = curled( far, film, 5 * k ), mid = ( film.low + film.high ) / 2;
			// (it lies on a wall that swells and sinks a little: a hair above the highest of that)
			s.place( s.kind( 'film', [ k ], 1, ( mesh, own ) => growSheet( soiled( mesh, ( p ) => soil( p[ 0 ], p[ 1 ] ) ), film.sheet, [ wide, film.high - film.low ], ( u, v ) => lies( u, mid - v ), own, ( u, v ) => far( u, mid - v ) ) ), [ 0, 0, 0.0011 ], X, Y );

		} );

	},
	// seen from below: one tile stained by water, one pushed up and left askew
	ceilingtiles: ( build, { ceiling }, seed ) => {

		const s = build.structure( { age: 0.25, damp: 0 }, seed ), { step, across, deep, high } = GRID, W = across * step, D = deep * step, { stain } = ceiling;
		for ( let j = 0; j <= deep; j ++ ) s.place( carved( s, 'main bar', ceiling.main, 1 ), [ 0, high + jog( s, 0.0006 ), j * step - D / 2 ], X, Y );
		for ( let j = 0; j < deep; j ++ ) for ( let i = 0; i <= across; i ++ ) s.place( carved( s, 'cross bar', ceiling.cross, 1 ), [ i * step - W / 2, high + 0.0003 + jog( s, 0.0003 ), ( j + 0.5 ) * step - D / 2 ], [ 0, 0, 1 ], Y );
		for ( let j = 0; j < deep; j ++ ) for ( let i = 0; i < across; i ++ ) {

			const x = ( i + 0.5 ) * step - W / 2, z = ( j + 0.5 ) * step - D / 2, wet = i === 1 && j === 1, lifted = i === 2 && j === 1, which = Math.floor( s.rng() * 3 ), n = ceiling.tiles[ which ], e = s.rng() < 0.5 ? 1 : - 1, y = high + 0.0024 + 0.0075;
			if ( wet ) {

				// (each time it dripped the water spread, and left a brown rim where it dried)
				const soil = ( p: Readonly<Vec> ): Soil[] => {

					const a = Math.atan2( p[ 2 ] - stain.z, p[ 0 ] - stain.x ), d = Math.hypot( p[ 0 ] - stain.x, 1.2 * ( p[ 2 ] - stain.z ) ) / stain.r, ring = ( at: number, own: number, wide: number ) => { const off = d - at * ( 1 + 0.62 * noise3( 1.3 * Math.cos( a ) + own, 1.3 * Math.sin( a ), own ) + 0.12 * noise3( 5 * Math.cos( a ), 5 * Math.sin( a ) + own, own ) ); return off > 0 ? Math.exp( - ( ( off / 0.025 ) ** 2 ) ) : Math.exp( off / wide ); }, body = 0.5 + 0.35 * noise3( p[ 0 ] / 0.05, p[ 2 ] / 0.05, 3 );
					return [ [ 0.55 * ring( 1, 1.3, 0.13 ) + 0.2 * body * ring( 1, 1.3, 3 ), [ 0.36, 0.22, 0.09 ], 0.95 ], [ 0.5 * ( 0.4 + body ) * ring( 0.74, 6.1, 0.09 ), [ 0.31, 0.18, 0.07 ], 0.95 ] ];

				};
				s.place( s.kind( 'stained tile', [], 1, ( mesh, own ) => growCarved( soiled( mesh, soil ), n, own ) ), [ x, y, z ], X, Y );

			} else if ( lifted ) s.place( carved( s, `tile ${ which }`, n, 1 ), [ x + 0.045, y + 0.043, z - 0.03 ], [ 1, - 0.1, 0.09 ], [ 0.1, 1, 0.05 ] );
			else s.place( carved( s, `tile ${ which }`, n, 1 ), [ x + jog( s, 0.002 ), y, z + jog( s, 0.002 ) ], [ e, jog( s, 0.0015 ), 0 ], [ 0, 1, jog( s, 0.0015 ) ], { older: jog( s, 0.15 ) } );

		}
		// (the pale floor of the room, from which most of its light comes, and the dark over it)
		s.place( block( s, 'floor', ceiling.floor, 1 ), [ 0, - 0.061, 0 ], X, Y );
		const slab = ( size: Vec, at: Vec ) => s.place( block( s, 'dark', { ...ceiling.dark, size }, 1 ), at, X, Y );
		slab( [ W + 0.1, 0.05, D + 0.1 ], [ 0, high + 0.32, 0 ] );
		for ( const e of [ - 1, 1 ] ) {

			slab( [ W + 0.1, 0.3, 0.05 ], [ 0, high + 0.16, e * ( D / 2 + 0.03 ) ] );
			slab( [ 0.05, 0.3, D ], [ e * ( W / 2 + 0.03 ), high + 0.16, 0 ] );

		}

	},
};
