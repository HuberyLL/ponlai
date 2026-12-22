import { buildingById, buildingGround, buildings } from './buildings.ts';
import { people, personById } from './people.ts';
import { pileById, piles } from './piles.ts';
import { placeKinds } from './registry.ts';
import { resourceById, resourceGround, resourcesAt } from './resources.ts';
import type { PlaceKindDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { ActionResult, Vec2, Villager } from './types.ts';

// The places an islander can go to and act at: buildings, people, piles, registered kinds, resources.
//
// What a place offers is its options (registry.ts OptionDef, registered at its kind), which `do(
// action )` (actions.ts) runs; the simulation holds no branch per place or option, so a new kind of
// place, or a new option at one, is a definition. The resources are too many to list: `placesOf`
// and `placesFor` hold the other kinds, and the resources come by their id (`placeById`), by the
// cell one stands on (`placesAt`) and as perception picks them (agent.ts).
//
// Standing at a place means standing on one of its cells (`reaches`): walking to it (`go`) ends on
// the nearest such cell. Reaches may overlap; a body then stands at both places, and `do` runs the
// option of the place it names, else of the first that offers it, in the kinds' order here. Items
// move between holders in an option's `start` (an instant option) or `finish`, never in its
// `during`, so an outcome can say what moved (items.ts). A body is never a place to itself.

export interface DoArgs { action: string; place: string; item?: string; count?: number }

/** How an option begins: refused, done at once, or running for `seconds` and then `finish` (null:
 * until a new action replaces it, or its `during` ends it: `follow`). */
export type Start = ActionResult | { ok: true; seconds: number | null };

export interface PlaceOption {
	/** from the place's own state */
	open( sim: Sim ): boolean;
	start( sim: Sim, body: Villager, args: DoArgs ): Start;
	/** whether a timed option can go on, each tick before its `during`: null, or why not (it then
	 * ends interrupted). Without it, while the body stands at the place. */
	holds?( sim: Sim, body: Villager, args: DoArgs ): string | null;
	/** each tick it runs (first the one after it began), once its condition held, so it need not
	 * check that again: a result ends it there, early */
	during?( sim: Sim, body: Villager, args: DoArgs ): ActionResult | null;
	/** when a timed option's seconds are up */
	finish?( sim: Sim, body: Villager, args: DoArgs ): ActionResult;
}

export interface Place {
	id: string;
	/** a building's kind, 'person', 'pile' or a registered kind's or resource's */
	kind: string;
	/** for a place that moves (a person): walking to it finds its way again whenever the way's end
	 * is farther from it than this (m) */
	moves?: number;
	/** whether standing on cell k is standing at the place */
	reaches( k: number ): boolean;
	/** the cells near it to test with `reaches` (none for the ground, never walked to) */
	near(): number[];
	/** metres from a point to the place, for sight */
	distance( p: Vec2 ): number;
	/** what shows on it to someone who sees it, and to someone standing at it */
	shows( at: boolean ): Record<string, unknown> | null;
	options: Record<string, PlaceOption>;
}

// first in the order of preference
const CORE_KINDS: readonly Pick<PlaceKindDef, 'all' | 'byId'>[] = [
	{ all: buildings, byId: buildingById },
	{ all: people, byId: personById },
	{ all: piles, byId: pileById },
];

function kinds(): readonly Pick<PlaceKindDef, 'all' | 'byId'>[] {

	return [ ...CORE_KINDS, ...placeKinds() ];

}

/** Every islander's person among them. */
export function placesOf( sim: Sim ): Place[] {

	return kinds().flatMap( ( kind ) => kind.all( sim ) );

}

export function placesFor( sim: Sim, body: Villager ): Place[] {

	return placesOf( sim ).filter( ( p ) => p.id !== body.id );

}

/** The place with an id there is for a body (never its own person), a resource among them, or
 * null. */
export function placeById( sim: Sim, body: Villager, id: unknown ): Place | null {

	if ( typeof id !== 'string' || id === body.id ) return null;
	// no list made: a `go` or a timed `do` looks its place up every tick
	for ( const kind of CORE_KINDS ) {

		const place = kind.byId( sim, id );
		if ( place ) return place;

	}
	for ( const kind of placeKinds() ) {

		const place = kind.byId( sim, id, body );
		if ( place ) return place;

	}
	return resourceById( sim, id );

}

/** The places a body stands at, never its own person: those of `places` (by default all but the
 * resources), then the resources whose reach holds its cell. */
export function placesAt( sim: Sim, body: Villager, places = placesFor( sim, body ) ): Place[] {

	const k = sim.grid.indexAt( body.pos.x, body.pos.z );
	return [ ...places.filter( ( p ) => p.id !== body.id && p.reaches( k ) ), ...resourcesAt( sim, k ) ];

}

/** Block the ground under what stands on the island: in one batch, labelled once. */
export function obstructPlaces( sim: Sim ): void {

	sim.grid.obstructAll( [ ...resourceGround( sim ), ...buildingGround( sim ) ] );

}
