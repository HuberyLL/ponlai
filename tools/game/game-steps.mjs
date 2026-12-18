// The steps the CPU-only game checks play a game with, without building a world: a world's island
// built as the page builds it (`worldInput`), the game hour (`HOUR`), the open ground farthest from
// a point (`farthestOpen`), one action played to its end (`run`), a building placed (`placeFirst`),
// a site given its materials (`supply`) and an agent some things are kept from (`without`).
// game-fixture.mjs passes them on beside the page's world; a check that plays another world imports
// them from here, so a process builds one world.
import { assert } from '../kit/assert-count.mjs';
import { act } from '../../packages/game/sim/agent.ts';
import { siteNeeds, siteStore } from '../../packages/game/sim/buildings.ts';
import { bring } from '../../packages/game/sim/items.ts';
import { StandInAgent } from '../../packages/game/sim/standin.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';

/** Another world's island, standing on its record as a page's game does (grid.ts `islandRecordOf`,
 * `recordInput`; a few seconds each). */
export function worldInput( seed, size ) {

	const land = worldLand( seed, size ), record = islandRecordOf( land );
	return { ...recordInput( record, land.land, land.grids ), world: { seed: String( seed ), size }, island: record };

}

/** A game hour in ticks (a tick is a game second). */
export const HOUR = 3600;

/** the open cell of the main ground farthest from a point */
export function farthestOpen( grid, p ) {

	let best = - 1, bestD = - 1;
	for ( let k = 0; k < grid.open.length; k ++ ) {

		if ( grid.region[ k ] !== grid.main ) continue;
		const d = Math.hypot( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z );
		if ( d > bestD ) {

			best = k;
			bestD = d;

		}

	}
	return grid.centreOf( best );

}

/** run one action on the islander and step until it ends; returns its outcome */
export function run( sim, call, limit = 86400 ) {

	const v = sim.state.villagers[ 0 ];
	const [ begun ] = act( sim, v.id, [ call ] );
	if ( ! begun.ok ) return begun;
	for ( let t = 0; ( v.action || v.path ) && t < limit; t ++ ) sim.step( 1 );
	assert.equal( v.action, null, `${ call.tool } ends` );
	return v.last.result;

}

/** a building of a kind (a chest unless named) placed at the first open ground that takes it,
 * outward from the island's middle (or in the order of `far`): its point and id */
export function placeFirst( sim, kind = 'chest', far = ( x, z ) => Math.hypot( x, z ) ) {

	const grid = sim.grid;
	const cells = [];
	for ( let k = 0; k < grid.open.length; k ++ ) if ( grid.region[ k ] === grid.main ) cells.push( k );
	const key = new Float64Array( grid.open.length );
	let least = Infinity;
	for ( const k of cells ) least = Math.min( least, key[ k ] = far( grid.centreX( k ), grid.centreZ( k ) ) );
	// in order of `far`, sorting only the cells below a bound that doubles until one takes it
	let low = - Infinity;
	for ( let high = least + 8; low < Infinity; high = high * 2 + 8 ) {

		if ( ! Number.isFinite( high ) ) high = Infinity;
		const ring = cells.filter( ( k ) => key[ k ] >= low && key[ k ] < high ).sort( ( a, b ) => key[ a ] - key[ b ] || a - b );
		for ( const k of ring ) if ( sim.placeBlueprint( kind, grid.centreX( k ), grid.centreZ( k ) ) === null ) return { ...grid.centreOf( k ), id: sim.state.buildings.at( - 1 ).id };
		low = high;

	}
	throw new Error( `no ground took the ${ kind }` );

}

/** A site's materials brought into it from nowhere, as if islanders had carried them there: for a
 * check about something else than materials (a check of what the island holds does not use it). */
export function supply( sim, id ) {

	const b = sim.state.buildings.find( ( x ) => x.id === id );
	const needs = siteNeeds( b );
	for ( const kind in needs ) bring( sim, siteStore( b ), kind, needs[ kind ] );

}

/** An agent as `agent` (the stand-in unless named), from whose list the things a test names are
 * left out, as if they could not be done. */
export function without( test, agent = new StandInAgent() ) {

	return { choose: ( p, who ) => agent.choose( { ...p, can: p.can.filter( ( c ) => ! test( c, who ) ) }, who ) };

}
