import { ACTIONS, run, stopAction } from './actions.ts';
import type { Perception } from './agent.ts';
import { activityDef, activityDefs } from './registry.ts';
import type { ActivityChoice, ActivityStep } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { ActionResult, ActivityState, Plan, Villager } from './types.ts';

// The activities: what an islander can do now as a list of concrete things, and carrying one out.
//
// An activity is something a person would name: eat a coconut, carry the logs lying about to the
// bed's site, fell that marked pine, go over to someone, wait a while. An agent picks one
// (agent.ts `Agent.choose`); which pile, which way round, how many trips are the game's to work
// out, with the five actions (actions.ts). The kinds of activity are content (registry.ts
// ActivityDef, today's in content/): this module names none.
//
// The list (`choicesFor`), made from what the islander perceives and nothing else:
//
// - It holds what CAN be done, never what should be: someone who is not hungry may eat. Every
//   choice between things that differ is an entry of its own (which fire, branches or logs, from
//   the ground or out of the chest); what is settled in carrying it out are only choices that cost
//   nobody anything (the nearest of several piles of the same item, the way round).
// - An entry's id is its kind and its arguments, in order, the broadest first ('feed campfire1
//   branch ground'), so it stays the same from one list to the next, and the beginning of an id
//   names a group ('feed campfire1', 'fell').
// - An activity that could not be done is left out for COOLING game seconds (`Villager.couldNot`).
// - The islander's plan then removes the entries it sets aside and moves forward those it puts
//   first (`planned`; mind.ts), each by an id or the beginning of one. What names nothing on the
//   list is passed over.
// - Past LIST_MOST entries it is trimmed (`trimmed`): the kind with the most entries loses its
//   last, again and again (those the player asked for after the others), so no kind is ever
//   crowded out by another. What the plan puts first and what is under way are not trimmed.
// - What is under way is on it, marked `doing`: picking it goes on with it. A kind that declares
//   itself `always` there (waiting) is never removed, so the list is never empty.
//
// Picking (`choose`, a tool of the entrance: agent.ts `act`) checks the id against the list as it
// is now, before the trimming: an answer that comes late to something that can no longer be done is
// refused. The activity under way ends interrupted and the new one begins.
//
// Carrying out (`stepActivity`, each tick the islander stands idle at one): the kind's `step` says
// what comes next from where the world truly stands, so a chest believed full and found empty is
// found out there. One action a tick runs. One that could not be done is asked about once more: a
// step that then differs gets round it (another pile), the same one again, or MISSES in a row, ends
// the activity as could not be done, with the action's reason. An activity ends done, failed or
// interrupted, each an event (events.ts `finished`); its state is the islander's
// (Villager.activity), saved, so a loaded game goes on with it. One over in an instant (a thing put
// down, sleep with nothing to sleep off) has the next asked for only PACE game seconds after it
// began, so an agent that picks such things without end is not asked without end.

/** how long an activity that could not be done is not offered again (game seconds: half a minute
 * on screen) */
export const COOLING = 30 * 60;
/** the least time from setting out on one thing to being asked for the next (game seconds: a second
 * on screen) */
export const PACE = 60;
/** the most entries a list has */
export const LIST_MOST = 40;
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

	return [ does, ...( activityDef( does )?.args ?? Object.keys( args ) ).map( ( name ) => args[ name ] ) ].join( ' ' );

}

/** Whether an entry of a plan names an activity: by its id, or by the beginning of it. */
export function isNamed( entry: string, id: string ): boolean {

	return id === entry || id.startsWith( `${ entry } ` );

}

// every activity that can be done now as the islander knows it, less those it has just failed at
function open( body: Villager, p: Perception, tick: number ): Choice[] {

	const list: Choice[] = [];
	for ( const def of activityDefs() ) for ( const choice of def.list( p ) ) {

		const id = activityId( def.id, choice.args );
		if ( ! def.always && ( body.couldNot[ id ] ?? 0 ) > tick ) continue;
		list.push( { id, does: def.id, ...choice } );

	}

	const doing = body.activity;
	if ( ! doing ) return list;
	const id = activityId( doing.does, doing.args ), same = list.find( ( c ) => c.id === id );
	return [ { ...( same ?? { id, does: doing.does, args: { ...doing.args } } ), doing: true }, ...list.filter( ( c ) => c !== same ) ];

}

/** A list as a plan leaves it (see the header). */
export function planned( list: readonly Choice[], plan: Plan ): Choice[] {

	const left = list.filter( ( c ) => activityDef( c.does )?.always || ! plan.not.some( ( entry ) => isNamed( entry, c.id ) ) );
	const first = plan.first.flatMap( ( entry ) => left.filter( ( c ) => isNamed( entry, c.id ) ) );
	return [ ...new Set( [ ...first, ...left ] ) ];

}

/** A list cut to at most `most` entries (see the header). */
export function trimmed( list: readonly Choice[], plan: Plan, most = LIST_MOST ): Choice[] {

	const left = [ ...list ];
	const kept = ( c: Choice ) => c.doing || activityDef( c.does )?.always || plan.first.some( ( entry ) => isNamed( entry, c.id ) );
	while ( left.length > most ) {

		const counts = new Map<string, number>();
		for ( const c of left ) if ( ! kept( c ) ) counts.set( c.does, ( counts.get( c.does ) ?? 0 ) + 1 );
		let largest: string | undefined;
		for ( const [ does, n ] of counts ) if ( largest === undefined || n > counts.get( largest )! ) largest = does;
		if ( largest === undefined ) break;
		const of = left.filter( ( c ) => c.does === largest && ! kept( c ) ), unasked = of.filter( ( c ) => ! c.asked );
		left.splice( left.indexOf( ( unasked.length > 0 ? unasked : of ).pop()! ), 1 );

	}

	return left;

}

/** What an islander can do now, from what it perceives, as its plan leaves it and trimmed. */
export function choicesFor( sim: Sim, body: Villager, p: Perception ): Choice[] {

	return trimmed( planned( open( body, p, sim.state.systems.clock.tick ), body.mind.plan ), body.mind.plan );

}

/** The islander sets out to do the activity with an id (see the header): what it sets out to do,
 * or why not. One under way stays under way when it is picked again. */
export function choose( sim: Sim, body: Villager, id: string, p: Perception ): ActionResult {

	const choice = planned( open( body, p, sim.state.systems.clock.tick ), body.mind.plan ).find( ( c ) => c.id === id );
	if ( ! choice ) return { ok: false, reason: `${ id } cannot be done now` };
	if ( choice.doing ) return { ok: true, value: `goes on: ${ id }` };
	interruptActivity( sim, body, `chose ${ id }` );
	stopAction( sim, body );
	body.activity = { does: choice.does, args: { ...choice.args }, since: sim.state.systems.clock.tick, did: {}, ran: false, misses: 0 };
	sim.emit( { kind: 'chose', tick: sim.state.systems.clock.tick, who: body.id, does: choice.does, args: { ...choice.args } } );
	return { ok: true, value: id };

}

function finish( sim: Sim, body: Villager, doing: ActivityState, outcome: 'done' | 'failed' | 'interrupted', reason?: string ): void {

	const tick = sim.state.systems.clock.tick, event = { kind: 'finished' as const, tick, who: body.id, does: doing.does, args: doing.args, outcome };
	body.activity = null;
	if ( outcome !== 'interrupted' ) body.wake.after = Math.max( body.wake.after, doing.since + PACE );
	if ( outcome === 'failed' ) body.couldNot[ activityId( doing.does, doing.args ) ] = tick + COOLING;
	sim.emit( reason === undefined ? event : { ...event, reason } );

}

/** The activity under way ends because something else takes the islander over: another activity, a
 * call from outside one (agent.ts `act`), its death. Its action is the caller's to stop. */
export function interruptActivity( sim: Sim, body: Villager, reason: string ): void {

	if ( body.activity ) finish( sim, body, body.activity, 'interrupted', reason );

}

/** The next step of the activity under way, while no action of it runs (see the header). */
export function stepActivity( sim: Sim, body: Villager ): void {

	const doing = body.activity;
	if ( ! doing || body.action || body.path ) return;
	let hurdle: string | null = null;
	if ( doing.ran ) {

		const last = body.last!;
		doing.ran = false;
		if ( last.result.ok ) {

			doing.misses = 0;
			const what = last.call.tool === 'do' ? ( last.call.args as { action: string } ).action : last.call.tool;
			if ( what !== 'go' ) doing.did[ what ] = ( doing.did[ what ] ?? 0 ) + 1;

		} else {

			hurdle = last.result.reason;
			doing.misses ++;

		}

	}

	const step: ActivityStep = activityDef( doing.does )!.step( sim, body, doing );
	if ( 'end' in step ) {

		finish( sim, body, doing, step.end, step.end === 'failed' ? hurdle ?? step.reason : step.end === 'interrupted' ? step.reason : undefined );
		return;

	}

	if ( hurdle !== null && ( doing.misses >= MISSES || JSON.stringify( step ) === JSON.stringify( body.last!.call ) ) ) {

		finish( sim, body, doing, 'failed', hurdle );
		return;

	}

	doing.ran = true;
	run( sim, body, step.tool, ACTIONS.get( step.tool )!, step.args as never );

}

/** Each tick: what an islander could not do is offered again once its time is up. */
export function coolActivities( sim: Sim, body: Villager ): void {

	for ( const id in body.couldNot ) if ( body.couldNot[ id ] <= sim.state.systems.clock.tick ) delete body.couldNot[ id ];

}
