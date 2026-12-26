// What buildings of Egypt, Mesopotamia, the Maya and the Inca are made of: one list for each way of building.
//
// A list says nothing of a building's size or shape ( Egypt.ts, Mesopotamia.ts, Maya.ts, Inca.ts ), only what is
// taken for its faces, its columns, its mouldings. The two halves share no list.
import type { Carved, Colour, Inlay, InlayPiece, Order, Placed, Point } from '../../../render/building.ts';
import type { Fitted, Hewn } from '../Fitted.ts';
import { box } from '../Making.ts';
import type { BlockStair, LeaningKit, MassKit, WholeKit } from '../Masses.ts';
import type { Spread } from '../Skins.ts';
import { moulding } from '../Mouldings.ts';
import type { MouldBand, OrderKit, PedestalKit } from '../Orders.ts';
import { COVERS } from '../europe/Coverings.ts';
import { EUROPE_LISTS } from '../europe/Lists.ts';
import { BRICKWORK, PAVINGS } from '../desert/Patterns.ts';
import { DESERT_LISTS } from '../desert/Lists.ts';
import { CUT_STONE, STRAW_MUD, spread } from '../desert/Stuffs.ts';
import type { AncientKit, Beam, Relief, Rod } from './Building.ts';
import { ANCIENT_MOULDINGS, ANCIENT_ORDERS } from './Columns.ts';
import { ANCIENT_MATERIALS, GRANITE, LIMESTONE, REEDS, ROUGHSTONE, SANDSTONE, type Quarry } from './Stones.ts';

type Look = Omit<Carved, 'form'>;
const hewn = ( name: string, { block }: Quarry, courses: readonly number[], long: readonly number[], more: Partial<Hewn> = {} ): Hewn => ( { as: 'hewn', name, block, thick: 0.4, joint: [ 0.004, 0.004 ], courses, long, ...more } );
const fitted = ( name: string, { block }: Quarry, size: readonly [ number, number ], more: Partial<Omit<Fitted, 'plan'>> & { plan?: Partial<Fitted[ 'plan' ]> } = {} ): Fitted => ( { as: 'fitted', name, block, thick: 0.5, joint: 0.004, edge: 0.03, ...more, plan: { size, mixed: 0.4, corners: 0.4, ...more.plan } } );
const mass = ( face: MassKit[ 'face' ], more: Partial<MassKit> = {} ): MassKit => ( { as: 'mass', face, top: face, ...more } );
const walls = ( face: LeaningKit[ 'face' ], more: Partial<LeaningKit> = {} ): LeaningKit => ( { as: 'leaning', lean: 0, face, top: face, ...more } );
const whole = ( { cut }: Quarry, drawn?: number ): WholeKit => ( { as: 'whole', stone: cut, drawn } );
const stair = ( step: BlockStair[ 'step' ], more: Partial<BlockStair> = {} ): BlockStair => ( { as: 'blocks', step, side: step, ...more } );

// ---- columns and mouldings by their tables
const order = ( of: Order, { cut }: Quarry ): OrderKit => ( { as: 'order', of, stone: cut } ), belt = ( { cut }: Quarry ): MouldBand => ( { ...moulding( ANCIENT_MOULDINGS.belt, cut, 1.6 ), deep: 0.5 } ), hollow = ( { cut }: Quarry ): MouldBand => ( { ...moulding( ANCIENT_MOULDINGS.hollow, cut, 1.2 ), deep: 0.5 } ), pillar = ( { cut }: Quarry ): PedestalKit => ( { as: 'pedestal', stone: cut, base: [], cap: [] } );

// ---- Egypt
const beam = ( { cut }: Quarry ): Beam => ( { as: 'beam', look: cut } );
/** A window of stone: upright bars between a sill and a head. */
const STONE_LATTICE: Relief = { as: 'relief', wide: 3.6, high: 3.2, fits: 'repeat', of: { ...SANDSTONE.cut, fine: 0.02, form: { kind: 'joined', of: [ box( [ 3.6, 0.32, 0.5 ], [ 0, - 1.44, 0 ] ), box( [ 3.6, 0.32, 0.5 ], [ 0, 1.44, 0 ] ), box( [ 3.6, 0.3, 0.5 ], [ 0, 0, 0 ] ), ...Array.from( { length: 10 }, ( _, k ): Placed => box( [ 0.2, 2.9, 0.34 ], [ ( k - 4.5 ) * 0.36, 0, 0 ] ) ) ] } } };
const BLOCKS = hewn( 'sandstone block', SANDSTONE, [ 0.62, 0.58, 0.66, 0.6 ], [ 1.1, 1.4, 1.7, 2 ] ), PALE_BLOCKS = hewn( 'limestone block', LIMESTONE, [ 0.5, 0.46, 0.54 ], [ 0.9, 1.2, 1.5 ] );
const SMOOTH = hewn( 'casing block', LIMESTONE, [ 1.3, 1.15, 1.45, 1 ], [ 1.7, 2.1, 2.6 ], { thick: 0.6, heavier: 0.3, joint: [ 0.002, 0.002 ] } ), CORE = hewn( 'core block', ROUGHSTONE, [ 1.2 ], [ 1, 1.3, 1.6, 2 ], { thick: 1.1, joint: [ 0.03, 0.015 ], loose: [ 0.07, 0.03 ] } );
const MAST: Rod = { as: 'rod', look: CUT_STONE, tapers: 0.45, long: 6 };

// ---- Mesopotamia: brick, reed
const BURNT_BRICK: Inlay = BRICKWORK.tan, brick = { as: 'inlaid', name: 'burnt brick', of: BURNT_BRICK } as const, mud: Spread = { ...spread( 'mud coat', STRAW_MUD ), cell: 0.2 }, reed = ( look: Look, count: number, more: Partial<Rod> = {} ): Rod => ( { as: 'rod', look, ribs: { count, deep: 0.03 }, ...more } );
const ROPE_BAND = { look: REEDS, apart: 0.55, wide: 0.09, proud: 0.02 };
const slab = ( wide: number, high: number, thick: number, look: Look ): Relief => ( { as: 'relief', wide, high, fits: 'whole', of: { ...look, form: { kind: 'box', size: [ wide, high, thick ] } } } );

// ---- the Maya: a mosaic of cut stones
const TINT = ( colours: readonly Colour[] ) => ( { colours, rough: 0.92, gone: 1 } ), MOSAIC = { surface: 'limestone', tints: [ TINT( [ [ 0.5, 0.42, 0.3 ], [ 0.46, 0.38, 0.27 ], [ 0.55, 0.47, 0.35 ] ] ), TINT( [ [ 0.44, 0.35, 0.24 ], [ 0.5, 0.41, 0.29 ] ] ) ], bed: { surface: 'limestone', colour: [ 0.24, 0.19, 0.13 ] as Colour, deep: 0.05 }, joint: 0.006, edge: [ 0.02, 0.012 ] as const, leans: 0.012, differ: 0.12 };
const oblong = ( x0: number, x1: number, y0: number, y1: number, tint = 0, lies = 0 ): InlayPiece => ( { line: [ [ x0, y0 ], [ x1, y0 ], [ x1, y1 ], [ x0, y1 ] ], tint, lies } );
/** Stones in the shape of a cross laid aslant beside one another, a pit in each mesh. */
const NET: Inlay = ( () => { const a = 0.36, t = 0.08, d = a / 2, one: InlayPiece[] = [ { line: [ [ 0, - d + t ], [ d - t, 0 ], [ 0, d - t ], [ - d + t, 0 ] ], tint: 1, lies: 0 } ]; for ( const [ sx, sy ] of [ [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ] ) { const p: Point[] = [ [ sx * d, 0 ], [ 0, sy * d ], [ 0, sy * ( d - t ) ], [ sx * ( d - t ), 0 ] ], q: Point[] = [ [ sx * d, 0 ], [ sx * d, sy * d ], [ 0, sy * d ] ]; one.push( { line: sx * sy > 0 ? p : [ ...p ].reverse(), tint: 0, lies: 0.1 }, { line: sx * sy > 0 ? q : [ ...q ].reverse(), tint: 1, lies: 0 } ); } return { ...MOSAIC, size: [ a, a ], pieces: one }; } )();
/** A spiral that climbs by steps: a square coil on one side, a stair on the other. As many squares wide as the drawing has letters. */
const stepped = ( drawing: readonly string[], cell: number ): Inlay => { const h = drawing.length, w = drawing[ 0 ].length; return { ...MOSAIC, size: [ w * cell, h * cell ], pieces: drawing.flatMap( ( row, j ) => { const out: InlayPiece[] = [], y0 = ( h / 2 - j - 1 ) * cell; for ( let i = 0; i < w; ) { let k = i; while ( k < w && row[ k ] === row[ i ] && k - i < 3 ) k ++; out.push( oblong( ( i - w / 2 ) * cell, ( k - w / 2 ) * cell, y0, y0 + cell, row[ i ] === '#' ? 0 : 1, row[ i ] === '#' ? 0.16 : 0 ) ); i = k; } return out; } ) }; };
const COIL = [ '##########..', '##########..', '##......##..', '##......##..', '##..##..##..', '##..##..##..', '##..######..', '##..######..', '##........##', '##........##', '############', '############' ], FRET = stepped( COIL, 0.2 ), FRET_TURNED = stepped( [ ...COIL ].reverse(), 0.2 );
/** A face with a long nose, put together of a dozen stones: 1.2 m wide, 0.8 high. */
const MASK: Relief = { as: 'relief', wide: 1.2, high: 0.8, fits: 'whole', of: { ...LIMESTONE.cut, fine: 0.012, form: { kind: 'joined', soft: 0.006, of: [
	box( [ 1.18, 0.78, 0.1 ], [ 0, 0, 0 ] ), box( [ 1.1, 0.12, 0.12 ], [ 0, 0.31, 0.08 ] ), ...[ - 1, 1 ].flatMap( ( e ): Placed[] => [ box( [ 0.28, 0.28, 0.14 ], [ 0.27 * e, 0.09, 0.07 ] ), { form: { kind: 'turned', line: [ [ 0, 0 ], [ 0, 0.1 ], [ 0.05, 0.08 ], [ 0.06, 0 ] ] }, at: [ 0.27 * e, 0.09, 0.13 ], turn: [ 0, - Math.PI / 2, 0 ] }, box( [ 0.14, 0.5, 0.16 ], [ 0.51 * e, 0, 0.07 ] ), box( [ 0.16, 0.14, 0.1 ], [ 0.33 * e, - 0.3, 0.08 ] ) ] ),
	box( [ 0.5, 0.12, 0.12 ], [ 0, - 0.2, 0.08 ] ), ...[ - 2, - 1, 0, 1, 2 ].map( ( k ): Placed => box( [ 0.07, 0.12, 0.1 ], [ 0.095 * k, - 0.31, 0.08 ] ) ),
	{ form: { kind: 'limb', line: [ [ 0.05, 0, 0, 0.09 ], [ 0.2, - 0.05, 0, 0.085 ], [ 0.34, - 0.02, 0, 0.075 ], [ 0.43, 0.09, 0, 0.065 ], [ 0.4, 0.19, 0, 0.05 ] ] }, at: [ 0, 0.05, 0 ], turn: [ 0, - Math.PI / 2, 0 ] },
] } } };
const ROUGH = hewn( 'maya block', LIMESTONE, [ 0.27, 0.31, 0.24, 0.29 ], [ 0.32, 0.45, 0.58, 0.7 ], { thick: 0.3, joint: [ 0.012, 0.012 ], loose: [ 0.01, 0.012 ] } ), VENEER = hewn( 'veneer block', LIMESTONE, [ 0.32, 0.36, 0.3 ], [ 0.42, 0.55, 0.7, 0.9 ], { thick: 0.25 } ), STEP_BLOCK = hewn( 'step block', LIMESTONE, [ 0.3 ], [ 0.5, 0.7, 0.95 ], { joint: [ 0.01, 0.006 ] } );

// ---- the Inca: stones cut to one another, straw, rope
const CUSHIONS = fitted( 'fitted stone', GRANITE, [ 0.52, 0.4 ], { edge: 0.03, swells: 0.07, thick: 0.4, arms: [ 0.75, 0.42 ], lintel: [ 0.34, 0.32 ], plan: { mixed: 0.4, corners: 0.25, heavier: 0.35 } } ), GIANTS = fitted( 'giant stone', LIMESTONE, [ 2.1, 1.9 ], { edge: 0.1, swells: 0.11, round: 0.2, thick: 1.4, joint: 0.012, arms: [ 2.8, 1.9 ], proud: 0.08, plan: { mixed: 0.75, corners: 1, heavier: 0.9, ragged: 0.45 } } ), FIELDSTONE = fitted( 'field stone', GRANITE, [ 0.36, 0.24 ], { edge: 0.03, swells: 0.1, thick: 0.35, joint: 0.022, proud: 0.025, arms: [ 0.6, 0.36 ], lintel: [ 0.26, 0.3 ], plan: { mixed: 0.55, corners: 0.6 } } );
const rope = ( thick: number ): Rod => ( { as: 'rod', look: REEDS, ribs: { count: 3, deep: 0.22 * thick }, long: 1.6 } );

const grassy: Spread = { ...spread( 'turf', STRAW_MUD ), cell: 0.25 }, RED_PLASTER: Spread = { ...spread( 'red plaster', STRAW_MUD ), cell: 0.08 };
const PLAIN: Pick<AncientKit, 'openings' | 'floors' | 'roofs'> = { openings: { other: null }, floors: { ...DESERT_LISTS.straw.floors, other: { as: 'paving', over: { of: PAVINGS.stone }, under: { of: PAVINGS.stone } }, roof: { as: 'paving', over: { of: PAVINGS.stone }, under: { of: PAVINGS.stone } } }, roofs: EUROPE_LISTS.weald.roofs };
const list = ( kit: AncientKit ): AncientKit => ( { ...PLAIN, ...kit } );
export const ANCIENT = {
	materials: ANCIENT_MATERIALS,
	/** the sandstone of the Nile: blocks, columns, one hollow cornice */
	sandstone: list( { grounds: { other: mass( BLOCKS ), needle: whole( GRANITE ), 'needle tip': whole( GRANITE ), pedestal: whole( GRANITE ), plinth: whole( GRANITE ), seated: whole( GRANITE ) }, walls: { other: walls( BLOCKS ) }, posts: { other: order( ANCIENT_ORDERS.shutBud, SANDSTONE ), openFlower: order( ANCIENT_ORDERS.openFlower, SANDSTONE ), budBundle: order( ANCIENT_ORDERS.budBundle, SANDSTONE ) }, bars: { other: beam( SANDSTONE ), roll: { as: 'rod', look: SANDSTONE.cut, long: 1.8 }, mast: MAST }, bands: { other: hollow( SANDSTONE ) }, panels: { lattice: STONE_LATTICE } } ),
	/** the white limestone of the west bank */
	limestone: list( { grounds: { other: mass( PALE_BLOCKS ) }, walls: { other: walls( PALE_BLOCKS ) }, posts: { other: pillar( LIMESTONE ), manySided: order( ANCIENT_ORDERS.manySided, LIMESTONE ) }, bars: { other: beam( LIMESTONE ) }, bands: { other: hollow( LIMESTONE ) }, flights: { other: stair( PALE_BLOCKS ) } } ),
	/** a pyramid under its coat, and without it */
	pyramid: list( { grounds: { other: mass( SMOOTH ), course: mass( CORE, { edge: 1.1, top: null } ) }, walls: { other: walls( SMOOTH ) } } ),
	/** burnt brick round a hill of mud brick */
	brick: list( { grounds: { other: mass( brick, { top: mud } ) }, walls: { other: DESERT_LISTS.straw.walls.other }, flights: { other: stair( brick, { slope: brick } ) } } ),
	/** glazed brick, blue */
	glazed: list( { walls: { other: DESERT_LISTS.straw.walls.other, merlons: DESERT_LISTS.red.walls.steps }, panels: { other: slab( 1.7, 1.2, 0.1, LIMESTONE.cut ) } } ),
	/** reed and nothing else */
	reed: list( { grounds: { mat: { as: 'mass', face: mud } }, walls: { other: walls( mud ) }, bars: { 'reed arch': reed( REEDS, 18, { band: ROPE_BAND } ), 'reed post': reed( REEDS, 22, { band: ROPE_BAND, tapers: 0.5, long: 2.4 } ), 'reed rib': reed( REEDS, 7 ), other: null } } ),
	/** the limestone of the forest */
	forest: list( { grounds: { other: mass( ROUGH, { top: mud, backs: { panel: ROUGH, 'comb figure': ROUGH } } ), 'serpent head': whole( LIMESTONE ) }, walls: { other: walls( ROUGH ) }, flights: { other: stair( STEP_BLOCK, { slope: VENEER, side: ROUGH } ) }, posts: { other: order( ANCIENT_ORDERS.drumAndSlab, LIMESTONE ) }, bands: { other: belt( LIMESTONE ) } } ),
	/** smooth walls below, a mosaic above */
	mosaic: list( { grounds: { other: mass( ROUGH, { top: mud } ), 'mosaic zone': mass( VENEER ), plinth: mass( VENEER ) }, walls: { other: walls( VENEER ) }, flights: { other: stair( STEP_BLOCK ) }, bands: { other: belt( LIMESTONE ) }, panels: { mask: MASK, net: { of: NET, proud: 0.02 }, fret: { of: FRET, across: true, proud: 0.03 }, 'fret turned': { of: FRET_TURNED, across: true, proud: 0.03 } } } ),
	/** plaster over everything */
	plastered: list( { grounds: { other: mass( RED_PLASTER ) }, walls: { other: walls( mud ) }, flights: { other: stair( STEP_BLOCK, { slope: RED_PLASTER, side: RED_PLASTER } ) } } ),
	/** granite of the mountains, straw */
	mountain: list( { grounds: { other: mass( FIELDSTONE, { top: grassy } ) }, walls: { other: walls( CUSHIONS, { lean: 0.05, top: CUSHIONS } ) }, roofs: { other: { cover: COVERS.straw, rafter: { ...EUROPE_LISTS.weald.roofs!.other!.rafter!, apart: 0.6 } } } } ),
	/** stones larger than a man */
	giant: list( { grounds: { other: mass( GIANTS, { top: grassy } ) }, walls: { other: walls( GIANTS ) } } ),
	/** cables braided from grass */
	grass: list( { grounds: { other: mass( FIELDSTONE, { top: grassy } ) }, walls: { other: walls( FIELDSTONE ) }, bars: { cable: rope( 0.18 ), 'hand rope': rope( 0.1 ), other: { as: 'rod', look: REEDS, long: 3 } } } ),
} as const satisfies Readonly<Record<string, AncientKit | typeof ANCIENT_MATERIALS>>;
