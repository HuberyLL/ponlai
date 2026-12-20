import type { Effects } from './abilities.ts';
import type { Attribute } from './attributes.ts';
import type { Place, PlaceOption } from './places.ts';
import type { Sim } from './Sim.ts';
import type { Perception } from './agent.ts';
import type { ActionCall, ActionResult, ActivityState, Items, Villager } from './types.ts';

// The game's content as registered definitions: needs, items, places, options, buildings and states.
//
// The game's content as registered definitions (ARCHITECTURE.md, "Content is registered
// definitions"): a need, an item and its uses, a kind of place, an option at a place, a kind of
// building, a state of the body and what it does (states.ts), a key of the body (body.ts), a way of
// taking from a kind of the land's resources (resources.ts), a supply a building may run on
// (supply.ts), an action of the body (activities.ts), a kind of reaction to words heard (chat.ts).
// Each is one definition,
// registered once (`register`: the game's own in content/), and the core reads them here by id or
// in order, never by name: the needs fall in Sim's tick by their definitions, `use` runs an item's
// use, `do` an option of the place stood at, perception shows a building's site and store. Adding a
// resource is adding definitions, never a change to the core.
//
// Rules: ids are unique within their category, and the order of registration is the order the
// core reads them in (the needs' order in the body and its perception, the options' at a place,
// the place kinds' preference after the core's own: places.ts). Ids are words, never integer-like
// ('7'), which a JavaScript object would order first. A need may not be called `health`, `feels`,
// `states`, `bag`, `load`, `loadLimit` or `doing`, which the perceived body holds beside the needs (agent.ts). An option is registered at a kind of
// place: `ground` (a kind registered here: content/sleep.ts), `person`
// (the people system's: people.ts), `pile` (the piles system's: piles.ts), a kind of building (offered once it is built), `building`
// (every building, at every stage: buildings.ts) or a kind of the land's resources (resources.ts).
// So a kind of building is never named after
// another kind of place (`ground`, `person`, `pile`, `building`) or so that its buildings' ids meet the islanders' (a kind `v`: v1, v2),
// and once it is built, an option of its kind takes the place of one of the same id at `building`
// (a chest's `put` of a site's: content/build.ts).
// Its `make` builds the option for one place of that kind from what the place is (the simulation
// for the ground, the islander for a person, the building's state for a building, the land's resource for a
// resource), so its rules close over what they act on. A way of taking (`YieldDef`) is the option
// of its id at every resource of the kind it takes from (`of`: resources.ts makes the option), so
// its id is not another option's at that kind, nor that of another way of taking from it.
//
// Content is registered before any simulation is made (a body's needs and the keys content declares
// on it are made at its landing, so one registered later is missing from the bodies already there;
// a game loaded from a save gives each body what it lacks: body.ts `fillBody`). Registering takes all of a
// call's definitions or none, and returns its undoing, so a check can add content of its own and
// take it away again (tools/game/verify-game.mjs); the game's content stays for the app's life.

/** A need of the body: 0..NEED_MAX (needs.ts), starting at `start` and falling `perDay` a game
 * day; `coldCost` and `heatCost`, the share faster it falls for each degree of air below or above the
 * comfort band (keeping warm or cool: warmth.ts). `fromLand`: only the land's resources give what
 * answers it (an item that `answers` it, given by a way of taking), so it falls only on a world where
 * one the islanders can walk to gives one (needs.ts `answeredNeeds`); without it, what answers it is
 * on every world (sleep). */
export interface NeedDef {
	id: string;
	start: number;
	perDay: number;
	/** how much of it is left (0..100) above which it is felt no more than so, each grade's words
	 * the need's own (`need.<id>.<grade>`); below them all, as one who can hardly go on (`dying`).
	 * Each need's own: where sleep can begin is where energy feels sleepy (content/sleep.ts) */
	felt: Readonly<Record<NeedGrade, number>>;
	coldCost?: number;
	heatCost?: number;
	fromLand?: true;
}

/** How strongly a need is felt, mildest first (NeedDef `felt`). */
export const NEED_GRADES = [ 'fine', 'slight', 'strong', 'very' ] as const;
export type NeedGrade = typeof NEED_GRADES[ number ];

/** A use of an item: acts on the body using it; the item is spent when it succeeds. */
export type ItemUse = ( body: Villager ) => ActionResult;

export interface ItemDef {
	id: string;
	/** what a piece weighs (kg), by its real size (items.ts) */
	weight: number;
	/** use name to what it does; `use( item )` runs the first unless one is named */
	uses: Readonly<Record<string, ItemUse>>;
	/** the needs its first use raises, by how much: what everyone knows of it (agent.ts Perception
	 * `answers`), and what makes a need answered on a world (needs.ts `answeredNeeds`) */
	answers?: Readonly<Record<string, number>>;
	/** what a piece gives of each supply (by id) put into a building that runs on it (supply.ts):
	 * what everyone knows of it (agent.ts Perception `supplies`) */
	supplies?: Readonly<Record<string, number>>;
}

/** A supply: a named quantity a building may run on (supply.ts), which items give (ItemDef
 * `supplies`). */
export interface SupplyDef {
	id: string;
}

/** A kind of place there is on the island (places.ts): every place of it, and the one with an
 * id. */
export interface PlaceKindDef {
	id: string;
	all( sim: Sim ): Place[];
	/** the place of the kind with an id, or null: builds only that one */
	byId( sim: Sim, id: string ): Place | null;
}

/** How a body moves as it works, by class: a few movements stand for every job, each job naming
 * its own. `crouch` works low on one knee (building, felling by hand at a trunk's foot, picking
 * things up off the ground), `hands` works standing with the hands in front (picking, putting,
 * taking, giving, feeding a fire). The rules never read it; whatever draws an islander does
 * (view/Pose.ts). */
export type Motion = 'crouch' | 'hands';

/** An option at a kind of place (`at`), made for one place of it from what that place is. */
export interface OptionDef<S = never> {
	id: string;
	at: string;
	/** how the body moves while it runs (or as it is done, for an instant one); none: it stands */
	motion?: Motion;
	make( subject: S ): PlaceOption;
	/** whether the player may mark a building for it, meaning "do it until it is no longer open"
	 * (marks.ts); none: it cannot be marked */
	marked?: boolean;
	/** whoever is at it hears and sees nothing round them (senses.ts): asleep */
	unaware?: true;
}

/** An action as it can be done now, of one kind: its definition's arguments by name, and what the
 * options tell of it beside its words. */
export interface ActivityChoice {
	args: Readonly<Record<string, string>>;
	/** the item it uses or brings, where it does */
	gives?: string;
	/** the player asked for it (a mark: marks.ts) */
	asked?: true;
}

/** What comes next of an action of the body: one of the four actions, or its end: done, why it
 * cannot be done, or, when nobody wants it done any more (a mark cleared), why it is broken off. */
export type ActivityStep = ActionCall | { end: 'done' } | { end: 'failed' | 'interrupted'; reason: string };

/** An action of the body, as a person would name it: put the branches on the fire, sleep in the bed
 * (activities.ts): one thing a content offers, done where the islander stands (going there is an
 * action of its own). The rules list what can be done; the agent picks one; the rules carry it out
 * with the four actions. */
export interface ActivityDef {
	id: string;
	/** its arguments' names, in the order they stand in an action's id, the broadest first; the one
	 * called `place` is the place it is about, where others see the islander at work (work.ts) */
	args: readonly string[];
	/** every one of the kind that can be done now, as far as the islander knows, each that takes
	 * another choice (which fire, which wood) apart; whether it would be wise is never asked here.
	 * From the perception alone, so the list never knows more than the islander does. */
	list( p: Perception ): ActivityChoice[];
	/** The next step from where the world truly stands, asked each time the islander stands idle at
	 * it: a walk, an action, or its end. */
	step( sim: Sim, body: Villager, doing: ActivityState ): ActivityStep;
	/** the action that handles the pieces it reports having got (gathered), or any it does (`true`) */
	handles?: string | true;
	/** always among the options: never held back after a failure */
	always?: true;
	/** rest that fills much of a day and says nothing of it: the record does not log it as a deed
	 * (Chronicle.ts) */
	idle?: true;
	/** its choices go somewhere (the way there is an action of its own); every other kind's are done
	 * where the islander stands, so what they are of is at hand (mind.ts `notesNow`) */
	goes?: true;
	/** The content an entry is about, by its key (a building's or a person's id, a kind of the land's
	 * resources, an item, `self`): the row of the islander's action pool it belongs to. */
	content( args: Readonly<Record<string, string>> ): string;
	/** the content that offers it at all, as everyone knows the island, whether or not it can be done
	 * now: an entry each, with the arguments that tell its rows apart (a way of taking, a use) */
	pool( p: Perception ): readonly ActivityChoice[];
}

/** A kind of building the player can place (buildings.ts). */
export interface BuildingDef {
	id: string;
	/** the disc it blocks (m, radius) */
	radius: number;
	/** the work it takes, game seconds of one islander's building */
	work: number;
	/** the items its site needs brought before any work on it, by kind; none: work alone. The one
	 * place a building's cost is written (the build bar reads it: ui/data/buildings.ts) */
	materials?: Readonly<Items>;
	/** the weight its store holds in all (kg), once built; none without */
	capacity?: number;
	/** what it runs on, once built (supply.ts): a supply (by id), the units of it used a game hour
	 * while it runs, the most it stores, and the game hours of it left below which it is running low
	 * (an event: supply.ts); none: it needs nothing to do what it does */
	runs?: { supply: string; perHour: number; most: number; low: number };
	/** while it runs: the degrees it adds to the air at its middle, falling in a straight line to
	 * none at `radius` (m) from it (warmth.ts) */
	warms?: { degrees: number; radius: number };
	/** while it runs: the light it gives, as far as `radius` (m) from it (drawn by the view) */
	lights?: { radius: number };
}

/** A number of a way of taking that may follow the size of the resource it takes from (the
 * roster's Resource `size`: a tree's scale, a culm's mean height in metres): a number, or a function
 * of the size. */
export type BySize = number | ( ( size: number ) => number );

/** A way of taking from a kind of the land's resources (resources.ts): what a unit of it gives, the
 * work a unit takes, which of the resource's two amounts it takes from, and how fast that grows back.
 * Felling a tree is one from its `left` (marked), coconuts one from what a palm `bears`. */
export interface YieldDef {
	/** the option it is at a resource of its kind (`do( id )`) */
	id: string;
	/** the land's kind of resource it takes from (the island's roster, Resource `kind`) */
	of: string;
	/** what a unit taken gives: `each` of an item, a whole number of at least one (by the
	 * resource's size: a pine's logs) */
	item: string;
	each: BySize;
	/** a unit's work, game seconds of an ordinary adult's (by the resource's size), and the attribute
	 * the work leans on */
	work: BySize;
	ability: Attribute;
	/** whether islanders may take it on their own; else only from a resource the player marked
	 * (marks.ts) */
	own: boolean;
	/** which amount: the resource's own (`left`: of the parts it is made of, the run of those that go
	 * first while each is at most `most` units) or what it bears (`bears`: at most `most` units on a
	 * whole one) */
	from: 'left' | 'bears';
	most: number;
	/** game seconds for a unit taken to come back; 0: never */
	regrow: number;
	/** how the body moves while it takes (OptionDef `motion`) */
	motion?: Motion;
	/** a way from `left` only: the sizes (shares of grown, rising, below 1) a unit that comes back
	 * grows through, a step each `regrow`, before it is grown (a felled tree's sapling); while it
	 * grows nothing is taken from the resource's `left` */
	sizes?: readonly number[];
}

/** A key of an islander's body beyond its core fields (body.ts): how a new body gets it, and how
 * a body loaded from a save gets it whole from what the save held (undefined: nothing). */
export interface BodyKeyDef {
	id: string;
	make( sim: Sim, body: Villager ): unknown;
	fill( saved: unknown, sim: Sim, body: Villager ): unknown;
	/** what the islander feels of it now: a word (its words `islander.felt.<id>.<word>`), or null
	 * for nothing; the perceived body holds it under the key's id (agent.ts) */
	felt?( sim: Sim, body: Villager ): string | null;
}

/** A state an islander can be in (states.ts): when it holds, from the body alone; what it does to
 * the abilities while it holds; and, while its own further condition holds too, the health it takes
 * a game day and the cause of death that harm is recorded as (health.ts). */
export interface StateDef {
	id: string;
	holds( body: Readonly<Villager> ): boolean;
	effects?: Effects;
	harm?: { while( body: Readonly<Villager> ): boolean; perDay: number; cause: string };
}

/** A kind of reaction to words heard (chat.ts): its id alone; what it reads as is the
 * catalogue's (`islander.reaction`). */
export interface ReactionDef {
	id: string;
}

/** Definitions to register together (a resource's need, item and options, say). */
export interface Content {
	needs?: readonly NeedDef[];
	items?: readonly ItemDef[];
	places?: readonly PlaceKindDef[];
	// (a subject of any kind: each option names its own, `optionsAt` hands it over)
	options?: readonly OptionDef<never>[];
	buildings?: readonly BuildingDef[];
	body?: readonly BodyKeyDef[];
	states?: readonly StateDef[];
	yields?: readonly YieldDef[];
	supplies?: readonly SupplyDef[];
	activities?: readonly ActivityDef[];
	reactions?: readonly ReactionDef[];
}

// the ids the perceived body holds beside the needs (agent.ts `perceive`)
const BODY_KEYS = [ 'health', 'feels', 'states', 'bag', 'load', 'loadLimit', 'doing' ];
// the body's core fields and the core's own keys (types.ts Villager, body.ts), which a key content
// declares on the body may not take
const CORE_FIELDS = [ 'id', 'name', 'look', 'sex', 'born', 'lifespan', 'pos', 'prev', 'facing', 'path', 'bag', 'action', 'last', 'needs', 'attributes', 'health', 'temperature', 'activity', 'stores', 'recent', 'knownDead', 'wake', 'mind' ];

const NEEDS: NeedDef[] = [];
const ITEMS: ItemDef[] = [];
const PLACES: PlaceKindDef[] = [];
const OPTIONS: OptionDef<never>[] = [];
const BUILDINGS: BuildingDef[] = [];
const BODY: BodyKeyDef[] = [];
const STATES: StateDef[] = [];
const YIELDS: YieldDef[] = [];
const SUPPLIES: SupplyDef[] = [];
const ACTIVITIES: ActivityDef[] = [];
const REACTIONS: ReactionDef[] = [];

// throws when a definition's id is taken, in the list or among the others registered with it
function check<T extends { id: string }>( list: readonly T[], defs: readonly T[] | undefined, what: string, same: ( a: T, b: T ) => boolean = ( a, b ) => a.id === b.id ): void {

	const all = [ ...list ];
	for ( const def of defs ?? [] ) {

		if ( all.some( ( d ) => same( d, def ) ) ) throw new Error( `${ what } ${ def.id } is registered twice` );
		all.push( def );

	}

}

function add<T>( list: T[], defs: readonly T[] | undefined ): void {

	for ( const def of defs ?? [] ) list.push( def );

}

function drop<T>( list: T[], defs: readonly T[] | undefined ): void {

	for ( const def of defs ?? [] ) {

		const i = list.indexOf( def );
		if ( i >= 0 ) list.splice( i, 1 );

	}

}

/** Register definitions, all of them or (when one cannot be) none; returns what takes them away
 * again. */
export function register( content: Content ): () => void {

	for ( const need of content.needs ?? [] ) if ( BODY_KEYS.includes( need.id ) ) throw new Error( `A need cannot be called ${ need.id }` );
	check( NEEDS, content.needs, 'The need' );
	for ( const item of content.items ?? [] ) if ( ! ( item.weight > 0 ) ) throw new Error( `The item ${ item.id } weighs nothing` );
	check( SUPPLIES, content.supplies, 'The supply' );
	const isSupply = ( id: string ) => SUPPLIES.some( ( s ) => s.id === id ) || ( content.supplies ?? [] ).some( ( s ) => s.id === id );
	for ( const item of content.items ?? [] ) for ( const supply in item.supplies ?? {} ) if ( ! isSupply( supply ) || ! ( item.supplies![ supply ] > 0 ) ) throw new Error( `The item ${ item.id } gives ${ supply }, which is no supply` );
	check( ITEMS, content.items, 'The item' );
	const isNeedHere = ( id: string ) => NEEDS.some( ( n ) => n.id === id ) || ( content.needs ?? [] ).some( ( n ) => n.id === id );
	for ( const item of content.items ?? [] ) for ( const need in item.answers ?? {} ) if ( ! isNeedHere( need ) || ! ( item.answers![ need ] > 0 ) ) throw new Error( `The item ${ item.id } answers ${ need }, which is no need` );
	check( PLACES, content.places, 'The place kind' );
	check( OPTIONS, content.options, 'The option', ( a, b ) => a.id === b.id && a.at === b.at );
	check( BUILDINGS, content.buildings, 'The building' );
	const isItem = ( id: string ) => ITEMS.some( ( i ) => i.id === id ) || ( content.items ?? [] ).some( ( i ) => i.id === id );
	for ( const b of content.buildings ?? [] ) for ( const kind in b.materials ?? {} ) if ( ! isItem( kind ) || ! ( b.materials![ kind ] >= 1 && Number.isInteger( b.materials![ kind ] ) ) ) throw new Error( `The building ${ b.id } needs ${ kind }, which is no item` );
	for ( const b of content.buildings ?? [] ) if ( b.runs && ( ! isSupply( b.runs.supply ) || ! ( b.runs.perHour > 0 && b.runs.most > 0 ) ) ) throw new Error( `The building ${ b.id } runs on ${ b.runs.supply }, which is no supply, or uses or stores none` );
	for ( const b of content.buildings ?? [] ) if ( ( b.warms || b.lights ) && ! b.runs ) throw new Error( `The building ${ b.id } warms or lights while it runs, and runs on nothing` );
	for ( const y of content.yields ?? [] ) if ( ! isItem( y.item ) ) throw new Error( `The way of taking ${ y.id } gives ${ y.item }, which is no item` );
	for ( const key of content.body ?? [] ) if ( CORE_FIELDS.includes( key.id ) ) throw new Error( `A key of the body cannot be called ${ key.id }` );
	check( BODY, content.body, 'The body\'s key' );
	check( STATES, content.states, 'The state' );
	check( YIELDS, content.yields, 'The way of taking', ( a, b ) => a.id === b.id && a.of === b.of );
	for ( const y of content.yields ?? [] ) {

		// (a number by size is checked where it is read: resources.ts `eachOf`, `workOf`)
		const each = typeof y.each === 'number' ? y.each : 1, work = typeof y.work === 'number' ? y.work : 1;
		if ( ! ( each >= 1 && Number.isInteger( each ) && y.most >= 1 && work > 0 && y.regrow >= 0 ) ) throw new Error( `The way of taking ${ y.id } gives nothing or takes no work` );
		if ( y.sizes && ( y.from !== 'left' || y.sizes.some( ( size, i ) => ! ( size > 0 && size < 1 && ( i === 0 || size > y.sizes![ i - 1 ] ) ) ) ) ) throw new Error( `The way of taking ${ y.id } grows back through sizes that do not rise below 1` );
		if ( [ ...OPTIONS, ...( content.options ?? [] ) ].some( ( o ) => o.id === y.id && o.at === y.of ) ) throw new Error( `The way of taking ${ y.id } is an option at ${ y.of } already` );

	}
	check( ACTIVITIES, content.activities, 'The activity' );
	check( REACTIONS, content.reactions, 'The reaction' );
	for ( const o of content.options ?? [] ) if ( YIELDS.some( ( y ) => y.id === o.id && y.of === o.at ) ) throw new Error( `The option ${ o.id } is a way of taking at ${ o.at } already` );
	add( NEEDS, content.needs );
	add( ITEMS, content.items );
	add( PLACES, content.places );
	add( OPTIONS, content.options );
	add( BUILDINGS, content.buildings );
	add( BODY, content.body );
	add( STATES, content.states );
	add( YIELDS, content.yields );
	add( SUPPLIES, content.supplies );
	add( ACTIVITIES, content.activities );
	add( REACTIONS, content.reactions );
	return () => {

		drop( NEEDS, content.needs );
		drop( ITEMS, content.items );
		drop( PLACES, content.places );
		drop( OPTIONS, content.options );
		drop( BUILDINGS, content.buildings );
		drop( BODY, content.body );
		drop( STATES, content.states );
		drop( YIELDS, content.yields );
		drop( SUPPLIES, content.supplies );
		drop( ACTIVITIES, content.activities );
		drop( REACTIONS, content.reactions );

	};

}

/** The needs, in the order registered. */
export function needs(): readonly NeedDef[] {

	return NEEDS;

}

export function isNeed( id: unknown ): id is string {

	return NEEDS.some( ( n ) => n.id === id );

}

/** The item with an id, or undefined. */
export function itemKind( id: unknown ): ItemDef | undefined {

	return ITEMS.find( ( i ) => i.id === id );

}

/** The needs an item answers when used, by id. */
export function answersOf( item: string | undefined ): string[] {

	return Object.keys( ( item !== undefined && itemKind( item )?.answers ) || {} );

}

/** The items, in the order registered. */
export function itemKinds(): readonly ItemDef[] {

	return ITEMS;

}

/** The kinds of place registered, in the order registered. */
export function placeKinds(): readonly PlaceKindDef[] {

	return PLACES;

}

/** The options at a kind of place, made for one place of it, by id in the order registered. */
export function optionsAt( at: string, subject: unknown ): Record<string, PlaceOption> {

	const options: Record<string, PlaceOption> = {};
	for ( const o of OPTIONS ) if ( o.at === at ) options[ o.id ] = ( o.make as ( subject: unknown ) => PlaceOption )( subject );
	return options;

}

/** Whether an option at any of the kinds of place named may be marked by the player (OptionDef
 * `marked`). */
export function markable( at: readonly string[], id: unknown ): boolean {

	return OPTIONS.some( ( o ) => o.id === id && at.includes( o.at ) && o.marked === true );

}

/** Whether whoever is at an option hears and sees nothing (OptionDef `unaware`). */
export function isUnaware( id: unknown ): boolean {

	return OPTIONS.some( ( o ) => o.id === id && o.unaware === true );

}

/** The kind of building with an id, or undefined. */
export function buildingKind( id: unknown ): BuildingDef | undefined {

	return BUILDINGS.find( ( b ) => b.id === id );

}

/** The kinds of building, in the order registered. */
export function buildingKinds(): readonly BuildingDef[] {

	return BUILDINGS;

}

/** The keys content declares on the body, in the order registered (body.ts reads them after the
 * core's own). */
export function bodyKeyDefs(): readonly BodyKeyDef[] {

	return BODY;

}

/** The states, in the order registered. */
export function states(): readonly StateDef[] {

	return STATES;

}

/** The ways of taking from a kind of resource, or from any, in the order registered. */
export function yieldsOf( kind?: string ): readonly YieldDef[] {

	return kind === undefined ? YIELDS : YIELDS.filter( ( y ) => y.of === kind );

}

/** The way of taking with an id from a kind of resource, or undefined. */
export function yieldOf( kind: string, id: unknown ): YieldDef | undefined {

	return YIELDS.find( ( y ) => y.of === kind && y.id === id );

}

/** How a body moves in the option `id` at a place of kind `at` (a resource's kind takes its way
 * of taking's, else the first option of that id registered), or undefined: it stands. */
export function motionOf( id: unknown, at?: string ): Motion | undefined {

	const way = at === undefined ? undefined : YIELDS.find( ( y ) => y.of === at && y.id === id );
	return way ? way.motion : OPTIONS.find( ( o ) => o.id === id )?.motion;

}

/** The supplies, in the order registered. */
export function supplyKinds(): readonly SupplyDef[] {

	return SUPPLIES;

}

/** The actions of the body, in the order registered. */
export function activityDefs(): readonly ActivityDef[] {

	return ACTIVITIES;

}

/** The action of the body with an id, or undefined. */
export function activityDef( id: unknown ): ActivityDef | undefined {

	return ACTIVITIES.find( ( a ) => a.id === id );

}

/** The kinds of reaction, in the order registered. */
export function reactionKinds(): readonly ReactionDef[] {

	return REACTIONS;

}

/** The kind of reaction with an id, or undefined. */
export function reactionKind( id: unknown ): ReactionDef | undefined {

	return REACTIONS.find( ( r ) => r.id === id );

}
