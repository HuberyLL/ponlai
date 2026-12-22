import { isBuilt, landmarkAt, percentOf, siteNeeds, workLeft } from './buildings.ts';
import { weightOfKind } from './items.ts';
import { distance } from './maths.ts';
import { placeById } from './places.ts';
import { buildingKind, yieldOf } from './registry.ts';
import { eachOf } from './resources.ts';
import { supplyRoom } from './supply.ts';
import type { Sim } from './Sim.ts';
import { SIGHT } from './senses.ts';
import type { BuildingState, EntityId, Items, Landmark, Villager } from './types.ts';

// The work known to everyone: the sites and the player's marks, and who is on each.
//
// Every islander knows it wherever they are (agent.ts perception's `work`), not limited by sight,
// as people on a small island know what was set out and asked for. It says what there is to do and
// who is at it, never who should do what.

/** The weight of a piece (kg) from which it is heavy (first value): taking a heavy one from the
 * land (a stone, a log, a culm) lays it at the taker's feet, whatever the bag holds (resources.ts),
 * and an ordinary adult carries few. A lighter one (a branch, a coconut) goes into the bag. */
export const HEAVY = 8;

export function isHeavy( kind: string ): boolean {

	return weightOfKind( kind ) >= HEAVY;

}

export interface Work {
	place: string;
	kind: string;
	/** a site's: how far along (whole percent), the share of the work left that is fine work, the
	 * rest heavy (whole percent), and what it still needs brought (absent: nothing) */
	construction?: number;
	fine?: number;
	needs?: Items;
	/** a mark's: its way of taking, and what it gives there now (a patch's, all its clumps still
	 * asked for); or a building's option, and what room it has for its supply (by supply) where it
	 * runs on one */
	action?: string;
	gives?: Items;
	wants?: Items;
	/** who is on it, by id (`onPlaces`) */
	by: EntityId[];
	/** where a site or a marked resource is, as people say it: the built building nearest it, in
	 * sight of it (buildings.ts `landmarkAt`); absent for none */
	landmark?: Landmark;
}

/** The islanders on each place, by the place's id: those going to it or doing something at it. As
 * an islander (`viewer`) sees it, only those in sight (within `sight` m) who stand at it: where
 * someone is going is not seen. */
export function onPlaces( sim: Sim, viewer?: Villager, sight = Infinity ): Map<string, EntityId[]> {

	const on = new Map<string, EntityId[]>();
	for ( const v of sim.state.villagers ) {

		if ( viewer && v !== viewer && distance( v.pos, viewer.pos ) > sight ) continue;
		// (the place an activity is about, and the one its action is at: the fire, and the pile its
		// wood is fetched from)
		const call = v.action?.call, acts = call?.tool === 'go' || call?.tool === 'do' ? ( call.args as { place?: unknown } | undefined )?.place : undefined, cell = sim.grid.indexAt( v.pos.x, v.pos.z );
		for ( const place of new Set( [ v.activity?.args.place, acts ] ) ) {

			if ( typeof place !== 'string' ) continue;
			if ( viewer && ! ( placeById( sim, v, place )?.reaches( cell ) ?? false ) ) continue;
			let by = on.get( place );
			if ( ! by ) on.set( place, by = [] );
			by.push( v.id );

		}

	}
	return on;

}

/** The sites in the order placed, then the marks in the order marked; landmarks are of the
 * buildings `known`. */
export function workOf( sim: Sim, on = onPlaces( sim ), known?: ( b: BuildingState ) => boolean ): Work[] {

	const work: Work[] = [];
	for ( const b of sim.state.buildings ) {

		if ( isBuilt( b ) || ! buildingKind( b.kind ) ) continue;
		const needs = siteNeeds( b ), by = on.get( b.id ) ?? [], { heavy, fine } = workLeft( b );
		const site: Work = { place: b.id, kind: b.kind, construction: percentOf( b ), fine: Math.round( fine / ( heavy + fine ) * 100 ), by };
		if ( Object.keys( needs ).length > 0 ) site.needs = needs;
		const landmark = landmarkAt( sim.state, b, SIGHT, b.id, known );
		if ( landmark ) site.landmark = landmark;
		work.push( site );

	}
	for ( const m of sim.state.systems.marks.list ) {

		const r = sim.resources.get( m.place ), y = r && yieldOf( r.kind, m.action );
		const b = r ? undefined : sim.state.buildings.find( ( x ) => x.id === m.place ), runs = b && buildingKind( b.kind )?.runs;
		if ( b ) {

			const asked: Work = { place: b.id, kind: b.kind, action: m.action, by: on.get( b.id ) ?? [] };
			if ( runs ) asked.wants = { [ runs.supply ]: supplyRoom( b ) };
			work.push( asked );

		}

		if ( ! r || ! y ) continue;
		let gives = 0;
		for ( const id of m.left ?? [ r.id ] ) {

			const one = sim.resources.get( id )!;
			gives += sim.resources.available( one, y ) * eachOf( y, one );

		}
		const asked: Work = { place: r.id, kind: r.kind, action: y.id, gives: { [ y.item ]: gives }, by: on.get( r.id ) ?? [] }, landmark = landmarkAt( sim.state, r, SIGHT, undefined, known );
		if ( landmark ) asked.landmark = landmark;
		work.push( asked );

	}
	return work;

}
