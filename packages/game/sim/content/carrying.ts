import type { Perception } from '../agent.ts';
import { storeOf } from '../buildings.ts';
import { bagOf, count, room, weightOfKind } from '../items.ts';
import { nearestPiles } from '../piles.ts';
import { placeById } from '../places.ts';
import type { ActivityStep } from '../registry.ts';
import type { Sim } from '../Sim.ts';
import type { ActionCall, ActivityState, Items, Villager } from '../types.ts';

// What the activities of this folder share: where an item can be had, and the steps of fetching it.
//
// What the activities of this folder share (registry.ts ActivityDef). An activity that needs an
// item names where it comes from (`from`), since that is a choice: the islander's own hands (BAG),
// what lies about (GROUND), or a store by its building's id (which takes from what was put by). Of
// several piles of the same item it goes to the nearest, which costs nobody anything. Getting it
// from the land (picking, felling) is an activity of its own (take.ts).
//
// What is brought somewhere (a site's materials, a fire's fuel) is taken on purpose, load by load:
// `load` says what of it to take and `doing.load` how much this time, which others see as coming
// (work.ts `comingTo`). What is in the bag already is an entry of its own, never used instead.
//
// The lists read what the islander knows (`places`, `carried`, `fits`): the piles it knows of, a
// store it stands at, or what it last saw in one. The steps read the world (`fetch`, `at`), so a
// store found empty ends the activity there.

/** where an item comes from: carried already, or lying about on the ground */
export const BAG = 'bag', GROUND = 'ground';

/** what is kept clear of the load limit when a list reckons what fits (kg): the load is perceived
 * to a tenth */
const MARGIN = 0.1;

/** How many of an item the islander knows it carries. */
export const carried = ( p: Perception, item: string ): number => p.body.bag[ item ] ?? 0;

/** Whether one more of an item fits with what the islander carries. */
export const fits = ( p: Perception, item: string ): boolean => weightOfKind( item ) <= p.body.loadLimit - p.body.load - MARGIN;

/** The places an item can be fetched from, as far as the islander knows: the ground when some lies
 * about, then each store that holds some or held some when it was last there. */
export function places( p: Perception, item: string ): string[] {

	const out: string[] = [];
	const held = ( shows: Record<string, unknown> | undefined ) => count( ( shows?.items ?? shows?.held ?? {} ) as Items, item ) > 0;
	if ( p.seen.some( ( s ) => s.kind === 'pile' && held( s.shows ) ) ) out.push( GROUND );
	for ( const s of p.seen ) if ( s.offers?.includes( 'take' ) && held( s.shows ) ) out.push( s.place );
	return out;

}

/** Whether an islander stands at a place. */
export function at( sim: Sim, body: Villager, place: string ): boolean {

	return placeById( sim, body, place )?.reaches( sim.grid.indexAt( body.pos.x, body.pos.z ) ) ?? false;

}

export const go = ( place: string ): ActionCall => ( { tool: 'go', args: { place } } );

/** An option at a place. */
export const doAt = ( action: string, place: string, more: { item?: string; count?: number } = {} ): ActionCall => ( { tool: 'do', args: { action, place, ...more } } );

export const failed = ( reason: string ): ActivityStep => ( { end: 'failed', reason } );
export const DONE: ActivityStep = { end: 'done' };

/** How many more of an item the bag takes. */
export const spare = ( sim: Sim, body: Villager, item: string ): number => Math.max( 0, Math.floor( room( bagOf( sim, body ) ) / weightOfKind( item ) ) );

/** The next step of bringing `n` of an item into the bag from GROUND or a store: the walk there, or
 * taking what is there of them and fits. */
export function fetch( sim: Sim, body: Villager, item: string, from: string, n: number ): ActivityStep {

	const want = Math.min( n, spare( sim, body, item ) );
	if ( want <= 0 ) return failed( `cannot carry another ${ item }` );
	const pile = from === GROUND ? nearestPiles( sim, item, body.pos )[ 0 ] : undefined;
	if ( from === GROUND && ! pile ) return failed( `no ${ item } lies about` );
	const place = pile?.id ?? from;
	if ( ! at( sim, body, place ) ) return go( place );
	const store = sim.state.buildings.find( ( b ) => b.id === place ), held = count( pile?.items ?? ( store ? storeOf( store ).items : {} ), item );
	return held > 0 ? doAt( 'take', place, { item, count: Math.min( want, held ) } ) : failed( `${ place } holds no ${ item }` );

}

/** The next step of fetching a load of an item from GROUND or a store, for a place that still takes
 * `takes` of it and has `coming` on its way already: what the others leave to bring, or, when they
 * bring it all, as if they did not (setting out all the same was the islander's choice). How many
 * is told as coming from here on (`doing.load`): as many as it means to take, then those it
 * took. */
export function load( sim: Sim, body: Villager, doing: ActivityState, item: string, from: string, takes: number, coming: number ): ActivityStep {

	const step = fetch( sim, body, item, from, takes > coming ? takes - coming : takes );
	if ( 'end' in step ) return step;
	const taken = step.tool === 'do' ? ( step.args as { count: number } ).count : undefined;
	const there = from === GROUND ? nearestPiles( sim, item, body.pos )[ 0 ]?.items : body.stores[ from ]?.items;
	doing.load = { item, n: taken ?? Math.min( takes > coming ? takes - coming : takes, spare( sim, body, item ), Math.max( 1, count( there ?? {}, item ) ) ) };
	return step;

}
