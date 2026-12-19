import { ACTIONS, run, stopAction } from './actions.ts';
import type { Perception } from './agent.ts';
import { activityDef, activityDefs } from './registry.ts';
import type { ActivityChoice, ActivityStep } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { ActionResult, ActivityState, Items, Villager } from './types.ts';

// The body's actions: what an islander can do now, one step at a time, and carrying one out.
//
// An action is one thing a content offers (registry.ts ActivityDef `content`: a building, a kind of
// the land's resources, a mark, the items on the ground, a person, an item carried, the islander
// itself), done where the islander stands; going to a content is an action of its own (`approach`).
// The kinds are content (content/actions.ts): this module names none. An agent picks one (agent.ts
// `Agent.choose`); which pile and which way round are the game's to work out, with the five
// actions (actions.ts).
//
// The options (`choicesFor`), made from what the islander perceives and nothing else:
//
// - What CAN be done now, never what should be: someone who is not hungry may eat. Each choice
//   between things that differ is an entry of its own (which fire, which item).
// - Only what the islander's action pool has open (types.ts Mind `disabled`): its mind may disable a
//   row of a content, or a whole content, and enable it again (mind.ts). The pool itself is what
//   each content offers at all (ActivityDef `pool`), as everyone knows the island.
// - Nothing is left out for having failed: an option says only that it can be done now, reckoned
//   from what the islander sees (a resource with nothing left, a store with no room, a bed someone
//   sleeps in, a bag too full is no option). What only the doing finds out (someone took the last
//   of it first, the one handed to has no room) fails, and its reason is in what the islander
//   remembers (events.ts `finished`). Resting is always there, so the options are never empty.
// - What is under way is on it, marked `doing`: picking it goes on with it.
// - An entry's id is its kind and its arguments, in order ('fuel campfire1 branch'), so it stays the
//   same from one list to the next.
//
// Picking (`choose`, a tool of the entrance: agent.ts `act`) checks the id against the options as
// they are now: an answer that comes late to something that can no longer be done is refused. The
// action under way ends interrupted and the new one begins.
//
// Carrying out (`stepActivity`, each tick the islander stands idle at one): the kind's `step` says
// what comes next from where the world truly stands, so a chest believed full and found empty is
// found out there. One step a tick runs. One that could not be done is asked about once more: a
// step that then differs gets round it, the same one again, or MISSES in a row, ends the action as
// could not be done, with the step's reason. An action ends done, failed or interrupted, each an
// event (events.ts `finished`, with what came into the bag and went out of it, and when it began);
// its state is the islander's (Villager.activity), saved, so a loaded game goes on with it. One
// over in an instant (a thing put down) has the next asked for only PACE game seconds after it
// began, so an agent that picks such things without end is not asked without end.

/** the least time from setting out on one thing to being asked for the next (game seconds: a second
 * on screen) */
export const PACE = 60;
/** the actions in a row that may fail before the activity does */
const MISSES = 3;

/** An entry of the list: its id, its kind and arguments (registry.ts ActivityChoice), and whether
 * it is under way. */
export interface Choice extends ActivityChoice {
	id: string;
	does: string;
	doing?: true;
}

/** An activity's id: its kind, then its arguments in their order. */
export function activityId( does: string, args: Readonly<Record<string, string>> ): string {

	// (an argument left out is no part of it)
	return [ does, ...( activityDef( does )?.args ?? Object.keys( args ) ).map( ( name ) => args[ name ] ).filter( ( value ) => value !== undefined ) ].join( ' ' );

}

// every action there is something of to do now, as the islander knows it
const there = ( p: Perception ): Choice[] => activityDefs().flatMap( ( def ) => def.list( p ).map( ( choice ) => ( { id: activityId( def.id, choice.args ), does: def.id, ...choice } ) ) );

/** Whether a row of an islander's action pool is open to its body: neither the content nor that
 * kind of action of it is disabled (types.ts Mind `disabled`). */
export const isEnabled = ( disabled: readonly string[], content: string, does: string ): boolean => ! disabled.includes( content ) && ! disabled.includes( `${ content } ${ does }` );

/** The content an entry is about (registry.ts ActivityDef `content`). */
export const contentOf = ( c: Pick<Choice, 'does' | 'args'> ): string => activityDef( c.does )!.content( c.args );

/** Every row of an islander's action pool, from what it perceives: each content's key alone, and
 * each with a kind of action of it ('chest1 deposit'), as its mind names them (mind.ts). */
export function poolRows( p: Perception ): Set<string> {

	const rows = new Set<string>();
	for ( const def of activityDefs() ) for ( const entry of def.pool?.( p ) ?? [] ) {

		const content = def.content( entry.args );
		rows.add( content ).add( `${ content } ${ def.id }` );

	}
	return rows;

}

// those with the one under way first, marked
function withDoing( body: Villager, list: readonly Choice[] ): Choice[] {

	const doing = body.activity;
	if ( ! doing ) return [ ...list ];
	const id = activityId( doing.does, doing.args ), same = list.find( ( c ) => c.id === id );
	return [ { ...( same ?? { id, does: doing.does, args: { ...doing.args } } ), doing: true }, ...list.filter( ( c ) => c !== same ) ];

}

/** What an islander can do now, from what it perceives (see the header). */
export function choicesFor( _sim: Sim, body: Villager, p: Perception ): Choice[] {

	return withDoing( body, there( p ).filter( ( c ) => isEnabled( body.mind.disabled, contentOf( c ), c.does ) ) );

}

function begin( sim: Sim, body: Villager, { does, args }: Pick<Choice, 'does' | 'args'> ): void {

	body.activity = { does, args: { ...args }, since: sim.state.systems.clock.tick, did: {}, ran: false, misses: 0, bag: { ...body.bag } };

}

// what came into the bag and went out of it since an action began, by item: none when nothing did
function changed( body: Villager, doing: ActivityState ): Items | undefined {

	const out: Items = {};
	for ( const item of new Set( [ ...Object.keys( doing.bag ), ...Object.keys( body.bag ) ] ) ) {

		const n = ( body.bag[ item ] ?? 0 ) - ( doing.bag[ item ] ?? 0 );
		if ( n !== 0 ) out[ item ] = n;

	}
	return Object.keys( out ).length > 0 ? out : undefined;

}

/** The islander sets out to do the activity with an id (see the header): what it sets out to do,
 * or why not. One under way stays under way when it is picked again. */
export function choose( sim: Sim, body: Villager, id: string, p: Perception ): ActionResult {

	const choice = choicesFor( sim, body, p ).find( ( c ) => c.id === id );
	if ( ! choice ) return { ok: false, reason: `${ id } cannot be done now` };
	if ( choice.doing ) return { ok: true, value: `goes on: ${ id }` };
	interruptActivity( sim, body, `chose ${ id }` );
	stopAction( sim, body );
	begin( sim, body, choice );
	sim.emit( { kind: 'chose', tick: sim.state.systems.clock.tick, who: body.id, does: choice.does, args: { ...choice.args } } );
	return { ok: true, value: id };

}

// what came of the activity's last action, once it has ended: why it could not be done, or null
function settle( body: Villager, doing: ActivityState ): string | null {

	if ( ! doing.ran || body.action || body.path ) return null;
	const { call, result } = body.last!, { handles } = activityDef( doing.does )!;
	doing.ran = false;
	if ( ! result.ok ) {

		doing.misses ++;
		return result.reason;

	}

	doing.misses = 0;
	const what = call.tool === 'do' ? ( call.args as { action: string } ).action : call.tool;
	if ( what !== 'go' ) doing.did[ what ] = ( doing.did[ what ] ?? 0 ) + 1;
	if ( call.tool === 'do' && ( handles === true || handles === what ) ) doing.got = ( doing.got ?? 0 ) + ( ( call.args as { count?: number } ).count ?? 1 );
	return null;

}

function finish( sim: Sim, body: Villager, doing: ActivityState, outcome: 'done' | 'failed' | 'interrupted', reason?: string ): void {

	const tick = sim.state.systems.clock.tick, moved = changed( body, doing );
	const event = { kind: 'finished' as const, tick, who: body.id, does: doing.does, args: doing.args, outcome, since: doing.since, ...moved && { changed: moved }, ...doing.got && { got: doing.got } };
	body.activity = null;
	if ( outcome !== 'interrupted' ) body.wake.after = Math.max( body.wake.after, doing.since + PACE );
	sim.emit( reason === undefined ? event : { ...event, reason } );

}

/** The activity under way ends because something else takes the islander over: another activity, a
 * call from outside one (agent.ts `act`), its death. Its action is the caller's to stop. */
export function interruptActivity( sim: Sim, body: Villager, reason: string ): void {

	const doing = body.activity;
	if ( ! doing ) return;
	settle( body, doing );
	finish( sim, body, doing, 'interrupted', reason );

}

/** The next step of the action under way, while no action of it runs (see the header). */
export function stepActivity( sim: Sim, body: Villager ): void {

	const doing = body.activity;
	if ( ! doing || body.action || body.path ) return;
	const hurdle = settle( body, doing );
	let step: ActivityStep = activityDef( doing.does )!.step( sim, body, doing );
	if ( ! ( 'end' in step ) && hurdle !== null && ( doing.misses >= MISSES || JSON.stringify( step ) === JSON.stringify( body.last!.call ) ) ) step = { end: 'failed', reason: hurdle };
	if ( 'end' in step ) {

		finish( sim, body, doing, step.end, step.end === 'failed' ? hurdle ?? step.reason : step.end === 'interrupted' ? step.reason : undefined );
		return;

	}

	doing.ran = true;
	run( sim, body, step.tool, ACTIONS.get( step.tool )!, step.args as never );

}
