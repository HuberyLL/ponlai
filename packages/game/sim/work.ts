import { isBuilt, progressOf, siteNeeds, storeOf } from './buildings.ts';
import { count, room, weightOfKind } from './items.ts';
import { pileKind } from './piles.ts';
import { buildingKind, yieldOf } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Items } from './types.ts';

// The work known to everyone: the sites, the player's marks, the piles to carry in, who is on each.
//
// What every islander knows wherever they are (agent.ts perception's `work`), not limited by sight,
// as people on a small island know what was set out and asked for: each unfinished site
// (buildings.ts, in the order placed) with how far along it is, what it still needs brought and
// what of that is on its way (`coming`: what those walking to it or working at it carry of what it
// needs, so nobody fetches what someone already brings); then each of the player's marks (marks.ts,
// in the order marked) with its way of taking and what it gives there now; then the piles of light
// things to carry in (`haul`), last. Each names who is already on the way to it or at it (`by`: the
// islanders whose action under way is a `go` to it or a `do` at it, in the roll's order), so
// islanders can share the work instead of all making for the same place.
//
// Heavy and light: a piece of HEAVY kilograms or more (a stone; later a log, a culm) is heavy, kept
// in piles where it was taken and moved only for a site that needs it; a lighter one (a fish, a
// branch; later an axe, a coconut) is kept in a chest. A pile of a light kind on the main ground is
// work to carry in only while the built stores (buildings.ts `storeOf`) have room for at least one
// piece of it beyond what those on their way to them carry of it, and asks for as many as that room
// takes (at most what lies there), so a pile carried to a full chest and put down beside it is never
// asked for again until there is room.

/** the weight of a piece (kg) from which it is heavy (see the header; a first value) */
export const HEAVY = 8;

/** Whether a kind of item is heavy (see the header). */
export function isHeavy( kind: string ): boolean {

	return weightOfKind( kind ) >= HEAVY;

}

/** A piece of work (see the header). */
export interface Work {
	/** the place's id and kind: a site's, or a marked resource's */
	place: string;
	kind: string;
	/** a site's: how far along (whole percent), what it still needs brought (absent: nothing) and
	 * what of that those on their way to it carry (absent: nothing) */
	construction?: number;
	needs?: Items;
	coming?: Items;
	/** a mark's: its way of taking, and what it gives there now */
	action?: string;
	gives?: Items;
	/** a pile's to carry in: its kind and how many of it the stores take now */
	haul?: Items;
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
		if ( ! r || ! y ) continue;
		work.push( { place: r.id, kind: r.kind, action: y.id, gives: { [ y.item ]: sim.resources.available( r, y ) * y.each }, by: on.get( r.id ) ?? [] } );

	}
	// the piles of light things, while the stores have room for a piece
	const stores = sim.state.buildings.filter( ( b ) => isBuilt( b ) && ( buildingKind( b.kind )?.capacity ?? 0 ) > 0 );
	const grid = sim.grid;
	for ( const pile of sim.state.piles ) {

		const kind = pileKind( pile );
		if ( kind === undefined || isHeavy( kind ) || grid.region[ grid.indexAt( pile.x, pile.z ) ] !== grid.main ) continue;
		// the room for it, less what those on their way to the stores carry of it
		let takes = 0;
		for ( const b of stores ) {

			takes += Math.floor( room( storeOf( b ) ) / weightOfKind( kind ) );
			for ( const id of on.get( b.id ) ?? [] ) takes -= count( sim.villager( id )?.bag ?? {}, kind );

		}
		if ( takes > 0 ) work.push( { place: pile.id, kind: 'pile', haul: { [ kind ]: Math.min( takes, count( pile.items, kind ) ) }, by: on.get( pile.id ) ?? [] } );

	}
	return work;

}
