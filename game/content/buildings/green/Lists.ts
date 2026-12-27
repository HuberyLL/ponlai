// What the green buildings are of, part by part. A place names each of its parts ( Place.ts, `by` ), and here stands with
// which hands it is put up: most by a city's, with a list of its own that differs from the common one in a few lines; a
// temple, an abbey, a white house in Huizhou by those of their own age, whose lists are taken as they are.
//
// Beds, wires, felt, strands and woven skins are the same whatever the building is of, and have no list ( Beds.ts,
// Strands.ts, Webs.ts ).
import type { PlasterCoat as Coat, Colour } from '../../../../packages/render/making.ts';
import { type Look, type Member, oblong, strip, tube } from '../Drawn.ts';
import type { FrontKit } from '../Fronts.ts';
import type { GroundKit } from '../Masses.ts';
import type { Masonry } from '../Masonry.ts';
import type { PitchedKit } from '../Pitched.ts';
import type { RailKit } from '../Rails.ts';
import type { Lines, Skin, Spread } from '../Skins.ts';
import type { MassedKit } from '../Massed.ts';
import { ANCIENT } from '../ancient/Lists.ts';
import type { HouseKit } from '../china/Building.ts';
import { HOUSES } from '../china/Lists.ts';
import type { By } from '../Named.ts';
import type { StoreyedKit, RoomKit, WallKit } from '../Storeyed.ts';
import { cassettes, upright } from '../Sheets.ts';
import { FLOORS, SLABBED } from '../city/Floors.ts';
import { ROOM, STEEL, WINDOWS, WOODEN, windowOf } from '../city/Fronts.ts';
import { CITY_LISTS } from '../city/Lists.ts';
import { ALLOY, CAST_DARK, CAST_GREY, CAST_WHITE, COLOURS, GREY_FACE, PALE_FACE, PLASTER, STONE_GREY, WHITE_FACE, ZINC, dyed, kept, paint, plateSkin, renderOf } from '../Finishes.ts';
import { coping, flatBar, pipe, planed } from '../Sections.ts';
import { BRICKED, CASTS, PANES, TILE_BED } from '../city/Looks.ts';
import { FLIGHTS, RAILS } from '../city/Stairs.ts';
import type { Straw } from '../Coverings.ts';
import type { CarriedKit } from '../Carried.ts';
import { EUROPE_LISTS } from '../europe/Lists.ts';
import type { TribeKit } from '../tribe/Building.ts';
import { TRIBE_LISTS } from '../tribe/Lists.ts';
import { BALUSTERS, SODS, TURF } from './Pieces.ts';
import { BOARD, LICHENED, SOD, SPRAYED, STEM, THATCH, TRUNK, WEATHERED } from './Stuffs.ts';

export interface GreenKit extends StoreyedKit { grounds?: By<GroundKit> }
/** With which hands a part is put up, one after the other: what one list has nothing for the next may have. */
export type Hands = { as: 'city'; kit: GreenKit } | { as: 'ancient'; kit: MassedKit } | { as: 'europe'; kit: CarriedKit } | { as: 'china'; kit: HouseKit } | { as: 'tribe'; kit: TribeKit };

// ---- looks and skins that only this kind has

const faced = ( front: Skin, more: Partial<WallKit> = {} ): WallKit => ( { front, back: PLASTER, ...front.as === 'set' || front.as === 'cast' ? { bed: TILE_BED } : front.as === 'panels' ? { bed: GREY_FACE, reveal: front.of } : {}, ...more } ), headed = ( w: WallKit, cope: Member ): WallKit => ( { ...w, back: w.front ?? GREY_FACE, coping: cope } );
/** Wood in the weather as a painter sees it, for beams of any size: silver and brown in streaks along the grain. */
const grey = SPRAYED( [ 0.34, 0.27, 0.19 ] ), SILVERED: Look = { ...grey, skin: { ...grey.skin, differ: 0.16, mottle: [ [ 0.12, 0.12 ], [ 0.01, 0.14 ] ], roughness: [ 0.8, 0.2 ], coats: [ { colour: [ [ 0.36, 0.33, 0.28 ], [ 0.25, 0.22, 0.18 ] ], share: 0.5, cover: 0.6, length: 0.3, roughness: 0.88 }, { colour: [ [ 0.2, 0.12, 0.065 ], [ 0.14, 0.085, 0.05 ] ], share: 0.25, cover: 0.5, length: 0.22, roughness: 0.8 } ] } };
/** Concrete cast in layers a hand's breadth high, a groove between every two: `h` high, its 0 at the upper side. */
const LAYERED = ( h: number, look = dyed( CAST_GREY, [ 0.34, 0.29, 0.235 ] ) ): Member => Array.from( { length: Math.round( h / 0.095 ) }, ( _, k ) => { const n = Math.round( h / 0.095 ), t = h / n, y = - k * t, e = 0.018 * Math.sin( 2.6 * k + 1 ); return strip( look, [ [ - 0.3, y - t + 0.004 ], [ - 0.016 + e, y - t + 0.004 ], [ e, y - t + 0.018 ], [ e, y - 0.02 ], [ - 0.016 + e, y - 0.005 ], [ - 0.3, y - 0.005 ] ], { rain: 0.55, dust: 0.2 }, 0.003, { fine: 0.018, along: 0.08 } ); } );
const slab = ( look: Look, wear = { rain: 0.4, dust: 0.3 } ) => ( { slab: { look, wear } } ), under = ( w: Spread, name = 'soffit' ): Spread => ( { ...w, name, drips: 0.2 } );
const deckBoards = ( name: string, wide: number ): Lines => ( { as: 'lines', name, timber: BOARD( 0.03, wide ), thick: 0.03, shows: wide + 0.006, most: 3.2, older: 0.3, variants: 8 } );
const YELLOW = paint( [ 0.62, 0.37, 0.02 ], 0.02, 0.4 ), DARK = paint( COLOURS.dark, 0.03 ), CLEAN_WHITE = kept( WHITE_FACE ), OCHRE: Colour = [ 0.5, 0.33, 0.12 ];
const CURTAIN: FrontKit = { ...WINDOWS.caps, cells: { ...WINDOWS.caps.cells, shut: { as: 'panel', skin: plateSkin( paint( [ 0.32, 0.36, 0.38 ], 0, 0.35 ), 'shut pane' ), at: 0.01, bead: undefined } } };
const WOOD_FRAMED = windowOf( { ...STEEL, look: SILVERED, frame: 0.055, deep: 0.09, sash: 0.05, glass: PANES.clear }, paint( COLOURS.teal, 0.02 ) );
const ROOMS: By<RoomKit> = { other: { ...ROOM, wall: { ...ROOM.wall, cell: 0.2 }, floor: { ...ROOM.floor, cell: 0.2 } }, curtain: { ...ROOM, deep: 5, past: - 0.05, under: 0, over: 0, open: true, wall: { ...ROOM.wall, cell: 0.3 }, floor: { ...ROOM.floor, cell: 0.3 } }, 'steel glass': null, 'wood glass': null, 'brick blind': null, baluster: null };
/** A roof of panes on slim bars. */
const PANED: PitchedKit = { cover: { as: 'spread', name: 'roof pane', look: { ...strip( ALLOY, [] ).look, surface: 'windowpane', skin: { ...ALLOY.skin, grime: { ...ALLOY.skin.grime, most: 0 }, coats: [] }, layers: undefined }, thick: 0.006, cell: 0.2 }, rafters: { member: flatBar( DARK, - 0.018, 0.018, - 0.06, - 0.004 ), apart: 0.62 }, ridge: flatBar( DARK, - 0.05, 0.05, - 0.01, 0.02 ), eave: flatBar( DARK, - 0.01, 0.02, - 0.05, 0.02 ) };
const barsOf = ( look: Look, at: readonly number[], every = 1.5 ): RailKit => ( { posts: { member: flatBar( look, - 0.05, 0.01, - 0.006, 0.006 ), every, sunk: 0.1, aside: - 0.05, under: 0.01 }, top: pipe( look, 0.024, - 0.05, 0, { dust: 0.2 } ), lines: { member: pipe( look, 0.009 ), at, aside: - 0.05 } } );

// ---- what is the same everywhere

const COMMON_KIT: GreenKit = {
	walls: {
		other: faced( kept( renderOf( [ 0.62, 0.6, 0.54 ] ) ) ), parapet: headed( faced( CLEAN_WHITE ), coping( STONE_GREY, 0.25 ) ), pale: faced( PALE_FACE ), dark: faced( plateSkin( paint( [ 0.06, 0.06, 0.058 ], 0, 0.6 ), 'dark wall', { cell: 0.06 } ) ),
		coloured: faced( renderOf( [ 0.47, 0.2, 0.15 ] ) ), white: faced( renderOf( [ 0.63, 0.61, 0.56 ] ) ), yellow: faced( renderOf( OCHRE ) ), blue: faced( renderOf( [ 0.14, 0.21, 0.4 ] ) ), grey: faced( renderOf( [ 0.31, 0.31, 0.32 ] ) ), 'white parapet': headed( faced( renderOf( [ 0.63, 0.61, 0.56 ] ) ), coping( STONE_GREY, 0.25 ) ),
		'white step': faced( CLEAN_WHITE ), brick: { masonry: BRICKED.red, back: PLASTER }, rust: faced( { ...cassettes( WEATHERED, [ 1.6, 1.1 ] ), of: plateSkin( WEATHERED, 'rusted plate', { thick: 0.012, cell: 0.05, wear: { rain: 0.5 } } ) } ), 'dark rust': faced( plateSkin( DARK, 'girder web', { wear: { rust: 0.35, rain: 0.3 } } ) ),
		'white board': faced( upright( planed( [ 1, 0.022, 0.12 ], [ 0.66, 0.65, 0.6 ] ) ) ), 'bark wall': { front: { as: 'lines', name: 'bark slat', timber: { ...BOARD( 0.012, 0.09 ) }, thick: 0.014, shows: 0.095, most: 1.6, older: 0.4, variants: 10 }, back: { ...plateSkin( STEM, 'bark lining', { cell: 0.08 } ) } },
	},
	posts: { other: { look: CAST_WHITE, wear: { rain: 0.3 } }, concrete: { look: CAST_WHITE, wear: { rain: 0.4 } }, steel: { look: ZINC }, wood: { look: SILVERED }, dark: { look: DARK }, 'dark rust': { look: DARK, wear: { rust: 0.3 } }, barrel: null },
	bars: { other: { look: SILVERED }, wood: { look: SILVERED }, steel: { look: ZINC }, 'dark rust': { look: DARK, wear: { rust: 0.3, dust: 0.3 } }, rust: { look: WEATHERED }, 'ochre verge': { look: paint( [ 0.5, 0.29, 0.07 ], 0.05, 0.55 ) } },
	floors: {
		other: FLOORS.bare, roof: FLOORS.felted, ground: FLOORS.bare, layered: { slab: { look: dyed( CAST_GREY, [ 0.34, 0.29, 0.235 ] ), wear: { rain: 0.4 } }, edge: LAYERED( 0.378 ) }, pale: FLOORS.pavement, paved: FLOORS.paved, plaza: FLOORS.pavement, road: FLOORS.road,
		'white balcony': { ...slab( CAST_WHITE ), cover: SLABBED, under: under( CLEAN_WHITE ), edge: flatBar( CAST_WHITE, - 0.02, 0.012, - 0.28, 0.02, { rain: 0.25 }, 0.003 ) }, 'pale slab': { ...slab( CAST_WHITE ), under: under( PALE_FACE ) }, concrete: { ...FLOORS.bare, under: GREY_FACE }, 'pale plank': { slab: { look: STONE_GREY, wear: { dust: 0.5, rain: 0.2 }, round: 0.008 } }, 'wood bench': { cover: deckBoards( 'bench board', 0.07 ), joists: { timber: BOARD( 0.05, 0.05 ), apart: 0.6 } }, 'wood plank': { slab: { look: SILVERED, wear: { dust: 0.3 }, round: 0.004 } },
		'wood deck': { cover: deckBoards( 'deck plank', 0.14 ), joists: { timber: BOARD( 0.12, 0.05 ), apart: 0.6, drop: 0.03 }, edge: flatBar( SILVERED, - 0.03, 0.004, - 0.17, 0.002 ) }, 'wood floor': { cover: deckBoards( 'floor plank', 0.14 ), slab: { look: CAST_GREY } }, 'wood tread': { slab: { look: SILVERED, wear: { worn: 0.4 }, round: 0.012 } }, 'bark floor': { cover: { ...deckBoards( 'palm slat', 0.05 ), shows: 0.062 }, joists: { member: pipe( TRUNK, 0.04, 0, - 0.04 ), apart: 0.4 } },
		'steel grille': FLOORS.drain, steel: { slab: { look: DARK } }, rust: { slab: { look: WEATHERED, wear: { rain: 0.4 } } }, 'yellow walk': { slab: { look: YELLOW, wear: { rain: 0.2 } }, cover: { ...plateSkin( ZINC, 'walk plate', { wear: { dust: 0.4, worn: 0.4 } } ) } }, 'rock flag': null, garden: null, 'garden lawn': null,
	},
	flights: { other: FLIGHTS.cast, 'white stair': FLIGHTS.cast, steel: FLIGHTS.grating }, rails: { other: RAILS.glass, glass: RAILS.bare, steel: RAILS.zinc, dark: RAILS.sheet, yellow: barsOf( YELLOW, [ 0.18, 0.34, 0.5, 0.66, 0.82, 0.98, 1.12 ] ) },
	fronts: { other: WINDOWS.wooden, curtain: CURTAIN, 'brick blind': { cells: {}, other: { as: 'panel', skin: plateSkin( dyed( CAST_GREY, [ 0.3, 0.15, 0.1 ] ), 'blind window', { wear: { rain: 0.4 } } ), at: 0.14 } }, 'wood glass': WOOD_FRAMED, 'steel glass': WINDOWS.steel, baluster: null }, rooms: ROOMS,
	roofs: { other: null, turf: { cover: TURF, under: { ...plateSkin( SILVERED, 'turf boards', { cell: 0.08 } ) }, eave: [ strip( SOD, [ [ - 0.1, - 0.12 ], [ 0.03, - 0.13 ], [ 0.06, - 0.05 ], [ 0.04, 0.03 ], [ - 0.1, 0.05 ] ], undefined, 0.02, { fine: 0.03, along: 0.07 } ) ], verge: [ strip( SOD, [ [ - 0.1, - 0.12 ], [ 0.02, - 0.12 ], [ 0.05, - 0.04 ], [ 0.02, 0.04 ], [ - 0.1, 0.05 ] ], undefined, 0.02, { fine: 0.03, along: 0.07 } ) ], ridge: [ strip( THATCH, tube( 0.16, 0, - 0.06, 12 ), undefined, 0, { fine: 0.05, along: 0.08 } ) ] }, glass: PANED },
	grounds: { other: null, concrete: { as: 'mass', face: { ...PALE_FACE, name: 'footing' } }, 'turf wall': { as: 'mass', face: SODS, top: TURF } },
};
/** The common list with a few lines of its own. */
const own = ( more: { [ K in keyof GreenKit ]?: GreenKit[ K ] } ): Hands[] => [ { as: 'city', kit: Object.fromEntries( [ ...new Set( [ ...Object.keys( COMMON_KIT ), ...Object.keys( more ) ] ) ].map( ( k ) => [ k, { ...COMMON_KIT[ k as keyof GreenKit ] as object, ...more[ k as keyof GreenKit ] as object } ] ) ) as GreenKit } ];
const bricks = ( masonry: typeof BRICKED[ keyof typeof BRICKED ], fronts: FrontKit = WINDOWS.steel ): Hands[] => own( { walls: { other: { masonry, back: PLASTER }, parapet: { masonry, back: GREY_FACE, coping: coping( STONE_GREY, 0.25 ) } }, fronts: { other: fronts } } );
const rendered = ( c: Colour, fronts: FrontKit = WINDOWS.wooden ): Hands[] => own( { walls: { other: faced( renderOf( c ), { lines: [] } ), parapet: headed( faced( renderOf( c ) ), coping( STONE_GREY, 0.25 ) ) }, fronts: { other: fronts } } );

// ---- stone that a forest has had for eight hundred years

const mossed = <T>( v: T ): T => { const at = ( o: unknown ): unknown => Array.isArray( o ) ? o.map( at ) : o && typeof o === 'object' ? 'skin' in o && 'surface' in o ? LICHENED( Object.fromEntries( Object.entries( o ).map( ( [ k, w ] ) => [ k, k === 'skin' ? w : at( w ) ] ) ) as unknown as Look ) : Object.fromEntries( Object.entries( o ).map( ( [ k, w ] ) => [ k, at( w ) ] ) ) : o; return at( v ) as T; };
const TEMPLE = mossed( ANCIENT.sandstone ) as MassedKit, STONE = LICHENED( STONE_GREY ), KHMER: Hands[] = [ { as: 'ancient', kit: { ...TEMPLE, grounds: { ...TEMPLE.grounds, 'sandstone block': { as: 'whole', stone: { ...( TEMPLE.grounds!.other as unknown as { face: { block: object } } ).face.block, fine: 0.016, edge: 0.03, wears: 0.3 } as never } } } }, { as: 'city', kit: { roofs: { other: { cover: { as: 'lines', name: 'stone roof rib', thick: 0.12, shows: 0.24, most: 0.9, older: 0.3, variants: 8, member: [ strip( STONE, Array.from( { length: 12 }, ( _, k ) => { const t = k / 11 * Math.PI; return [ - 0.12 + 0.12 * Math.sin( t ), 0.12 - 0.122 * Math.cos( t ) ] as const; } ), { rain: 0.5, dust: 0.3 }, 0.004, { fine: 0.022, along: 0.06 } ) ] }, under: { ...plateSkin( STONE, 'vault stone', { cell: 0.06 } ), thick: 0.02 }, ridge: [ strip( STONE, oblong( - 0.13, 0.13, - 0.02, 0.2 ), { rain: 0.4 }, 0.03, { fine: 0.02, along: 0.05 } ) ], verge: [ strip( STONE, oblong( - 0.2, 0.06, - 0.25, 0.1 ), { rain: 0.4 }, 0.02, { fine: 0.022, along: 0.05 } ) ] } }, fronts: { other: { cells: {}, other: { as: 'panel', skin: BALUSTERS( STONE ), at: 0.1 } } } } } ];

/** A step cut from the rock of the place. */
const ROCK_STEP: GroundKit = { as: 'whole', stone: { ...( ANCIENT.forest.grounds!.other as unknown as { face: { block: object } } ).face.block, ...LICHENED( STONE_GREY ), fine: 0.022, edge: 0.03, wears: 0.6 } as never };
/** Leaves of a palm or long grass tied on in shocks, old and brown, ragged where they hang over the eave. */
const TIED = ( ANCIENT.mountain.roofs!.other as unknown as { cover: Straw } ).cover, RAGGED: Straw = { ...TIED, of: { ...TIED.of, reach: 0.5, strays: 0.12, uneven: 0.09, tuft: { ...TIED.of.tuft, age: [ 0.28, 0.72 ], stray: 0.09, bent: 0.2, hangs: 0.09 } }, ridge: { ...TIED.ridge, reach: 0.36, strays: 0.11, uneven: 0.08, tuft: { ...TIED.ridge.tuft, age: [ 0.28, 0.72 ], stray: 0.09, bent: 0.2, hangs: 0.09 } } };

/**
 * A white house as one sees it from its lane and not from an arm's length: its plaster is one skin over a whole wall, in
 * a net five times as wide, the bricks under it are coarser, and the rain's black tongues down it are as broad as an arm. `limed`: it is limed again
 * every few years, so that none of it has come off and the rain has marked it only under the coping.
 */
const whiteHouse = ( limed: boolean ): HouseKit => {

	const seen = ( c: Coat ): Coat => {

		const [ pale, tongues, coping, damp ] = c.skin.coats;
		return { ...c, fine: 5 * c.fine, off: { ...c.off, length: 1.1, share: limed ? - 0.2 : 0.1 }, skim: { ...c.skim, share: limed ? 0 : 0.1 }, skin: { ...c.skin, coats: [
			{ ...pale, share: limed ? 0.16 : 0.34, length: 0.5 }, ...limed ? [] : [ { ...tongues, share: 0.3, length: 0.13, streak: 11, from: [ 0.6, 1.12 ] as const } ],
			{ ...coping, share: limed ? 0.3 : 0.62, length: 0.12, streak: 5 }, { ...damp, share: limed ? 0.24 : 0.6, length: 0.3 },
		] } };

	};
	const walls = ( m: Masonry ): Masonry => ( { ...m, bands: m.bands.map( ( b ) => b.coat ? { ...b, block: { ...b.block, fine: 2.5 * b.block.fine }, bed: { ...b.bed, fine: 2.5 * b.bed.fine }, coat: seen( b.coat ) } : b ) } );
	return { ...HOUSES.south, walls: walls( HOUSES.south.walls as Masonry ), below: walls( HOUSES.south.below as Masonry ) } as HouseKit;

};

/** Each part by its name. */
export const HANDS: Readonly<Record<string, readonly Hands[]>> = {
	'dark tower': own( { walls: { other: faced( cassettes( dyed( CAST_DARK, [ 0.062, 0.06, 0.06 ] ), [ 1.2, 0.6 ] ) ), parapet: headed( faced( CLEAN_WHITE ), coping( CAST_WHITE, 0.3 ) ) }, fronts: { other: WINDOWS.bronze } } ),
	layered: own( { walls: { other: faced( plateSkin( dyed( CAST_GREY, [ 0.17, 0.15, 0.125 ] ), 'core wall' ) ) }, posts: { other: { look: dyed( CAST_GREY, [ 0.5, 0.44, 0.37 ] ), wear: { rain: 0.3 } } }, fronts: { other: WINDOWS.shop } } ), 'glass wings': own( {} ), 'pale street': own( {} ), 'white steps': own( { fronts: { other: WINDOWS.caps }, rooms: { ...ROOMS } } ), 'pale frame': own( {} ), curtain: own( {} ),
	'coloured flats': own( { fronts: { other: WINDOWS.wooden }, floors: { roof: FLOORS.felted } } ), 'white tower': rendered( [ 0.66, 0.65, 0.61 ] ), 'white blind': rendered( [ 0.55, 0.53, 0.48 ] ), brick: own( {} ), rust: own( {} ), dark: own( {} ), plaza: own( {} ), 'concrete core': own( { posts: { other: { look: STONE_GREY, wear: { rain: 0.5 } }, concrete: { look: STONE_GREY, wear: { rain: 0.5 } } } } ), 'yellow walk': own( {} ),
	'concrete feet': own( {} ), 'wood court': own( {} ), turf: own( {} ), garden: own( {} ), 'rock flags': own( { floors: { other: { slab: { look: STONE, wear: { rain: 0.3, dust: 0.3 }, round: 0.05 } }, 'rock flag': { slab: { look: STONE, wear: { rain: 0.3, dust: 0.3 }, round: 0.05 } } } } ),
	'steel cube': own( { posts: { other: { look: ZINC }, steel: { look: ZINC } }, floors: { 'steel grille': { joists: { member: flatBar( ZINC, - 0.0025, 0.0025, - 0.035, 0, { dust: 0.3 } ), apart: 0.034 }, edge: flatBar( ZINC, - 0.006, 0, - 0.05, 0.004 ) } } } ), 'pale yard': own( {} ), wood: own( { fronts: { other: windowOf( WOODEN, paint( [ 0.5, 0.29, 0.07 ], 0.05, 0.55 ) ) }, grounds: { 'rock step': ROCK_STEP } } ), bark: own( { bars: { other: { look: TRUNK }, wood: { look: TRUNK } } } ),
	'ragged thatch': [ { as: 'ancient', kit: { walls: {}, roofs: { other: { cover: RAGGED } } } as unknown as MassedKit } ],
	sandstone: KHMER, 'sandstone blocks': KHMER, 'dark deck': own( {} ), 'brick a': bricks( BRICKED.red ), 'brick b': bricks( BRICKED.brown ), 'pale block': own( { walls: { other: faced( CASTS.fair ), parapet: headed( faced( GREY_FACE ), coping( STONE_GREY, 0.25 ) ) }, fronts: { other: WINDOWS.steel } } ), road: own( {} ),
	'brick old': bricks( BRICKED.red, WINDOWS.wooden ), 'cream old': rendered( [ 0.55, 0.47, 0.32 ] ), 'red old': rendered( [ 0.4, 0.17, 0.11 ] ), 'white old': rendered( [ 0.62, 0.6, 0.54 ] ), timber: own( {} ), glass: own( {} ), 'timber things': own( {} ), paved: own( {} ),
	'reef house': [ { as: 'tribe', kit: TRIBE_LISTS.reef } ],
	panels: [ { as: 'city', kit: CITY_LISTS.panels } ], abbey: [ { as: 'europe', kit: EUROPE_LISTS.abbey } ], 'white tall': [ { as: 'china', kit: whiteHouse( false ) } ], 'white tall, limed': [ { as: 'china', kit: whiteHouse( true ) } ], forest: [ { as: 'ancient', kit: ANCIENT.forest as MassedKit } ],
};
