import { bagOf, count, spend, takeMoves, watchMoves } from './items.ts';
import { findPath, goalAt, placeGoal } from './path.ts';
import { placeById, placesAt } from './places.ts';
import type { DoArgs, Place, Start } from './places.ts';
import { itemKind } from './registry.ts';
import type { ArgsOf, Schema } from './schema.ts';
import type { Sim } from './Sim.ts';
import type { ActionCall, ActionResult, ActionState, EntityId, Items, Outcome, Vec2, Villager } from './types.ts';

// The four actions an islander acts through, registered as the agent's tools.
//
// - go( { place } ): walk to a place or a person, named by its id, never a point; it keeps after a
//   person who moves until beside them
// - wait( { seconds } ): stand for a while
// - do( { action, place?, item?, count? } ): run an option of a place the islander stands at
//   (places.ts): the one `place` names, else the first that offers it
// - use( { item, use? } ): run a use of a carried item (registry.ts ItemDef); the first unless one
//   is named
//
// A new action replaces the one under way (a refused one replaces nothing); stopping is not an
// action. An action with duration is Villager.action and advances per tick; an instant one is done
// at once. Every call ends in one of a few outcomes (events.ts), which the activity it belongs to
// goes on from (Villager.last, activities.ts) and the session hears as an event; a tool's own
// result says whether the action began (or what it did, when instant).
//
// The condition an action under way needs is declared by its tool (`holds`) and checked in one
// place (`holdAction`) every tick before the body walks or the action advances, so the rules for an
// option under way need not check it again.

export interface Tool<S extends Schema = Schema> {
	/** checked at the entrance before it begins (schema.ts) */
	readonly args: S;
	/** the mind's (speaking, what it keeps): it runs beside the action under way, replaces nothing,
	 * and what it did is an event of its own, never Villager.last */
	readonly mind?: true;
	/** the arguments completed from where the body stands, before it begins (`do`: the place that
	 * offers the option), so the call kept and perceived names them */
	complete?( sim: Sim, body: Villager, args: ArgsOf<S> ): ArgsOf<S>;
	/** Begin on a body: refused (and nothing changed), done at once, or under way for `seconds`
	 * (null: until it ends itself), walking `path` where it walks. It must not touch the body's
	 * action or path: a new action replaces the one under way only once it has begun. */
	start( sim: Sim, body: Villager, args: ArgsOf<S> ): Start | { ok: true; seconds: null; path: Vec2[] };
	/** Whether it can go on: null, or why not (it then ends interrupted). Without it, it always
	 * can. */
	holds?( sim: Sim, body: Villager, args: ArgsOf<S> ): string | null;
	/** A tick of it under way, after its condition held and the body walked: a result ends it. */
	step?( sim: Sim, body: Villager, args: ArgsOf<S>, action: ActionState ): ActionResult | null;
}

export type ToolRegistry = ReadonlyMap<string, Tool>;

/** Its outcome comes when it ends. */
const UNDER_WAY: ActionResult = { ok: true, value: 'under way' };

/** An action ends, an instant one is done, or one under way is replaced: its activity goes on from
 * how, but never from a replacement (the new action's own outcome comes). */
function end( sim: Sim, body: Villager, call: ActionCall, outcome: Outcome, result: ActionResult, moved?: Record<EntityId, Items> ): ActionResult {

	body.action = null;
	body.path = null;
	if ( outcome !== 'replaced' ) body.last = { call, outcome, result };
	sim.emit( moved ? { kind: 'outcome', tick: sim.state.systems.clock.tick, who: body.id, call, outcome, result, moved } : { kind: 'outcome', tick: sim.state.systems.clock.tick, who: body.id, call, outcome, result } );
	return result;

}

/** A call refused: it changes nothing and replaces nothing, but it is how the last action ended
 * (not so for the `mind`'s). The body is null when the islander is no longer on the island (a late
 * answer). */
export function refuse( sim: Sim, body: Villager | null, who: EntityId, call: ActionCall, reason: string, mind = false ): ActionResult {

	const result: ActionResult = { ok: false, reason };
	if ( body && ! mind ) body.last = { call, outcome: 'refused', result };
	sim.emit( { kind: 'outcome', tick: sim.state.systems.clock.tick, who, call, outcome: 'refused', result } );
	return result;

}

/** Something else takes the body over (a new action; the debug panel's walk). A body still lying
 * where it came to (Villager.lying) gets up for it. */
export function stopAction( sim: Sim, body: Villager ): void {

	if ( body.action ) end( sim, body, body.action.call, 'replaced', { ok: false, reason: 'replaced' } );
	body.path = null;
	body.lying = false;

}

export function interruptAction( sim: Sim, body: Villager, reason: string ): void {

	if ( body.action ) end( sim, body, body.action.call, 'interrupted', { ok: false, reason } );

}

// ------------------------------------------------------------------ the four actions

const GO = { place: { type: 'text' } } as const;
const WAIT = { seconds: { type: 'positive' } } as const;
const DO = { action: { type: 'text' }, place: { type: 'text', optional: true }, item: { type: 'text', optional: true }, count: { type: 'count', optional: true } } as const;
const USE = { item: { type: 'text' }, use: { type: 'text', optional: true } } as const;

const go: Tool<typeof GO> = {
	args: GO,
	start: ( sim, body, args ) => {

		const place = placeById( sim, body, args.place );
		if ( ! place ) return { ok: false, reason: `there is no place called ${ args.place }` };
		const goal = placeGoal( sim.grid, place );
		const path = goal && findPath( sim.grid, body.pos, goal );
		if ( ! path ) return { ok: false, reason: `no way to the ${ place.id }` };
		if ( path.length === 0 ) return { ok: true, value: `already at the ${ place.id }` };
		return { ok: true, seconds: null, path };

	},
	holds: ( sim, body, args ) => placeById( sim, body, args.place ) ? null : `${ args.place } is gone`,
	step: ( sim, body, args ) => {

		// there: `holds` found it this tick
		const place = placeById( sim, body, args.place ) as Place;
		if ( place.moves !== undefined ) {

			// a person: find the way again whenever it no longer ends at it
			const tail = body.path?.[ body.path.length - 1 ];
			if ( tail ? place.distance( tail ) > place.moves : ! place.reaches( sim.grid.indexAt( body.pos.x, body.pos.z ) ) ) {

				const goal = placeGoal( sim.grid, place );
				const path = goal && findPath( sim.grid, body.pos, goal );
				body.path = path && path.length > 0 ? path : null;
				if ( body.path ) return null;

			}

		}
		if ( body.path ) return null;
		const k = sim.grid.indexAt( body.pos.x, body.pos.z );
		return place.reaches( k ) ? { ok: true, value: `arrived at the ${ place.id }` } : { ok: false, reason: 'could not get there' };

	},
};

const wait: Tool<typeof WAIT> = {
	args: WAIT,
	start: ( _sim, _body, args ) => ( { ok: true, seconds: Math.ceil( args.seconds ) } ),
	step: ( sim, _body, _args, action ) => action.until !== null && sim.state.systems.clock.tick >= action.until ? { ok: true, value: 'waited' } : null,
};

const use: Tool<typeof USE> = {
	args: USE,
	start: ( sim, body, args ) => {

		const kind = itemKind( args.item );
		if ( ! kind ) return { ok: false, reason: `there is no item called ${ args.item }` };
		if ( count( body.bag, args.item ) === 0 ) return { ok: false, reason: `no ${ args.item } in the bag` };
		const uses = kind.uses;
		const how = args.use ?? Object.keys( uses )[ 0 ];
		if ( ! Object.hasOwn( uses, how ) ) return { ok: false, reason: `a ${ args.item } is not for ${ how }` };
		// a use that fails changes nothing, and is refused like any call that does not begin
		const result = uses[ how ]( body );
		if ( result.ok ) spend( sim, bagOf( sim, body ), args.item, 1 );
		return result;

	},
};

const offers = ( p: Place, action: string ) => Object.hasOwn( p.options, action );

const doAction: Tool<typeof DO> = {
	args: DO,
	// the place named, else one stood at that offers it now, first: a built building keeps the work
	// on it closed (content/build.ts), so that does not take the place of its kind's options
	complete: ( sim, body, args ) => {

		if ( args.place !== undefined ) return args;
		const here = placesAt( sim, body );
		const place = here.find( ( p ) => offers( p, args.action ) && p.options[ args.action ].open( sim ) ) ?? here.find( ( p ) => offers( p, args.action ) );
		const { action, ...rest } = args;
		return place ? { action, place: place.id, ...rest } : args;

	},
	start: ( sim, body, args ) => {

		const here = placesAt( sim, body );
		const place = args.place === undefined ? undefined : here.find( ( p ) => p.id === args.place );
		if ( args.place !== undefined && ! place ) return { ok: false, reason: `not at ${ args.place }` };
		if ( here.length === 0 ) return { ok: false, reason: 'not at any place' };
		if ( ! place ) return { ok: false, reason: `nothing here offers ${ args.action }` };
		if ( ! offers( place, args.action ) ) return { ok: false, reason: `${ place.id } does not offer ${ args.action }` };
		return place.options[ args.action ].start( sim, body, args as DoArgs );

	},
	// its place still there and still offering it (a built site keeps `build`, closed: its other
	// builders end done on their next step), and the option's own condition
	holds: ( sim, body, args ) => {

		const place = placeById( sim, body, args.place );
		if ( ! place ) return `${ args.place } is gone`;
		if ( ! offers( place, args.action ) ) return `${ place.id } no longer offers ${ args.action }`;
		const option = place.options[ args.action ];
		if ( option.holds ) return option.holds( sim, body, args as DoArgs );
		return place.reaches( sim.grid.indexAt( body.pos.x, body.pos.z ) ) ? null : `no longer at ${ place.id }`;

	},
	step: ( sim, body, args, action ) => {

		// there, and offering it: `holds` found them this tick
		const option = ( placeById( sim, body, args.place ) as Place ).options[ args.action ];
		const done = option.during?.( sim, body, args as DoArgs );
		if ( done ) return done;
		if ( action.until === null || sim.state.systems.clock.tick < action.until ) return null;
		return option.finish ? option.finish( sim, body, args as DoArgs ) : { ok: true };

	},
};

export const ACTIONS: ToolRegistry = new Map<string, Tool>( [
	[ 'go', go as unknown as Tool ],
	[ 'wait', wait as unknown as Tool ],
	[ 'do', doAction as unknown as Tool ],
	[ 'use', use as unknown as Tool ],
] );

/** Run a call whose arguments the entrance checked (agent.ts `act`). */
export function run( sim: Sim, body: Villager, name: string, tool: Tool, given: ArgsOf<Schema> ): ActionResult {

	const args = tool.complete ? tool.complete( sim, body, given ) : given;
	const call: ActionCall = { tool: name, args };
	// what an instant action moves between bags is its outcome's (items.ts)
	if ( ! tool.mind ) watchMoves( sim );
	const begun = tool.start( sim, body, args );
	const moved = tool.mind ? undefined : takeMoves( sim );
	if ( ! begun.ok ) return refuse( sim, body, body.id, call, begun.reason, tool.mind );
	if ( tool.mind ) return begun;
	stopAction( sim, body );
	if ( ! ( 'seconds' in begun ) ) return end( sim, body, call, 'done', begun, moved );
	body.path = 'path' in begun ? begun.path : null;
	body.action = { call, until: begun.seconds === null ? null : sim.state.systems.clock.tick + begun.seconds };
	sim.emit( { kind: 'began', tick: sim.state.systems.clock.tick, who: body.id, call } );
	return UNDER_WAY;

}

/** Every tick before the body walks: walking is how `go` and a follow advance. */
export function holdAction( sim: Sim, body: Villager ): void {

	const action = body.action;
	if ( ! action ) return;
	const why = toolOf( action.call.tool ).holds?.( sim, body, action.call.args as ArgsOf<Schema> ) ?? null;
	if ( why !== null ) end( sim, body, action.call, 'interrupted', { ok: false, reason: why } );

}

/** One tick of the action under way, after `holdAction` and the body's walk. */
export function advanceAction( sim: Sim, body: Villager ): void {

	const action = body.action;
	if ( ! action ) return;
	const call = action.call, tool = toolOf( call.tool ), args = call.args as ArgsOf<Schema>;
	// what a finish brings or spends is the outcome's (items.ts)
	const finishing = action.until !== null && sim.state.systems.clock.tick >= action.until;
	if ( finishing ) watchMoves( sim );
	const result = tool.step?.( sim, body, args, action ) ?? null;
	const moved = finishing ? takeMoves( sim ) : undefined;
	if ( result ) end( sim, body, call, result.ok ? 'done' : 'failed', result, moved );

}

// Every action under way began through ACTIONS: a change to the actions is a change of the save's
// shape, and a save of another format is never loaded as it is (../save.ts).
function toolOf( name: string ): Tool {

	const tool = ACTIONS.get( name );
	if ( ! tool ) throw new Error( `No tool named ${ name }` );
	return tool;

}

/** After the ground changed: each walking body's way, to the same place or point. */
export function findWaysAgain( sim: Sim ): void {

	for ( const body of sim.state.villagers ) {

		if ( ! body.path ) continue;
		const call = body.action?.call;
		const place = call?.tool === 'go' ? placeById( sim, body, ( call.args as ArgsOf<typeof GO> ).place ) : null;
		const goal = place ? placeGoal( sim.grid, place ) : goalAt( sim.grid, body.path[ body.path.length - 1 ] );
		const path = goal && findPath( sim.grid, body.pos, goal );
		// no way any more: the walk ends here (a `go` then ends as not arrived)
		body.path = path && path.length > 0 ? path : null;

	}

}

/** For a readout: "go chest1", "do gather shrub:510,500", "wait 600". */
export function describeCall( call: ActionCall ): string {

	const args = typeof call.args === 'object' && call.args !== null ? Object.values( call.args ) : [];
	return [ call.tool, ...args.filter( ( value ) => value !== undefined ).map( String ) ].join( ' ' );

}

export type { DoArgs };
