// What buildings of the desert are made of: one list for each way of building, over one common stock.
//
// A list says nothing of a building's size or shape ( Mosques.ts, Courts.ts, Towns.ts, Earth.ts ), only what is
// taken for its walls, its bands, its domes. Most are another one with a few entries changed, so a court house may
// be laid of mud, of brick or of stone.
import type { Carved, Form, Placed, Point, StarPlan } from '../../../../packages/render/making.ts';
import type { FloorKit } from '../Floors.ts';
import type { Spread } from '../Skins.ts';
import type { CoatedTimber } from '../Laying.ts';
import { box, sharp } from '../Making.ts';
import type { By } from '../europe/Building.ts';
import type { Column, Finial } from '../europe/Columns.ts';
import { EUROPE_LISTS } from '../europe/Lists.ts';
import { OPENINGS } from '../europe/Openings.ts';
import type { Crest, DesertKit, Faced, Paving, Ring } from './Building.ts';
import type { Lay } from './Fields.ts';
import type { Blind, Lattice, Latticed, Oriel, Rope, Screen } from './Fillings.ts';
import type { MudKit } from './Mud.ts';
import type { Inlay } from '../../../../packages/render/making.ts';
import type { Honeycomb, Tinge } from '../../../../packages/render/building.ts';
import { BRICKWORK, LEADS, PAVINGS, STILL, STONEWORK, TILES, boarded, chequered, garland, lozengeNet, lozenges, meshed, raised, scrolls, starNet, starTile, stucco, whitened } from './Patterns.ts';
import { BUFF, BURNT, CHALK, COBALT, CREAM, CUT_STONE, GILT, GLAZED, GYPSUM, LAPIS, MARBLED, MOULDED_MUD, OCHRE_WASH, PALM, PLASTERED, RED, RED_MUD, RIVER_LUMP, RIVER_MUD, SANDSTONE, STRAW_MUD, TEAK, TURNED, TURQUOISE, WHITE, YELLOW, spread } from './Stuffs.ts';

const T = TILES;

// ---- walls
const bare = ( colours: Ring[ 'tints' ][ number ][ 'colours' ] ) => ( { colours, rough: 0.93, gone: 1 } );
const LIMED = { surface: 'gypsum', colour: [ 0.52, 0.45, 0.35 ], deep: 0.004 } as const;
/** An arch of bricks on edge; of stones of two colours by turns. */
const BRICK_RING: Ring = { surface: 'dryClay', tints: [ bare( BUFF ) ], turn: [ 0 ], each: 0.066, joint: 0.004, bed: LIMED }, TAN_RING: Ring = { ...BRICK_RING, tints: [ bare( CHALK ) ] }, TWO_COLOURED: Ring = { surface: 'desertStone', tints: [ bare( [ [ 0.62, 0.52, 0.38 ], [ 0.58, 0.48, 0.35 ] ] ), bare( RED ) ], turn: [ 1, 0 ], each: 0.17, joint: 0.002, proud: 0.008, bed: LIMED }, STONE_RING: Ring = { surface: 'desertStone', tints: [ bare( SANDSTONE ), bare( [ [ 0.36, 0.17, 0.1 ], [ 0.4, 0.2, 0.12 ] ] ) ], turn: [ 0, 1 ], each: 0.3, joint: 0.003, proud: 0.01, bed: LIMED };
const faced = ( of: Faced[ 'of' ], lining: Faced[ 'lining' ], more: Partial<Faced> = {} ): Faced => ( { as: 'faced', of, lining, ...more } );
const BUFF_LINING = { ...STRAW_MUD, surface: 'dryClay' };
export const BUFF_BRICK = faced( BRICKWORK.buff, BUFF_LINING, { ring: BRICK_RING } ), TAN_BRICK = faced( BRICKWORK.tan, GYPSUM, { ring: TAN_RING } ), WHITE_WALL = faced( spread( 'gypsum', GYPSUM ), GYPSUM ), OCHRE_WALL = faced( spread( 'ochre', OCHRE_WASH ), OCHRE_WASH ), STRAW_WALL = faced( spread( 'straw mud', STRAW_MUD ), STRAW_MUD ), SQUARED = faced( STONEWORK.squared, { ...GYPSUM, surface: 'desertStone', skin: CUT_STONE.skin }, { ring: { ...STONE_RING, turn: [ 0 ] } } ), GREY_STONE = faced( STONEWORK.grey, { ...GYPSUM, surface: 'desertStone', skin: CUT_STONE.skin }, { ring: { ...STONE_RING, turn: [ 0 ] } } ), ROUGH = faced( STONEWORK.rough, { ...GYPSUM, surface: 'desertStone', skin: CUT_STONE.skin } );
/** Mud put on by hand, with much of it; and rammed earth, whose edges the rain has rounded. */
const MUDDY: MudKit = { as: 'mud', look: RIVER_MUD, swells: [ { long: 1.7, high: 0.03 }, { long: 0.5, high: 0.012 } ], lean: 0.03, round: 0.22, head: 0.28, lip: 0.07, sunk: 0.3 }, RAMMED: MudKit = { ...MUDDY, look: RED_MUD, swells: [ { long: 1.5, high: 0.018 }, { long: 0.4, high: 0.007 } ], lean: 0.02, round: 0.09, head: 0.1, lip: 0.035, sunk: 0.16 };

// ---- pieces along a head
/** A tooth in steps; a leaf with three points; the plain rounded one. */
const steps = ( w: number, h: number, n: number ): Point[] => [ ...sharp( [ - w / 2, 0 ], [ w / 2, 0 ] ), ...Array.from( { length: n }, ( _, k ): Point[] => { const x = w / 2 * ( 1 - k / n ), y0 = k ? h * ( 0.35 + 0.65 * ( k - 1 ) / ( n - 1 ) ) : 0, y1 = h * ( 0.35 + 0.65 * k / ( n - 1 ) ); return sharp( [ x, y0 ], [ x, y1 ] ); } ).flat().slice( 2 ), ...Array.from( { length: n }, ( _, k ): Point[] => { const j = n - 1 - k, x = - w / 2 * ( 1 - j / n ), y0 = j ? h * ( 0.35 + 0.65 * ( j - 1 ) / ( n - 1 ) ) : 0, y1 = h * ( 0.35 + 0.65 * j / ( n - 1 ) ); return sharp( [ x, y1 ], [ x, y0 ] ); } ).flat().slice( 0, - 2 ) ];
const crest = ( look: Omit<Carved, 'form'>, line: Point[], wide: number, high: number, thick: number, gap = 0.18, sill?: Lay ): Crest => ( { as: 'crest', piece: { ...look, form: { kind: 'sawn', line, thick } }, wide, high, gap, sill } );
const LEAF: Point[] = [ ...sharp( [ - 0.24, 0 ], [ 0.24, 0 ] ), [ 0.27, 0.14 ], [ 0.33, 0.24 ], ...sharp( [ 0.36, 0.42 ] ), [ 0.24, 0.47 ], [ 0.17, 0.56 ], [ 0.2, 0.68 ], [ 0.13, 0.84 ], ...sharp( [ 0, 1 ] ), [ - 0.13, 0.84 ], [ - 0.2, 0.68 ], [ - 0.17, 0.56 ], [ - 0.24, 0.47 ], ...sharp( [ - 0.36, 0.42 ] ), [ - 0.33, 0.24 ], [ - 0.27, 0.14 ] ];

// ---- bands and fields of tile
const lay = ( of: Inlay, more: Partial<Lay> = {} ): Lay => ( { of, ...more } );
const PLANS = { twelve: { on: '4.6.12', angle: 75, wide: 1.3, band: 0.009 }, ten: { on: '10', angle: 72, wide: 1.05, band: 0.008 }, eight: { on: '4.8.8', angle: 67.5, wide: 0.62, band: 0.007 }, tall: { on: '4.6.12', angle: 60, wide: 1.6, band: 0.011 } } as const satisfies Record<string, StarPlan>;
const TWELVE = starTile( PLANS.twelve, { fields: [ T.cobalt, T.turquoise, T.white, T.yellow, T.lapis ], heart: [ T.white, T.yellow ] } ), TEN = starTile( PLANS.ten, { fields: [ T.turquoise, T.lapis, T.cobalt, T.yellow ], heart: [ T.white, T.yellow ] } ), EIGHT = starTile( PLANS.eight, { fields: [ T.turquoise, T.white, T.cobalt, T.yellow ], heart: [ T.lapis, T.yellow ] } );
const SCROLLED = scrolls( { wide: 1.9, ground: T.cobalt, vine: T.turquoise, leaves: [ T.white, T.turquoise, T.yellow ], blossom: [ T.white, T.yellow ] } ), GARLAND = garland( { wide: 1.5, ground: T.lapis, vine: T.white, fine: T.turquoise, leaves: [ T.white, T.turquoise, T.yellow ], blossom: [ T.white, T.yellow ], edge: [ T.turquoise, T.white ] } ), CHAIN = lozenges( 0.36, [ T.turquoise, T.lapis, T.white, T.white ] );
/** The great dome's: pale vines on blue green, dark ones on it. */
const VINED = scrolls( { wide: 3.4, ground: T.turquoise, vine: T.lapis, leaves: [ T.white, T.lapis, T.white ], blossom: [ T.white, T.yellow ], heart: T.lapis } ), VINED_SMALL = scrolls( { wide: 1.1, ground: T.turquoise, vine: T.lapis, leaves: [ T.white, T.lapis ], blossom: [ T.white, T.yellow ], heart: T.lapis } );
/** Glazed bricks on bare ones: eight lozenges round a shaft, a net on a wall. */
const NET = lozengeNet( 24, 0.056 );
const TILED_BANDS: By<Lay> = { edging: lay( CHAIN, { across: true } ), border: lay( GARLAND, { across: true } ), spandrel: lay( SCROLLED ), corners: lay( SCROLLED ), jamb: lay( TWELVE, { across: true } ), dado: lay( TEN, { across: true } ), nichewall: lay( TWELVE, { across: true } ), girdle: lay( CHAIN ), belt: lay( TWELVE ), girth: lay( { ...NET, tints: [ { colours: TURQUOISE, rough: 0.12 }, { colours: COBALT, rough: 0.12 }, { colours: WHITE, rough: 0.12 }, { colours: YELLOW, rough: 0.12 } ] } ) };

// ---- honeycombs
const tinge = ( [ r, g, b ]: readonly [ number, number, number ], glaze = true ): Tinge => ( { colour: [ r, g, b ], rough: glaze ? 0.12 : 0.92, gone: glaze ? 0 : 1 } );
const TILED_COMB: Honeycomb = { surface: 'dryGlaze', fine: 0.012, facet: [ tinge( COBALT[ 0 ] ), tinge( TURQUOISE[ 0 ] ), tinge( LAPIS[ 0 ] ) ], flat: tinge( TURQUOISE[ 1 ] ), line: { of: tinge( WHITE[ 0 ] ), wide: 0.02 }, flower: tinge( YELLOW[ 2 ] ), uneven: 0.001 };
const WHITE_COMB: Honeycomb = { surface: 'gypsum', fine: 0.012, facet: [ tinge( CHALK[ 0 ], false ), tinge( CREAM[ 2 ], false ) ], flat: tinge( CHALK[ 1 ], false ), uneven: 0.0025 }, STONE_COMB: Honeycomb = { ...WHITE_COMB, surface: 'desertStone', facet: [ tinge( SANDSTONE[ 0 ], false ), tinge( SANDSTONE[ 2 ], false ) ], flat: tinge( SANDSTONE[ 1 ], false ) }, BRICK_COMB: Honeycomb = { ...WHITE_COMB, surface: 'dryClay', facet: [ tinge( BUFF[ 0 ], false ), tinge( BUFF[ 2 ], false ) ], flat: tinge( BUFF[ 1 ], false ), line: { of: tinge( TURQUOISE[ 0 ] ), wide: 0.02 } };

// ---- what stands free
const turned = ( line: Point[], at: Placed[ 'at' ] = [ 0, 0, 0 ] ): Placed => ( { form: { kind: 'turned', line }, at, turn: [ 0, 0, Math.PI / 2 ] } ), standing = ( ...of: Placed[] ): Form => ( { kind: 'joined', soft: 0.002, of } );
/** Three balls on a rod, each smaller, and a point. */
const BALLS: Finial = { as: 'finial', high: 1.6, of: { ...GILT, fine: 0.006, form: standing( turned( [ [ 0, 0 ], [ 0, 0.12 ], [ 0.1, 0.06 ], [ 0.2, 0.05 ], [ 0.26, 0.14 ], [ 0.36, 0.2 ], [ 0.46, 0.14 ], [ 0.52, 0.045 ], [ 0.62, 0.04 ], [ 0.68, 0.1 ], [ 0.76, 0.145 ], [ 0.84, 0.1 ], [ 0.9, 0.035 ], [ 1, 0.032 ], [ 1.05, 0.065 ], [ 1.11, 0.092 ], [ 1.17, 0.065 ], [ 1.22, 0.026 ], [ 1.4, 0.022 ], [ 1.6, 0 ] ] ) ) } };
/** The same with a crescent lying on it. */
const CRESCENT: Finial = { as: 'finial', high: 1.6, of: { ...GILT, fine: 0.006, form: standing( turned( [ [ 0, 0 ], [ 0, 0.12 ], [ 0.12, 0.05 ], [ 0.2, 0.05 ], [ 0.26, 0.13 ], [ 0.36, 0.18 ], [ 0.46, 0.13 ], [ 0.52, 0.04 ], [ 0.6, 0.036 ], [ 0.66, 0.085 ], [ 0.72, 0.105 ], [ 0.78, 0.085 ], [ 0.84, 0.03 ], [ 1.1, 0.024 ], [ 1.12, 0 ] ] ), { form: { kind: 'sawn', thick: 0.03, line: [ ...Array.from( { length: 17 }, ( _, k ): Point => { const a = ( - 0.36 + 1.72 * k / 16 ) * Math.PI - Math.PI / 2 + 0.36 * Math.PI - 0.36 * Math.PI; return [ 0.22 * Math.cos( a ), 0.22 * Math.sin( a ) ]; } ), ...Array.from( { length: 17 }, ( _, k ): Point => { const a = ( 1.36 - 1.72 * k / 16 ) * Math.PI - Math.PI / 2; return [ 0.178 * Math.cos( a ), 0.045 + 0.185 * Math.sin( a ) ]; } ) ] }, at: [ 0, 1.33, 0 ] } ) } };
/** A cone of mud with an egg on it; a small pot over a hole in the roof. */
const PINNACLE: Finial = { as: 'finial', high: 1.3, of: { ...RIVER_LUMP, fine: 0.012, form: standing( turned( [ [ 0, 0 ], [ 0, 0.34 ], [ 0.25, 0.31 ], [ 0.6, 0.2 ], [ 0.88, 0.1 ], [ 0.95, 0.075 ], [ 1.03, 0.09 ], [ 1.12, 0.1 ], [ 1.22, 0.075 ], [ 1.3, 0 ] ] ) ) } }, VENT: Finial = { as: 'finial', high: 0.35, of: { ...BURNT, fine: 0.01, form: standing( turned( [ [ 0, 0 ], [ 0, 0.2 ], [ 0.14, 0.24 ], [ 0.26, 0.15 ], [ 0.35, 0.05 ], [ 0.35, 0 ] ] ) ) } };
/** The horn on each corner of a tower of earth: steps on all four sides, a knob. */
const HORN: Finial = { as: 'finial', high: 1.1, of: { ...MOULDED_MUD, fine: 0.012, form: standing( ...[ 0, 1, 2, 3 ].map( ( k ) => box( [ 0.62 - 0.14 * k, 0.24, 0.62 - 0.14 * k ], [ 0, 0.12 + 0.23 * k, 0 ] ) ), turned( [ [ 0.9, 0 ], [ 0.9, 0.08 ], [ 0.98, 0.1 ], [ 1.06, 0.07 ], [ 1.1, 0 ] ] ) ) } };
/** Columns: as thin as a reed, of marble, under a bell of leaves and a cube; short and strong under the arches of a hall; with a capital cut in facets. */
const ringsUp = ( r: number ): Point[] => [ [ 0, 0 ], [ 0, 1.5 * r ], [ 0.02, 1.62 * r ], [ 0.045, 1.5 * r ], [ 0.055, 1.2 * r ], [ 0.075, 1.16 * r ], [ 0.09, 1.34 * r ], [ 0.11, 1.2 * r ], [ 0.12, r ], [ 0.13, 0 ] ];
const REED: Column = ( () => { const r = 0.085, look = MARBLED; return { as: 'column', look, radius: r, high: [ 0.13, 0.5 ], drum: 2, foot: { ...look, form: standing( box( [ 0.3, 0.06, 0.3 ], [ 0, 0.03, 0 ] ), turned( ringsUp( r ), [ 0, 0.02, 0 ] ) ) }, head: { ...look, form: standing( turned( [ [ 0, 0 ], [ 0, r ], [ 0.02, 1.22 * r ], [ 0.036, 1.02 * r ], [ 0.052, 1.22 * r ], [ 0.07, 1.02 * r ], [ 0.16, 1.03 * r ], [ 0.2, 1.3 * r ], [ 0.21, 1.3 * r ], [ 0.21, 0 ] ] ), { form: { kind: 'turned', ribs: { count: 8, deep: 0.018 }, line: [ [ 0.2, 0 ], [ 0.2, 1.1 * r ], [ 0.28, 1.35 * r ], [ 0.36, 1.85 * r ], [ 0.42, 1.9 * r ], [ 0.42, 0 ] ] }, turn: [ 0, 0, Math.PI / 2 ] } as Placed, box( [ 0.27, 0.13, 0.27 ], [ 0, 0.37, 0 ] ), box( [ 0.33, 0.05, 0.33 ], [ 0, 0.475, 0 ] ) ) } }; } )();
const STOUT: Column = ( () => { const r = 0.2, look = { ...MARBLED, skin: { ...MARBLED.skin, beds: [ [ 0.36, 0.32, 0.29 ], [ 0.3, 0.2, 0.17 ], [ 0.42, 0.39, 0.35 ] ] as typeof MARBLED.skin.beds } }; return { as: 'column', look, radius: r, high: [ 0.2, 0.62 ], drum: 2.6, foot: { ...MARBLED, form: standing( box( [ 0.6, 0.08, 0.6 ], [ 0, 0.04, 0 ] ), turned( ringsUp( r ).map( ( [ x, y ] ): Point => [ 1.2 * x, y ] ), [ 0, 0.05, 0 ] ) ) }, head: { ...MARBLED, form: standing( { form: { kind: 'turned', ribs: { count: 8, deep: 0.04 }, line: [ [ 0, 0 ], [ 0, 1.02 * r ], [ 0.03, 1.15 * r ], [ 0.06, 1.02 * r ], [ 0.2, 1.22 * r ], [ 0.24, 1.42 * r ], [ 0.27, 1.12 * r ], [ 0.38, 1.4 * r ], [ 0.42, 1.55 * r ], [ 0.42, 0 ] ] }, turn: [ 0, 0, Math.PI / 2 ] } as Placed, box( [ 0.54, 0.07, 0.54 ], [ 0, 0.45, 0 ] ), box( [ 0.6, 0.14, 0.6 ], [ 0, 0.55, 0 ] ) ) } }; } )();
const FACETED: Column = { ...STOUT, look: MARBLED, radius: 0.3, high: [ 0.2, 0.55 ], foot: { ...MARBLED, form: standing( box( [ 0.86, 0.1, 0.86 ], [ 0, 0.05, 0 ] ), turned( [ [ 0.08, 0 ], [ 0.08, 0.42 ], [ 0.12, 0.44 ], [ 0.16, 0.38 ], [ 0.2, 0.3 ], [ 0.2, 0 ] ] ) ) }, head: { ...MARBLED, form: standing( ...[ 0, 1, 2, 3 ].map( ( k ): Placed => ( { form: { kind: 'turned', line: [ ...sharp( [ 0.12 * k, 0 ], [ 0.12 * k, 0.3 + 0.045 * k ] ), ...sharp( [ 0.12 * k + 0.1, 0.35 + 0.045 * k ], [ 0.12 * k + 0.12, 0.35 + 0.045 * k ], [ 0.12 * k + 0.12, 0 ] ) ] }, turn: [ 0, 0, Math.PI / 2 ] } ) ), box( [ 0.92, 0.08, 0.92 ], [ 0, 0.51, 0 ] ) ) } };

// ---- what stands in an opening
const DARK_ROOM = { surface: 'gypsum', colours: [ [ 0.012, 0.011, 0.01 ] ] } as const, PANES = { surface: 'dryGlaze', colours: [ [ 0.3, 0.03, 0.02 ], [ 0.03, 0.07, 0.28 ], [ 0.4, 0.2, 0.02 ], [ 0.02, 0.15, 0.08 ], [ 0.35, 0.33, 0.27 ] ] } as const;
const TILE_SCREEN: Screen = { as: 'screen', look: GLAZED, plan: { on: '4.8.8', angle: 67.5, wide: 0.34 }, rib: 0.032, thick: 0.05, rim: 0.1, set: 0.18, behind: DARK_ROOM }, PLASTER_SCREEN: Screen = { ...TILE_SCREEN, look: PLASTERED, plan: { on: '4.6.12', angle: 60, wide: 0.42 }, rib: 0.022, rim: 0.07, thick: 0.045, set: 0.16 }, WOOD_GLASS: Screen = { ...TILE_SCREEN, look: TURNED, plan: { on: '4.8.8', angle: 60, wide: 0.4 }, rib: 0.02, thick: 0.03, rim: 0.09, set: 0.2, behind: PANES }, LEADED: Screen = { ...PLASTER_SCREEN, plan: { on: '6', angle: 60, wide: 0.19 }, rib: 0.02, rim: 0.06, behind: { surface: 'dryGlaze', colours: [ [ 0.02, 0.035, 0.05 ], [ 0.028, 0.045, 0.06 ], [ 0.015, 0.03, 0.045 ] ] } };
/** A half round of coloured glass over a window, in a drawing of plaster. */
const FANLIGHT: Screen = { ...PLASTER_SCREEN, plan: { on: '6', angle: 55, wide: 0.26 }, rib: 0.02, thick: 0.05, rim: 0.05, set: 0.05, behind: PANES };
const SPINDLES: Lattice = { stick: TURNED, apart: 0.042, thick: 0.017, every: 7 }, FRAMED: CoatedTimber = { ...TEAK, size: [ 1, 0.055, 0.055 ] }, PLANK: CoatedTimber = { ...TEAK, size: [ 1, 0.03, 0.2 ] };
const TOOTH: Point[] = [ ...sharp( [ - 0.09, 0 ], [ 0.09, 0 ] ), [ 0.1, 0.09 ], [ 0.055, 0.16 ], [ 0.05, 0.2 ], ...sharp( [ 0, 0.29 ] ), [ - 0.05, 0.2 ], [ - 0.055, 0.16 ], [ - 0.1, 0.09 ] ];
const ORIEL: Oriel = { as: 'oriel', lattice: SPINDLES, frame: FRAMED, board: PLANK, out: 0.62, low: 0.62, crown: { ...TEAK, size: [ 0.2, 0.29, 0.03 ], form: { kind: 'sawn', line: TOOTH, thick: 0.03 } }, bracket: { ...TEAK, size: [ 0.6, 0.42, 0.09 ], form: { kind: 'sawn', thick: 0.09, line: [ ...sharp( [ 0, 0 ] ), ...sharp( [ 0, - 0.44 ] ), [ 0.1, - 0.4 ], [ 0.13, - 0.28 ], [ 0.26, - 0.25 ], [ 0.32, - 0.15 ], [ 0.46, - 0.13 ], ...sharp( [ 0.58, - 0.07 ], [ 0.58, 0 ] ) ] } } };
const LATTICED: Latticed = { as: 'latticed', lattice: SPINDLES, frame: { ...FRAMED, size: [ 1, 0.08, 0.07 ] }, set: 0, out: 0.05 };
const ROPE: Rope = { as: 'rope', strand: { ...GLAZED, fine: 0.01, form: { kind: 'turned', line: [ [ - 0.135, 0 ], [ - 0.125, 0.022 ], [ - 0.09, 0.042 ], [ - 0.04, 0.05 ], [ 0.04, 0.05 ], [ 0.09, 0.042 ], [ 0.125, 0.022 ], [ 0.135, 0 ] ] } }, every: 0.118, askew: 0.8, off: 0.09, out: 0.03 };
const PLANK_DOOR = { ...OPENINGS.door, set: 0.05 };
const blind = ( of: Inlay, set: number, door?: Blind[ 'door' ] ): Blind => ( { as: 'blind', of: { of }, set, door } ), CELL_DOOR = { wide: 1, high: 1.7, rise: 0.5, kit: PLANK_DOOR };

// ---- floors
const paving = ( of: Inlay | Spread, more: Partial<Paving> = {} ): Paving => ( { as: 'paving', over: 'as' in of ? of : { of }, ...more } );
/** Ground trodden hard, a roof of earth: one coat, coarser than on a wall. */
const trodden = ( name: string, look: Spread[ 'look' ] ): Spread => ( { ...spread( name, { ...look, waves: [ { long: 2.6, wide: 1.9, high: 0.02 }, { long: 0.7, wide: 0.5, high: 0.006 } ] } ), cell: 0.05 } ), MUD_FLOOR = trodden( 'trodden mud', STRAW_MUD ), RED_FLOOR = trodden( 'trodden red mud', RED_MUD ), GYPSUM_FLOOR = trodden( 'trodden gypsum', GYPSUM );
const FLOORS: DesertKit[ 'floors' ] = { other: { ...EUROPE_LISTS.weald.floors!.other } as FloorKit, roof: paving( PAVINGS.brick ), earth: paving( MUD_FLOOR ), paved: paving( PAVINGS.stone ), water: paving( STILL ), counter: paving( PAVINGS.brick ), lid: paving( PAVINGS.brick, { under: { of: BRICKWORK.buff } } ), balcony: { as: 'paving', over: { of: PAVINGS.brick }, under: { of: TWELVE }, rim: { of: CHAIN, turned: true, across: true } }, ceiling: { as: 'paving', under: { of: boarded( { on: '4.8.8', angle: 67.5, wide: 1.1, band: 0.03 } ) } } };

/** What is the same in every list. */
const COMMON = {
	openings: {
		other: null, bare: null, slot: null, horseshoe: null, shop: null, loop: null, niche: blind( BRICKWORK.buff, 0.35 ), cell: blind( BRICKWORK.buff, 1, CELL_DOOR ), screen: PLASTER_SCREEN, glazed: WOOD_GLASS, fanlight: FANLIGHT, latticed: LATTICED, oriel: ORIEL, rope: ROPE, door: { ...OPENINGS.gate, grille: undefined }, gate: { ...OPENINGS.gate, grille: undefined, set: 0.35 }, housedoor: OPENINGS.housedoor, earthdoor: { ...OPENINGS.housedoor, set: 0.28 }, grated: OPENINGS.grated, grille: OPENINGS.grated, mihrab: blind( EIGHT, 0.9 ), shuttered: { ...OPENINGS.shuttered, glass: undefined, bars: OPENINGS.bars.bars },
	} as DesertKit[ 'openings' ],
	posts: { other: TEAK, column: STOUT, finial: BALLS, pinnacle: PINNACLE, horn: HORN, vent: VENT } as DesertKit[ 'posts' ], bars: { other: PALM, toron: PALM }, floors: FLOORS, flights: { other: { slab: { look: CUT_STONE, thick: 0.2 } } },
	bands: { other: EUROPE_LISTS.minster.bands!.string }, combs: { other: WHITE_COMB }, copings: { other: null }, panels: { other: null },
} as const satisfies Partial<DesertKit>;
const list = ( walls: DesertKit[ 'walls' ], more: Partial<DesertKit> = {} ): DesertKit => ( { ...COMMON, roofs: EUROPE_LISTS.tuscan.roofs, ...more, walls, openings: { ...COMMON.openings, ...more.openings }, posts: { ...COMMON.posts, ...more.posts }, floors: { ...FLOORS, ...more.floors } } );
/** Bricks in a net, dark green tiles in its meshes, a little white and turquoise in their middles. */
const GATE_NET = meshed( { on: '4', angle: 58, wide: 0.62, band: 0.05 }, [ T.green, T.dark, T.green ], T.turquoise );
const STEPS_OF_MUD = crest( { ...MOULDED_MUD, fine: 0.012 }, steps( 0.7, 1, 4 ), 0.7, 1, 0.3, 0.12 ), STEPS_OF_STONE = crest( { ...PLASTERED, surface: 'gypsum', skin: OCHRE_WASH.skin, fine: 0.01 }, steps( 0.8, 1, 4 ), 0.8, 1, 0.45, 0.3 );
const LEADEN = { as: 'domed', of: LEADS } as const;

export const DESERT_LISTS = {
	/** buff brick under tile: the bands, the corners, the domes and the honeycombs blue */
	tiled: list( { other: BUFF_BRICK, portal: { ...BUFF_BRICK, lining: EIGHT }, court: { ...BUFF_BRICK, lining: EIGHT }, niche: { ...BUFF_BRICK, faces: 'back' }, drum: BUFF_BRICK }, { panels: TILED_BANDS, combs: { other: TILED_COMB }, vaults: { other: { as: 'domed', of: VINED_SMALL }, dome: { as: 'domed', of: VINED } }, openings: { niche: blind( SCROLLED, 0.4 ), 'court cell': blind( BRICKWORK.buff, 1.15, CELL_DOOR ), screen: TILE_SCREEN } } ),
	/** bare brick with a net of glazed ones, a dome of turquoise ribs */
	ribbed: list( { other: BUFF_BRICK, niche: { ...BUFF_BRICK, faces: 'back' } }, { panels: { ...TILED_BANDS, banna: null, girth: lay( NET ), belt: lay( starNet( { on: '4.8.8', angle: 67.5, wide: 1.6 }, 28, 1 ) ), dado: lay( chequered( 0.26, [ T.turquoise, T.white, T.cobalt, T.white ] ) ), spandrel: lay( TEN ) }, combs: { other: TILED_COMB, hood: { ...WHITE_COMB, line: { of: tinge( COBALT[ 0 ] ), wide: 0.016 } } }, vaults: { other: { as: 'domed', of: VINED_SMALL }, ribbed: { as: 'domed', of: { ...lozengeNet( 14, 0.052 ), tints: [ { colours: TURQUOISE, rough: 0.12 }, { colours: COBALT, rough: 0.12 }, { colours: TURQUOISE, rough: 0.12 }, { colours: COBALT, rough: 0.12 } ] } } }, openings: { niche: blind( NET, 0.9 ) } } ),
	/** the same brick without a glaze: an inn on the road, a market */
	brick: list( { other: BUFF_BRICK, niche: { ...BUFF_BRICK, faces: 'back' }, shop: { ...STRAW_WALL, faces: 'back' } }, { panels: { other: null, dado: lay( BRICKWORK.tan ) }, combs: { other: BRICK_COMB }, vaults: { other: { as: 'lined', of: BRICKWORK.buff }, bay: { as: 'lined', of: BRICKWORK.buff }, dome: { as: 'domed', of: BRICKWORK.buff } }, openings: { 'wall niche': blind( BRICKWORK.buff, 0.75 ), 'portal niche': blind( BRICKWORK.buff, 0.6 ), 'court cell': blind( BRICKWORK.buff, 1.5, CELL_DOOR ) } } ),
	/** mud with straw over everything, gypsum round the openings */
	straw: list( { other: STRAW_WALL, niche: { ...STRAW_WALL, faces: 'back' }, shaft: BUFF_BRICK, vents: BUFF_BRICK, crown: BUFF_BRICK, portal: WHITE_WALL, basin: SQUARED }, { panels: { other: null }, vaults: { other: { as: 'shell', look: STRAW_MUD }, cupola: { as: 'shell', look: STRAW_MUD } }, openings: { niche: blind( BRICKWORK.buff, 0.4 ), 'court glazed': { ...WOOD_GLASS, set: 0.65 }, 'portal glazed': { ...WOOD_GLASS, set: 0.45 }, housedoor: OPENINGS.housedoor } } ),
	/** white walls, two colours in the arches, a ceiling of cedar */
	hall: list( { other: WHITE_WALL, lower: { ...faced( spread( 'gypsum', GYPSUM ), GYPSUM, { ring: TWO_COLOURED } ), faces: 'both' }, upper: { ...faced( spread( 'gypsum', GYPSUM ), GYPSUM, { ring: TWO_COLOURED } ), faces: 'both' } }, { floors: { paved: paving( PAVINGS.marble ) }, vaults: { other: { as: 'shell', look: GYPSUM } } } ),
	/** grey stone, lead on every dome */
	leaden: list( { other: GREY_STONE, arcade: { ...GREY_STONE, faces: 'both', ring: { ...STONE_RING, tints: [ bare( [ [ 0.46, 0.42, 0.35 ] ] ), bare( [ [ 0.34, 0.17, 0.11 ] ] ) ] } } }, { vaults: { other: LEADEN, cone: LEADEN }, combs: { other: { ...STONE_COMB, facet: [ tinge( [ 0.42, 0.38, 0.31 ], false ) ], flat: tinge( [ 0.38, 0.345, 0.28 ], false ) } }, posts: { finial: CRESCENT, column: FACETED }, openings: { glazed: LEADED }, floors: { roof: paving( { ...LEADS } ), balcony: { as: 'paving', over: { of: PAVINGS.stone }, under: { of: STONEWORK.grey }, rim: { of: STONEWORK.grey } } } } ),
	/** the mud of a river, put on by hand, beams of palm standing out */
	river: list( { other: MUDDY, terrace: { ...MUDDY, lean: 0.05 }, tower: { ...MUDDY, lean: 0.035 }, rib: { ...MUDDY, round: 0.17, lean: 0.022, swells: [ { long: 0.9, high: 0.014 } ] } }, { openings: { niche: null }, flights: { other: { slab: { look: RIVER_LUMP, thick: 0.2 } } } } ),
	/** the red earth of the mountains, rammed, its upper parts worked in patterns */
	red: list( { other: RAMMED, tower: { ...RAMMED, lean: 0.032 }, worked: { ...RAMMED, lean: 0.03 }, steps: STEPS_OF_MUD }, { openings: { niche: null }, flights: { other: { slab: { look: MOULDED_MUD, thick: 0.2 } } }, floors: { earth: paving( RED_FLOOR ) } } ),
	/** coral stone under gypsum, oriels of dark lattice */
	coral: list( { other: WHITE_WALL, leaves: crest( { ...PLASTERED, fine: 0.012 }, LEAF, 0.72, 1, 0.2, 0.08 ) }, { panels: { other: null, doorframe: lay( stucco( { on: '4.8.8', angle: 67.5, wide: 0.4, band: 0.011 }, CHALK, 0.02 ) ) }, floors: { roof: paving( GYPSUM_FLOOR ) } } ),
	/** brown brick over stone, its patterns white with gypsum */
	gypsum: list( { other: TAN_BRICK, foot: ROUGH, parapet: { ...TAN_BRICK, faces: 'both' } }, { panels: { other: null, 'white line': lay( whitened( [ '####' ], 0.1 ) ), 'white frame': lay( whitened( [ '########', '########' ], 0.12 ) ), 'white band': lay( whitened( [ '############', '............', '.....##.....', '...##..##...', '.##......##.', '...##..##...', '.....##.....', '............', '############' ], 0.053 ) ), 'white zigzag': lay( whitened( [ '########', '........', '...##...', '..####..', '.##..##.', '##....##', '#......#', '........', '########' ], 0.053 ) ) } } ),
	/** plaster carved like lace on columns as thin as reeds, tile below, cedar and hollow tiles above */
	lace: list( { other: WHITE_WALL, lace: { ...faced( stucco( { on: '4', angle: 62, wide: 0.13, band: 0.006 }, CREAM, 0.008 ), GYPSUM ), faces: 'both' }, inner: WHITE_WALL, wall: faced( spread( 'ochre', OCHRE_WASH ), OCHRE_WASH ), basin: SQUARED }, { panels: { other: null, lace: lay( stucco( { on: '4.8.8', angle: 67.5, wide: 0.36, band: 0.009 } ), { proud: 0.004 } ), frieze: lay( stucco( { on: '4.6.12', angle: 60, wide: 0.6, band: 0.01 } ), { proud: 0.006 } ), dado: lay( starTile( { on: '4.8.8', angle: 67.5, wide: 0.34, band: 0.006 }, { fields: [ T.turquoise, T.dark, T.green, T.yellow ], heart: [ T.white, T.yellow ] } ) ) }, posts: { column: REED }, floors: { paved: paving( PAVINGS.marble ) }, openings: { screen: PLASTER_SCREEN } } ),
	/** walls washed with ochre, a gate of stone and tile */
	ochre: list( { other: OCHRE_WALL, portal: { ...OCHRE_WALL, ring: STONE_RING }, tower: { ...OCHRE_WALL, ring: STONE_RING }, steps: STEPS_OF_STONE }, { panels: { ...TILED_BANDS, spandrel: lay( raised( scrolls( { wide: 1.05, ground: T.buff, vine: T.dark, leaves: [ T.dark, T.green, T.dark ], blossom: [ T.dark, T.green ], heart: T.buff } ), 0.02 ) ), edging: lay( lozenges( 0.36, [ T.dark, T.buff, T.buff, T.green ] ), { across: true } ), border: lay( GATE_NET, { across: true } ), net: lay( GATE_NET, { across: true } ), dado: lay( EIGHT ) }, openings: { 'tower niche': blind( BRICKWORK.buff, 0.8 ) } } ),
} as const satisfies Readonly<Record<string, DesertKit>>;
