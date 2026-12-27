// What the crowded city is of. A house is one of the modern city's own, neglected for forty years; what was added
// to it is sheet, plank and pipe, the same everywhere. So there is one list for each coat a house may wear, and one
// for all that was built on, whatever house carries it.
import type { Colour } from '../../../../packages/render/making.ts';
import { type Member, strip } from '../Drawn.ts';
import type { RailKit } from '../Rails.ts';
import type { FrontKit } from '../Fronts.ts';
import type { LedKit, StrandKit } from '../Led.ts';
import { bright } from '../Making.ts';
import type { Set, Skin } from '../Skins.ts';
import type { By } from '../Named.ts';
import type { StoreyedKit, WallKit } from '../Storeyed.ts';
import { cassettes, ribbed, waved } from '../Sheets.ts';
import { CLAD, ROOFS } from '../city/Covers.ts';
import { FLOORS } from '../city/Floors.ts';
import { ROOM, WINDOWS, rolling } from '../city/Fronts.ts';
import { CITY_LISTS } from '../city/Lists.ts';
import { CAST_DARK, CAST_GREY, COLOURS, GREY_FACE, INOX, OLD_ALLOY, PLASTER, PVC, RENDERS, RUBBER, SCREED, STONE_GREY, ZINC, neglected, paint, plateSkin, renderOf } from '../Finishes.ts';
import { coping, flatBar, pipe } from '../Sections.ts';
import { BRICKED, CASTS, TILED, TILE_BED } from '../city/Looks.ts';
import { FLIGHTS, LANDINGS, RAILS } from '../city/Stairs.ts';
import { FACTORY, IRONS, PLASTICS } from './Stuffs.ts';

const IRON = paint( COLOURS.dark, 0.14, 0.55 ), ANGLE = paint( [ 0.13, 0.13, 0.13 ], 0.2, 0.55 ), WORN = { rain: 0.5, dust: 0.4, rust: 0.2 } as const;
const over = ( kit: FrontKit, cells: FrontKit[ 'cells' ], more: Partial<FrontKit> = {} ): FrontKit => ( { ...kit, ...more, cells: { ...kit.cells, ...cells } } );
const faced = ( front: Skin, more: Partial<WallKit> = {} ): WallKit => ( { front, back: PLASTER, ...front.as === 'set' || front.as === 'cast' ? { bed: TILE_BED } : front.as === 'panels' ? { bed: GREY_FACE, reveal: front.of } : {}, ...more } );
const low = ( w: WallKit, thick = 0.1 ) => ( { wall: w, thick } ), OLD_ROOF = { slab: { look: CAST_GREY }, cover: FLOORS.felted.cover, under: PLASTER }, LEDGE = { slab: { look: CAST_GREY, wear: { rain: 0.7, dust: 0.5 } }, cover: { ...SCREED, name: 'ledge' }, under: { ...GREY_FACE, name: 'ledge under' } };
/** A room behind a window is seen for a moment: its walls are of cells a hand wide. */
const ROOMY = { ...ROOM, wall: { ...ROOM.wall, cell: 0.2 }, floor: { ...ROOM.floor, cell: 0.2 } }, ROOMS = { other: ROOMY, shop: { ...ROOMY, deep: 4.4, past: 0.2 }, slit: null, tank: null, hatch: null, hood: null, tower: { ...ROOMY, deep: 4, past: - 0.05, under: 0, over: 0, open: true }, curtain: { ...ROOMY, deep: 5, past: - 0.05, under: 0, over: 0, open: true } } as const;
const SHOP = over( WINDOWS.shop, { half: rolling( ZINC, [ 0.3, 0.6, 1, 1 ] ), shutter: rolling( ZINC, [ 0.15, 1 ] ) } );

/** The tiles that shops were given: 200 by 100 mm, glazed, as a kitchen has them. */
const larger = ( of: Set ): Set => ( { ...of, name: 'shop tile', block: { ...of.block, size: [ 0.2, 0.1, 0.009 ], fine: 0.0032 }, thick: 0.014, joint: [ 0.004, 0.004 ], shift: 0 } ), BROWN = larger( TILED.brown ), GREEN = larger( TILED.green ), GREYISH = larger( TILED.grey ), WHITE = larger( TILED.white );
/** A plain house of the last century under this coat, its shops under that one. */
function coated( coat: Skin, shops: Skin = BROWN, more: Partial<StoreyedKit> = {}, windows: FrontKit = WINDOWS.sliding ): StoreyedKit {

	const parapet = { ...faced( coat ), back: RENDERS.grey, coping: coping( CAST_GREY, 0.2 ) };
	return {
		walls: { shops: faced( shops ), hall: faced( shops ), base: faced( GREY_FACE ), parapet, roofhouse: faced( neglected( RENDERS.white ) ), closed: faced( coat, { back: RENDERS.white } ), other: faced( coat ), ...more.walls },
		posts: { tank: { look: IRON }, other: { look: CAST_GREY, wear: { rain: 0.5 }, round: 0.02 }, ...more.posts }, bars: { other: { look: CAST_GREY, wear: { rain: 0.5 } }, ...more.bars },
		floors: { ground: FLOORS.bare, floor: FLOORS.bare, roof: OLD_ROOF, balcony: LEDGE, closed: LEDGE, loggia: LEDGE, canopy: LEDGE, cornice: LEDGE, landing: LANDINGS.cast, other: LEDGE, ...more.floors },
		flights: { other: FLIGHTS.cast, ...more.flights }, roofs: { other: ROOFS.waved, ...more.roofs },
		rails: { parapet: low( { ...faced( coat ), back: RENDERS.white, reveal: RENDERS.white, coping: coping( CAST_GREY, 0.1, 0.04, 0.02 ) } ), loggia: low( { ...faced( coat ), coping: coping( CAST_GREY, 0.1, 0.04, 0.02 ) } ), other: RAILS.bars, ...more.rails },
		fronts: { inner: over( WINDOWS.green, {}, { sill: undefined } ), closed: over( WINDOWS.sliding, {}, { sill: undefined } ), stairs: WINDOWS.steel, shop: SHOP, other: windows, ...more.fronts },
		rooms: { ...ROOMS, closed: { ...ROOMY, deep: 1.1, past: 0, under: 0.1, over: 0.02, open: true }, ...more.rooms },
	};

}
/** The colours that a yard of eighteen storeys was painted in, bay by bay. */
const BAYS: readonly Colour[] = [ [ 0.6, 0.58, 0.53 ], [ 0.62, 0.42, 0.1 ], [ 0.42, 0.075, 0.05 ], [ 0.25, 0.4, 0.5 ], [ 0.6, 0.4, 0.31 ], [ 0.42, 0.43, 0.42 ], [ 0.6, 0.58, 0.52 ] ];
const NARROW: readonly Colour[] = [ [ 0.3, 0.29, 0.26 ], [ 0.33, 0.13, 0.1 ], [ 0.18, 0.24, 0.24 ], [ 0.42, 0.33, 0.2 ] ];
const STEEL = { look: FACTORY.steel, wear: { rust: 0.15, rain: 0.4, dust: 0.3 } } as const, DULL = paint( [ 0.42, 0.435, 0.45 ], 0, 0.3 ), STAINLESS = { ...cassettes( bright( [ [ 0.6, 0.6, 0.59 ], [ 0.57, 0.57, 0.565 ], [ 0.63, 0.63, 0.62 ] ], { gone: 0, rough: 0.34 } ), [ 1.2, 0.9 ] ), name: 'steel panel' };
const crated = ( c: Colour ): StoreyedKit => { const look = paint( c, 0.05 ), wall = faced( ribbed( look, 0.278, 0.036, 4, { rain: 0.5, dust: 0.3, rust: 0.2 } ), { reveal: plateSkin( look, 'crate reveal' ) } ); return { ...coated( RENDERS.grey ), walls: { other: wall }, posts: { other: { look } }, bars: { other: { look } }, floors: { box: { slab: { look }, cover: { ...ribbed( look, 0.278, 0.036, 4 ), name: 'crate roof' }, under: PLASTER }, other: LANDINGS.plate }, fronts: { shop: over( WINDOWS.sliding, {}, { sill: undefined } ), other: over( WINDOWS.sliding, {}, { sill: undefined } ) } }; };

export const COATS: Readonly<Record<string, StoreyedKit>> = {
	/** renders that hold the soot, and two neighbours in tiles */
	plain: coated( neglected( RENDERS.beige ), BROWN ), mint: coated( neglected( RENDERS.mint ), GREEN, {}, WINDOWS.green ), ochre: coated( neglected( RENDERS.ochre ), BROWN ), grey: coated( neglected( RENDERS.grey ), GREYISH ), tiled: coated( larger( TILED.pinkish ), BROWN ), rose: coated( larger( TILED.buff ), GREEN, {}, WINDOWS.green ), bare: coated( { ...GREY_FACE, wear: { rain: 0.9 }, drips: 1, foot: 0.7 }, GREYISH ),
	/** a yard of many colours; the crowded alleys' two storeys of sheet, plank and render */
	yard: coated( neglected( RENDERS.cream ), GREYISH, { walls: Object.fromEntries( BAYS.map( ( c, k ) => [ `bay${ k }`, faced( neglected( renderOf( c ) ) ) ] ) ) } ),
	shops: coated( neglected( RENDERS.grey ), BROWN, { walls: { ...Object.fromEntries( NARROW.map( ( c, k ) => [ `bar${ k }`, k === 1 ? faced( { ...waved( IRONS.rust, 0.076, 0.018, 10, WORN ), name: 'rusty waves' } ) : faced( neglected( renderOf( c ) ) ) ] ) ), boards: faced( { as: 'lines', name: 'black board', member: [ strip( paint( [ 0.055, 0.04, 0.03 ], 0, 0.7 ), [ [ 0, 0 ], [ 0.012, 0.004 ], [ 0.012, 0.14 ], [ 0, 0.144 ] ], { rain: 0.5, worn: 0.6 } ) ], thick: 0.014, shows: 0.145, most: 2.8, level: true } ) }, roofs: { other: ROOFS.waved } }, WINDOWS.sliding ),
	/** an old brick house of another town, its neighbour in flats, two cities' boxes: as the city's list has them, without what that hangs on them */
	redbrick: { ...CITY_LISTS.redbrick, fixed: undefined, rooms: ROOMS, fronts: { ...CITY_LISTS.redbrick.fronts, shop: SHOP } }, flats: { ...CITY_LISTS.stripped, fixed: undefined },
	/** boxes of painted steel on two cores of concrete */
	boxes: { ...coated( CASTS.smooth, WHITE ), walls: { ...coated( CASTS.smooth, WHITE ).walls, capsule: { front: plateSkin( paint( [ 0.56, 0.54, 0.48 ], 0.03, 0.5 ), 'box face', { cell: 0.03, wear: { rain: 0.85, rust: 0.12 } } ), back: PLASTER, reveal: null }, core: faced( { ...GREY_FACE, wear: { rain: 0.9 }, drips: 1 } ) }, bars: { steel: STEEL, other: STEEL }, floors: { ...coated( CASTS.smooth ).floors, capsule: { slab: { look: paint( [ 0.56, 0.54, 0.48 ], 0.04, 0.5 ), wear: { rain: 0.7, dust: 0.5 } } } }, fronts: { ...coated( CASTS.smooth ).fronts, porthole: WINDOWS.bronze, other: over( WINDOWS.sliding, { porthole: { as: 'port', skin: plateSkin( paint( [ 0.5, 0.49, 0.44 ], 0.02, 0.5 ), 'port face' ), at: 0.01, share: 0.94, glass: { surface: 'windowpane', thick: 0.008, dust: 0.6 }, ring: flatBar( paint( [ 0.4, 0.4, 0.37 ], 0.05 ), - 0.06, 0.035, - 0.03, 0.045, { rain: 0.4 }, 0.012 ) } } ) } },
	/** glass within, steel without: stairs in drums, small rooms of bright sheet, everything that serves it on the outside */
	worn: { ...coated( STAINLESS ), walls: { drum: { front: STAINLESS, back: PLASTER, bed: GREY_FACE, reveal: null }, drumglass: { front: plateSkin( paint( [ 0.05, 0.055, 0.06 ], 0, 0.2 ), 'drum glass' ) }, pod: faced( STAINLESS ), other: faced( STAINLESS ) }, posts: { frame: { look: FACTORY.steel, wear: { rain: 0.4 } }, other: { look: STONE_GREY, wear: { rain: 0.4 } } }, bars: { other: { look: DULL, wear: { rain: 0.4, dust: 0.3 } }, steel: STEEL }, floors: { pod: { slab: { look: DULL } }, freight: LANDINGS.grating, floor: { ...FLOORS.bare, slab: { look: STONE_GREY } }, other: { ...FLOORS.bare, slab: { look: STONE_GREY } } }, fronts: { curtain: WINDOWS.caps, shop: WINDOWS.caps, pod: WINDOWS.bronze, other: WINDOWS.caps }, rooms: { ...ROOMS, shop: ROOMS.curtain }, rails: { other: RAILS.tubes }, flights: { other: FLIGHTS.grating } },
	/** a tower's foot: dark steel, legs of concrete */
	tower: { ...coated( GREY_FACE ), posts: { other: { look: CAST_DARK, wear: { rain: 0.6 }, round: 0.05 } }, bars: { tower: { look: paint( [ 0.035, 0.037, 0.04 ], 0.02, 0.4 ), wear: { rain: 0.5 }, round: 0.02 }, other: STEEL }, walls: { hall: faced( CASTS.dark ), other: faced( CASTS.dark ) }, floors: { tower: { slab: { look: CAST_DARK, wear: { rain: 0.4 } }, under: PLASTER }, freight: LANDINGS.grating, other: FLOORS.slab }, fronts: { tower: over( WINDOWS.beams, {} ), other: WINDOWS.beams }, rails: { other: RAILS.tubes } },
	/** brick of a railway, sooty; its track and masts */
	arches: { ...coated( RENDERS.grey ), walls: { other: { masonry: BRICKED.brown, back: GREY_FACE } }, posts: { mast: { look: ZINC }, other: { look: CAST_GREY, wear: { rain: 0.6 } } }, bars: { other: { look: ZINC } }, floors: { deck: LEDGE, other: LEDGE }, rails: { track: RAILS.zinc, other: RAILS.zinc } },
	/** ways over the street: beams and posts of painted steel, treads of plate, a roof of glass, a stair that moves */
	walks: { posts: { walkleg: { look: CAST_GREY, wear: { rain: 0.6 }, round: 0.04 }, other: { look: FACTORY.green, wear: WORN } }, bars: { moving: { look: INOX, wear: { dust: 0.3 } }, other: { look: FACTORY.green, wear: WORN } }, floors: { roof: { slab: { look: FACTORY.steel }, cover: { ...CLAD.pale, name: 'walk roof' } }, other: { slab: { look: CAST_GREY, wear: { rain: 0.7, dust: 0.3 } }, cover: TILED.redfloor } }, flights: { moving: FLIGHTS.plate, other: FLIGHTS.plate }, rails: { moving: RAILS.glass, other: { ...RAILS.tubes, glass: undefined } }, fronts: { other: over( WINDOWS.caps, {}, { behind: undefined } ) } },
	/** a wall of rock kept back with concrete, steps up it; a train and what it runs on */
	cliff: { ...coated( CASTS.boards ), walls: { cliff: faced( { ...GREY_FACE, wear: { rain: 1 }, drips: 1, foot: 0.8 } ), other: faced( GREY_FACE ) }, floors: { other: LEDGE }, flights: { other: FLIGHTS.cast }, rails: { other: RAILS.zinc } },
	train: { ...coated( GREY_FACE ), walls: { train: { front: plateSkin( paint( [ 0.6, 0.63, 0.6 ], 0, 0.3 ), 'train side', { wear: { rain: 0.3 } } ), back: PLASTER }, other: faced( GREY_FACE ) }, floors: { train: { slab: { look: paint( [ 0.5, 0.52, 0.5 ], 0, 0.35 ), wear: { dust: 0.5 } } }, other: LEDGE }, fronts: { other: WINDOWS.flush } },
	crate0: crated( [ 0.3, 0.07, 0.035 ] ), crate1: crated( [ 0.04, 0.13, 0.25 ] ), crate2: crated( [ 0.5, 0.45, 0.33 ] ), crate3: crated( [ 0.07, 0.19, 0.12 ] ),
	steel: { ...coated( GREY_FACE ), posts: { other: STEEL }, bars: { other: STEEL }, floors: { other: LANDINGS.plate }, flights: { other: FLIGHTS.plate }, rails: { other: RAILS.black } },
	/** a kitchen on wheels, green once */
	stall: { ...coated( GREY_FACE ), walls: { other: { front: plateSkin( FACTORY.green, 'stall face', { cell: 0.02, wear: { rain: 0.5, dust: 0.3 } } ), back: plateSkin( INOX, 'stall inside' ), reveal: null } }, posts: { other: { look: FACTORY.green, wear: WORN } }, bars: { other: { look: FACTORY.green, wear: WORN } }, floors: { counter: { slab: { look: INOX, wear: { dust: 0.2, worn: 0.3 }, round: 0.004 } }, other: { slab: { look: FACTORY.green, wear: WORN } } } },
	/** out of doors: asphalt, slabs, gratings over drains */
	road: { posts: { other: { look: CAST_GREY, wear: { rain: 0.6 }, round: 0.06 } }, bars: { other: { look: CAST_GREY, wear: { rain: 0.6 }, round: 0.05 } }, floors: { other: FLOORS.road }, rails: { other: RAILS.kerb } },
	street: { posts: { leg: { look: CAST_GREY, wear: { rain: 0.6 }, round: 0.05 }, other: { look: ZINC } }, bars: { other: { look: CAST_GREY, wear: { rain: 0.6 } } }, floors: { road: FLOORS.road, mark: FLOORS.painted, drain: FLOORS.drain, walk: FLOORS.pavement, slabs: FLOORS.paved, yard: { slab: { look: CAST_GREY }, cover: { ...SCREED, name: 'yard' } }, other: FLOORS.pavement }, rails: { other: RAILS.kerb } },
};

// ---- what was built on

const SHEETS = [ IRONS.cream, IRONS.green, IRONS.bare, IRONS.rust, IRONS.blue ] as const, GRATE = paint( [ 0.24, 0.245, 0.24 ], 0.24, 0.55 );
const CAGE: RailKit = { posts: { member: flatBar( GRATE, - 0.011, 0.011, - 0.011, 0.011, { rust: 0.3, dust: 0.4 } ), every: 1.1 }, top: flatBar( GRATE, - 0.009, 0.009, - 0.009, 0.009, { rust: 0.3, dust: 0.5 } ), lines: { member: flatBar( GRATE, - 0.008, 0.008, - 0.008, 0.008, { rust: 0.3, dust: 0.5 } ), at: [ 0, 0.42 ] }, bars: { member: pipe( GRATE, 0.006, 0, 0, { rust: 0.3 } ), apart: 0.12, from: 0, under: 0 } };
export const ADDED: StoreyedKit = {
	walls: { ...Object.fromEntries( SHEETS.map( ( look, k ) => [ `added${ k }`, { front: { ...waved( look, 0.076, 0.018, 10, { rain: 0.6, dust: 0.2, rust: k === 3 ? 0.5 : 0.24 } ), name: `added sheet ${ k }` }, back: PLASTER, reveal: plateSkin( GRATE, 'added reveal' ) } satisfies WallKit ] ) ), other: faced( CLAD.waved ) },
	posts: { other: { look: ANGLE, wear: WORN } },
	bars: { bracket: { look: ANGLE, wear: WORN }, cage: { look: GRATE, wear: WORN }, pole: { member: pipe( OLD_ALLOY, 0.014, 0, 0, { dust: 0.5 } ) }, signarm: { look: IRON, wear: WORN }, stand: { look: ANGLE, wear: WORN }, freight: STEEL, steel: STEEL, other: { look: IRON, wear: WORN } },
	floors: { hatch: LANDINGS.grating, added: { slab: { look: ANGLE, wear: WORN }, under: { ...plateSkin( IRONS.bare, 'added under', { wear: { rust: 0.3, rain: 0.4 } } ) } }, other: { slab: { look: ANGLE, wear: WORN } } },
	roofs: { other: ROOFS.waved }, flights: { other: FLIGHTS.plate },
	rails: { cage: CAGE, freight: RAILS.tubes, other: CAGE },
	fronts: { other: over( WINDOWS.sliding, { breast: { as: 'panel', skin: plateSkin( IRONS.cream, 'breast', { wear: { rain: 0.5 } } ), at: 0.02 } }, { sill: undefined } ) },
	rooms: { ...ROOMS, other: { ...ROOMY, deep: 1, past: 0, under: 0.05, over: 0.05, open: true } },
};

// ---- what runs along the walls

const YELLOW = paint( [ 0.55, 0.33, 0.03 ], 0.06, 0.45 ), PALE = paint( [ 0.5, 0.5, 0.47 ], 0, 0.6 ), FOIL = paint( [ 0.42, 0.43, 0.44 ], 0, 0.34 ), CHANNEL: Member = [ strip( ZINC, [ [ 0, - 0.02 ], [ 0.03, - 0.02 ], [ 0.03, - 0.017 ], [ 0.003, - 0.017 ], [ 0.003, 0.017 ], [ 0.03, 0.017 ], [ 0.03, 0.02 ], [ 0, 0.02 ] ], WORN ) ], STRAP = { look: ZINC, wear: { rust: 0.25, dust: 0.3 }, thick: 0.002, broad: 0.026 };
export const LEADS: LedKit = {
	strands: {
		/** what goes down: plastic, each length pushed into the last */
		drain: { look: PVC, wear: { rain: 0.6, dust: 0.4 }, most: 2.8, socket: { wider: 0.006, long: 0.09 } }, waste: { look: PLASTICS.grey, wear: { rain: 0.5, dust: 0.4 }, most: 2, socket: { wider: 0.003, long: 0.05 } },
		water: { look: ZINC, wear: { rust: 0.22, dust: 0.3, rain: 0.3 }, most: 4, socket: { wider: 0.004, long: 0.05 } }, gas: { look: YELLOW, wear: { rust: 0.2, dust: 0.3, rain: 0.4 }, most: 4, socket: { wider: 0.004, long: 0.05 } },
		cable: { look: RUBBER, wear: { dust: 0.5 }, limp: true }, hose: { look: PLASTICS.green, wear: { dust: 0.5 }, limp: true },
		/** tape wound round two pipes of copper */
		wrapped: { look: PALE, wear: { rain: 0.6, dust: 0.4 }, wound: 0.05, most: 6 },
		/** air in tin; and in a house that wears its insides out, by what flows in them: air blue, cold water green, wires yellow, what is warm red */
		duct: { look: FOIL, wear: { rain: 0.5, dust: 0.5, rust: 0.1 }, most: 1.2, socket: { wider: 0.008, long: 0.05 } },
		air: { look: paint( [ 0.14, 0.27, 0.42 ], 0.02, 0.4 ), wear: { rain: 0.6, dust: 0.4 }, most: 1.5, socket: { wider: 0.014, long: 0.06 } }, cold: { look: paint( [ 0.05, 0.25, 0.12 ], 0.03, 0.4 ), wear: { rain: 0.6, dust: 0.4 }, most: 3, socket: { wider: 0.016, long: 0.05 } }, wires: { look: paint( [ 0.6, 0.38, 0.03 ], 0.03, 0.4 ), wear: { rain: 0.5, dust: 0.3 }, most: 3, socket: { wider: 0.006, long: 0.06 } }, warm: { look: paint( [ 0.42, 0.07, 0.035 ], 0.03, 0.4 ), wear: { rain: 0.5, dust: 0.3 }, most: 3, socket: { wider: 0.016, long: 0.05 } },
		other: { look: PLASTICS.grey, wear: { dust: 0.4 }, most: 3 },
	},
	holds: { arm: null, duct: { rail: CHANNEL, past: 0.05, strap: { ...STRAP, broad: 0.04 } }, other: { rail: CHANNEL, past: 0.03, strap: STRAP } },
};
/** What hangs free between two places. */
export const SLUNG: Readonly<Record<string, StrandKit>> = { cable: { look: RUBBER }, line: { look: PLASTICS.white }, pipe: { look: OLD_ALLOY, wear: { dust: 0.4 } }, stay: { look: ANGLE, wear: { rust: 0.3 } }, other: { look: RUBBER } };

export interface DenseKit { coats: By<StoreyedKit>; added: StoreyedKit; leads: LedKit; slung: Readonly<Record<string, StrandKit>> }
const kit: DenseKit = { coats: { ...COATS, other: COATS.plain }, added: ADDED, leads: LEADS, slung: SLUNG };
/** The crowded city with a house of that coat where a place does not say which. */
export const DENSE_LISTS = { crowded: kit, towers: { ...kit, coats: { ...COATS, other: COATS.boxes } }, court: { ...kit, coats: { ...COATS, other: COATS.yard } }, outside: { ...kit, coats: { ...COATS, other: COATS.worn } }, brick: { ...kit, coats: { ...COATS, other: COATS.redbrick } }, strips: { ...kit, coats: { ...COATS, other: COATS.flats } } } as const satisfies Record<string, DenseKit>;
