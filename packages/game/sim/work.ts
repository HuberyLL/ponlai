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
// what is on its way to it (`coming`: what each who set out to bring some is bringing, `comingTo`);
// then each of the player's marks (marks.ts, in the order marked) with its way of taking and what
// it gives there now (a patch's, all its clumps still asked for), or a building's with its option
// and, for one that runs on a supply, the room it has for it (supply.ts). Each names who is already
// on the way to it or at it (`by`: the islanders whose activity is about it or whose action is at
// it, in the roll's order). It says what there is to do and who is at it, never who should do what.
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
	/** a site's: how far along (whole percent) and what it still needs brought (absent: nothing) */
	construction?: number;
	needs?: Items;
	/** what is on its way to it (absent: nothing) */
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

		// (the place an activity is about, and the one its action is at: the fire, and the pile its
		// wood is fetched from)
		const call = v.action?.call, acts = call?.tool === 'go' || call?.tool === 'do' ? ( call.args as { place?: unknown } | undefined )?.place : undefined;
		for ( const place of new Set( [ v.activity?.args.place, acts ] ) ) {

			if ( typeof place !== 'string' ) continue;
			let by = on.get( place );
			if ( ! by ) on.set( place, by = [] );
			by.push( v.id );

		}

	}
	return on;

}

/** What the islanders are bringing to a place now, by item: what each set out to bring this time
 * (types.ts ActivityState `load`), in hand already or still to be fetched. `except`: one left out
 * (the one who asks). */
export function comingTo( sim: Sim, place: string, except?: EntityId ): Items {

	const coming: Items = {};
	for ( const { id, activity } of sim.state.villagers ) {

		if ( id === except || activity?.args.place !== place || ! activity.load ) continue;
		coming[ activity.load.item ] = count( coming, activity.load.item ) + activity.load.n;

	}
	return coming;

}

/** The work known to everyone now (see the header); `except`: one whose own load is not told as
 * coming. */
export function workOf( sim: Sim, on = onPlaces( sim ), except?: EntityId ): Work[] {

	const work: Work[] = [];
	for ( const b of sim.state.buildings ) {

		if ( isBuilt( b ) || ! buildingKind( b.kind ) ) continue;
		const needs = siteNeeds( b ), by = on.get( b.id ) ?? [];
		const site: Work = { place: b.id, kind: b.kind, construction: Math.floor( progressOf( b ) * 100 ), by };
		if ( Object.keys( needs ).length > 0 ) site.needs = needs;
		const coming = comingTo( sim, b.id, except );
		if ( Object.keys( coming ).length > 0 ) site.coming = coming;
		work.push( site );

	}
	for ( const m of sim.state.systems.marks.list ) {

		const r = sim.resources.get( m.place ), y = r && yieldOf( r.kind, m.action );
		const b = r ? undefined : sim.state.buildings.find( ( x ) => x.id === m.place ), runs = b && buildingKind( b.kind )?.runs;
		if ( b ) {

			const asked: Work = { place: b.id, kind: b.kind, action: m.action, by: on.get( b.id ) ?? [] }, coming = comingTo( sim, b.id, except );
			if ( runs ) asked.wants = { [ runs.supply ]: supplyRoom( b ) };
			if ( Object.keys( coming ).length > 0 ) asked.coming = coming;
			work.push( asked );

		}

		if ( ! r || ! y ) continue;
		let gives = 0;
		for ( const id of m.left ?? [ r.id ] ) {

			const one = sim.resources.get( id )!;
			gives += sim.resources.available( one, y ) * eachOf( y, one );

		}
		work.push( { place: r.id, kind: r.kind, action: y.id, gives: { [ y.item ]: gives }, by: on.get( r.id ) ?? [] } );

	}
	return work;

}
