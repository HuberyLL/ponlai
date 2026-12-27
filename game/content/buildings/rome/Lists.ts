// What buildings of ancient Greece and Rome are made of: one list for each stone or way of building. A list says
// nothing of a building's size or shape ( Temples.ts, Works.ts, Houses.ts ); any building may be laid under any.
import { ORDERS } from '../../../../packages/render/building.ts';
import type { CoatedTimber } from '../Laying.ts';
import type { Masonry } from '../Masonry.ts';
import { MOULDINGS, moulding, pedestal, plainPedestal, scrollBlock } from '../Mouldings.ts';
import { type PieceKit, type Stone, inOrder } from '../Orders.ts';
import type { FloorKit } from '../Floors.ts';
import type { PitchedKit } from '../Pitched.ts';
import type { By } from '../Named.ts';
import type { CarriedKit } from '../Carried.ts';
import { EUROPE_LISTS } from '../europe/Lists.ts';
import type { OpeningKit } from '../Openings.ts';
import { EUROPE_FRAMES } from '../europe/Frames.ts';
import { DARK_BRONZE, GREEN_BRONZE, CAST } from '../Making.ts';
import { ROME_FLOORS, slabs } from './Floors.ts';
import { ROME_ROOFS } from './Roofs.ts';
import { type Quarry, ROME_STONES, squaredWall } from './Stones.ts';
import { ROME_WALLS } from './Walls.ts';

const { marble, whitestone, travertine, shellstone, limestone, golden, darkstone, road } = ROME_STONES, { brick, great, net, painted, brickwork, concrete } = ROME_WALLS;
const oak = ( high: number, wide: number, long = 1 ): CoatedTimber => ( { ...EUROPE_FRAMES.wood, size: [ long, high, wide ] } );

/** One of the high stones by which a street is crossed: its upper side an oval, its foot in the road. */
const STEPPING: PieceKit = { as: 'piece', variants: 4, of: { ...road.stone, edge: 0.022, wears: 0.15, chips: { per: 1, deep: [ 0.003, 0.02 ], long: [ 3, 8 ] }, fine: 0.005, form: { kind: 'joined', of: [ { at: [ 0, 0.1, 0 ], turn: [ Math.PI / 2, 0, 0 ], form: { kind: 'sawn', thick: 0.42, line: [ [ - 0.44, - 0.12 ], [ - 0.36, - 0.27 ], [ - 0.1, - 0.33 ], [ 0.22, - 0.32 ], [ 0.42, - 0.18 ], [ 0.45, 0.08 ], [ 0.34, 0.27 ], [ 0.05, 0.33 ], [ - 0.24, 0.31 ], [ - 0.42, 0.12 ] ] } } ] } } };

// ---- doors
/** Bronze that hands and rain have kept brown, green only in its corners. */
const BROWN: typeof GREEN_BRONZE = { ...GREEN_BRONZE, skin: { ...GREEN_BRONZE.skin, beds: [ [ 0.095, 0.082, 0.055 ], [ 0.07, 0.06, 0.04 ], [ 0.115, 0.108, 0.075 ] ], coats: [ { colour: [ [ 0.19, 0.25, 0.185 ], [ 0.14, 0.19, 0.145 ] ], share: 0.18, cover: 0.45, length: 0.03, hollow: 0.7, roughness: 0.92 }, { colour: [ [ 0.05, 0.044, 0.034 ], [ 0.075, 0.062, 0.044 ] ], share: 0.35, cover: 0.6, length: 0.05, roughness: 0.8 } ] } };
const BRONZE = { ...CAST, ...BROWN, fine: 0.004 }, DARK = { ...CAST, ...DARK_BRONZE, fine: 0.003 };
/** A nail's great round head, a ring in a lion's place. */
const BOSS = { ...BRONZE, form: { kind: 'turned' as const, line: [ [ - 0.01, 0 ], [ - 0.01, 0.045 ], [ 0.004, 0.045 ], [ 0.012, 0.036 ], [ 0.026, 0.022 ], [ 0.034, 0 ] ] as Array<[ number, number ]> }, fine: 0.0024 }, facing = ( of: typeof BOSS ) => ( { ...of, form: { kind: 'joined' as const, of: [ { form: of.form, turn: [ 0, - Math.PI / 2, 0 ] as [ number, number, number ] } ] } } );
const LEAVES: NonNullable<OpeningKit[ 'panels' ]> = { look: BRONZE, leaves: 2, heights: [ 1, 2.1, 1 ], rail: 0.26, thick: 0.16, sunk: 0.05, steps: 3, boss: facing( BOSS ), over: 0.2 };
/** Doors of wood in fields with bronze nails; the shop, open by day with its boards leaned aside. */
const WOODEN: NonNullable<OpeningKit[ 'panels' ]> = { look: { ...DARK, surface: 'oak', skin: { ...DARK.skin, beds: [ [ 0.13, 0.07, 0.036 ], [ 0.1, 0.053, 0.028 ], [ 0.16, 0.09, 0.05 ] ], coats: [], roughness: [ 0.7, 0.3 ] }, layers: undefined }, leaves: 2, heights: [ 1, 1.5 ], rail: 0.12, thick: 0.07, sunk: 0.022, steps: 2, boss: facing( { ...BOSS, form: { ...BOSS.form, line: BOSS.form.line.map( ( [ x, y ] ) => [ 0.5 * x, 0.5 * y ] ) } } ) };
const DOORS: By<OpeningKit> = { other: null, 'bronze door': { set: 0.45, panels: LEAVES }, door: { set: 0.3, panels: WOODEN }, grille: { set: 0.12, grate: 0.14 }, window: { set: 0.35, grate: 0.3 } };
const PLAIN_DOORS: By<OpeningKit> = { ...DOORS, window: null };

// ---- roofs and floors
const roof = ( kit: PitchedKit ): CarriedKit[ 'roofs' ] => ( { other: { cover: { as: 'skin', kit }, rafter: { wood: oak( 0.12, 0.12 ), apart: 0.55, wide: 0.12 } } } );
const BOARDED = ( EUROPE_LISTS.weald.floors as Record<string, FloorKit> ).other, cast = ( look: Stone ): FloorKit => ( { slab: { look } } );
const SAND = cast( { ...brickwork, surface: 'earth', skin: { ...brickwork.skin, beds: [ [ 0.5, 0.41, 0.28 ], [ 0.46, 0.37, 0.25 ], [ 0.54, 0.45, 0.32 ] ] } } );

/** What a list says that is built of one stone all through. `courses`: how its walls are laid. */
export const built = ( quarry: Quarry, { courses, roofed = ROME_ROOFS.plain, more = {}, plainColumns = false }: { courses?: Parameters<typeof squaredWall>[ 1 ]; roofed?: PitchedKit; more?: Partial<CarriedKit>; plainColumns?: boolean } = {} ): CarriedKit => {

	const wall = squaredWall( quarry, courses ), step = squaredWall( quarry, { name: 'step block', high: [ 0.45 ], long: 1.4, deep: 0.5, low: 0.16 } ), orders = Object.values( ORDERS ).map( ( o ) => inOrder( o, quarry.cut, { plain: plainColumns && o.shaft.flutes !== undefined } ) );
	return {
		walls: { other: wall, step, seat: step, 'drum step': step, kerb: step, course: squaredWall( quarry, { name: 'course block', high: [ 0.4 ], long: 1.6, deep: 0.5 } ), panel: squaredWall( quarry, { name: 'panel', high: [ 1.8 ], long: 2.6, deep: 0.2 } ), none: null }, openings: DOORS, roofs: roof( roofed ),
		posts: { other: pedestal( quarry.cut ), figure: plainPedestal( quarry.cut ), 'doric flat': inOrder( ORDERS.doric, quarry.cut, { plain: true } ).posts.doric, ...Object.assign( {}, ...orders.map( ( o ) => o.posts ) ) }, bars: { other: oak( 0.3, 0.26 ) },
		floors: { other: slabs( quarry ), 'round floor': cast( quarry.cut ), 'marble floor': ROME_FLOORS.plates, gallery: cast( concrete ), roof: cast( concrete ), sand: SAND, boards: BOARDED, mosaic: ROME_FLOORS.field, ceiling: cast( quarry.cut ), road, balcony: cast( brickwork ) },
		vaults: { other: ROME_FLOORS.barrel, coffered: ROME_FLOORS.barrel, groin: ROME_FLOORS.groin }, bands: { other: moulding( MOULDINGS.string, quarry.cut ), 'podium base': moulding( MOULDINGS.foot, quarry.cut ), 'podium cap': moulding( MOULDINGS.head, quarry.cut ), string: moulding( MOULDINGS.string, quarry.cut ), ...Object.assign( {}, ...orders.map( ( o ) => o.bands ) ) }, corbels: { other: scrollBlock( quarry.cut ), console: scrollBlock( quarry.cut, 0.6, 0.9 ), bracket: scrollBlock( quarry.cut, 0.8, 0.75, 0.5 ), 'stepping stone': STEPPING, roundel: { as: 'piece', of: { ...quarry.cut, form: { kind: 'joined', soft: 0.004, of: [ { form: { kind: 'turned', line: [ [ - 0.05, 0 ], [ - 0.05, 0.5 ], [ 0.03, 0.5 ], [ 0.05, 0.47 ], [ 0.05, 0.44 ], [ 0.03, 0.42 ], [ 0.012, 0.4 ], [ 0.012, 0 ] ] }, turn: [ 0, - Math.PI / 2, 0 ] } ] } } }, 'ledge block': { as: 'piece', of: { ...quarry.cut, form: { kind: 'box', size: [ 0.4, 0.3, 1.5 ] } } }, boss: { as: 'piece', of: { ...quarry.cut, form: { kind: 'box', size: [ 0.55, 0.5, 1.2 ] } }, variants: 3 }, ...Object.assign( {}, ...orders.map( ( o ) => o.corbels ) ) },
		...more,
	};

};
/** Walls of brick with the parts of the orders in another stone. */
const bricked = ( quarry: Quarry, walls: By<Masonry | NonNullable<CarriedKit[ 'walls' ][ string ]>>, more: Partial<CarriedKit> = {}, plainColumns = false ): CarriedKit => { const own = built( quarry, { plainColumns } ); return { ...own, ...more, walls: { ...own.walls, ...walls }, posts: { ...own.posts, ...more.posts }, floors: { ...own.floors, ...more.floors }, bands: { ...own.bands, ...more.bands }, corbels: { ...own.corbels, ...more.corbels } }; };
/** Lead gone pale, over a dome: sheets that lap, all of one grey. */
const SHEET: Stone = { ...concrete, skin: { ...concrete.skin, beds: [ [ 0.33, 0.34, 0.34 ], [ 0.345, 0.352, 0.35 ], [ 0.32, 0.33, 0.33 ] ] } };
const NETTED = { as: 'skins', front: net, ends: net } as const, STUCCO: Stone = { ...limestone.cut, surface: 'limewash', skin: { ...limestone.cut.skin, beds: [ [ 0.67, 0.61, 0.5 ], [ 0.62, 0.56, 0.455 ] ] } }, DYED: Stone = { ...STUCCO, skin: { ...STUCCO.skin, beds: [ [ 0.34, 0.07, 0.038 ], [ 0.39, 0.095, 0.05 ] ] } };
const FRONT = painted( [ 1.45, 'red' ], [ undefined, 'white' ] ), ROOM = painted( [ 0.55, 'black' ], [ 2.4, 'red' ], [ undefined, 'white' ] ), WALK: FloorKit = slabs( travertine, [ 0.9, 0.6 ], 'walk slab' );

export const ROME_LISTS: Readonly<Record<string, CarriedKit>> = {
	/** white marble gone to honey, tiles of marble too */
	marble: built( marble, { roofed: ROME_ROOFS.marble, courses: { high: [ 0.52 ], long: 1.22 } } ),
	/** the coarse stone of the south, full of shells */
	shellstone: built( shellstone, { roofed: ROME_ROOFS.clay, courses: { high: [ 0.6, 0.66 ], long: 1.3 } } ),
	limestone: built( limestone, { roofed: ROME_ROOFS.clay, courses: { high: [ 0.55 ], long: 1.3 } } ),
	travertine: built( travertine, { courses: { high: [ 0.5, 0.56 ], long: 1.2 } } ),
	/** the same in the great blocks of an arena, its columns left smooth */
	blocks: built( travertine, { courses: { high: [ 0.62, 0.56, 0.66 ], long: 1.4 }, plainColumns: true } ),
	/** the stone of a river bridge: blocks as a man is high, rough where nobody goes */
	golden: built( golden, { courses: { high: [ 0.62, 0.7, 0.56 ], long: 1.7, open: 0.004 } } ),
	whitestone: built( whitestone, { courses: { high: [ 0.7, 0.82 ], long: 1.9 } } ),
	/** the great round hall: brick outside, marble before it, a shell of concrete */
	rotunda: bricked( whitestone, { drum: great, 'dome step': squaredWall( { ...whitestone, block: { ...whitestone.block, skin: SHEET.skin } }, { name: 'dome step', high: [ 0.8 ], long: 3.4, deep: 0.6 } ), 'inner drum': squaredWall( marble, { name: 'marble facing', high: [ 1.6, 0.4 ], long: 2.2, deep: 0.12 } ) }, { vaults: { other: ROME_FLOORS.dome, coffered: ROME_FLOORS.dome, 'dome cover': { ...ROME_FLOORS.dome, plain: SHEET, seen: 'outside', rows: 0, upto: 0, across: 72, gap: - 0.012 } }, openings: PLAIN_DOORS }, true ),
	/** brick over concrete, its marble long gone */
	concrete: bricked( marble, { other: great, hall: great }, { openings: PLAIN_DOORS, } ),
	/** a town house: plaster red below and white over it */
	painted: bricked( { ...travertine, cut: STUCCO }, { other: FRONT, painted: FRONT, 'hall wall': ROOM, kerb: squaredWall( marble, { name: 'kerb', high: [ 0.4 ], long: 0.9, deep: 0.2, low: 0.16 } ), brick, net: NETTED }, { floors: { walk: WALK } } ),
	/** the blocks of flats of a harbour town */
	ostia: bricked( travertine, { other: brick, brick, room: FRONT, net: NETTED, painted: FRONT, kerb: squaredWall( { ...travertine, block: { ...road.stone, size: [ 1, 0.35, 0.3 ] } }, { name: 'kerb', high: [ 0.36 ], long: 0.9, deep: 0.28, low: 0.16 } ) }, { bands: { string: moulding( MOULDINGS.string, brickwork ) }, floors: { walk: WALK }, openings: { ...DOORS, shop: null }, posts: { other: plainPedestal( DYED ) } } ),
	/** a gate of a northern town, blackened */
	gate: built( darkstone, { courses: { high: [ 0.6, 0.66, 0.55 ], long: 1.5, open: 0.004 }, plainColumns: true } ),
};
