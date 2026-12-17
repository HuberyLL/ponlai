import { isBuilt, progressOf, siteNeeds } from './buildings.ts';
import { buildingKind, yieldOf } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Items } from './types.ts';

// The work known to everyone: the unfinished sites and the player's marks, and who is on each.
//
// What every islander knows wherever they are (agent.ts perception's `work`), not limited by sight,
// as people on a small island know what was set out and asked for: each unfinished site
// (buildings.ts, in the order placed) with how far along it is and what it still needs brought,
// then each of the player's marks (marks.ts, in the order marked) with its way of taking and what
// it gives there now. Each names who is already on the way to it or at it (`by`: the islanders whose
// action under way is a `go` to it or a `do` at it, in the roll's order), so islanders can share the
// work instead of all making for the same place.

/** A piece of work (see the header). */
export interface Work {
	/** the place's id and kind: a site's, or a marked resource's */
	place: string;
	kind: string;
	/** a site's: how far along (whole percent), and what it still needs brought (absent: nothing) */
	construction?: number;
	needs?: Items;
	/** a mark's: its way of taking, and what it gives there now */
	action?: string;
	gives?: Items;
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

/** The work known to everyone now (see the header). */
export function workOf( sim: Sim, on = onPlaces( sim ) ): Work[] {

	const work: Work[] = [];
	for ( const b of sim.state.buildings ) {

		if ( isBuilt( b ) || ! buildingKind( b.kind ) ) continue;
		const needs = siteNeeds( b ), by = on.get( b.id ) ?? [];
		work.push( Object.keys( needs ).length > 0 ? { place: b.id, kind: b.kind, construction: Math.floor( progressOf( b ) * 100 ), needs, by } : { place: b.id, kind: b.kind, construction: Math.floor( progressOf( b ) * 100 ), by } );

	}
	for ( const m of sim.state.systems.marks.list ) {

		const r = sim.resources.get( m.place ), y = r && yieldOf( r.kind, m.action );
		if ( ! r || ! y ) continue;
		work.push( { place: r.id, kind: r.kind, action: y.id, gives: { [ y.item ]: sim.resources.available( r, y ) * y.each }, by: on.get( r.id ) ?? [] } );

	}
	return work;

}
