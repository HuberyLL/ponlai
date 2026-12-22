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
// A supply is a named quantity (registry.ts SupplyDef; today's one, fuel, in content/), of which an
// item gives some a piece (ItemDef `supplies`) and on one of which a kind of building may run
// (BuildingDef `runs`). This module names no supply, item or kind: a kind that runs on fuel and one
// that runs on anything else are the same rule.
//
// - Running is read, never kept: a building runs while it is built and holds some of its supply
//   (`isRunning`). A kind that runs on nothing runs once built.
// - What it does: a kind declares what it does while it runs (BuildingDef `warms`, `lights`), and
//   only then does it. Warmth is the rules' (`warmthAt`, which warmth.ts `airAt` adds to the air);
//   light is the view's today.

function runsOf( b: BuildingState ): BuildingDef[ 'runs' ] {

	return buildingKind( b.kind )?.runs;

}

export function storedOf( b: BuildingState ): number {

	return b.stored ?? 0;

}

export function isRunning( b: BuildingState ): boolean {

	return isBuilt( b ) && ( ! runsOf( b ) || storedOf( b ) > 0 );

}

/** What a piece gives (0: none). */
export function supplyOf( item: string, supply: string ): number {

	return itemKind( item )?.supplies?.[ supply ] ?? 0;

}

/** 0 for a kind that runs on none. */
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

/** Put into a built building what a holder carries that gives its supply: of one item (`item`, at
 * most `n` of it) or of every item, in the holder's order, each piece only while the building has
 * room for all it gives, so nothing put in is lost. What went in, by item; an event when the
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

/** One game second of the running buildings using their supplies. Using the last is an event
 * (`stopped`), and so is falling below what lasts `low` game hours (`low`): nothing is kept for it,
 * the crossing is the event, so it comes again only after the building was filled to the line or
 * above. */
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

/** How a built building that runs on a supply shows, to anyone who perceives it wherever they are
 * (`stored` to a tenth; whether it `warms`, as people know a fire does); null for a kind that runs
 * on none. */
export function supplyShows( b: BuildingState ): Record<string, unknown> | null {

	const runs = runsOf( b );
	if ( ! runs ) return null;
	const shows: Record<string, unknown> = { running: isRunning( b ), supply: runs.supply, stored: Math.floor( storedOf( b ) * 10 ) / 10, most: runs.most };
	if ( storedOf( b ) <= 0 ) shows.lacks = runs.supply;
	if ( buildingKind( b.kind )?.warms ) shows.warms = true;
	return shows;

}
