// Pieces of the villages, the stockades and the crowded streets of medieval Europe, new, worn and in ruins, and some
// of them whole: each a skeleton under one of the lists, some with what time has done to them. One whose name ends
// in `turned` is the same way of laying at another length, in another direction, under another seed.
import type { Bearing, StructureBuild as Build, MadeVec as Vec } from '../../../../packages/render/making.ts';
import { type Corner, type Decay, type Opens, type Skeleton, box, carried, skeletonsTogether as together } from '../../../../packages/render/building.ts';
import type { Sample } from '../Laying.ts';
import { setDown } from '../SetDown.ts';
import { type CarriedKit, housed } from '../Carried.ts';
import { curtain, stronghold } from './Castles.ts';
import { drawbridge, hoarding, stockade, watchtower } from './Defences.ts';
import { arched, opens, pitched } from './Houses.ts';
import type { EUROPE_LISTS } from './Lists.ts';
import { CROOKED, type TownHouse, overway, townhouse } from './Towns.ts';
import { barrack, cottage, fence, free, jetty, longhouse, shed, store } from './Village.ts';
import { MENDED } from './Masonries.ts';
import type { EUROPE_WORKS } from './Works.ts';

type Lists = typeof EUROPE_LISTS;
const RAD = Math.PI / 180;
interface Set { turn?: number; by?: Readonly<Vec>; decay?: Decay }
const piece = ( build: Build, numbers: typeof EUROPE_WORKS, seed: number, list: keyof Lists, plan: Skeleton, { turn = 0, by = [ 0, 0, 0 ], decay, coarse = 2.6, age = 0.5, damp = 0.15 }: Set & Partial<Bearing> = {} ): void => housed( build, turn || by.some( Boolean ) ? setDown( { age, damp, coarse }, by, turn ) : { age, damp, coarse }, seed, plan, numbers[ list ] as CarriedKit, decay && { ...MENDED, decay } );

/** The end of a house of one room, its door or a window in the long side, as much of its roof as goes with that. */
const end = ( wide: number, deep: number, high: number, front: readonly Opens[], more: { pitch?: number; eave?: number; cover?: number; thick?: number; over?: number } = {} ): Skeleton => carried( { on: box( wide, deep ), of: 'wall', thick: more.thick ?? 0.2, storeys: [ { high, opens: [ front ] } ], roof: pitched( { as: 'gables', over: more.over ?? 0.35 }, more.pitch ?? 50, more.eave ?? 0.45, { cover: more.cover ?? 0.42, purlins: [] } ), gable: { of: 'gable' } } );
/** A stretch of wall that stands by itself, looked at from outside. */
const before = ( long: number, high: number, thick: number ): Skeleton => curtain( [ - long / 2, 0 ], [ long / 2, 0 ], high, thick );
/** Houses side by side in a street that bends: each with its own list, its own lean and its own age. */
const STREET: ReadonlyArray<readonly [ of: TownHouse, list: keyof Lists, decay: Decay ]> = [ [ CROOKED.narrow, 'german', { crooked: 0.7, worn: 0.3 } ], [ CROOKED.shop, 'close', { crooked: 0.9, worn: 0.2 } ], [ CROOKED.propped, 'thatch', { crooked: 1, worn: 0.6, mended: 0.7, lean: [ 0.03, 0.015 ] } ], [ CROOKED.inn, 'weald', { crooked: 0.6, worn: 0.2 } ], [ CROOKED.corner, 'french', { crooked: 0.7, worn: 0.3 } ] ];
/** `take`: which of them, from the left. */
export function street( build: Build, numbers: typeof EUROPE_WORKS, seed: number, coarse: number, take: readonly number[] = [ 0, 1, 2, 3, 4 ] ): void {

	const wides = take.map( ( k ) => STREET[ k ][ 0 ].wide! + ( k === 2 ? 1.1 : 0.06 ) ), all = wides.reduce( ( a, b ) => a + b, 0 );
	let x = - all / 2;
	take.forEach( ( k, i ) => { const [ of, list, decay ] = STREET[ k ], w = of.wide!, mid = x + w / 2, bend = 0.035 * mid * mid; piece( build, numbers, seed + 10 * k, list, townhouse( of ), { coarse, decay, by: [ mid, 0, bend * 0.6 - of.deep! / 2 ], turn: - 0.03 * mid } ); x += wides[ i ]; } );

}

export const EUROPE_FOLK_SAMPLES: Readonly<Record<string, Sample<typeof EUROPE_WORKS>>> = {
	// ---- the poor village
	logcorner: ( build, numbers, seed ) => piece( build, numbers, seed, 'logs', end( 3.4, 2.8, 1.7, [ opens( 'bars', 1.5, 0.55, 0.75, 0.5 ) ] ), { damp: 0.4 } ),
	logcornerturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'alpine', end( 4.4, 2.6, 2.1, [ opens( 'housedoor', 1.6, 0.95, 0, 1.75 ) ], { pitch: 38, eave: 0.55, cover: 0.3 } ), { turn: 26 * RAD } ),
	daubedwall: ( build, numbers, seed ) => piece( build, numbers, seed, 'hovel', end( 3.6, 2.6, 1.6, [ opens( 'bars', 2.5, 0.5, 0.75, 0.45 ) ] ), { decay: { crooked: 0.6, worn: 0.75 } } ),
	wattlefence: ( build, numbers, seed ) => piece( build, numbers, seed, 'hovel', free( [ [ - 2.4, 0.4 ], [ 0.6, 0 ], [ 2.4, - 1.1 ] ], 1.15, 0.08, 'hurdle' ), { coarse: 2 } ),
	splitfence: ( build, numbers, seed ) => piece( build, numbers, seed, 'hovel', together( fence( [ [ - 2.8, 0.7 ], [ - 0.2, 0.5 ] ], 1.05 ), fence( [ [ 0, 0.3 ], [ 2.8, - 0.6 ] ], 1.15, 'poles' ) ), { coarse: 2 } ),
	cartshed: ( build, numbers, seed ) => piece( build, numbers, seed, 'hovel', shed( { long: 3.2, deep: 2.2 } ), { decay: { crooked: 0.8 }, coarse: 3 } ),
	// ---- the north
	turfroof: ( build, numbers, seed ) => piece( build, numbers, seed, 'north', carried( { on: box( 2.6, 3.4 ), of: 'wall', thick: 0.24, storeys: [ { high: 1.5, opens: [ undefined, [ opens( 'housedoor', 1.7, 1, 0, 1.75 ) ] ] } ], roof: pitched( { as: 'gables', over: 0.4 }, 45, 0.35, { cover: 0.16, purlins: [] } ), gable: { of: 'gable' } } ), { age: 0.66, damp: 0.5, coarse: 2.4 } ),
	landingstage: ( build, numbers, seed ) => piece( build, numbers, seed, 'camp', jetty( { long: 4.4, wide: 1.9, high: 1.2, deep: 0.5, head: [ 1.6, 2.6 ] } ), { age: 0.66, damp: 0.6, coarse: 2.2 } ),
	// ---- what is held
	stockadegate: ( build, numbers, seed ) => piece( build, numbers, seed, 'camp', stockade( [ [ - 3.4, 0 ], [ 3, 0 ] ], { gates: [ { side: 0, at: 3.6, wide: 2.4, high: 2.35 } ] } ), { decay: { crooked: 0.3 }, coarse: 2.8 } ),
	stockadegateturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'camp', stockade( [ [ - 2.6, 0 ], [ 1.6, 0 ], [ 3.6, - 2.2 ] ], { high: 2.8, walk: 1.45 } ), { turn: 160 * RAD, coarse: 2.8 } ),
	hungboards: ( build, numbers, seed ) => { piece( build, numbers, seed, 'castle', before( 3.6, 2.6, 0.9 ) ); piece( build, numbers, seed + 1, 'camp', hoarding( [ - 1.7, 0 ], [ 1.7, 0 ], 2.7, 0.9 ) ); },
	// (when it is drawn up its beams stand upright in the two slots)
	chainbridge: ( build, numbers, seed ) => { piece( build, numbers, seed, 'castle', carried( { on: box( 5.2, 1 ), of: [ 'wall', 'wall', null, 'wall' ], thick: 1, storeys: [ { high: 8, opens: [ [ arched( 'gate', 2.6, 2.4, 0, 2.2, 'pointed', 1.3, { ring: 0.42 } ), opens( 'bare', [ 1.42, 3.78 ], 0.34, 4.2, 3.3 ) ] ] } ] } ), { coarse: 3 } ); piece( build, numbers, seed + 1, 'camp', drawbridge( { wide: 2.6, long: 3.6, up: 4.4, sill: [ 0, 0.52 ], back: 1.6 } ), { coarse: 2 } ); },
	brokenwall: ( build, numbers, seed ) => piece( build, numbers, seed, 'castle', before( 6.5, 5, 1.4 ), { age: 0.95, damp: 0.5, coarse: 3, decay: { fallen: 0.9, worn: 0.8 } } ),
	brokenwallturned: ( build, numbers, seed ) => piece( build, numbers, seed + 3, 'cotswold', carried( { on: box( 4.4, 3.6 ), of: [ 'wall', 'wall', null, null ], thick: 0.7, storeys: [ { high: 4.6, opens: [ [ arched( 'lancet', 1.4, 0.7, 1.2, 1.3, 'pointed', 0.6, { ring: 0.26, sunk: 0.2 } ), arched( 'bare', 3.1, 1, 0, 1.9, 'pointed', 0.8, { ring: 0.3 } ) ], [ arched( 'lancet', 1.8, 0.7, 1.2, 1.3, 'pointed', 0.6, { ring: 0.26, sunk: 0.2 } ) ] ] } ] } ), { age: 0.95, damp: 0.5, coarse: 3, turn: - 18 * RAD, decay: { fallen: 0.85, worn: 1 } } ),
	// ---- the crowded town, and what time does to it
	shopsign: ( build, numbers, seed ) => piece( build, numbers, seed, 'german', townhouse( { wide: 2.6, deep: 1.7, storeys: [ 2.5, 2.1 ], out: [ 0.5 ], lights: 1, door: 0.66, sign: 'jug', lantern: true, flue: 0, held: 'struts', pitch: 52 } ), { turn: 0.25, coarse: 2.8 } ),
	boardedwindows: ( build, numbers, seed ) => piece( build, numbers, seed + 4, 'close', carried( { on: box( 4, 0.24 ), of: [ 'wall', null, null, null ], thick: 0.22, storeys: [ { high: 2.5, opens: [ [ opens( 'casement', [ 0.95, 3.1 ], 1, 0.9, 1 ) ] ] }, { high: 2.2, floor: 0.26, out: [ 0.35, 0, 0, 0 ], opens: [ [ opens( 'casement', [ 1, 3 ], 1, 0.85, 0.9 ) ] ] } ] } ), { decay: { crooked: 0.6, worn: 0.95, mended: 0.9 } } ),
	fallenroof: ( build, numbers, seed ) => piece( build, numbers, seed + 2, 'weald', end( 4.4, 3.2, 1.9, [ opens( 'housedoor', 1.1, 0.95, 0, 1.75 ), opens( 'casement', 3, 0.9, 0.8, 0.8 ) ], { cover: 0.1, eave: 0.3, over: 0.2 } ), { coarse: 3, decay: { crooked: 0.7, worn: 0.7, fallen: 0.5 } } ),
	// ---- whole, as coarse as one sees them from across the way
	poorhouse: ( build, numbers, seed ) => { piece( build, numbers, seed, 'logs', cottage( { long: 6.4, deep: 4.2 } ), { coarse: 5, damp: 0.35, decay: { crooked: 0.7, worn: 0.25 } } ); piece( build, numbers, seed + 1, 'hovel', together( free( [ [ - 5.6, 3.6 ], [ - 2.4, 4.2 ], [ - 0.6, 4 ] ] as Corner[], 1.1, 0.08, 'hurdle' ), fence( [ [ 1.4, 4 ], [ 5.4, 3.4 ] ], 1.05 ) ), { coarse: 4 } ); },
	poorhouseturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'hovel', cottage( { long: 5.6, deep: 4, half: true, lean: 1.9, door: 0.6 } ), { coarse: 5, turn: 20 * RAD, damp: 0.3, decay: { crooked: 0.9, worn: 0.55 } } ),
	loghay: ( build, numbers, seed ) => { piece( build, numbers, seed, 'alpine', store(), { coarse: 5, by: [ - 3, 0, 0 ], turn: 0.2 } ); piece( build, numbers, seed + 1, 'hovel', barrack( { side: 3.2, high: 3.6 } ), { coarse: 5, by: [ 2.8, 0, - 0.6 ] } ); },
	northhallturned: ( build, numbers, seed ) => piece( build, numbers, seed, 'skerry', longhouse( { long: 11, wide: 4.4, high: 1.25, thick: 0.75, eave: 0.5, swells: 0.16, doors: [ 0.3 ], porch: 1.05, props: false } ), { coarse: 7, age: 0.66, damp: 0.6, decay: { crooked: 0.3 }, turn: - 28 * RAD } ),
	northhall: ( build, numbers, seed ) => piece( build, numbers, seed, 'north', longhouse( { long: 14, wide: 4.4 } ), { coarse: 7, age: 0.66, damp: 0.45, decay: { crooked: 0.4 } } ),
	lookout: ( build, numbers, seed ) => { piece( build, numbers, seed, 'camp', watchtower( { high: 6 } ), { coarse: 5, age: 0.66, by: [ 0, 0, - 2.9 ], decay: { crooked: 0.3 } } ); piece( build, numbers, seed + 1, 'camp', stockade( [ [ - 7, 0 ], [ 6.5, 0 ] ], { gates: [ { side: 0, at: 4, wide: 2.6, high: 2.45 } ] } ), { coarse: 5, decay: { crooked: 0.3, worn: 0.2 } } ); },
	crookedstreet: ( build, numbers, seed ) => street( build, numbers, seed, 9, [ 0, 1, 2 ] ),
	crookedstreetturned: ( build, numbers, seed ) => { street( build, numbers, seed, 9, [ 3, 4 ] ); },
	overstreet: ( build, numbers, seed ) => { const gap = 3; piece( build, numbers, seed, 'german', townhouse( { ...CROOKED.narrow, storeys: [ 2.7, 2.4, 2.2 ], hoist: false } ), { coarse: 8, by: [ - gap / 2 - 1.8, 0, 0 ], decay: { crooked: 0.5 } } ); piece( build, numbers, seed + 1, 'weald', townhouse( { ...CROOKED.shop, hip: 0 } ), { coarse: 8, by: [ gap / 2 + 2.6, 0, 0 ], decay: { crooked: 0.5 } } ); piece( build, numbers, seed + 2, 'german', overway( { gap: gap + 0.1, foot: 2.95, high: 2.1 } ), { coarse: 6, by: [ 0, 0, - 1 ] } ); },
	keptcastle: ( build, numbers, seed ) => piece( build, numbers, seed, 'castle', stronghold(), { coarse: 14 } ),
	oldcastle: ( build, numbers, seed ) => piece( build, numbers, seed, 'castle', stronghold(), { coarse: 14, age: 0.7, damp: 0.3, decay: { crooked: 0.4, worn: 0.75, fallen: 0.35 } } ),
	ruinedcastle: ( build, numbers, seed ) => piece( build, numbers, seed, 'castle', stronghold(), { coarse: 14, age: 0.9, damp: 0.4, decay: { crooked: 0.5, worn: 1, fallen: 1 } } ),
};
