import type { Items } from './Perception.ts';

// The kinds of things of a world, as far as an NPC's mind has to know them: registered by the world.
//
// What an NPC reads names needs, items, buildings, what can be taken from the land and what a body
// can do. The world registers them here before the first question is put, as plain data; nothing in
// the package names one, but for what its words are written for (words/*.json: a kind without words
// reads by its id). `sample.ts` registers the small set the words have now.
//
// Ids are unique within their category, and the order of registration is the order they are read
// in. Ids are words, never integer-like ('7'), which a JavaScript object would order first.

/** How strongly a need is felt, mildest first (NeedKind `felt`). */
export const NEED_GRADES = [ 'fine', 'slight', 'strong', 'very' ] as const;
export type NeedGrade = typeof NEED_GRADES[ number ];

/** A need of the body, 0..100. `felt`: how much of it is left above which it is felt no more than
 * so, each grade's words the need's own (`npc.need.<id>.<grade>`); below them all, as one who can
 * hardly go on (`dying`). */
export interface NeedKind { id: string; felt: Readonly<Record<NeedGrade, number>> }

/** `weight`: what a piece weighs (kg). */
export interface ItemKind { id: string; weight: number }

/** `materials`: what its site needs brought; `capacity`: what its store holds (kg), none without
 * one; `runs`: the supply it runs on, how much an hour and how much it holds. */
export interface BuildingKind { id: string; materials?: Readonly<Items>; capacity?: number; runs?: { supply: string; perHour: number; most: number } }

/** A way of taking from a kind of the land's resources (`of`), and the item it gives; `own`:
 * whether NPCs may take it on their own, else only where the player marked it. */
export interface YieldKind { id: string; of: string; item: string; own: boolean }

/** An action of the body: its arguments' names, in the order they stand in its id, and what it is
 * about, by its key (a place's or a person's id, an item, `self`): steps of one content done one
 * after another are told as one. */
export interface ActivityKind { id: string; args: readonly string[]; content( args: Readonly<Record<string, string>> ): string }

export interface Kinds {
	needs?: readonly NeedKind[];
	items?: readonly ItemKind[];
	buildings?: readonly BuildingKind[];
	yields?: readonly YieldKind[];
	activities?: readonly ActivityKind[];
}

/** the items lying about, as a place of their own */
export const GROUND = 'ground';
/** the water's edge, as one place */
export const SEA = 'sea';
/** the weight of a piece (kg) from which it is heavy: taken from the land, it stays lying where it
 * was taken (first value) */
const HEAVY = 8;
/** what is kept clear of the load limit when it is reckoned what fits (kg): the load is perceived
 * to a tenth */
const MARGIN = 0.1;
const HEAP = 'pile:';

const NEEDS: NeedKind[] = [], ITEMS: ItemKind[] = [], BUILDINGS: BuildingKind[] = [], YIELDS: YieldKind[] = [], ACTIVITIES: ActivityKind[] = [];

/** Register kinds, all of them or (when one's id is taken) none; returns what takes them away
 * again. */
export function register( { needs = [], items = [], buildings = [], yields = [], activities = [] }: Kinds ): () => void {

	const lists: [ { id: string }[], readonly { id: string }[] ][] = [ [ NEEDS, needs ], [ ITEMS, items ], [ BUILDINGS, buildings ], [ YIELDS, yields ], [ ACTIVITIES, activities ] ];
	const key = ( kind: { id: string; of?: string } ) => `${ kind.of ?? '' } ${ kind.id }`;
	for ( const [ list, kinds ] of lists ) {

		const all = [ ...list, ...kinds ].map( key ), twice = all.find( ( one, i ) => all.indexOf( one ) !== i );
		if ( twice !== undefined ) throw new Error( `The kind ${ twice.trim() } is registered twice` );

	}
	for ( const [ list, kinds ] of lists ) list.push( ...kinds );
	return () => {

		for ( const [ list, kinds ] of lists ) for ( const kind of kinds ) list.splice( list.indexOf( kind ), 1 );

	};

}

export const needs = (): readonly NeedKind[] => NEEDS;
export const itemKinds = (): readonly ItemKind[] => ITEMS;
export const buildingKinds = (): readonly BuildingKind[] => BUILDINGS;
export const activityKinds = (): readonly ActivityKind[] => ACTIVITIES;
export const buildingKind = ( id: unknown ): BuildingKind | undefined => BUILDINGS.find( ( b ) => b.id === id );
export const yieldsOf = ( kind?: string ): readonly YieldKind[] => kind === undefined ? YIELDS : YIELDS.filter( ( y ) => y.of === kind );
export const yieldOf = ( kind: string, id: unknown ): YieldKind | undefined => YIELDS.find( ( y ) => y.of === kind && y.id === id );

const weightOf = ( item: string ): number => ITEMS.find( ( i ) => i.id === item )?.weight ?? 0;
export const isHeavy = ( item: string ): boolean => weightOf( item ) >= HEAVY;

/** How many more of an item fit into what one carries of what one can (kg). */
export function roomFor( { load, loadLimit }: { load: number; loadLimit: number }, item: string ): number {

	const weight = weightOf( item );
	return weight > 0 ? Math.max( 0, Math.floor( ( loadLimit - load - MARGIN ) / weight ) ) : Infinity;

}

/** What lies on the ground of an item, as a kind of thing found (mind/events.ts `finished`
 * `saw`). */
export const heapOf = ( item: string ): string => HEAP + item;
export const heapItem = ( kind: string ): string | undefined => kind.startsWith( HEAP ) ? kind.slice( HEAP.length ) : undefined;

/** An action's id: its kind, then its arguments in their order ('fuel campfire1 branch'), so it
 * stays the same from one list to the next. An argument left out is no part of it. */
export function activityId( does: string, args: Readonly<Record<string, string>> ): string {

	return [ does, ...( ACTIVITIES.find( ( a ) => a.id === does )?.args ?? Object.keys( args ) ).map( ( name ) => args[ name ] ).filter( ( value ) => value !== undefined ) ].join( ' ' );

}

export const contentOf = ( { does, args }: { does: string; args: Readonly<Record<string, string>> } ): string => ACTIVITIES.find( ( a ) => a.id === does )?.content( args ) ?? args.place ?? does;
