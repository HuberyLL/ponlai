import type { Perception } from '../agent.ts';
import { bagOf, room, weightOfKind } from '../items.ts';
import { placeById } from '../places.ts';
import type { ActivityStep } from '../registry.ts';
import type { Sim } from '../Sim.ts';
import type { ActionCall, Villager } from '../types.ts';

// What the body's actions share (actions.ts): being at a place, the steps they take, what fits.
//
// The lists read what the islander knows (`carried`, `fits`, from the perception); the steps read
// the world (`at`, `spare`), so what was believed and is not so is found out where it is done.

/** the items lying about, as a content of their own (actions.ts) */
export const GROUND = 'ground';

/** what is kept clear of the load limit when a list reckons what fits (kg): the load is perceived
 * to a tenth */
export const MARGIN = 0.1;

/** How many of an item the islander knows it carries. */
export const carried = ( p: Perception, item: string ): number => p.body.bag[ item ] ?? 0;

/** How many more of an item fit with what the islander carries. */
export const roomFor = ( p: Perception, item: string ): number => Math.max( 0, Math.floor( ( p.body.loadLimit - p.body.load - MARGIN ) / weightOfKind( item ) ) );

/** Whether one more of an item does. */
export const fits = ( p: Perception, item: string ): boolean => roomFor( p, item ) > 0;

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

/** How many more of an item another islander's bag takes (none for one not on the island). */
export function spareOf( sim: Sim, who: string, item: string ): number {

	const v = sim.villager( who );
	return v ? spare( sim, v, item ) : 0;

}
