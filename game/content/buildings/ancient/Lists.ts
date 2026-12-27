// What buildings of Egypt, Mesopotamia, the Maya and the Inca are made of: one list for each way of building.
//
// A list says nothing of a building's size or shape ( Egypt.ts, Mesopotamia.ts, Maya.ts, Inca.ts ), only what is
// taken for its faces, its columns, its mouldings. The two halves share no list.
import type { Carved, Colour, Inlay, InlayPiece, Placed, Point } from '../../../../packages/render/making.ts';
import type { Order } from '../../../../packages/render/building.ts';
import type { Fitted, Hewn } from '../Fitted.ts';
import { box, madeOf } from '../Making.ts';
import { CORE as RUBBLE_CORE } from '../europe/Masonries.ts';
import type { BlockStair, Fill, LeaningKit, MassKit, WholeKit } from '../Masses.ts';
import type { Spread } from '../Skins.ts';
import { moulding } from '../Mouldings.ts';
import type { MouldBand, OrderKit, PedestalKit } from '../Orders.ts';
import { type Straw } from '../Coverings.ts';
import { COVERS } from '../europe/Covers.ts';
import type { Crest } from '../Coated.ts';
import { EUROPE_LISTS } from '../europe/Lists.ts';
import { BRICKWORK, PAVINGS } from '../desert/Patterns.ts';
import { DESERT_LISTS } from '../desert/Lists.ts';
import { CUT_STONE, GLAZED, LAPIS, STRAW_MUD, spread } from '../desert/Stuffs.ts';
import { EUROPE_ROOFS } from '../europe/Roofs.ts';
import type { MassedKit, Beam, Relief, Rod } from '../Massed.ts';
import type { Pictured } from '../Pictures.ts';
import { ANCIENT_MOULDINGS, ANCIENT_ORDERS } from './Columns.ts';
import { BEAM_SIGNS, CATS, COLUMN_PICTURES, FOREST_PANEL, GATE_BEASTS, GATE_BORDERS, SNAKES, TEMPLE_ROWS, TEMPLE_WALL, WINGED, COMB_LORD } from './Scenes.ts';
import { lyingLion, seatedKing, snakeHead } from './Statues.ts';
import { GRANITE, GREY_TONES, LIMESTONE, RED_GRANITE, REEDS, ROUGHSTONE, SANDSTONE, SLOPE_TONES, type Quarry } from './Stones.ts';

type Look = Omit<Carved, 'form'>;
const hewn = ( name: string, { block }: Quarry, courses: readonly number[], long: readonly number[], more: Partial<Hewn> = {} ): Hewn => ( { as: 'hewn', name, block, thick: 0.4, joint: [ 0.004, 0.004 ], courses, long, ...more } );
const fitted = ( name: string, { block }: Quarry, size: readonly [ number, number ], more: Partial<Omit<Fitted, 'plan'>> & { plan?: Partial<Fitted[ 'plan' ]> } = {} ): Fitted => ( { as: 'fitted', name, block, thick: 0.5, joint: 0.004, edge: 0.03, ...more, plan: { size, mixed: 0.4, corners: 0.4, ...more.plan } } );
const mass = ( face: MassKit[ 'face' ], more: Partial<MassKit> = {} ): MassKit => ( { as: 'mass', face, top: face, ...more } );
const walls = ( face: LeaningKit[ 'face' ], more: Partial<LeaningKit> = {} ): LeaningKit => ( { as: 'leaning', lean: 0, face, top: face, ...more } );
const whole = ( { cut }: Quarry, drawn?: number ): WholeKit => ( { as: 'whole', stone: cut, drawn } );
const stair = ( step: BlockStair[ 'step' ], more: Partial<BlockStair> = {} ): BlockStair => ( { as: 'blocks', step, side: step, ...more } );

// ---- columns and mouldings by their tables
const order = ( of: Order, { cut }: Quarry, more: Partial<OrderKit> = {} ): OrderKit => ( { as: 'order', of, stone: cut, ...more } ), belt = ( { cut }: Quarry ): MouldBand => ( { ...moulding( ANCIENT_MOULDINGS.belt, cut, 1.6 ), deep: 0.5 } ), hollow = ( { cut }: Quarry ): MouldBand => ( { ...moulding( ANCIENT_MOULDINGS.hollow, cut, 1.2 ), deep: 0.5 } ), pillar = ( { cut }: Quarry ): PedestalKit => ( { as: 'pedestal', stone: cut, base: [], cap: [] } );

// ---- Egypt
const beam = ( { cut }: Quarry, more: Partial<Beam> = {} ): Beam => ( { as: 'beam', look: { ...cut, fine: 0.003 }, ...more } );
const pictured = ( name: string, of: Pictured[ 'of' ], { cut }: Quarry, thick: number, fine: number, look: Partial<Look> = {} ): Pictured => ( { as: 'pictured', name, of, look: { ...cut, chips: undefined, fine, ...look }, thick } );
/** A window of stone: upright bars between a sill and a head. */
const STONE_LATTICE: Relief = { as: 'relief', wide: 3.6, high: 3.2, fits: 'repeat', of: { ...SANDSTONE.cut, fine: 0.02, form: { kind: 'joined', of: [ box( [ 3.6, 0.32, 0.5 ], [ 0, - 1.44, 0 ] ), box( [ 3.6, 0.32, 0.5 ], [ 0, 1.44, 0 ] ), box( [ 3.6, 0.3, 0.5 ], [ 0, 0, 0 ] ), ...Array.from( { length: 10 }, ( _, k ): Placed => box( [ 0.2, 2.9, 0.34 ], [ ( k - 4.5 ) * 0.36, 0, 0 ] ) ) ] } } };
/** A stone as large as a man is told by a coarser mesh than a brick. */
const large = ( of: Quarry, fine: number ): Quarry => ( { ...of, block: { ...of.block, fine } } );
const BLOCKS = hewn( 'sandstone block', large( SANDSTONE, 0.0032 ), [ 0.62, 0.58, 0.66, 0.6 ], [ 1.1, 1.4, 1.7, 2 ] ), PALE_BLOCKS = hewn( 'limestone block', LIMESTONE, [ 0.5, 0.46, 0.54 ], [ 0.9, 1.2, 1.5 ] );
const SMOOTH = hewn( 'casing block', large( LIMESTONE, 0.007 ), [ 1.3, 1.15, 1.45, 1 ], [ 1.7, 2.1, 2.6 ], { thick: 0.6, heavier: 0.3, joint: [ 0.002, 0.002 ] } ), CORE = hewn( 'core block', large( ROUGHSTONE, 0.006 ), [ 1.2 ], [ 1, 1.3, 1.6, 2 ], { thick: 1.1, joint: [ 0.03, 0.015 ], loose: [ 0.07, 0.03 ] } );
const MAST: Rod = { as: 'rod', look: CUT_STONE, tapers: 0.45, long: 6 };

// ---- Mesopotamia: brick, reed
const BURNT_BRICK: Inlay = BRICKWORK.tan, brick = { as: 'inlaid', name: 'burnt brick', of: BURNT_BRICK } as const, mud: Spread = { ...spread( 'mud coat', STRAW_MUD ), cell: 0.2 }, reed = ( look: Look, count: number, more: Partial<Rod> = {} ): Rod => ( { as: 'rod', look, ribs: { count, deep: 0.03 }, ...more } );
const ROPE_BAND = { look: REEDS, apart: 0.55, wide: 0.09, proud: 0.02 };
/** Brick with a blue glaze, one a little darker than the next. */
const BLUE_BRICK: Inlay = { ...BRICKWORK.mud, surface: 'dryGlaze', joint: 0.0022, differ: 0.3, tints: [ { colours: [ LAPIS[ 0 ], LAPIS[ 2 ], [ 0.014, 0.032, 0.13 ], [ 0.02, 0.046, 0.15 ] ], rough: 0.16 }, { colours: [ [ 0.018, 0.058, 0.15 ], LAPIS[ 1 ], [ 0.03, 0.055, 0.12 ] ], rough: 0.2 } ] };
const BLUE_LOOK: Look = { ...GLAZED, skin: { ...GLAZED.skin, beds: [ LAPIS[ 0 ], LAPIS[ 2 ], [ 0.016, 0.036, 0.14 ] ] }, fine: 0.012 };
const relief = ( of: Carved, wide: number, high: number, more: Partial<Relief> = {} ): Relief => ( { as: 'relief', of, wide, high, fits: 'whole', ...more } ), ARCH = { radius: 2.25 + 0.04 + 0.31, stones: 9 }, ARCH_STONE = Math.PI * ARCH.radius / ARCH.stones;
/** Strips of split reed plaited over and under one another, a patch along and a patch across. */
const PLAITED: Inlay = ( () => { const n = 5, a = 0.2, w = a / n, pieces: InlayPiece[] = []; for ( let i = 0; i < 4; i ++ ) for ( let j = 0; j < 4; j ++ ) for ( let k = 0; k < n; k ++ ) { const x = ( i - 2 ) * a, y = ( j - 2 ) * a, level = ( i + j ) % 2 === 0; pieces.push( { line: level ? [ [ x, y + k * w ], [ x + a, y + k * w ], [ x + a, y + ( k + 1 ) * w ], [ x, y + ( k + 1 ) * w ] ] : [ [ x + k * w, y ], [ x + ( k + 1 ) * w, y ], [ x + ( k + 1 ) * w, y + a ], [ x + k * w, y + a ] ], tint: ( 7 * i + 3 * j + 5 * k ) % 3 === 0 ? 1 : 0, lies: 0.002 * ( ( k * 3 + i ) % 3 ) } ); } return { surface: 'mud', size: [ 4 * a, 4 * a ], pieces, tints: [ { colours: [ [ 0.5, 0.36, 0.18 ], [ 0.44, 0.31, 0.15 ], [ 0.56, 0.42, 0.23 ] ], rough: 0.8, gone: 1 }, { colours: [ [ 0.38, 0.26, 0.12 ], [ 0.46, 0.35, 0.19 ] ], rough: 0.85, gone: 1 } ], bed: { surface: 'mud', colour: [ 0.16, 0.1, 0.045 ], deep: 0.008 }, joint: 0.002, edge: [ 0.008, 0.004 ], leans: 0.03, differ: 0.25 }; } )();
const MATS = { as: 'inlaid', name: 'reed mat', of: PLAITED } as const;
/** A lattice of thin bundles laid aslant, one way over the other. */
const REED_LATTICE: Relief = { as: 'relief', wide: 0.84, high: 0.84, fits: 'repeat', of: { ...REEDS, fine: 0.006, form: { kind: 'joined', of: [ - 1, 1 ].flatMap( ( e ) => Array.from( { length: 7 }, ( _, k ): Placed[] => [ - 0.84, 0, 0.84 ].flatMap( ( far ) => { const c = ( k - 3 ) * 0.12 + far; if ( Math.abs( c ) > 0.8 ) return []; const from = Math.max( - 0.42, - 0.42 - c ), to = Math.min( 0.42, 0.42 - c ); if ( to - from < 0.06 ) return []; const m = ( from + to ) / 2; return [ { form: { kind: 'limb', line: [ [ - ( to - from ) * 0.7, 0, 0, 0.016 ], [ ( to - from ) * 0.7, 0, 0, 0.016 ] ] }, at: [ e * m, m + c, 0.014 * e ], turn: [ 0, 0, e * Math.PI / 4 ] } satisfies Placed ]; } ) ).flat() ) } } };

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
const ROUGH = hewn( 'maya block', LIMESTONE, [ 0.27, 0.31, 0.24, 0.29 ], [ 0.32, 0.45, 0.58, 0.7 ], { thick: 0.3, joint: [ 0.012, 0.012 ], loose: [ 0.01, 0.012 ] } ), VENEER = hewn( 'veneer block', large( LIMESTONE, 0.0026 ), [ 0.32, 0.36, 0.3 ], [ 0.42, 0.55, 0.7, 0.9 ], { thick: 0.25 } ), STEP_BLOCK = hewn( 'step block', LIMESTONE, [ 0.3 ], [ 0.5, 0.7, 0.95 ], { joint: [ 0.01, 0.006 ] } );
/** What such a body is filled with: stones as they came, thrown into earth; bricks of mud, laid in courses. */
export const FILLS = {
	rubble: { of: { ...RUBBLE_CORE, stone: { ...ROUGHSTONE.cut, chips: undefined, fine: 0.008 }, colours: [ [ [ 0.45, 0.385, 0.29 ], [ 0.4, 0.335, 0.245 ] ], [ [ 0.52, 0.455, 0.35 ], [ 0.45, 0.385, 0.29 ] ], [ [ 0.34, 0.275, 0.19 ] ] ] }, size: [ 0.44, 0.27 ], askew: 0.6, behind: 0.34 },
	blocks: { of: { ...RUBBLE_CORE, stone: { ...ROUGHSTONE.cut, chips: undefined, fine: 0.012 }, colours: [ [ [ 0.47, 0.37, 0.24 ], [ 0.42, 0.32, 0.2 ] ], [ [ 0.52, 0.42, 0.28 ] ] ], knocked: [ 0.12, 0.16 ], round: 0.04, breaks: 1.6, leans: [ 0.1, 0.3 ] }, size: [ 1.05, 0.68 ], askew: 0.1, behind: 0.8 },
	mud: { of: { ...RUBBLE_CORE, stone: { ...ROUGHSTONE.cut, surface: 'mud', chips: undefined, fine: 0.008 }, colours: [ [ [ 0.44, 0.32, 0.2 ], [ 0.4, 0.285, 0.175 ] ], [ [ 0.48, 0.355, 0.225 ] ] ], knocked: [ 0.14, 0.2 ], round: 0.03, breaks: 1.2, leans: [ 0.1, 0.3 ] }, size: [ 0.5, 0.22 ], askew: 0.22, behind: 0.36 },
} as const satisfies Readonly<Record<string, Fill>>;

// ---- the Inca: stones cut to one another, straw, rope
const CUSHIONS = fitted( 'fitted stone', GRANITE, [ 0.52, 0.4 ], { edge: 0.03, swells: 0.07, thick: 0.4, arms: [ 0.75, 0.42 ], lintel: [ 0.34, 0.32 ], tones: SLOPE_TONES.slice( 0, 3 ), plan: { mixed: 0.4, corners: 0.25, heavier: 0.35 } } ), GIANTS = fitted( 'giant stone', LIMESTONE, [ 2.1, 1.9 ], { edge: 0.1, swells: 0.11, round: 0.2, thick: 1.4, joint: 0.012, arms: [ 2.8, 1.9 ], proud: 0.08, tones: GREY_TONES, plan: { mixed: 0.75, corners: 1, heavier: 0.9, ragged: 0.45 } } ), FIELDSTONE = fitted( 'field stone', GRANITE, [ 0.36, 0.24 ], { edge: 0.03, swells: 0.1, thick: 0.35, joint: 0.022, proud: 0.025, arms: [ 0.6, 0.36 ], lintel: [ 0.26, 0.3 ], tones: SLOPE_TONES, plan: { mixed: 0.55, corners: 0.6 } } );
const rope = ( thick: number ): Rod => ( { as: 'rod', look: REEDS, ribs: { count: 3, deep: 0.22 * thick }, long: 1.6 } );

/** Grass of the mountains, thick as an arm is long, tied on in shocks and never cut: it hangs over the wall as it grew. */
const { straw: THATCH } = EUROPE_ROOFS, SHAGGY: Straw = { ...COVERS.straw, high: 0.75, band: 1.2, of: { ...THATCH.roof, thick: 0.46, laths: 0.17, reach: 0.34, strays: 0.055, askew: 0.13, uneven: 0.05, aged: 0.14, tuft: { ...THATCH.roof.tuft, bevel: 0.5, loose: 0.42, stray: 0.05, bent: 0.14, hangs: 0.05, tips: [ 0.07, 0.03 ] } }, ridge: { ...THATCH.ridge, thick: 0.24, reach: 0.26, strays: 0.07, askew: 0.15, uneven: 0.05, tuft: { ...THATCH.ridge.tuft, bevel: 0.5, loose: 0.42, stray: 0.05, bent: 0.14, hangs: 0.05 } } };
const grassy: Spread = { ...spread( 'turf', STRAW_MUD ), cell: 0.25 }, RED_PLASTER: Spread = { ...spread( 'red plaster', STRAW_MUD ), cell: 0.08 };
const PLAIN: Pick<MassedKit, 'openings' | 'floors' | 'roofs'> = { openings: { other: null }, floors: { ...DESERT_LISTS.straw.floors, other: { as: 'paving', over: { of: PAVINGS.stone }, under: { of: PAVINGS.stone } }, roof: { as: 'paving', over: { of: PAVINGS.stone }, under: { of: PAVINGS.stone } } }, roofs: { other: null } };
const list = ( kit: MassedKit ): MassedKit => ( { ...PLAIN, ...kit } );
export const ANCIENT = {
	/** the sandstone of the Nile: blocks, columns, one hollow cornice */
	sandstone: list( { grounds: { other: mass( BLOCKS ), tower: mass( pictured( 'pictured block', TEMPLE_WALL, SANDSTONE, 0.4, 0.014 ), { top: BLOCKS, backs: { other: BLOCKS }, cheeks: BLOCKS } ), jamb: mass( pictured( 'pictured jamb', TEMPLE_ROWS, SANDSTONE, 0.3, 0.012 ), { top: BLOCKS } ), needle: whole( RED_GRANITE ), 'needle tip': whole( RED_GRANITE ), pedestal: whole( RED_GRANITE ), plinth: whole( RED_GRANITE ), seated: seatedKing( GRANITE ), sphinx: lyingLion( SANDSTONE ) }, walls: { other: walls( BLOCKS ), pictured: walls( pictured( 'pictured wall', TEMPLE_ROWS, SANDSTONE, 0.3, 0.01 ), { top: BLOCKS, cheeks: BLOCKS } ) }, posts: { other: order( ANCIENT_ORDERS.shutBud, SANDSTONE, { pictures: COLUMN_PICTURES } ), openFlower: order( ANCIENT_ORDERS.openFlower, SANDSTONE, { pictures: COLUMN_PICTURES } ), budBundle: order( ANCIENT_ORDERS.budBundle, SANDSTONE ), palm: order( ANCIENT_ORDERS.palm, SANDSTONE ) }, bars: { other: beam( SANDSTONE, { picture: BEAM_SIGNS } ), roll: { as: 'rod', look: SANDSTONE.cut, long: 1.8 }, mast: MAST }, bands: { other: hollow( SANDSTONE ) }, panels: { lattice: STONE_LATTICE, winged: relief( WINGED( { ...SANDSTONE.cut, chips: undefined, fine: 0.01 } ), 5.2, 1.1 ) } } ),
	/** the white limestone of the west bank */
	limestone: list( { grounds: { other: mass( PALE_BLOCKS ) }, walls: { other: walls( PALE_BLOCKS ) }, posts: { other: pillar( LIMESTONE ), manySided: order( ANCIENT_ORDERS.manySided, LIMESTONE ) }, bars: { other: beam( LIMESTONE ) }, bands: { other: hollow( LIMESTONE ) }, flights: { other: stair( PALE_BLOCKS ) } } ),
	/** a pyramid under its coat, and without it */
	pyramid: list( { fill: FILLS.blocks, grounds: { other: mass( SMOOTH ), course: mass( CORE, { edge: 1.1, top: null } ) }, walls: { other: walls( SMOOTH ) } } ),
	/** burnt brick round a hill of mud brick */
	brick: list( { fill: FILLS.mud, grounds: { other: mass( brick, { top: mud } ) }, walls: { other: DESERT_LISTS.straw.walls.other }, flights: { other: stair( brick, { slope: brick } ) } } ),
	/** glazed brick, blue */
	glazed: list( { walls: { other: { as: 'faced', of: BLUE_BRICK, lining: { ...STRAW_MUD, surface: 'dryClay' } }, merlons: { ...DESERT_LISTS.red.walls.steps, piece: { ...( DESERT_LISTS.red.walls.steps as Crest ).piece, ...BLUE_LOOK } } as Crest }, panels: { ...Object.fromEntries( Object.entries( GATE_BEASTS ).map( ( [ name, { of, wide, high } ] ) => [ name, relief( of, wide, high, { proud: 0.022, variants: 3 } ) ] ) ), flowers: relief( GATE_BORDERS.flowers, ...GATE_BORDERS.size.flowers, { fits: 'repeat', proud: 0.004, variants: 3 } ), strip: relief( GATE_BORDERS.strip, ...GATE_BORDERS.size.strip, { fits: 'repeat', proud: 0.004 } ), 'arch flowers': relief( GATE_BORDERS.arch( ARCH.radius, ARCH_STONE ), ARCH_STONE, 0.62, { proud: 0.004 } ) } } ),
	/** reed and nothing else */
	reed: list( { grounds: { mat: { as: 'mass', face: MATS } }, walls: { other: walls( MATS ) }, panels: { 'reed lattice': REED_LATTICE }, bars: { 'reed arch': reed( REEDS, 18, { band: ROPE_BAND } ), 'reed post': reed( REEDS, 22, { band: ROPE_BAND, tapers: 0.42, long: 2.4 } ), 'reed rib': reed( REEDS, 7 ), other: null } } ),
	/** the limestone of the forest */
	forest: list( { fill: FILLS.rubble, grounds: { other: mass( ROUGH, { top: mud, backs: { panel: ROUGH, 'comb figure': pictured( 'comb figure', COMB_LORD, LIMESTONE, 0.3, 0.02 ) } } ), 'serpent head': snakeHead( LIMESTONE ) }, walls: { other: walls( ROUGH ) }, flights: { other: stair( STEP_BLOCK, { slope: VENEER, side: ROUGH } ) }, posts: { other: order( ANCIENT_ORDERS.drumAndSlab, LIMESTONE ) }, bands: { other: belt( LIMESTONE ) }, panels: { lords: relief( FOREST_PANEL, 2.4, 1.5 ) } } ),
	/** smooth walls below, a mosaic above */
	mosaic: list( { grounds: { other: mass( ROUGH, { top: mud } ), 'mosaic zone': mass( VENEER ), plinth: mass( VENEER ) }, walls: { other: walls( VENEER ) }, flights: { other: stair( STEP_BLOCK ) }, bands: { other: belt( LIMESTONE ) }, panels: { mask: MASK, net: { of: NET, proud: 0.02 }, fret: { of: FRET, across: true, proud: 0.03 }, 'fret turned': { of: FRET_TURNED, across: true, proud: 0.03 } } } ),
	/** plaster over everything */
	plastered: list( { grounds: { other: mass( RED_PLASTER ), 'snake tier': mass( RED_PLASTER, { backs: { panel: pictured( 'snake panel', SNAKES, LIMESTONE, 0.2, 0.012, { surface: 'gypsum' } ) } } ), 'cat tier': mass( RED_PLASTER, { backs: { panel: pictured( 'cat panel', CATS, LIMESTONE, 0.2, 0.012, { surface: 'gypsum' } ) } } ) }, walls: { other: walls( mud ) }, flights: { other: stair( STEP_BLOCK, { slope: RED_PLASTER, side: RED_PLASTER } ) } } ),
	/** granite of the mountains, straw */
	mountain: list( { grounds: { other: mass( FIELDSTONE, { top: grassy } ), house: mass( CUSHIONS ) }, walls: { other: walls( CUSHIONS, { lean: 0.05, top: CUSHIONS } ) }, roofs: { other: madeOf( { cover: SHAGGY, rafter: { ...EUROPE_LISTS.weald.roofs!.other!.rafter!, apart: 0.6 } }, { hazel: 'roofHazel', oak: 'roofOak', oakEnd: 'roofOakEnd' } ) } } ),
	/** stones larger than a man */
	giant: list( { grounds: { other: mass( GIANTS, { top: grassy } ) }, walls: { other: walls( GIANTS ) } } ),
	/** cables braided from grass */
	grass: list( { grounds: { other: mass( FIELDSTONE, { top: grassy } ) }, walls: { other: walls( FIELDSTONE ) }, bars: { cable: rope( 0.18 ), 'hand rope': rope( 0.1 ), other: { as: 'rod', look: REEDS, long: 3 } } } ),
} as const satisfies Readonly<Record<string, MassedKit>>;
