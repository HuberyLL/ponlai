import { ACTIONS, run, stopAction } from './actions.ts';
import type { Perception } from './agent.ts';
import { activityDef, activityDefs } from './registry.ts';
import type { ActivityChoice, ActivityStep } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { ActionResult, ActivityState, Items, Villager } from './types.ts';

// The body's actions: what an islander can do now, one step at a time, and carrying one out.
//
// An action is one thing a content offers (registry.ts ActivityDef), done where the islander
// stands; going to a content is an action of its own (`approach`). The kinds are content
// (content/actions.ts): this module names none. An agent picks one (agent.ts `Agent.choose`); which
// pile and which way round are the game's to work out, with the four actions (actions.ts).
//
// The options (`choicesFor`), made from what the islander perceives and nothing else:
//
// - What CAN be done now, never what should be: someone who is not hungry may eat. Each choice
//   between things that differ is an entry of its own (which fire, which item).
// - Nothing is left out for having failed. What only the doing finds out (someone took the last of
//   it first, the one handed to has no room) fails, and its reason is in what the islander
//   remembers (events.ts `finished`).
// - Resting is always there, so the options are never empty.

/** the least time from setting out on one thing to being asked for the next (game seconds: a second
 * on screen), so an agent that picks things over in an instant without end is not asked without
 * end */
export const PACE = 60;
/** the actions in a row that may fail before the activity does */
const MISSES = 3;

export interface Choice extends ActivityChoice {
	id: string;
	does: string;
	doing?: true;
}

/** Its kind, then its arguments in their order ('fuel campfire1 branch'), so it stays the same from
 * one list to the next. */
export function activityId( does: string, args: Readonly<Record<string, string>> ): string {

	// an argument left out is no part of it
	return [ does, ...( activityDef( does )?.args ?? Object.keys( args ) ).map( ( name ) => args[ name ] ).filter( ( value ) => value !== undefined ) ].join( ' ' );

}

// every action there is something of to do now, as the islander knows it
const there = ( p: Perception ): Choice[] => activityDefs().flatMap( ( def ) => def.list( p ).map( ( choice ) => ( { id: activityId( def.id, choice.args ), does: def.id, ...choice } ) ) );

export const contentOf = ( c: Pick<Choice, 'does' | 'args'> ): string => activityDef( c.does )!.content( c.args );

// the one under way first, marked
function withDoing( body: Villager, list: readonly Choice[] ): Choice[] {

	const doing = body.activity;
	if ( ! doing ) return [ ...list ];
	const id = activityId( doing.does, doing.args ), same = list.find( ( c ) => c.id === id );
	return [ { ...( same ?? { id, does: doing.does, args: { ...doing.args } } ), doing: true }, ...list.filter( ( c ) => c !== same ) ];

}

/** What an islander can do now, from what it perceives. */
export function choicesFor( _sim: Sim, body: Villager, p: Perception ): Choice[] {

	return withDoing( body, there( p ) );

}

function begin( sim: Sim, body: Villager, { does, args }: Pick<Choice, 'does' | 'args'> ): void {

	body.activity = { does, args: { ...args }, since: sim.state.systems.clock.tick, did: {}, ran: false, misses: 0, bag: { ...body.bag } };

}

// what came into the bag (above 0) and went out of it since an action began; undefined when nothing
// did
function changed( body: Villager, doing: ActivityState ): Items | undefined {

	const out: Items = {};
	for ( const item of new Set( [ ...Object.keys( doing.bag ), ...Object.keys( body.bag ) ] ) ) {

		const n = ( body.bag[ item ] ?? 0 ) - ( doing.bag[ item ] ?? 0 );
		if ( n !== 0 ) out[ item ] = n;

	}
	return Object.keys( out ).length > 0 ? out : undefined;

}

/** The islander sets out to do the activity with an id: checked against the options as they are
 * now, so an answer that comes late to something that can no longer be done is refused. */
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
	const event = { kind: 'finished' as const, tick, who: body.id, does: doing.does, args: doing.args, outcome, since: doing.since, ...moved && { changed: moved }, ...doing.got && { got: doing.got }, ...doing.pile && { pile: doing.pile }, ...doing.saw && { saw: doing.saw } };
	body.activity = null;
	if ( outcome !== 'interrupted' ) body.wake.after = Math.max( body.wake.after, doing.since + PACE );
	sim.emit( reason === undefined ? event : { ...event, reason } );

}

/** Something else takes the islander over: another activity, a call from outside one (agent.ts
 * `act`), its death. Its action is the caller's to stop. */
export function interruptActivity( sim: Sim, body: Villager, reason: string ): void {

	const doing = body.activity;
	if ( ! doing ) return;
	settle( body, doing );
	finish( sim, body, doing, 'interrupted', reason );

}

/** Each tick the islander stands idle at an activity: its kind's `step` says what comes next from
 * where the world truly stands, so a chest believed full and found empty is found out there. A step
 * that could not be done is asked about once more: one that then differs gets round it, the same
 * one again, or MISSES in a row, ends the activity as could not be done. Whoever is in a talk
 * begins no next step until it is out of it (talk.ts); an activity whose last step is done ends all
 * the same. */
export function stepActivity( sim: Sim, body: Villager ): void {

	const doing = body.activity, held = sim.talks.has( body.id );
	if ( ! doing || body.action || body.path || ( held && doing.ran && ! body.last!.result.ok ) ) return;
	const hurdle = settle( body, doing );
	let step: ActivityStep = activityDef( doing.does )!.step( sim, body, doing );
	if ( ! ( 'end' in step ) && hurdle !== null && ( doing.misses >= MISSES || JSON.stringify( step ) === JSON.stringify( body.last!.call ) ) ) step = { end: 'failed', reason: hurdle };
	if ( 'end' in step ) {

		finish( sim, body, doing, step.end, step.end === 'failed' ? hurdle ?? step.reason : step.end === 'interrupted' ? step.reason : undefined );
		return;

	}
	if ( held ) return;

	doing.ran = true;
	const result = run( sim, body, step.tool, ACTIONS.get( step.tool )!, step.args as never );
	// done at once: over in the same tick where nothing more is to do, before what came of it is
	// told (Sim.ts `emitResult`)
	if ( ! result.ok || body.action || body.path ) return;
	settle( body, doing );
	step = activityDef( doing.does )!.step( sim, body, doing );
	if ( 'end' in step && step.end === 'done' ) finish( sim, body, doing, 'done' );

}
