// The stone of the ancients: marble gone the colour of honey, the holed limestones of the south, a sandstone
// that a northern town has blackened, the hard dark stone of the roads. And what each is cut to: great squared
// blocks laid without mortar, the parts of the orders, floors.
//
// Colours are reflectances told from photographs of what still stands; sizes are those of the blocks there:
// courses near 0.6, blocks twice as long, joints one cannot get a knife into.
import type { MasonryBlock as Block, Carved, Colour, PartMaterial, Placed } from '../../../../packages/render/building.ts';
import { ORDERS } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Sample, X, Y, carved } from '../Laying.ts';
import type { Mineral } from '../Making.ts';
import type { Band, Masonry } from '../Masonry.ts';
import { type OrderKit, type Stone, baseOf, capitalOf, entabled, ordered } from '../Orders.ts';
import { celled } from '../Paving.ts';
import { EUROPE_STONES } from '../europe/Stones.ts';

const { cut, ashlar, joint } = EUROPE_STONES, stone = COMMON.materials.stone as Mineral;
type Coat = NonNullable<Carved[ 'skin' ][ 'coats' ]>[ number ];

const LICHEN = { colours: [ [ 0.42, 0.41, 0.34 ], [ 0.5, 0.42, 0.2 ] ], share: 0.08 } as const, AIR = { colour: [ 0.1, 0.09, 0.072 ], open: 0.12, low: 0.6 } as const;
const MATERIALS: Record<string, PartMaterial> = {
	...EUROPE_STONES.materials,
	/** crystals that glitter where it broke, polished long ago */
	romeMarble: { ...stone, shine: 0.45, grain: { ...stone.grain, side: 0.18, rough: { length: 0.009, high: 0.00016, fall: 0.75 }, grains: [ { size: 0.0011, high: 0.00008, differ: 0.07, share: 0.85 } ], pits: [ { every: 0.012, radius: [ 0.0003, 0.0012 ], deep: 0.6, share: 0.12 } ], shade: 0.14, stain: 0.09 }, finish: { shine: 0.4, grain: 0.5 }, weathering: { grime: AIR, lichen: { ...LICHEN, share: 0.03 }, soaked: [ 0.72, 0.7, 0.66 ], slick: 0.4, moss: 0.3 } },
	/** laid down by warm springs: layers with holes between them */
	romeTravertine: { ...stone, shine: 0.32, grain: { ...stone.grain, side: 0.2, rough: { length: 0.01, high: 0.0003, fall: 0.75 }, grains: [ { size: 0.0009, high: 0.0001, differ: 0.08, share: 0.7 } ], pits: [ { every: 0.007, radius: [ 0.0004, 0.0024 ], deep: 0.85, share: 0.42 } ], shade: 0.26, stain: 0.12 }, weathering: { grime: AIR, lichen: { ...LICHEN, share: 0.05 }, soaked: [ 0.6, 0.57, 0.53 ], slick: 0.3, moss: 0.5 } },
	/** a coarse limestone full of shells */
	romeShell: { ...stone, shine: 0.22, grain: { ...stone.grain, side: 0.2, rough: { length: 0.012, high: 0.0006, fall: 0.7 }, grains: [ { size: 0.0017, high: 0.0003, differ: 0.16, share: 0.8 }, { size: 0.005, high: 0.0004, differ: 0.12, share: 0.3 } ], pits: [ { every: 0.008, radius: [ 0.0005, 0.003 ], deep: 0.8, share: 0.4 } ], shade: 0.34, stain: 0.1 }, weathering: { grime: AIR, lichen: { ...LICHEN, share: 0.14 }, soaked: [ 0.55, 0.52, 0.47 ], slick: 0.3, moss: 0.7 } },
	/** what volcanoes poured out, trodden smooth */
	romeLava: { ...stone, shine: 0.5, grain: { ...stone.grain, side: 0.16, rough: { length: 0.01, high: 0.00018, fall: 0.7 }, grains: [ { size: 0.0009, high: 0.00008, differ: 0.16, share: 0.6 } ], pits: [ { every: 0.009, radius: [ 0.0003, 0.0018 ], deep: 0.7, share: 0.3 } ], shade: 0.22, stain: 0.06 }, finish: { shine: 0.4, grain: 0.45 }, weathering: { grime: { colour: [ 0.12, 0.1, 0.075 ], open: 0.1, low: 0.75 }, lichen: { ...LICHEN, share: 0 }, soaked: [ 0.55, 0.54, 0.53 ], slick: 0.4, moss: 0.3 } },
};

/** What a town's smoke and the rain have left on a stone: black under every edge where no rain comes, grey that runs down. */
const crusted = ( share: number, colour: readonly [ Colour, Colour ] = [ [ 0.12, 0.108, 0.09 ], [ 0.055, 0.05, 0.043 ] ] ): Coat => ( { colour, share, cover: 0.55, length: 0.16, streak: 3.4, gather: [ 0.6, 0.6 ], up: - 0.5, hollow: 0.8, roughness: 0.95 } );
const run = ( share: number, colour: readonly [ Colour, Colour ] ): Coat => ( { colour, share, cover: 0.42, length: 0.3, streak: 4, gather: [ 0.7, 0.5 ], roughness: 0.93 } );
const specks = ( share: number, colour: readonly [ Colour, Colour ] = [ [ 0.26, 0.24, 0.2 ], [ 0.15, 0.14, 0.12 ] ] ): Coat => ( { colour, share, cover: 0.4, length: 0.014, sharp: 1.8, gather: [ 0.2, 0.9 ], hollow: 0.3, roughness: 0.95 } );
const spots = ( share: number ): Coat => ( { colour: [ [ 0.46, 0.35, 0.13 ], [ 0.52, 0.39, 0.12 ] ], share, cover: 0.55, length: 0.02, sharp: 2.6, gather: [ 0.25, 0.9 ], up: 0.6, roughness: 0.96 } );

/** A stone by its colours and its holes. `holes`: how much of its face they take, how large the largest is, metres; `layers`: how far from one bed to the next. */
interface Rock { surface: string; beds: readonly Colour[]; fresh: Colour; coats: readonly Coat[]; holes?: { share: number; most: number }; layers?: number; edge?: number; chips?: number }
/** The three things a list takes of a stone: what is cut from it, a squared block, what shows in the joints. */
export interface Quarry { cut: Stone; block: Block; bed: Block }
const quarried = ( { surface, beds, fresh, coats, holes, layers = 0.3, edge = 0.003, chips = 1.4 }: Rock ): Quarry => {

	const skin: Carved[ 'skin' ] = { ...cut.skin, beds, band: layers, differ: 0.1, drift: [ 0.22, 0.08 ], mottle: [ [ 0.07, 0.05 ], [ 0.013, 0.05 ] ], iron: undefined, coats, roughness: [ 0.86, 0.35 ] }, face: Carved[ 'face' ] = { grain: { length: 0.05, high: 0.0006, fall: 0.85, least: 0.0018 }, pits: holes ? [ { every: 1.6 * holes.most, radius: [ 0.18 * holes.most, holes.most ], deep: 0.65, share: holes.share, crowd: 2.4 * holes.most } ] : [ { every: 0.03, radius: [ 0.0008, 0.003 ], deep: 0.5, share: 0.14, crowd: 0.1 } ] };
	return {
		cut: { ...cut, surface, skin, face, edge, fresh: { colour: fresh, share: 0.4 }, chips: { per: chips, deep: [ 0.001, 0.013 ], long: [ 3, 9 ] }, cracks: { size: 0.6, wide: 0.0007, deep: 0.003, share: 0.06 }, fine: 0.0028 },
		block: { ...ashlar, surface, skin, face, fresh: { colour: fresh, share: 0.4 }, size: [ 1.2, 0.6, 0.3 ], askew: 0.001, edge: [ 0.003, 0.011 ], ragged: { size: 0.014, high: 0.0012 }, chips: { per: 2.4, deep: [ 0.0015, 0.02 ], long: [ 3, 9 ], corners: 0.3, corner: [ 0.008, 0.04 ] }, marks: [], cracks: { size: 0.7, wide: 0.0009, deep: 0.004, share: 0.06 }, fine: 0.004 },
		bed: { ...joint, surface, skin: { ...skin, beds: beds.map( ( c ) => c.map( ( v ) => 0.55 * v ) as unknown as Colour ) }, fine: 0.006 },
	};

};
const QUARRIES = {
	marble: quarried( { surface: 'romeMarble', beds: [ [ 0.62, 0.515, 0.375 ], [ 0.67, 0.585, 0.455 ], [ 0.56, 0.445, 0.3 ], [ 0.7, 0.63, 0.52 ], [ 0.64, 0.545, 0.41 ] ], fresh: [ 0.76, 0.72, 0.65 ], coats: [ run( 0.26, [ [ 0.5, 0.36, 0.2 ], [ 0.42, 0.29, 0.16 ] ] ), crusted( 0.05 ), specks( 0.16 ) ] } ),
	/** what a city's air has washed white and left black under its edges */
	whitestone: quarried( { surface: 'romeMarble', beds: [ [ 0.62, 0.575, 0.49 ], [ 0.57, 0.525, 0.445 ], [ 0.66, 0.62, 0.54 ], [ 0.6, 0.53, 0.42 ] ], fresh: [ 0.74, 0.7, 0.63 ], coats: [ run( 0.34, [ [ 0.34, 0.31, 0.255 ], [ 0.24, 0.215, 0.18 ] ] ), crusted( 0.16 ), specks( 0.2 ) ] } ),
	travertine: quarried( { surface: 'romeTravertine', beds: [ [ 0.5, 0.425, 0.32 ], [ 0.55, 0.475, 0.365 ], [ 0.46, 0.38, 0.28 ], [ 0.58, 0.51, 0.405 ] ], fresh: [ 0.62, 0.555, 0.45 ], holes: { share: 0.3, most: 0.011 }, layers: 0.05, coats: [ run( 0.28, [ [ 0.35, 0.31, 0.245 ], [ 0.26, 0.23, 0.185 ] ] ), crusted( 0.06 ), specks( 0.2 ) ] } ),
	shellstone: quarried( { surface: 'romeShell', beds: [ [ 0.47, 0.375, 0.25 ], [ 0.42, 0.34, 0.235 ], [ 0.52, 0.425, 0.295 ], [ 0.38, 0.325, 0.25 ] ], fresh: [ 0.58, 0.475, 0.33 ], holes: { share: 0.5, most: 0.016 }, layers: 0.09, edge: 0.007, chips: 2.4, coats: [ run( 0.3, [ [ 0.3, 0.275, 0.23 ], [ 0.22, 0.2, 0.17 ] ] ), specks( 0.32 ), spots( 0.12 ) ] } ),
	limestone: quarried( { surface: 'limestone', beds: [ [ 0.56, 0.49, 0.37 ], [ 0.51, 0.44, 0.325 ], [ 0.6, 0.535, 0.42 ], [ 0.5, 0.405, 0.27 ] ], fresh: [ 0.64, 0.57, 0.45 ], coats: [ run( 0.34, [ [ 0.33, 0.305, 0.255 ], [ 0.22, 0.205, 0.175 ] ] ), crusted( 0.12 ), specks( 0.26 ), spots( 0.06 ) ] } ),
	golden: quarried( { surface: 'romeShell', beds: [ [ 0.5, 0.375, 0.215 ], [ 0.55, 0.43, 0.27 ], [ 0.45, 0.325, 0.18 ], [ 0.52, 0.42, 0.29 ] ], fresh: [ 0.6, 0.47, 0.29 ], holes: { share: 0.32, most: 0.012 }, coats: [ run( 0.38, [ [ 0.27, 0.24, 0.19 ], [ 0.17, 0.155, 0.13 ] ] ), specks( 0.3 ), spots( 0.08 ) ] } ),
	/** a sandstone under the soot of fifteen hundred years */
	darkstone: quarried( { surface: 'stone', beds: [ [ 0.2, 0.17, 0.13 ], [ 0.155, 0.135, 0.11 ], [ 0.27, 0.22, 0.155 ], [ 0.33, 0.27, 0.185 ] ], fresh: [ 0.45, 0.375, 0.265 ], edge: 0.006, coats: [ run( 0.5, [ [ 0.095, 0.085, 0.073 ], [ 0.06, 0.055, 0.048 ] ] ), crusted( 0.3 ), specks( 0.2, [ [ 0.3, 0.29, 0.25 ], [ 0.36, 0.35, 0.3 ] ] ) ] } ),
};

/** A wall of squared blocks as the ancients laid them: no mortar, courses nearly alike. `high`: the courses' heights by turns; `long`: how long a block is, metres. `low`: how low a wall may be and still have a course of its own, as a step has. */
export const squaredWall = ( { block, bed }: Quarry, { name = 'squared block', high = [ 0.6, 0.57, 0.62 ], long = 1.2, deep = 0.3, open = 0.0025, low = high[ 0 ] }: { name?: string; high?: readonly number[]; long?: number; deep?: number; open?: number; low?: number } = {} ): Masonry => {

	const own: Block = { ...block, size: [ long, high[ 0 ], deep ] }, band: Band = { name, block: { ...own, size: [ long, low, deep ] }, bed, joint: 2 * open, back: 0.012, loose: [ 0.0006, 0.0022, 0.002 ], variants: 14, older: 0.2, stones: { long: [ 0.7, 0.85, 1, 1.15, 1.35 ], high } };
	return { bands: [ band ], lintel: { ...own, size: [ 1, high[ 0 ], deep ] }, voussoir: { ...own, size: [ 0.7, 0.5, 0.5 ] }, wedges: { joint: 0.005, deep: 0.5, variants: 3 } };

};

/** A stone of a road: hard, dark, its upper side trodden to a low cushion. */
const LAVA: Block = { ...ashlar, surface: 'romeLava', size: [ 0.6, 0.24, 0.6 ], askew: 0, edge: [ 0.02, 0.03 ], wears: 0.2, marks: [], ragged: { size: 0.03, high: 0.002 }, chips: { per: 1, deep: [ 0.002, 0.02 ], long: [ 3, 8 ], corners: 0.1, corner: [ 0.01, 0.03 ] }, face: { grain: { length: 0.12, high: 0.0034, fall: 0.7, least: 0.003 }, pits: [ { every: 0.03, radius: [ 0.001, 0.005 ], deep: 0.5, share: 0.3, crowd: 0.1 } ] }, cracks: { size: 0.5, wide: 0.0012, deep: 0.004, share: 0.1 }, fine: 0.005,
	skin: { ...cut.skin, beds: [ [ 0.115, 0.108, 0.1 ], [ 0.14, 0.13, 0.118 ], [ 0.095, 0.092, 0.09 ], [ 0.165, 0.15, 0.13 ] ], band: 40, differ: 0.12, iron: undefined, edge: 0.1, coats: [ { colour: [ [ 0.23, 0.2, 0.155 ], [ 0.18, 0.155, 0.12 ] ], share: 0.4, cover: 0.45, length: 0.12, hollow: 0.5, roughness: 0.92 } ], roughness: [ 0.62, 0.4 ] }, fresh: { colour: [ 0.17, 0.165, 0.16 ], share: 0.4 } };
/** What has been trodden into its joints: sand and the dust of the stones. */
const DUST: Block = { ...EUROPE_STONES.bed, surface: 'romeLava', size: [ 1, 1, 0.1 ], fine: 0.006, skin: { ...EUROPE_STONES.bed.skin, beds: [ [ 0.17, 0.138, 0.1 ], [ 0.14, 0.115, 0.085 ], [ 0.2, 0.165, 0.12 ] ], coats: [] } };

export const ROME_STONES = { materials: MATERIALS, ...QUARRIES, road: { as: 'cells', name: 'road stone', stone: LAVA, bed: DUST, size: 0.62, strays: 0.29, joint: 0.022, back: 0.035, thick: 0.24 } as const };
type Numbers = typeof ROME_STONES;

const USED = { age: 0.45, damp: 0.06 };
/** The head of a column with a piece of its shaft, as large as so thick a column needs it. */
const head = ( order: OrderKit[ 'of' ], corner = false ): Sample<Numbers> => ( build, { marble, travertine }, seed ) => {

	const s = build.structure( USED, seed ), look = order.shaft.flutes ? marble.cut : travertine.cut, size = 0.62, own: Omit<Carved, 'form'> = { ...look, fine: 0.0028 }, put = ( name: string, of: Placed[], y: number ) => s.place( carved( s, name, { ...own, form: { kind: 'joined', of, soft: 0.004 } }, 1 ), [ 0, y, 0 ], X, Y, { size } );
	const r = 0.5 * order.shaft.top;
	s.place( carved( s, 'neck', { ...own, form: { kind: 'turned', straight: true, line: [ [ 0, 0 ], [ 0, r + 0.004 ], [ 0.7, r ], [ 0.7, 0 ] ], ribs: order.shaft.flutes } }, 1 ), [ 0, 0, 0 ], Y, [ 0, 0, - 1 ], { size } );
	put( 'head', capitalOf( order, undefined, corner ), 0.7 * size );

};
export const ROME_STONE_SAMPLES: Readonly<Record<string, Sample<Numbers>>> = {
	romedoric: ( build, n, seed ) => head( ORDERS.greekDoric )( build, n, seed ),
	rometuscan: ( build, n, seed ) => head( ORDERS.tuscan )( build, n, seed ),
	romeionic: ( build, n, seed ) => head( ORDERS.greekIonic )( build, n, seed ),
	romeionicroman: ( build, n, seed ) => head( ORDERS.ionic )( build, n, seed ),
	romecorinthian: ( build, n, seed ) => head( ORDERS.corinthian )( build, n, seed ),
	romecomposite: ( build, n, seed ) => head( ORDERS.composite )( build, n, seed ),
	romebase: ( build, { marble }, seed ) => { const s = build.structure( USED, seed ), size = 0.62; s.place( carved( s, 'base', { ...marble.cut, form: { kind: 'joined', of: baseOf( ORDERS.corinthian ), soft: 0.004 } }, 1 ), [ 0, 0, 0 ], X, Y, { size } ); },
	// the corner of a small porch: what an order is all in all
	romeorder: ( build, { limestone }, seed ) => {

		const s = build.structure( { ...USED, coarse: 2.8 }, seed ), order = ORDERS.corinthian, d = 0.34, y = 3.4;
		for ( const [ x, z ] of [ [ - 0.95, 0 ], [ 0, 0 ], [ 0, - 0.95 ] ] ) ordered( s, { foot: [ x, 0, z ], head: [ x, y, z ], radius: d / 2, corner: ! x && ! z }, { as: 'order', of: order, stone: limestone.cut } );
		const runs = [ { from: [ - 1.1, y, 0 ] as const, to: [ 0, y, 0 ] as const }, { from: [ 0, y, 0 ] as const, to: [ 0, y, - 1.1 ] as const } ].map( ( r ) => ( { from: [ ...r.from ] as [ number, number, number ], to: [ ...r.to ] as [ number, number, number ], thick: d, head: [ [ 0, 1 ], [ 99, 1 ] ] as Array<[ number, number ]> } ) );
		let at = 0;
		for ( const part of [ 'architrave', 'frieze', 'cornice' ] as const ) { entabled( s, part, { as: 'order', of: order, part, stone: limestone.cut }, runs, at, { size: d, inside: part !== 'cornice' } ); at += d * ( part === 'architrave' ? order.architrave.reduce( ( a, m ) => a + m[ 1 ], 0 ) : order.frieze.high ); }

	},
	romeroad: ( build, { road }, seed ) => celled( build.structure( { age: 0.5, damp: 0.12 }, seed ), { corners: [ [ - 1.5, 1.2 ], [ 1.5, 1.2 ], [ 1.5, - 1.2 ], [ - 1.5, - 1.2 ] ], top: 0.24 }, road ),
};
