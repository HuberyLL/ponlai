// The palette of a modern city: its tiles, bricks, cast faces, panes and cloths. The lists of its structures are written
// in these words and in those of ../Finishes.ts and ../Sections.ts.
import type { MasonryBlock as Block, Carved, Colour, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { COMMON } from '../Common.ts';
import type { CoatedTimber } from '../Laying.ts';
import type { Masonry } from '../Masonry.ts';
import { JOINER, plainSkin } from '../Making.ts';
import type { Glazing } from '../Panes.ts';
import type { Cast, Set } from '../Skins.ts';
import './Cast.ts';
import { CAST_GREY, BARE } from '../Finishes.ts';
import { CITY_CONCRETE } from './Concrete.ts';
import { sheeted } from '../Finishes.ts';
import { CITY_TILES } from './Tiles.ts';
import { STONE_GREY, about, spread } from '../Finishes.ts';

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
	floor: setOf( 'floor tile', sized( glazedIn( { ...whites.tile, surface: 'satinGlaze' }, [ 0.42, 0.4, 0.36 ], 0.05 ), [ 0.3, 0.3, 0.009 ], 0.004 ), 0.004, { from: 'middle', loose: [ 0.0004, 0.0003, 0.001 ] } ), redfloor: setOf( 'floor tile', sized( glazedIn( { ...whites.tile, surface: 'satinGlaze' }, [ 0.25, 0.09, 0.055 ], 0.12 ), [ 0.15, 0.15, 0.01 ], 0.003 ), 0.006, { from: 'middle' } ), largefloor: setOf( 'floor tile', sized( glazedIn( { ...whites.tile, surface: 'satinGlaze' }, [ 0.5, 0.48, 0.44 ], 0.03 ), [ 0.6, 0.6, 0.01 ], 0.008 ), 0.002, { from: 'middle', loose: [ 0.0003, 0.0002, 0.0006 ] } ),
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
	clear: { surface: 'windowpane', thick: 0.006, dust: 0.45 }, bare: { surface: 'floatGlass', thick: 0.004, dust: 0.6, bow: 0.001 }, coated: { surface: 'coatedGlass', thick: 0.008, dust: 0.3, bow: 0.002, tilt: 0.003 }, wired: { surface: 'wiredGlass', thick: 0.006 }, rolled: { surface: 'rolledGlass', thick: 0.005 }, safe: { surface: 'windowpane', thick: 0.012, dust: 0.35, bow: 0.0002 },
} as const satisfies Record<string, Glazing>;

// ---- cloth

/** Panel, shutter and cloth. */
export const CLOTHS = { white: sheeted( { surface: 'curtain', skin: plainSkin( about( [ 0.62, 0.6, 0.55 ], 0.03 ) ) }, { fine: 0.02, along: 0.02 } ), sand: sheeted( { surface: 'curtain', skin: plainSkin( about( [ 0.5, 0.42, 0.3 ], 0.05 ) ) }, { fine: 0.02, along: 0.02 } ), blue: sheeted( { surface: 'curtain', skin: plainSkin( about( [ 0.12, 0.17, 0.25 ], 0.06 ) ) }, { fine: 0.02, along: 0.02 } ), red: sheeted( { surface: 'curtain', skin: plainSkin( about( [ 0.3, 0.07, 0.05 ], 0.06 ) ) }, { fine: 0.02, along: 0.02 } ), green: sheeted( { surface: 'curtain', skin: plainSkin( about( [ 0.1, 0.19, 0.12 ], 0.06 ) ) }, { fine: 0.02, along: 0.02 } ) } as const;
