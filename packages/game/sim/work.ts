import { isBuilt, progressOf, siteNeeds } from './buildings.ts';
import { count, weightOfKind } from './items.ts';
import { buildingKind, yieldOf } from './registry.ts';
import { eachOf } from './resources.ts';
import { supplyRoom } from './supply.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Items } from './types.ts';

// The work known to everyone: the sites and the player's marks, and who is on each.
//
// What every islander knows wherever they are (agent.ts perception's `work`), not limited by sight,
// as people on a small island know what was set out and asked for: each unfinished site
// (buildings.ts, in the order placed) with how far along it is, what it still needs brought and
// what of that is on its way (`coming`: what those walking to it or working at it carry of what it
// needs); then each of the player's marks (marks.ts, in the order marked) with its way of taking
// and what it gives there now, or a building's with its option and, for one that runs on a supply,
// the room it has for it (supply.ts). Each names who is already on the way to it or at it (`by`:
// the islanders whose action under way is a `go` to it or a `do` at it, in the roll's order). It
// says what there is to do and who is at it, never who should do what.
//
// Heavy and light: a piece of HEAVY kilograms or more (a stone, a log, a culm) is heavy: taking it
// from the land lays it at the taker's feet, whatever the bag holds (resources.ts), and an ordinary
// adult carries few. A lighter one (a branch, a coconut) goes into the bag.

/** the weight of a piece (kg) from which it is heavy (see the header; a first value) */
export const HEAVY = 8;

/** Whether a kind of item is heavy (see the header). */
export function isHeavy( kind: string ): boolean {

	return weightOfKind( kind ) >= HEAVY;

}

/** A piece of work (see the header). */
export interface Work {
	/** the place's id and kind: a site's, a marked resource's or a marked building's */
	place: string;
	kind: string;
	/** a site's: how far along (whole percent), what it still needs brought (absent: nothing) and
	 * what of that those on their way to it carry (absent: nothing) */
	construction?: number;
	needs?: Items;
	coming?: Items;
	/** a mark's: its way of taking, and what it gives there now; or a building's option, and what
	 * room it has for its supply (by supply) where it runs on one */
	action?: string;
	gives?: Items;
	wants?: Items;
	/** who is going to it or doing something at it, by id */
	by: EntityId[];
}

/** The islanders on each place: those going to it or doing something at it, by the place's id. */
export function onPlaces( sim: Sim ): Map<string, EntityId[]> {

	const on = new Map<string, EntityId[]>();
	for ( const v of sim.state.villagers ) {

		const call = v.action?.call;
		if ( call?.tool !== 'go' && call?.tool !== 'do' ) continue;
		const place = ( call.args as { place?: unknown } | undefined )?.place;
		if ( typeof place !== 'string' ) continue;
		let by = on.get( place );
		if ( ! by ) on.set( place, by = [] );
		by.push( v.id );

	}
	return on;

}

/** What the islanders on a site carry of what it needs, at most what it needs. */
function comingTo( sim: Sim, needs: Items, by: readonly EntityId[] ): Items {

	const coming: Items = {};
	for ( const id of by ) {

		const bag = sim.villager( id )?.bag ?? {};
		for ( const kind in needs ) {

			const n = Math.min( count( bag, kind ), needs[ kind ] - count( coming, kind ) );
			if ( n > 0 ) coming[ kind ] = count( coming, kind ) + n;

		}

	}
	return coming;

}

/** The work known to everyone now (see the header). */
export function workOf( sim: Sim, on = onPlaces( sim ) ): Work[] {

	const work: Work[] = [];
	for ( const b of sim.state.buildings ) {

		if ( isBuilt( b ) || ! buildingKind( b.kind ) ) continue;
		const needs = siteNeeds( b ), by = on.get( b.id ) ?? [];
		const site: Work = { place: b.id, kind: b.kind, construction: Math.floor( progressOf( b ) * 100 ), by };
		if ( Object.keys( needs ).length > 0 ) site.needs = needs;
		const coming = comingTo( sim, needs, by );
		if ( Object.keys( coming ).length > 0 ) site.coming = coming;
		work.push( site );

	}
	for ( const m of sim.state.systems.marks.list ) {

		const r = sim.resources.get( m.place ), y = r && yieldOf( r.kind, m.action );
		const b = r ? undefined : sim.state.buildings.find( ( x ) => x.id === m.place ), runs = b && buildingKind( b.kind )?.runs;
		if ( b ) work.push( runs ? { place: b.id, kind: b.kind, action: m.action, wants: { [ runs.supply ]: supplyRoom( b ) }, by: on.get( b.id ) ?? [] } : { place: b.id, kind: b.kind, action: m.action, by: on.get( b.id ) ?? [] } );
		if ( ! r || ! y ) continue;
		work.push( { place: r.id, kind: r.kind, action: y.id, gives: { [ y.item ]: sim.resources.available( r, y ) * eachOf( y, r ) }, by: on.get( r.id ) ?? [] } );

	}
	return work;

}
