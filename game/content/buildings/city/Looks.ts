// The palette of a modern city: metals and paints by their colours, render, plaster, tile, felt, glass, and the
// sections that most of its things are drawn, rolled or folded to. The lists of its structures are written in
// these words, so that a colour or a profile is changed in one place.
import type { MasonryBlock as Block, Carved, Colour, PartMaterial, Point, ThinSheet, BuildingVec as Vec } from '../../../../packages/render/building.ts';
import { COMMON } from '../Common.ts';
import { type Look, type Member, type Strip, channel, oblong, rolled, strip, tube } from '../Drawn.ts';
import { type CoatedTimber } from '../Laying.ts';
import { type Masonry } from '../Masonry.ts';
import { JOINER, TONES, bright, enamelled, plainSkin } from '../Making.ts';
import { type Glazing } from '../Panes.ts';
import { type Cast, type Set, type Spread } from '../Skins.ts';
import { type Wear } from '../Wear.ts';
import { CITY_BOARDS } from './Boards.ts';
import './Cast.ts';
import { BARE, CITY_CONCRETE } from './Concrete.ts';
import { CITY_GLASS, plastic, rendered, sheeted } from './Glass.ts';
import { CITY_GROUNDS } from './Grounds.ts';
import { CITY_METALS } from './Metals.ts';
import { CITY_PLASTICS } from './Plastics.ts';
import { CITY_TILES } from './Tiles.ts';
import { CITY_UNITS } from './Units.ts';

/** Every surface a building of the city may have. ( cast glass and glass blocks have names of their own beside pressed concrete and window glass ) */
export const CITY_SURFACES: Readonly<Record<string, PartMaterial>> = { ...COMMON.materials, ...CITY_UNITS.materials, ...CITY_BOARDS.materials, ...CITY_PLASTICS.materials, ...CITY_METALS.materials, ...CITY_GLASS.materials, ...CITY_TILES.materials, ...CITY_GROUNDS.materials, ...CITY_CONCRETE.materials, rolledGlass: CITY_GLASS.materials.pressed, blockGlass: CITY_TILES.materials.glass };

const about = ( c: Colour, k = 0.05 ): Colour[] => [ c, c.map( ( v ) => v * ( 1 - k ) ) as unknown as Colour, c.map( ( v ) => v * ( 1 + k ) ) as unknown as Colour ];
/** Paint on steel or on a folded sheet: whole, or `gone` with the rust under it. */
export const paint = ( c: Colour, gone = 0, rough = 0.42 ): Look => enamelled( about( c ), { gone, rough, flake: 0.02, length: 0.2, rubbed: 0.5 } );
export const COLOURS = {
	white: [ 0.72, 0.72, 0.69 ], cream: [ 0.66, 0.6, 0.47 ], grey: [ 0.3, 0.31, 0.31 ], dark: [ 0.045, 0.048, 0.052 ], black: [ 0.016, 0.016, 0.017 ], green: [ 0.05, 0.17, 0.1 ], blue: [ 0.05, 0.13, 0.3 ], red: [ 0.4, 0.045, 0.03 ], yellow: [ 0.62, 0.38, 0.03 ], brown: [ 0.1, 0.06, 0.04 ],
	teal: [ 0.08, 0.24, 0.24 ], sand: [ 0.5, 0.42, 0.31 ], pink: [ 0.55, 0.3, 0.26 ], ochre: [ 0.5, 0.32, 0.12 ], sky: [ 0.3, 0.45, 0.54 ], mint: [ 0.33, 0.5, 0.42 ], beige: [ 0.55, 0.49, 0.39 ], orange: [ 0.6, 0.2, 0.04 ],
} as const satisfies Record<string, Colour>;
export const ALLOY = bright( TONES.aluminium, { gone: 0, rough: 0.36 } ), OLD_ALLOY = bright( [ [ 0.5, 0.505, 0.505 ], [ 0.46, 0.465, 0.465 ], [ 0.54, 0.545, 0.545 ] ], { gone: 0, rough: 0.5 } ), BRONZED = bright( [ [ 0.075, 0.058, 0.044 ], [ 0.066, 0.051, 0.039 ], [ 0.086, 0.066, 0.05 ] ], { gone: 0, rough: 0.36 } ), INOX = bright( [ [ 0.56, 0.545, 0.52 ], [ 0.53, 0.515, 0.49 ], [ 0.59, 0.575, 0.55 ] ], { gone: 0, rough: 0.26 } );
/** Steel out of a bath of zinc: grey, dull, a little spotted. */
export const ZINC: Look = { ...bright( [ [ 0.36, 0.372, 0.38 ], [ 0.31, 0.322, 0.33 ], [ 0.41, 0.422, 0.43 ] ], { gone: 0, rough: 0.5 } ), surface: 'zinc' };
export const PVC = plastic( about( [ 0.74, 0.74, 0.72 ], 0.02 ), 0.3 ), RUBBER = plastic( about( [ 0.018, 0.018, 0.019 ] ), 0.62 );
/** Concrete out of a steel form, as a beam, a slab's edge or a stair has it: hardly a mark, darker where it stayed wet. */
export const CAST_GREY: Look = { surface: 'concrete', skin: { beds: about( [ 0.33, 0.322, 0.3 ], 0.12 ), band: 40, differ: 0.08, drift: [ 0.4, 0.16 ], mottle: [ [ 0.09, 0.1 ], [ 0.02, 0.06 ], [ 0.004, 0.05 ] ], grime: { colour: [ 0.12, 0.112, 0.096 ], most: 0.5, from: 0.15 }, edge: 0.05, top: 0, coats: [ { colour: [ [ 0.2, 0.193, 0.178 ], [ 0.15, 0.145, 0.133 ] ], share: 0.35, cover: 0.4, length: 0.12, roughness: 0.93 }, { colour: [ [ 0.46, 0.45, 0.425 ], [ 0.52, 0.51, 0.485 ] ], share: 0.25, cover: 0.35, length: 0.09, roughness: 0.94 } ], roughness: [ 0.88, 0.3 ] } };
/** The same stuff in another colour. */
export const dyed = ( look: Look, c: Colour ): Look => ( { ...look, skin: { ...look.skin, beds: about( c, 0.1 ), coats: look.skin.coats.map( ( o, k ) => ( { ...o, colour: [ c.map( ( v ) => v * ( k ? 1.35 : 0.6 ) ), c.map( ( v ) => v * ( k ? 1.5 : 0.45 ) ) ] as unknown as readonly [ Colour, Colour ] } ) ) } } );
export const CAST_WHITE = dyed( CAST_GREY, [ 0.6, 0.585, 0.545 ] ), CAST_DARK = dyed( CAST_GREY, [ 0.2, 0.195, 0.185 ] ), STONE_GREY = dyed( CAST_GREY, [ 0.42, 0.405, 0.375 ] ), REDDISH = dyed( CAST_GREY, [ 0.33, 0.12, 0.075 ] );

// ---- what covers a face from edge to edge

const LEVEL = { waves: [ { long: 0.7, wide: 0.6, high: 0.0012 }, { long: 0.12, wide: 0.12, high: 0.0003 } ] };
export const spread = ( name: string, look: ThinSheet, thick: number, more: Partial<Spread> = {} ): Spread => ( { as: 'spread', name, look: { ...look, ...LEVEL }, thick, cell: 0.012, ...more } );
/** Render of a colour. */
export const renderOf = ( c: Colour ): Spread => spread( 'render', rendered( about( c, 0.03 ) ), 0.015, { wear: { rain: 0.35 }, drips: 0.6, foot: 0.35 } );
/** Render, or masonry paint on concrete: with the years the rain draws dirt down it. */
export const RENDERS = ( ( of: Record<string, Colour> ) => Object.fromEntries( Object.entries( of ).map( ( [ k, c ] ) => [ k, renderOf( c ) ] ) ) as Record<keyof typeof COLOURS, Spread> )( COLOURS );
const washedOver = ( s: Spread, wear: Wear, drips: number, foot: number ): Spread => ( { ...s, wear, drips, foot } );
/** the same wall kept clean, and left alone for thirty years */
export const kept = ( s: Spread ): Spread => washedOver( s, { rain: 0.08 }, 0.15, 0.06 ), neglected = ( s: Spread ): Spread => washedOver( s, { rain: 0.8 }, 1, 0.7 );
/** Plaster in a room, with paint on it. */
export const PLASTER = spread( 'plaster', rendered( about( [ 0.62, 0.6, 0.55 ], 0.02 ) ), 0.012, { cell: 0.03 } ), GREY_FACE = spread( 'concrete face', sheeted( CAST_GREY ), 0.008, { wear: { rain: 0.4 }, drips: 0.8, foot: 0.4 } ), PALE_FACE = spread( 'concrete face', sheeted( STONE_GREY ), 0.008, { wear: { rain: 0.4 }, drips: 0.8, foot: 0.4 } ), WHITE_FACE = spread( 'concrete face', sheeted( CAST_WHITE ), 0.008, { wear: { rain: 0.25 }, drips: 0.6, foot: 0.3 } ), SCREED = spread( 'screed', sheeted( dyed( CAST_GREY, [ 0.36, 0.35, 0.325 ] ) ), 0.02, { cell: 0.02, wear: { worn: 0.4, dust: 0.3 } } );
/** A sheet of metal folded back at its edges, and one of board painted all over. */
export const plateSkin = ( look: Look, name = 'plate', more: Partial<Spread> = {} ): Spread => spread( name, sheeted( look ), 0.003, { cell: 0.03, ...more } );

// ---- what is set in pieces

const { strips, whites, brickwork } = CITY_TILES, glazedIn = ( n: Block, c: Colour, k = 0.12 ): Block => ( { ...n, layers: n.layers?.map( ( l ) => ( { ...l, skin: { ...l.skin, beds: [ ...about( c, k ), c.map( ( v ) => v * ( 1 - 1.6 * k ) ) as unknown as Colour ] } } ) ) } );
const setOf = ( name: string, block: Block, joint: number, more: Partial<Set> = {} ): Set => ( { as: 'set', name, block, thick: block.size[ 2 ] + 0.006, back: 0.0015, joint: [ joint, joint ], ...more } );
const sized = ( n: Block, size: Vec, fine = n.fine as number ): Block => ( { ...n, size, fine } );
export const TILED = {
	/** small upright-laid strips, the skin of a million flats */
	brown: setOf( 'strip tile', strips.tile, 0.005, { shift: 0.5 } ), buff: setOf( 'strip tile', glazedIn( strips.tile, [ 0.5, 0.4, 0.27 ] ), 0.005, { shift: 0.5 } ), white: setOf( 'strip tile', glazedIn( strips.tile, [ 0.62, 0.61, 0.57 ], 0.05 ), 0.005, { shift: 0 } ), pinkish: setOf( 'strip tile', glazedIn( strips.tile, [ 0.5, 0.33, 0.27 ], 0.07 ), 0.005 ), green: setOf( 'strip tile', glazedIn( strips.tile, [ 0.06, 0.19, 0.13 ], 0.2 ), 0.005 ), grey: setOf( 'strip tile', glazedIn( strips.tile, [ 0.24, 0.245, 0.25 ], 0.12 ), 0.005, { shift: 0.5 } ),
	/** 227 × 60, the size of a brick's side */
	long: setOf( 'long tile', sized( strips.tile, [ 0.227, 0.06, 0.011 ], 0.0022 ), 0.008, { shift: 0.5 } ), slate: setOf( 'long tile', sized( glazedIn( strips.tile, [ 0.13, 0.115, 0.1 ], 0.25 ), [ 0.227, 0.06, 0.011 ], 0.0022 ), 0.008, { shift: 0.5 } ),
	square: setOf( 'white tile', whites.tile, 0.0028, { variants: 6 } ), wide: setOf( 'wall tile', sized( whites.tile, [ 0.3, 0.6, 0.009 ], 0.004 ), 0.003, { variants: 6 } ), subway: setOf( 'wall tile', sized( whites.tile, [ 0.15, 0.075, 0.008 ], 0.0018 ), 0.003, { shift: 0.5 } ),
	floor: setOf( 'floor tile', sized( glazedIn( { ...whites.tile, surface: 'satin' }, [ 0.42, 0.4, 0.36 ], 0.05 ), [ 0.3, 0.3, 0.009 ], 0.004 ), 0.004, { from: 'middle', loose: [ 0.0004, 0.0003, 0.001 ] } ), redfloor: setOf( 'floor tile', sized( glazedIn( { ...whites.tile, surface: 'satin' }, [ 0.25, 0.09, 0.055 ], 0.12 ), [ 0.15, 0.15, 0.01 ], 0.003 ), 0.006, { from: 'middle' } ), largefloor: setOf( 'floor tile', sized( glazedIn( { ...whites.tile, surface: 'satin' }, [ 0.5, 0.48, 0.44 ], 0.03 ), [ 0.6, 0.6, 0.01 ], 0.008 ), 0.002, { from: 'middle', loose: [ 0.0003, 0.0002, 0.0006 ] } ),
} as const satisfies Record<string, Set>;
/** What tiles are pressed into, and the mortar that shows between them. */
export const TILE_BED = spread( 'tile bed', sheeted( { surface: 'cement', skin: whites.bed.skin } ), 0.004, { cell: 0.04, wear: { rain: 0.3 } } );
const cast = ( name: string, rule: string, size: readonly [ number, number ], joint: number, thick: number, more: Partial<Cast> = {} ): Cast => ( { as: 'cast', name, rule, size, joint: [ joint, joint ], thick, ...more } );
export const CASTS = {
	/** panels of a form with the holes of their ties; the same without; boards that lay, and that stood */
	fair: cast( 'formed panel', 'fairface', [ 1.8, 0.9 ], 0, 0.02, { from: 'side', variants: 6, more: { ties: [ 3, 2 ], fine: 0.0026 } } ), smooth: cast( 'formed panel', 'fairface', [ 1.2, 2.4 ], 0, 0.02, { variants: 5, more: { fine: 0.003 } } ), boards: cast( 'boarded face', 'boarded', [ 2.4, 1.2 ], 0, 0.02, { variants: 6, more: { boards: 0.12, fine: 0.0022 } } ), upright: cast( 'boarded face', 'boarded', [ 1.2, 2.4 ], 0, 0.02, { variants: 6, more: { boards: 0.12, upright: true, fine: 0.0022 } } ),
	/** pebbles washed bare */
	pebbles: cast( 'washed panel', 'washed', [ 2.8, 2.7 ], 0.018, 0.12, { fits: true, variants: 5, more: { fine: 0.0024 } } ),
	/** the tiles of a hung ceiling with their rails */
	ceiling: cast( 'ceiling tile', 'ceiling', [ 0.6, 0.6 ], 0, 0.02, { from: 'middle', variants: 5, more: { fine: 0.0026 } } ),
	/** a road's wearing course */
	asphalt: cast( 'asphalt', 'asphalt', [ 1.8, 1.8 ], 0, 0.04, { from: 'side', variants: 5, more: { fine: 0.0022 } } ),
	/** stone sawn thin and hung: rough and pale, polished and dark */
	granite: cast( 'stone slab', 'granite', [ 0.9, 0.6 ], 0.008, 0.03, { fits: true, variants: 7, more: { flamed: true, fine: 0.0022 } } ), dark: cast( 'stone slab', 'granite', [ 0.9, 0.6 ], 0.004, 0.03, { fits: true, variants: 7, more: { stone: CITY_CONCRETE.granite.dark, fine: 0.0022 } } ), marble: cast( 'marble slab', 'marble', [ 0.9, 0.6 ], 0.003, 0.02, { fits: true, variants: 7, more: { fine: 0.0024 } } ), terrazzo: cast( 'terrazzo', 'terrazzo', [ 1, 1 ], 0.003, 0.02, { fits: true, more: { fine: 0.002 } } ),
} as const satisfies Record<string, Cast>;

// ---- brick and block

const MORTAR: Block = { ...COMMON.mortar, surface: 'cement', size: [ 1, 0.3, 0.03 ], skin: whites.bed.skin }, fired = ( size: Vec, beds?: readonly Colour[] ): Block => ( { ...brickwork.plain, marks: [], size, fine: 0.0016, ...beds && { skin: { ...brickwork.plain.skin, beds: [ ...beds ] } } } );
const LINTEL: CoatedTimber = { ...JOINER, size: [ 1, 0.15, 0.2 ], coat: { ...BARE, ...CAST_GREY, face: {}, edge: 0.003, wears: 0.05, fine: 0.01 } as Omit<Carved, 'form'> };
const bricked = ( name: string, block: Block, more: Partial<Masonry[ 'bands' ][ 0 ]> = {}, ring: Vec = [ 0.215, 0.065, 0.1025 ] ): Masonry => ( { bands: [ { name, block, bed: MORTAR, joint: 0.01, back: 0.0035, loose: [ 0.0012, 0.0009, 0.004 ], variants: 14, older: 0.2, ...more } ], lintel: LINTEL, voussoir: { ...block, size: ring }, sill: { block: { ...fired( [ 1, 0.07, 0.3 ] ), surface: 'concrete', skin: STONE_GREY.skin } as Block, high: 0.07, out: 0.04 } } );
export const BRICKED = {
	red: bricked( 'brick', fired( [ 0.215, 0.065, 0.1025 ] ) ), brown: bricked( 'brick', fired( [ 0.215, 0.065, 0.1025 ], [ [ 0.16, 0.075, 0.05 ], [ 0.13, 0.062, 0.045 ], [ 0.19, 0.092, 0.06 ], [ 0.1, 0.055, 0.043 ] ] ) ), pale: bricked( 'brick', fired( [ 0.215, 0.065, 0.1025 ], [ [ 0.47, 0.38, 0.26 ], [ 0.41, 0.32, 0.215 ], [ 0.52, 0.43, 0.31 ], [ 0.36, 0.28, 0.19 ] ] ) ), white: bricked( 'brick', fired( [ 0.215, 0.065, 0.1025 ], [ [ 0.62, 0.6, 0.55 ], [ 0.58, 0.56, 0.51 ], [ 0.66, 0.64, 0.59 ] ] ) ),
	/** the sizes of the United States and of China */
	american: bricked( 'brick', fired( [ 0.194, 0.057, 0.092 ], [ [ 0.27, 0.095, 0.06 ], [ 0.22, 0.078, 0.052 ], [ 0.31, 0.12, 0.075 ], [ 0.17, 0.065, 0.047 ] ] ), {}, [ 0.194, 0.057, 0.092 ] ), chinese: bricked( 'brick', fired( [ 0.24, 0.053, 0.115 ] ), {}, [ 0.24, 0.053, 0.115 ] ),
	blocks: bricked( 'block', { ...fired( [ 0.39, 0.19, 0.19 ] ), surface: 'concrete', skin: CITY_CONCRETE.hollow.skin, face: CITY_CONCRETE.hollow.face, fine: 0.005, chips: { per: 2, deep: [ 0.001, 0.006 ], long: [ 3, 8 ], corners: 0.05, corner: [ 0.002, 0.01 ], broken: 0 } } as Block, { across: undefined, variants: 10, joint: 0.01 } ),
} as const satisfies Record<string, Masonry>;

// ---- glass

export const PANES = {
	clear: { surface: 'clear', thick: 0.006, dust: 0.45 }, bare: { surface: 'bare', thick: 0.004, dust: 0.6, bow: 0.001 }, coated: { surface: 'coated', thick: 0.008, dust: 0.3, bow: 0.002, tilt: 0.003 }, wired: { surface: 'wired', thick: 0.006 }, rolled: { surface: 'rolledGlass', thick: 0.005 }, safe: { surface: 'clear', thick: 0.012, dust: 0.35, bow: 0.0002 },
} as const satisfies Record<string, Glazing>;

// ---- sections

const lined = ( look: Look, wear?: Wear, round = 0.001 ) => ( ...lines: ReadonlyArray<readonly Point[]> ): Strip[] => lines.map( ( line ) => strip( look, line, wear, round ) );
/** A frame's bar: `deep` from the front backwards from `at`, `wide` in from the edge; with a rubber beside the pane. */
export const frameBar = ( look: Look, wide: number, deep: number, at = 0, glass = 0.022, wear: Wear = { dust: 0.4 } ): Member => [ ...lined( look, wear )( oblong( at - deep, at, 0, wide ) ), ...lined( RUBBER )( oblong( - glass - 0.012, - glass + 0.006, wide - 0.001, wide + 0.004 ) ) ];
/** The same between two panes, its middle on the line. */
export const lineBar = ( look: Look, wide: number, deep: number, at = 0, glass = 0.022, wear: Wear = { dust: 0.4 } ): Member => [ ...lined( look, wear )( oblong( at - deep, at, - wide / 2, wide / 2 ) ), ...lined( RUBBER )( oblong( - glass - 0.012, - glass + 0.006, - wide / 2 - 0.004, wide / 2 + 0.004 ) ) ];
export const flatBar = ( look: Look, a0: number, a1: number, b0: number, b1: number, wear?: Wear, round = 0.001 ): Member => lined( look, wear, round )( oblong( a0, a1, b0, b1 ) );
export const pipe = ( look: Look, r: number, a = 0, b = 0, wear?: Wear ): Member => [ { ...strip( look, tube( r, a, b, r > 0.03 ? 20 : r > 0.008 ? 14 : 8 ), wear, 0 ) } ];
/** Rolled steel by its height and breadth, its middle at 0. */
export const beam = ( look: Look, h: number, b: number, web = 0.007, flange = 0.011, wear: Wear = { dust: 0.3 } ): Member => lined( look, wear, 0.0015 )( rolled( h, b, web, flange ) );
export const trough = ( look: Look, h: number, b: number, thick = 0.006, wear?: Wear ): Member => lined( look, wear, 0.0015 )( channel( h, b, thick, thick * 1.3 ) );
/** A coping or a drip of folded sheet over a wall's head: `wide` of the wall, its outer face at 0, `down` in front, its fall inward. */
export const folded = ( look: Look, wide: number, down: number, over = 0.03, wear: Wear = { dust: 0.5, rain: 0.2 } ): Member => lined( look, wear, 0.001 )( [ [ over, - down ], [ over, 0.012 ], [ - wide - over, - 0.004 ], [ - wide - over, - down ], [ - wide - over + 0.002, - down ], [ - wide - over + 0.002, - 0.006 ], [ over - 0.002, 0.01 ], [ over - 0.002, - down ] ] );
/** A length of concrete or stone laid on a wall's head, with a groove for the drip under each edge. */
export const coping = ( look: Look, wide: number, high = 0.06, over = 0.05, wear: Wear = { dust: 0.6, rain: 0.5 } ): Member => lined( look, wear, 0.004 )( [ [ over, 0 ], [ over, high ], [ - wide / 2, high * 1.25 ], [ - wide - over, high ], [ - wide - over, 0 ], [ - wide - over + 0.014, 0 ], [ - wide - over + 0.018, 0.008 ], [ - wide - over + 0.026, 0.008 ], [ - wide - over + 0.03, 0 ], [ over - 0.03, 0 ], [ over - 0.026, 0.008 ], [ over - 0.018, 0.008 ], [ over - 0.014, 0 ] ] );
/** Wood for a frame, a rail or a tread: planed, painted if a colour is said. */
export const planed = ( size: Vec, c?: Colour, gone = 0.02 ): CoatedTimber => ( { ...JOINER, size, fine: [ 0.02, 0.004 ], ...c && { coat: { ...BARE, ...enamelled( about( c ), { gone, rough: 0.5 } ), face: {}, edge: 0.0025, wears: 0.05, fine: 0.006 } as Omit<Carved, 'form'> } } );
/** Panel, shutter and cloth. */
export const CLOTHS = { white: sheeted( { surface: 'cloth', skin: plainSkin( about( [ 0.62, 0.6, 0.55 ], 0.03 ) ) }, { fine: 0.02, along: 0.02 } ), sand: sheeted( { surface: 'cloth', skin: plainSkin( about( [ 0.5, 0.42, 0.3 ], 0.05 ) ) }, { fine: 0.02, along: 0.02 } ), blue: sheeted( { surface: 'cloth', skin: plainSkin( about( [ 0.12, 0.17, 0.25 ], 0.06 ) ) }, { fine: 0.02, along: 0.02 } ), red: sheeted( { surface: 'cloth', skin: plainSkin( about( [ 0.3, 0.07, 0.05 ], 0.06 ) ) }, { fine: 0.02, along: 0.02 } ), green: sheeted( { surface: 'cloth', skin: plainSkin( about( [ 0.1, 0.19, 0.12 ], 0.06 ) ) }, { fine: 0.02, along: 0.02 } ) } as const;
