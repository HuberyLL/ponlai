import { isBuilt } from './buildings.ts';
import { count, spend } from './items.ts';
import type { Holder } from './items.ts';
import { planar } from './maths.ts';
import { buildingKind, itemKind, itemKinds, supplyKinds } from './registry.ts';
import type { BuildingDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { BuildingState, Items, Vec2 } from './types.ts';

// The supply system: buildings that run on a supply, what they hold of it, using it, and what it does.
//
// A supply is a named quantity (registry.ts SupplyDef; today's one, fuel, in content/). An item says
// what a piece of it gives of each supply (ItemDef `supplies`: a dry branch a unit of fuel). A kind
// of building may run on one supply (BuildingDef `runs`): it holds up to `most` units of it, its
// building's `stored` (types.ts BuildingState, saved with it), and uses `perHour` units a game hour
// while it runs. This module names no supply, item or kind: a kind that runs on fuel and one that
// runs on anything else are the same rule.
//
// - Running is read, never kept: a building runs while it is built and holds some of its supply
//   (`isRunning`). A kind that runs on nothing runs once built.
// - Using: each tick (`stepSupplies`) every running building uses a game second's share of its
//   `perHour`, never below none. The tick it uses the last is an event (events.ts `stopped`).
// - Running low: the tick what it holds falls below what lasts `low` game hours is an event
//   (events.ts `low`): once as it crosses that line, and again only after it has been filled to
//   the line or above and falls below it again. Nothing is kept for it: the crossing is the event.
// - Putting in (`feed`): what a holder (a bag) carries of what gives its supply goes in, piece by
//   piece, while the building has room for the whole piece (`supplyRoom`: `most` less what it
//   holds), so nothing put in is lost and what does not fit stays in the holder. A building that held none and
//   holds some after it is an event (events.ts `started`). The option that does it is content's
//   (content/feed.ts), at every building.
// - What it does: a kind declares what it does while it runs (BuildingDef `warms`, `lights`), and
//   only then does it. Warmth is the rules' (`warmthAt`, which warmth.ts `airAt` adds to the air);
//   light is the view's today.
// - What shows: a building that runs on a supply shows, to anyone who perceives it wherever they
//   are, whether it runs, what it runs on, what it holds (to a tenth) and the most it holds, while
//   it holds none that it lacks its supply, and whether it warms while it runs (`supplyShows`), as
//   people know a fire warms.

/** A kind's supply, or undefined for a kind that runs on none. */
function runsOf( b: BuildingState ): BuildingDef[ 'runs' ] {

	return buildingKind( b.kind )?.runs;

}

/** What a building holds of its supply (0 for a kind that runs on none). */
export function storedOf( b: BuildingState ): number {

	return b.stored ?? 0;

}

/** Whether a building runs now: built, and holding some of its supply where it runs on one. */
export function isRunning( b: BuildingState ): boolean {

	return isBuilt( b ) && ( ! runsOf( b ) || storedOf( b ) > 0 );

}

/** What a piece of an item gives of a supply (0: none). */
export function supplyOf( item: string, supply: string ): number {

	return itemKind( item )?.supplies?.[ supply ] ?? 0;

}

/** The room a building has for its supply (0 for a kind that runs on none). */
export function supplyRoom( b: BuildingState ): number {

	const runs = runsOf( b );
	return runs ? Math.max( 0, runs.most - storedOf( b ) ) : 0;

}

/** Whether a building has room for a whole piece of the least that any item gives of its supply:
 * once it has not, nothing more can go in. */
export function takesMore( b: BuildingState ): boolean {

	const runs = runsOf( b );
	if ( ! runs ) return false;
	const each = Object.values( suppliesKnown()[ runs.supply ] ?? {} );
	return each.length > 0 && supplyRoom( b ) >= Math.min( ...each );

}

/** What everyone knows of the supplies: by supply, the items that give it and how much a piece. */
export function suppliesKnown(): Record<string, Items> {

	const out: Record<string, Items> = {};
	for ( const s of supplyKinds() ) {

		const by: Items = {};
		for ( const item of itemKinds() ) if ( supplyOf( item.id, s.id ) > 0 ) by[ item.id ] = supplyOf( item.id, s.id );
		out[ s.id ] = by;

	}
	return out;

}

/** Put into a built building that runs on a supply what a holder carries that gives it: of one item
 * (`item`, at most `n` of it) or of every item, in the holder's order, each piece only while the
 * building has room for all it gives (see the header). What went in, by item; an event when the
 * building starts running. */
export function feed( sim: Sim, b: BuildingState, from: Holder, item?: string, n = Infinity ): Items {

	const runs = runsOf( b ), put: Items = {};
	if ( ! runs || ! isBuilt( b ) ) return put;
	const was = storedOf( b );
	for ( const kind of item !== undefined ? [ item ] : Object.keys( from.items ) ) {

		const each = supplyOf( kind, runs.supply );
		if ( each <= 0 ) continue;
		const pieces = Math.min( count( from.items, kind ), n, Math.floor( supplyRoom( b ) / each ) );
		if ( pieces <= 0 ) continue;
		spend( sim, from, kind, pieces );
		b.stored = storedOf( b ) + pieces * each;
		put[ kind ] = pieces;

	}
	if ( was <= 0 && storedOf( b ) > 0 ) sim.emitResult( { kind: 'started', tick: sim.state.systems.clock.tick, building: b.id, of: b.kind, supply: runs.supply } );
	return put;

}

/** One game second of the buildings using their supplies (see the header). */
export function stepSupplies( sim: Sim ): void {

	for ( const b of sim.state.buildings ) {

		const runs = runsOf( b );
		if ( ! runs || ! isRunning( b ) ) continue;
		const was = storedOf( b ), line = runs.perHour * runs.low;
		b.stored = Math.max( 0, was - runs.perHour / 3600 );
		if ( was >= line && b.stored < line && b.stored > 0 ) sim.emit( { kind: 'low', tick: sim.state.systems.clock.tick, building: b.id, of: b.kind, supply: runs.supply, hours: runs.low } );
		if ( b.stored === 0 ) sim.emit( { kind: 'stopped', tick: sim.state.systems.clock.tick, building: b.id, of: b.kind, supply: runs.supply } );

	}

}

/** The degrees the running buildings add to the air at a point: each that warms, its `degrees` at
 * its middle falling in a straight line to none at its `radius`, added together. */
export function warmthAt( sim: Sim, p: Vec2 ): number {

	let degrees = 0;
	for ( const b of sim.state.buildings ) {

		const warms = buildingKind( b.kind )?.warms;
		if ( ! warms || ! isRunning( b ) ) continue;
		const d = planar( p.x - b.x, p.z - b.z );
		if ( d < warms.radius ) degrees += warms.degrees * ( 1 - d / warms.radius );

	}
	return degrees;

}

/** How a built building that runs on a supply shows (see the header); null for a kind that runs on
 * none. */
export function supplyShows( b: BuildingState ): Record<string, unknown> | null {

	const runs = runsOf( b );
	if ( ! runs ) return null;
	const shows: Record<string, unknown> = { running: isRunning( b ), supply: runs.supply, stored: Math.floor( storedOf( b ) * 10 ) / 10, most: runs.most };
	if ( storedOf( b ) <= 0 ) shows.lacks = runs.supply;
	if ( buildingKind( b.kind )?.warms ) shows.warms = true;
	return shows;

}
