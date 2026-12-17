import { isBuilt, progressOf, siteNeeds, storeOf } from './buildings.ts';
import { count, room, weightOfKind } from './items.ts';
import { pileKind } from './piles.ts';
import { buildingKind, craftOf, yieldOf, yieldsOf } from './registry.ts';
import { eachOf } from './resources.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Items } from './types.ts';

// The work known to everyone: the sites, the player's marks, the piles to carry in, who is on each.
//
// What every islander knows wherever they are (agent.ts perception's `work`), not limited by sight,
// as people on a small island know what was set out and asked for: each unfinished site
// (buildings.ts, in the order placed) with how far along it is, what it still needs brought and
// what of that is on its way (`coming`: what those walking to it or working at it carry of what it
// needs, so nobody fetches what someone already brings); then each of the player's marks (marks.ts,
// in the order marked) with its way of taking, what it gives there now and the tool the way needs,
// with who carries one, is making one (an action under way that names the tool's item, which only
// making something does) or is getting ready to (`preparing`: carrying all of what the tool is
// made of, or part of it and on the way to a place that holds or gives the rest), so everyone can
// tell how many more tools the marks still want; then the piles of light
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
	/** a mark's: its way of taking, what it gives there now, and the tool the way needs with who
	 * carries one, is making one or is getting ready to */
	action?: string;
	gives?: Items;
	tool?: { item: string; by: EntityId[] };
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

/** The islanders who carry a tool, have an action under way that names it (making one) or are
 * getting ready to make one, in the roll's order. */
function toolBy( sim: Sim, item: string ): EntityId[] {

	const from = craftOf( item )?.from ?? {};
	return sim.state.villagers.filter( ( v ) => count( v.bag, item ) > 0 || ( v.action?.call.args as { item?: unknown } | undefined )?.item === item || preparing( sim, v.bag, v.action?.call.args, from ) ).map( ( v ) => v.id );

}

/** Whether an islander is getting ready to make a thing made of `from`: it carries all of it, or
 * part of it and its action under way (a walk or a `do`) is at a place that holds or gives the
 * rest. */
function preparing( sim: Sim, bag: Items, args: unknown, from: Readonly<Items> ): boolean {

	const kinds = Object.keys( from );
	if ( ! kinds.some( ( kind ) => count( bag, kind ) > 0 ) ) return false;
	const lack = kinds.filter( ( kind ) => count( bag, kind ) < from[ kind ] );
	if ( lack.length === 0 ) return true;
	const place = ( args as { place?: unknown } | undefined )?.place;
	return typeof place === 'string' && lack.some( ( kind ) => holds( sim, place, kind ) );

}

/** Whether a place holds an item (a pile, a building's store) or gives it (a resource, by any of its
 * ways of taking). */
function holds( sim: Sim, place: string, item: string ): boolean {

	const r = sim.resources.get( place );
	if ( r ) return yieldsOf( r.kind ).some( ( y ) => y.item === item && sim.resources.available( r, y ) > 0 );
	const store = sim.state.piles.find( ( p ) => p.id === place )?.items ?? sim.state.buildings.find( ( b ) => b.id === place )?.items;
	return count( store ?? {}, item ) > 0;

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
	const tools = new Map<string, EntityId[]>();
	for ( const m of sim.state.systems.marks.list ) {

		const r = sim.resources.get( m.place ), y = r && yieldOf( r.kind, m.action );
		if ( ! r || ! y ) continue;
		const mark: Work = { place: r.id, kind: r.kind, action: y.id, gives: { [ y.item ]: sim.resources.available( r, y ) * eachOf( y, r ) }, by: on.get( r.id ) ?? [] };
		if ( y.tool !== undefined ) {

			let by = tools.get( y.tool );
			if ( ! by ) tools.set( y.tool, by = toolBy( sim, y.tool ) );
			mark.tool = { item: y.tool, by };

		}
		work.push( mark );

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
