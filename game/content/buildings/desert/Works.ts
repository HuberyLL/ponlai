// Pieces of the desert's buildings, two to five metres each, that show what this age has of its own, and whole
// buildings. Every one is a skeleton under one of the lists.
import type { Bearing, StructureBuild as Build } from '../../../../packages/render/making.ts';
import { type Skeleton, arcade, bones, box, carried, framing, moved, oblongArea, spandrels, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { EUROPE_WORKS } from '../europe/Works.ts';
import { type DesertKit, erected } from './Building.ts';
import { columnCourt, courtHouse, marketStreet, windTower } from './Courts.ts';
import { earthCastle, earthMosque } from './Earth.ts';
import { DESERT_LISTS } from './Lists.ts';
import { columnHall, domedMosque, ribbedTomb, tiledMosque } from './Mosques.ts';
import { arched, domed, field, girdled, opens, portal, tipped } from './Planning.ts';
import { DESERT_MATERIALS } from './Stuffs.ts';
import { orielHouse, towerHouse, townGate } from './Towns.ts';

/** The lists with the materials of every trade: what is not of this age's own ( doors, hinges, glass, boards ) is medieval Europe's. */
export const DESERT_WORKS = { materials: { ...EUROPE_WORKS.materials, ...DESERT_MATERIALS }, ...DESERT_LISTS };
type Lists = typeof DESERT_LISTS;
const piece = ( build: Build, numbers: typeof DESERT_WORKS, seed: number, list: keyof Lists, plan: () => Skeleton, { turn = 0, coarse = 1.8, age = 0.35, damp = 0.03 }: { turn?: number } & Partial<Bearing> = {} ): void => erected( build, { age, damp, coarse }, seed, turn ? moved( plan(), [ 0, 0, 0 ], turn ) : plan(), numbers[ list ] as DesertKit );

/** A piece of wall, its front at z 0, covered with a frame of bands and a field. */
const fieldOn = ( wide: number, high: number, bands: ReadonlyArray<readonly [ of: string, wide: number ]>, of: string ): Skeleton => {

	const w = bands.reduce( ( s, b ) => s + b[ 1 ], 0 ), x = wide / 2;
	return together(
		carried( { on: box( wide + 0.5, 0.5, [ 0, - 0.25 ] ), of: 'wall', thick: 0.249, storeys: [ { high: high + 0.35 } ] } ),
		bones( { panels: [ ...framing( [ - x, x, 0, high ], bands ).map( ( { of: name, area } ) => field( name, [ 0, 0, 0 ], area ) ), field( of, [ 0, 0, 0 ], oblongArea( - x + w, x - w, 0, high - w ) ) ] } ),
	);

};
/** One storey of a house like a tower: two windows, each with its half round of coloured glass, white bands under and over. */
const storey = (): Skeleton => {

	const wide = 4.4, at = [ 1.15, 3.25 ], on = box( wide, 2 );
	return together(
		carried( { on, of: 'upper', thick: 0.45, storeys: [ { high: 3.5, opens: [ [ opens( 'shuttered', at, 0.95, 0.75, 1.15 ), arched( 'fanlight', at, 1.05, 2.1, 0.02, 0.5, 'arc', { ring: 0.14 } ) ] ] } ] } ),
		bones( { panels: [ ...girdled( 'white zigzag', on, 0.05, 0.53 ), ...girdled( 'white band', on, 2.95, 3.43 ) ] } ),
	);

};
/** Two arches of carved plaster on columns as thin as reeds, the wall behind them. */
const reeds = (): Skeleton => {

	const n = 2, each = 1.55, l = n * each, spring = 2.67, high = 5, row = arcade( [ - l / 2, 0, 0 ], [ l / 2, 0, 0 ], { n, spring, head: high, thick: 0.34, between: 0.3, post: 0.085, arch: 'arc', rise: 0.62, ring: 0.16, of: 'lace', ends: [ true, true ] } );
	return together(
		row, carried( { on: box( 6, 0.6, [ 0, - 2.3 ] ), of: 'inner', thick: 0.299, storeys: [ { high: 5.4 } ] } ),
		bones( { panels: [ ...[ 0, 1 ].map( ( k ) => field( 'lace', [ - l / 2, 0, 0.17 ], spandrels( { arch: 'arc', wide: each - 0.3, spring, rise: 0.62 * ( each - 0.3 ) }, ( k + 0.5 ) * each, 0.1, [ k * each + 0.045, ( k + 1 ) * each - 0.045, spring + 0.12, high - 0.62 ] ) ) ), field( 'frieze', [ 0, 0, 0.17 ], oblongArea( - l / 2, l / 2, high - 0.55, high - 0.1 ) ), field( 'dado', [ 0, 0, - 2 ], oblongArea( - 3, 3, 0, 1.4 ) ) ] } ),
		bones( { floors: [ { as: 'floor', of: 'paved', corners: box( 6, 4.4, [ 0, - 0.2 ] ), holes: [], top: 0.02, thick: 0.1, way: [ 1, 0, 0 ] } ] } ),
	);

};
/** The corner of a mosque of mud: ribs that end in cones, a deep blind doorway, beams of palm standing out. */
const mudCorner = (): Skeleton => {

	const wide = 5, high = 4.6;
	return together(
		carried( { on: box( wide, 3, [ 0, - 1.5 ] ), of: 'wall', thick: 0.9, storeys: [ { high, opens: [ [ opens( 'niche', wide / 2, 1.1, 0.02, 2.4 ), opens( 'bare', [ 1.05, wide - 1.05 ], 0.42, 2.6, 0.62 ) ] ] } ] } ),
		...[ - 1.98, - 0.88, 0.88, 1.98 ].map( ( x ) => together( carried( { on: box( 0.55, 0.7, [ x, 0.15 ] ), of: 'rib', thick: 0.27, storeys: [ { high: high + 0.5 } ] } ), bones( { posts: [ tipped( [ x, high + 0.42, 0.15 ], 0.9, 'pinnacle' ) ] } ) ) ),
		bones( { bars: [ 2.35, 3.75 ].flatMap( ( y ) => [ - 1.43, 0, 1.43 ].flatMap( ( x ) => [ - 0.09, 0.09 ].map( ( e ) => ( { as: 'beam' as const, of: 'toron', from: [ x + e, y, - 0.5 ] as const, to: [ x + e, y + 0.02, 0.62 ] as const, wide: 0.11, high: 0.11 } ) ) ) ) } ),
	);

};

const samples = {
	startile: ( build, numbers, seed ) => piece( build, numbers, seed, 'tiled', () => fieldOn( 3.6, 2.7, [ [ 'edging', 0.24 ], [ 'border', 0.62 ], [ 'edging', 0.2 ] ], 'jamb' ) ),
	starbrick: ( build, numbers, seed ) => piece( build, numbers, seed, 'ribbed', () => fieldOn( 3.4, 2.6, [], 'belt' ) ),
	starplaster: ( build, numbers, seed ) => piece( build, numbers, seed, 'lace', reeds ),
	tiledhood: ( build, numbers, seed ) => piece( build, numbers, seed, 'tiled', () => portal( { wide: 5.6, high: 6.4, thick: 0.6, half: 1.6, spring: 3.3, rise: 1.9, deep: 2.3, comb: { cells: 8, tiers: 5 }, bands: [ [ 'edging', 0.2 ], [ 'border', 0.6 ], [ 'edging', 0.16 ] ], dado: 1.1, opens: [ arched( 'door', 1.6, 1.4, 0, 1.7, 0.85 ) ] } ), { coarse: 2.4 } ),
	turnedoriel: ( build, numbers, seed ) => piece( build, numbers, seed, 'coral', () => carried( { on: box( 4.4, 1.6, [ 0, - 0.8 ] ), of: 'wall', thick: 0.6, storeys: [ { high: 4.2, opens: [ [ opens( 'oriel', 2.2, 2.4, 0.75, 2.8 ) ] ] } ], head: { of: 'leaves', thick: 0.26, high: 1.1 } } ) ),
	mudcorner: ( build, numbers, seed ) => piece( build, numbers, seed, 'river', mudCorner, { turn: - 0.35 } ),
	whitebrick: ( build, numbers, seed ) => piece( build, numbers, seed, 'gypsum', storey ),
	leaddome: ( build, numbers, seed ) => piece( build, numbers, seed, 'leaden', () => domed( { at: [ 0, 0 ], foot: 0, radius: 2.6, drum: 1.5, high: 2.3, curve: 'bowl', of: 'cupola', windows: { n: 12, wide: 0.6, high: 0.55, as: 'glazed' }, tip: 1 } ), { coarse: 2.4 } ),
	windvents: ( build, numbers, seed ) => piece( build, numbers, seed, 'straw', () => windTower( { wide: 3.6, deep: 2.6, high: 1.4, vents: 3.4 } ), { turn: - 0.5, coarse: 2.2 } ),
	shopvault: ( build, numbers, seed ) => piece( build, numbers, seed, 'brick', () => marketStreet( { n: 3 } ), { coarse: 3 } ),
	tiledmosque: ( build, numbers, seed ) => piece( build, numbers, seed, 'tiled', () => tiledMosque(), { coarse: 5 } ),
	columnhall: ( build, numbers, seed ) => piece( build, numbers, seed, 'hall', () => columnHall(), { coarse: 4 } ),
	hallbays: ( build, numbers, seed ) => piece( build, numbers, seed, 'hall', () => columnHall( { rows: 3, bays: 3 } ), { coarse: 2.4 } ),
	leadenmosque: ( build, numbers, seed ) => piece( build, numbers, seed, 'leaden', () => domedMosque(), { coarse: 6 } ),
	mudmosque: ( build, numbers, seed ) => piece( build, numbers, seed, 'river', () => earthMosque(), { coarse: 5 } ),
	ribbedtomb: ( build, numbers, seed ) => piece( build, numbers, seed, 'ribbed', () => ribbedTomb(), { coarse: 5 } ),
	windhouse: ( build, numbers, seed ) => piece( build, numbers, seed, 'straw', () => courtHouse(), { coarse: 5 } ),
	orielhouse: ( build, numbers, seed ) => piece( build, numbers, seed, 'coral', () => orielHouse(), { coarse: 5 } ),
	whitetower: ( build, numbers, seed ) => piece( build, numbers, seed, 'gypsum', () => towerHouse(), { coarse: 4 } ),
	earthcastle: ( build, numbers, seed ) => piece( build, numbers, seed, 'red', () => earthCastle(), { coarse: 5 } ),
	reedcourt: ( build, numbers, seed ) => piece( build, numbers, seed, 'lace', () => columnCourt(), { coarse: 6 } ),
	raygate: ( build, numbers, seed ) => piece( build, numbers, seed, 'ochre', () => townGate(), { coarse: 5 } ),
} as const satisfies Record<string, Sample<typeof DESERT_WORKS>>;
export const DESERT_WORK_SAMPLES: Readonly<Record<keyof typeof samples, Sample<typeof DESERT_WORKS>>> = samples;
