import { itemKind } from './registry.ts';
import type { ItemDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Items, Villager } from './types.ts';

// The items system: what holds items (bags, stores, piles), by weight, and every change to what they hold.
//
// The kinds of item, their weights and their uses are content (registry.ts ItemDef), so a new item
// is a definition, never a new action.
//
// - One measure, weight (docs/design/game-design.md, "Items and carrying"): a holder holds at most
//   its capacity in kilograms, all kinds together. A move that would carry it past that is refused
//   whole (`fits`), never taken in part. A bag may still hold more than its capacity when the
//   capacity falls (a tired islander's load limit): nothing falls out, and its islander walks at
//   the slowest (abilities.ts `loadedWalk`).
// - A collection holds a kind only while its count is above zero, so its JSON says exactly what is
//   there.
// - What a holder holds changes only here, by `transfer`, `bring` and `spend`. Their callers check
//   first that the items are there and that they fit, and say why not in their own words.
// - So this system can tell what moved between bags: while a step is watched (`watchMoves`: an
//   instant action or a timed one's finish, actions.ts) each change to a bag is kept, and
//   `takeMoves` hands over what moved. Watched steps never nest: a rule acts only for the islander
//   whose step it is, never through another's action (a nested watch would start the ledger
//   afresh).

/** A bag (whose it is: `owner`), a building's store or a pile; `capacity` in kg. */
export interface Holder {
	readonly items: Items;
	readonly capacity: number;
	readonly owner?: EntityId;
}

/** An islander's bag; its capacity is what they can carry now. */
export function bagOf( sim: Sim, v: Villager ): Holder {

	return { items: v.bag, capacity: sim.loadLimit( v ), owner: v.id };

}

export function isItem( kind: unknown ): kind is string {

	return itemKind( kind ) !== undefined;

}

/** kg; the kind is registered (what a holder holds is). */
export function weightOfKind( kind: string ): number {

	return ( itemKind( kind ) as ItemDef ).weight;

}

/** kg */
export function weightOf( items: Items ): number {

	let kg = 0;
	for ( const kind in items ) kg += items[ kind ] * weightOfKind( kind );
	return kg;

}

export function total( items: Items ): number {

	let n = 0;
	for ( const kind in items ) n += items[ kind ];
	return n;

}

export function count( items: Items, kind: string ): number {

	return items[ kind ] ?? 0;

}

/** kg; below 0 when it holds more than it can now. */
export function room( h: Holder ): number {

	return h.capacity - weightOf( h.items );

}

/** Whether n more of a kind fit. */
export function fits( h: Holder, kind: string, n: number ): boolean {

	return n * weightOfKind( kind ) <= room( h );

}

/** The item and count an option names (the count checked at the entrance: schema.ts), or why they
 * are not one. */
export function itemCount( args: { item?: string; count?: number } ): { item: string; n: number } | string {

	if ( args.item === undefined ) return 'no item named';
	if ( ! isItem( args.item ) ) return `there is no item called ${ args.item }`;
	return { item: args.item, n: args.count ?? 1 };

}

/** The caller checked that the one holds them and that they fit in the other. */
export function transfer( sim: Sim, from: Holder, to: Holder, kind: string, n: number ): void {

	change( sim, from, kind, - n );
	change( sim, to, kind, n );

}

/** Into a holder from the world; the caller checked they fit. */
export function bring( sim: Sim, to: Holder, kind: string, n = 1 ): void {

	change( sim, to, kind, n );

}

/** Out of a holder, gone; the caller checked it holds them. */
export function spend( sim: Sim, from: Holder, kind: string, n = 1 ): void {

	change( sim, from, kind, - n );

}

// ------------------------------------------------------------------ what moved

// per simulation, while a step is watched: each islander's changes, by item (signed counts)
const ledgers = new WeakMap<Sim, Map<EntityId, Items>>();

export function watchMoves( sim: Sim ): void {

	ledgers.set( sim, new Map() );

}

/** What moved between bags since `watchMoves`, by islander in the roll's order (signed counts, a
 * kind whose changes cancel out left out); undefined when nothing moved. The watch ends. */
export function takeMoves( sim: Sim ): Record<EntityId, Items> | undefined {

	const ledger = ledgers.get( sim );
	ledgers.delete( sim );
	if ( ! ledger || ledger.size === 0 ) return undefined;
	let moved: Record<EntityId, Items> | undefined;
	for ( const v of sim.state.villagers ) {

		const changes = ledger.get( v.id );
		if ( changes ) for ( const kind in changes ) if ( changes[ kind ] !== 0 ) ( ( moved ??= {} )[ v.id ] ??= {} )[ kind ] = changes[ kind ];

	}
	return moved;

}

function change( sim: Sim, h: Holder, kind: string, n: number ): void {

	const left = count( h.items, kind ) + n;
	if ( left > 0 ) h.items[ kind ] = left;
	else delete h.items[ kind ];
	const ledger = h.owner === undefined ? undefined : ledgers.get( sim );
	if ( ! ledger ) return;
	let changes = ledger.get( h.owner as EntityId );
	if ( ! changes ) ledger.set( h.owner as EntityId, changes = {} );
	changes[ kind ] = count( changes, kind ) + n;

}
