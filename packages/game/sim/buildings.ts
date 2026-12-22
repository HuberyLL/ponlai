import { CLEAR_RING, cellsWithin, clearAround } from './ground.ts';
import { count, spend, weightOf } from './items.ts';
import type { Holder } from './items.ts';
import type { Place } from './places.ts';
import { pileAt } from './piles.ts';
import { buildingKind, optionsAt } from './registry.ts';
import type { BuildingDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import { planar } from './maths.ts';
import { supplyShows } from './supply.ts';
import type { BuildingState, EntityId, Items, Landmark, SimState, Vec2, Workload } from './types.ts';

// The buildings system: placing, building and storing for every registered kind of building.
//
// This module names no kind (registry.ts BuildingDef). The player plans, the islanders build
// (docs/design/game-design.md, "Building"): a placed building is a construction site, which blocks
// its footprint from the moment it is placed; the islander works beside it, within REACH. Its
// options: content/build.ts.
//
// A kind's `materials` are real items the islanders bring to its site; no work can begin on it
// until it needs nothing more. As it is built they become part of it, and the store of a built
// building starts empty. Its stage is a function of its progress alone.

/** standing within this distance (m) of a building's footprint is standing at it */
const REACH = 0.9;

export type Stage = 'planned' | 'building' | 'built';

// placed only of a kind there is: a save holding a kind this build does not know is never loaded
// (Sim.ts `knowsThing`)
function kindOf( b: BuildingState ): BuildingDef {

	return buildingKind( b.kind ) as BuildingDef;

}

export function buildingOf( state: SimState, id: string ): BuildingState | undefined {

	return state.buildings.find( ( b ) => b.id === id );

}

/** Null when it can. It needs a clear ring round its footprint (CLEAR_RING), so it can never cut
 * the main ground in two. */
export function blueprintRefusal( sim: Sim, kind: string, p: Vec2 ): string | null {

	const def = buildingKind( kind );
	if ( ! def ) return `There is no building called ${ kind }`;
	if ( ! clearAround( sim.grid, p, def.radius + CLEAR_RING ) ) return 'Not enough open ground there';
	const covered = cellsWithin( sim.grid, p, def.radius );
	if ( sim.state.villagers.some( ( v ) => covered.includes( sim.grid.indexAt( v.pos.x, v.pos.z ) ) ) ) return 'Someone stands there';
	if ( covered.some( ( k ) => pileAt( sim, k ) ) ) return 'Something lies there';
	return null;

}

/** Its id, the next of its kind, is never reused, so it stays the same across saves and the agent
 * names the place by it. */
export function newBuilding( state: SimState, kind: string, x: number, z: number ): BuildingState {

	const n = ( state.systems.buildings.placed[ kind ] ?? 0 ) + 1;
	state.systems.buildings.placed[ kind ] = n;
	// a kind that runs on a supply holds none of it yet (supply.ts)
	const building: BuildingState = { id: `${ kind }${ n }`, kind, x, z, worked: { heavy: 0, fine: 0 }, items: {} };
	return buildingKind( kind )?.runs ? { ...building, stored: 0 } : building;

}

/** Place a building's blueprint: null when it stands there, else why not. */
export function placeBuilding( sim: Sim, kind: string, p: Vec2 ): string | null {

	const reason = blueprintRefusal( sim, kind, p );
	if ( reason ) return reason;
	const building = newBuilding( sim.state, kind, p.x, p.z );
	sim.state.buildings.push( building );
	sim.grid.obstruct( p.x, p.z, kindOf( building ).radius );
	sim.emit( { kind: 'placed', tick: sim.state.systems.clock.tick, building: building.id, of: kind } );
	return null;

}

/** 0 (planned) to 1 (built), its two parts together. */
export function progressOf( b: BuildingState ): number {

	const { heavy, fine } = kindOf( b ).work;
	return Math.min( 1, ( b.worked.heavy + b.worked.fine ) / ( heavy + fine ) );

}

/** In whole percent, as it is told: 0 only while no work is done, so a site being built is never
 * told as one nobody has begun. */
export function percentOf( b: BuildingState ): number {

	const progress = progressOf( b );
	return progress > 0 ? Math.max( 1, Math.floor( progress * 100 ) ) : 0;

}

export function workLeft( b: BuildingState ): Workload {

	const { heavy, fine } = kindOf( b ).work;
	return { heavy: Math.max( 0, heavy - b.worked.heavy ), fine: Math.max( 0, fine - b.worked.fine ) };

}

/** How far each kind of work has come, 0 to 1, heavy first: only those its kind asks for. */
export function partsOf( b: BuildingState ): { of: keyof Workload; done: number }[] {

	const { work } = kindOf( b );
	return ( [ 'heavy', 'fine' ] as const ).filter( ( of ) => work[ of ] > 0 ).map( ( of ) => ( { of, done: Math.min( 1, b.worked[ of ] / work[ of ] ) } ) );

}

export function stageOf( b: BuildingState ): Stage {

	return isBuilt( b ) ? 'built' : progressOf( b ) > 0 ? 'building' : 'planned';

}

export function isBuilt( b: BuildingState ): boolean {

	const left = workLeft( b );
	return left.heavy === 0 && left.fine === 0;

}

/** within this distance (m) of a building's centre a thing is beside it; farther, only near it */
export const CLOSE = 5;

/** The landmark of a point: the built building nearest it within `range` m, never `but` (the
 * building a sentence is itself about), of those `known`; undefined for none. A site is no
 * landmark: nobody knows a place by what is not there yet. */
export function landmarkAt( state: SimState, p: Vec2, range: number, but?: string, known: ( b: BuildingState ) => boolean = () => true ): Landmark | undefined {

	let best: BuildingState | undefined, least = Infinity;
	for ( const b of state.buildings ) {

		if ( b.id === but || ! buildingKind( b.kind ) || ! isBuilt( b ) || ! known( b ) ) continue;
		const d = planar( b.x - p.x, b.z - p.z );
		if ( d <= range && d < least ) [ best, least ] = [ b, d ];

	}
	return best && ( least <= CLOSE ? { place: best.id, close: true } : { place: best.id } );

}

/** What an unbuilt site still needs brought (none once built). */
export function siteNeeds( b: BuildingState ): Items {

	const needs: Items = {};
	if ( isBuilt( b ) ) return needs;
	const materials = kindOf( b ).materials ?? {};
	for ( const kind in materials ) {

		const lack = materials[ kind ] - count( b.items, kind );
		if ( lack > 0 ) needs[ kind ] = lack;

	}
	return needs;

}

/** Room for its materials' weight. */
export function siteStore( b: BuildingState ): Holder {

	return { items: b.items, capacity: weightOf( kindOf( b ).materials ?? {} ) };

}

/** A game second of one builder's work on an unbuilt building, `able` what they do of each kind of
 * work in a second, as a share of an ordinary adult's (abilities.ts). They work at both kinds at
 * once, the second shared between them as the kind's work is; once one part is done the whole
 * second goes to the other. So one builder takes the heavy work over their strength plus the fine
 * work over their dexterity; several each add their own seconds. Returns whether that finished it;
 * the event names the builder `by` whose second it was. */
export function work( sim: Sim, b: BuildingState, able: Readonly<Workload>, by: EntityId ): boolean {

	const { heavy, fine } = kindOf( b ).work, left = workLeft( b );
	// the share of the second that goes to the heavy part
	const share = left.fine === 0 ? 1 : left.heavy === 0 ? 0 : heavy / ( heavy + fine );
	b.worked = { heavy: Math.min( heavy, b.worked.heavy + share * able.heavy ), fine: Math.min( fine, b.worked.fine + ( 1 - share ) * able.fine ) };
	if ( ! isBuilt( b ) ) return false;
	const used = { ...b.items }, site = siteStore( b );
	for ( const kind of Object.keys( used ) ) spend( sim, site, kind, used[ kind ] );
	sim.emitResult( Object.keys( used ).length > 0 ? { kind: 'built', tick: sim.state.systems.clock.tick, building: b.id, of: b.kind, by: [ by ], used } : { kind: 'built', tick: sim.state.systems.clock.tick, building: b.id, of: b.kind, by: [ by ] } );
	return true;

}

/** No room without a store. */
export function storeOf( b: BuildingState ): Holder {

	return { items: b.items, capacity: kindOf( b ).capacity ?? 0 };

}

/** How an unbuilt site looks to someone who sees it: `construction` in whole percent, and what it
 * still needs brought, while it needs anything. */
function siteShows( b: BuildingState ): Record<string, unknown> {

	const needs = siteNeeds( b );
	return { construction: percentOf( b ), ...( Object.keys( needs ).length > 0 ? { needs } : {} ) };

}

/** How a built building looks: what its store holds and the room left in it (kg, to a tenth below),
 * to someone standing at it; and for a kind that runs on a supply, whether it runs and what it
 * holds of it, from anywhere. */
function builtShows( b: BuildingState, at: boolean ): Record<string, unknown> | null {

	const capacity = kindOf( b ).capacity, supply = supplyShows( b );
	const store = at && capacity ? { items: { ...b.items }, room: Math.floor( ( capacity - weightOf( b.items ) ) * 10 ) / 10 } : null;
	return store || supply ? { ...store, ...supply } : null;

}

/** Within REACH of its footprint, as the cell they are on is. */
export function atBuilding( grid: Sim[ 'grid' ], b: BuildingState, p: Vec2 ): boolean {

	const k = grid.indexAt( p.x, p.z );
	return k >= 0 && planar( grid.centreX( k ) - b.x, grid.centreZ( k ) - b.z ) <= kindOf( b ).radius + REACH;

}

function buildingPlace( sim: Sim, b: BuildingState ): Place {

	const grid = sim.grid, p = { x: b.x, z: b.z };
	const reach = kindOf( b ).radius + REACH, built = stageOf( b ) === 'built';
	return {
		id: b.id,
		kind: b.kind,
		reaches: ( k ) => k >= 0 && planar( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) <= reach,
		near: () => cellsWithin( grid, p, reach ),
		distance: ( q ) => planar( q.x - p.x, q.z - p.z ),
		shows: ( at ) => built ? builtShows( b, at ) : siteShows( b ),
		options: built ? { ...optionsAt( 'building', b ), ...optionsAt( b.kind, b ) } : optionsAt( 'building', b ),
	};

}

export function buildings( sim: Sim ): Place[] {

	return sim.state.buildings.map( ( b ) => buildingPlace( sim, b ) );

}

export function buildingById( sim: Sim, id: string ): Place | null {

	const b = buildingOf( sim.state, id );
	return b ? buildingPlace( sim, b ) : null;

}

/** A disc per building, which places.ts `obstructPlaces` blocks. */
export function buildingGround( sim: Sim ): { x: number; z: number; r: number }[] {

	return sim.state.buildings.map( ( b ) => ( { x: b.x, z: b.z, r: kindOf( b ).radius } ) );

}
