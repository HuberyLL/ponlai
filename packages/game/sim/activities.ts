import { ACTIONS, run, stopAction } from './actions.ts';
import type { Perception } from './agent.ts';
import { CRITICAL_NEED, isPressed } from './needs.ts';
import { activityDef, activityDefs, needs } from './registry.ts';
import type { ActivityChoice, ActivityDef, ActivityStep } from './registry.ts';
import { wakeMind } from './senses.ts';
import type { Sim } from './Sim.ts';
import type { ActionResult, ActivityState, Items, Task, Villager } from './types.ts';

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
// - An islander with a mind (agent.ts `Agent.think`) is held to its plan (mind.ts; `planned`). Its
//   list is what the plan sets out to do (a standing thing while it is short) and can be done now,
//   in the plan's order; then what the player asked for; then, with a need at its critical line,
//   what the kinds say answers it (registry.ts ActivityDef `eases`); then what is under way; then
//   waiting. What else could be done is not on it. So a rule here says what is on the list, and
//   never which of it is done: that is the agent's to choose. A plan that narrows what there is to
//   choose from, and at most names one thing as next, is after JEV-Star (arXiv 2609.27331). One
//   without a mind has the whole list.
// - Past LIST_MOST entries it is trimmed (`trimmed`): the kind with the most entries loses its
//   last, again and again (those the player asked for after the others), so no kind is ever
//   crowded out by another. What the plan names and what is under way are not trimmed.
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
//
// How far a plan has come (`review`): a thing to do once (types.ts Task) is over, off the list for
// good and an event (events.ts `fulfilled`), once it has come as far as the plan said: done so many
// times, or so many pieces through its own hands since it was planned (ActivityDef `handles`).
// Without either, once for a kind that is whole in one doing, and for one that goes on (`repeats`)
// when nothing of it is left to do. What is so already, whoever saw to it (the site built, the fire
// full: ActivityDef `already`), is over too, and that and nothing being left count only once the
// plan has come to it, with nothing before it that can be done now: feeding the fire in the evening
// is not over because it burns high at noon. What only could not be done just now is not over, and
// what is under way is so only at a trip's end.
//
// A standing thing (Task `keep`: so many kept in the place it brings them to, whoever put them
// there: ActivityDef `holds`) is never over. While the place holds fewer, and it is not so already
// (the fire full, the site lacking none of it), it is short: on the list like any other thing of
// the plan; while not, it is off the list and holds up nothing after it. A fire that burns down
// puts feeding it back on the list by itself, with no mind asked. After the goals of JEV-Star
// (arXiv 2609.27331), which a controller counts against the state as it is: met, an action is left
// out; short again, it is back.
//
// How a plan stands (`planStanding`, what the islander perceives of it): which of its things want
// something done now (one to do once until it is over, a standing one while short), and whether it
// is done: there is a plan, and none of it wants anything. One whose plan is done rests, and its
// mind is not asked for that (Sim.ts `ask`): its agent reads that it is done, and may wish to think.
//
// Going on (`goesOn`): while what is under way still wants doing (or is what the player asked for,
// and some of it is left), its next trip begins where the last one ended, with nobody asked and no
// event: one trip is not a thing that ends. Come that far, it ends, though the plan has the same
// thing again further on: what stands between comes first. With a need at its critical line each
// trip's end asks what to do. A plan's thing that could not be done, with nothing else of it open,
// has the mind asked (senses.ts `stuck`).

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
	/** the thing of the plan it belongs to (types.ts Task `what`) */
	planned?: string;
}

/** An activity's id: its kind, then its arguments in their order. */
export function activityId( does: string, args: Readonly<Record<string, string>> ): string {

	// (an argument left out is no part of it)
	return [ does, ...( activityDef( does )?.args ?? Object.keys( args ) ).map( ( name ) => args[ name ] ).filter( ( value ) => value !== undefined ) ].join( ' ' );

}

/** Whether an entry of a plan names an activity: by its id, or by the beginning of it. */
export function isNamed( entry: string, id: string ): boolean {

	return id === entry || id.startsWith( `${ entry } ` );

}

/** Whether the islanders have minds now, which hold them to their plans. */
const minded = ( sim: Sim ) => sim.agent?.think !== undefined;

// every activity there is something of to do now, as the islander knows it: the body's actions for
// one with a mind (`actions`), the plan's activities for one without
const there = ( p: Perception, actions = false ): Choice[] => activityDefs().filter( ( def ) => ( def.content !== undefined ) === actions ).flatMap( ( def ) => def.list( p ).map( ( choice ) => ( { id: activityId( def.id, choice.args ), does: def.id, ...choice } ) ) );

/** Whether a row of an islander's action pool is open to its body: neither the content nor that
 * kind of action of it is disabled (types.ts Mind `disabled`). */
export const isEnabled = ( disabled: readonly string[], content: string, does: string ): boolean => ! disabled.includes( content ) && ! disabled.includes( `${ content } ${ does }` );

/** The content an entry is about (registry.ts ActivityDef `content`), for one of the body's
 * actions; undefined for an activity of the plan's lists. */
export const contentOf = ( c: Pick<Choice, 'does' | 'args'> ): string | undefined => activityDef( c.does )?.content?.( c.args );

// those of them it has not just failed at
const open = ( body: Villager, list: readonly Choice[], tick: number ): Choice[] => list.filter( ( c ) => activityDef( c.does )!.always || ( body.couldNot[ c.id ] ?? 0 ) <= tick );

// those with the one under way first, marked
function withDoing( body: Villager, list: readonly Choice[] ): Choice[] {

	const doing = body.activity;
	if ( ! doing ) return [ ...list ];
	const id = activityId( doing.does, doing.args ), same = list.find( ( c ) => c.id === id );
	return [ { ...( same ?? { id, does: doing.does, args: { ...doing.args } } ), doing: true }, ...list.filter( ( c ) => c !== same ) ];

}

// the kind of activity a thing of the plan names, and the arguments it gives it
function namedBy( { what }: Task ): { def: ActivityDef | undefined; args: Record<string, string> } {

	const [ does, ...values ] = what.split( ' ' ), def = activityDef( does );
	return { def, args: def ? Object.fromEntries( values.map( ( value, i ) => [ def.args[ i ], value ] ) ) : {} };

}

// how many more pieces a thing of the plan wants, of the islander's own and in the place; without
// a number, no end of them
function piecesLeft( sim: Sim, body: Villager, task: Task ): { own: number; inPlace: number } {

	const { amount, keep, got } = task, { def, args } = namedBy( task );
	return { own: ( amount ?? Infinity ) - got, inPlace: keep === undefined || ! def?.holds ? Infinity : keep - def.holds( sim, body, args ) };

}

const wanted = ( sim: Sim, body: Villager, task: Task ) => Math.min( ...Object.values( piecesLeft( sim, body, task ) ) );

// whether a standing thing of the plan is short: fewer in its place than it keeps, and not so
// already (the fire full, the site lacking none of it, the place gone)
function short( sim: Sim, body: Villager, p: Perception, task: Task ): boolean {

	const { def, args } = namedBy( task );
	return wanted( sim, body, task ) > 0 && ! def?.already?.( p, args );

}

// whether a thing of the plan wants something done now: one to do once until it is over, a
// standing one while it is short
const wants = ( sim: Sim, body: Villager, p: Perception, task: Task ) => task.keep === undefined ? ! task.over : short( sim, body, p, task );

/** How an islander's plan stands now (see the header): by their place in it, which of its things
 * want something done now, and whether it is done. */
export function planStanding( sim: Sim, body: Villager, p: Perception ): Perception[ 'plan' ] {

	const { text, tasks } = body.mind.plan, wanting = tasks.map( ( task ) => wants( sim, body, p, task ) );
	return { wants: wanting, done: ( text !== '' || tasks.length > 0 ) && ! wanting.includes( true ) };

}

// the thing of the plan an activity is done for: the first still to do that names it
const taskOf = ( sim: Sim, body: Villager, id: string ) => minded( sim ) ? body.mind.plan.tasks.find( ( t ) => ! t.over && isNamed( t.what, id ) ) : undefined;

/** A list as a mind's plan leaves it (see the header). */
export function planned( sim: Sim, body: Villager, p: Perception, list: readonly Choice[] ): Choice[] {

	const out = new Map<string, Choice>(), add = ( c: Choice ) => {

		if ( ! out.has( c.id ) ) out.set( c.id, c );

	};
	for ( const task of body.mind.plan.tasks ) {

		if ( ! wants( sim, body, p, task ) || wanted( sim, body, task ) <= 0 ) continue;
		for ( const c of list ) if ( isNamed( task.what, c.id ) ) add( { ...c, planned: task.what } );

	}
	const critical = needs().map( ( { id } ) => id ).filter( ( id ) => ( p.body[ id ] as number ) <= CRITICAL_NEED );
	for ( const c of list ) if ( c.asked ) add( c );
	for ( const c of list ) if ( activityDef( c.does )?.eases?.( p, c ).some( ( need ) => critical.includes( need ) ) ) add( c );
	for ( const c of list ) if ( c.doing ) add( c );
	for ( const c of list ) if ( activityDef( c.does )?.always ) add( c );
	return [ ...out.values() ];

}

/** A list cut to at most `most` entries (see the header). */
export function trimmed( list: readonly Choice[], most = LIST_MOST ): Choice[] {

	const left = [ ...list ];
	const kept = ( c: Choice ) => c.doing || activityDef( c.does )?.always || c.planned !== undefined;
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

// what an islander can do now, from what it perceives: with a mind, the body's actions its pool has
// open; without, the plan's activities
function choices( sim: Sim, body: Villager, p: Perception ): Choice[] {

	if ( minded( sim ) ) return withDoing( body, open( body, there( p, true ), sim.state.systems.clock.tick ).filter( ( c ) => isEnabled( body.mind.disabled, contentOf( c )!, c.does ) ) );
	return withDoing( body, open( body, there( p ), sim.state.systems.clock.tick ) );

}

/** What an islander can do now, from what it perceives, as its plan leaves it and trimmed. */
export function choicesFor( sim: Sim, body: Villager, p: Perception ): Choice[] {

	return trimmed( choices( sim, body, p ) );

}

/** Whether an entry is resting, planned or not: what is always there. */
export const isRest = ( c: Choice ): boolean => activityDef( c.does )?.always === true;

/** What an islander has at hand: what is under way, unless that is only resting, which weighs
 * nothing: one who rested until it had a plan is free to begin on it. */
export const atHand = ( list: readonly Choice[] ): Choice | undefined => list.find( ( c ) => c.doing && ! isRest( c ) );

/** Whether an islander's plan gives it something to do now, or it is at something. Not so, while it
 * has no plan or what is left of it cannot be done now, its mind is to be asked (Sim.ts `ask`); not
 * while its plan is done (`planStanding`). */
export function hasToDo( list: readonly Choice[] ): boolean {

	return atHand( list ) !== undefined || list.some( ( c ) => c.planned !== undefined );

}

function begin( sim: Sim, body: Villager, { does, args }: Pick<Choice, 'does' | 'args'> ): void {

	body.activity = { does, args: { ...args }, since: sim.state.systems.clock.tick, did: {}, ran: false, misses: 0 };
	if ( activityDef( does )?.content ) body.activity.bag = { ...body.bag };

}

// what came into the bag and went out of it since an action began, by item: none when nothing did
function changed( body: Villager, doing: ActivityState ): Items | undefined {

	if ( ! doing.bag ) return undefined;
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

	const choice = choices( sim, body, p ).find( ( c ) => c.id === id );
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

// what came of an activity told to the plan's thing it was done for
function credit( task: Task | undefined, doing: ActivityState, done: boolean ): void {

	if ( ! task ) return;
	task.got += doing.got ?? 0;
	delete doing.got;
	if ( done ) task.did ++;

}

/** What has come of the activity under way so far is told to the plan's thing it is done for: before
 * the activity is broken off, and before another plan takes this one's place. */
export function creditSoFar( sim: Sim, body: Villager ): void {

	const doing = body.activity;
	if ( ! doing ) return;
	settle( body, doing );
	credit( taskOf( sim, body, activityId( doing.does, doing.args ) ), doing, false );

}

function finish( sim: Sim, body: Villager, doing: ActivityState, outcome: 'done' | 'failed' | 'interrupted', reason?: string ): void {

	const tick = sim.state.systems.clock.tick, moved = changed( body, doing );
	const event = { kind: 'finished' as const, tick, who: body.id, does: doing.does, args: doing.args, outcome, ...moved && { changed: moved }, ...doing.bag && { since: doing.since }, ...doing.bag && doing.got && { got: doing.got } };
	body.activity = null;
	if ( outcome !== 'interrupted' ) body.wake.after = Math.max( body.wake.after, doing.since + PACE );
	if ( outcome === 'failed' ) body.couldNot[ activityId( doing.does, doing.args ) ] = tick + COOLING;
	sim.emit( reason === undefined ? event : { ...event, reason } );

}

/** What of an islander's plan has come as far as it was to is over (see the header), but for the
 * thing that is under way, which is so only where a trip of it ends (`ended`). */
export function review( sim: Sim, body: Villager, p: Perception, ended = false ): void {

	const { activity: doing } = body, all = there( p ), now = open( body, all, sim.state.systems.clock.tick );
	const atIt = doing && ! ended ? taskOf( sim, body, activityId( doing.does, doing.args ) ) : undefined;
	// (whether it has come to it: nothing before it can be done now)
	let turn = true;
	for ( const task of body.mind.plan.tasks ) {

		if ( task.over ) continue;
		const named = ( c: Choice ) => isNamed( task.what, c.id );
		if ( task === atIt ) {

			turn = false;
			continue;

		}

		// (a standing thing is never over, and holds up what follows only while it is short)
		if ( task.keep !== undefined ) {

			if ( short( sim, body, p, task ) && now.some( named ) ) turn = false;
			continue;

		}
		const { def, args } = namedBy( task ), { own } = piecesLeft( sim, body, task );
		const over = own <= 0 || ( turn && def?.already?.( p, args ) ) ? true
			: task.amount !== undefined ? false
			: ! def?.repeats || task.times !== undefined ? task.did >= ( task.times ?? 1 )
				: turn && task.did > 0 && ! all.some( named );
		if ( over ) {

			task.over = true;
			sim.emit( { kind: 'fulfilled', tick: sim.state.systems.clock.tick, who: body.id, what: task.what } );

		} else if ( now.some( named ) ) turn = false;

	}

}

// the end of a trip: whether the next begins by itself (see the header)
function goesOn( sim: Sim, body: Villager, doing: ActivityState, task: Task | undefined, know: () => Perception ): boolean {

	const id = activityId( doing.does, doing.args ), p = know();
	review( sim, body, p, true );
	if ( isPressed( body.needs ) ) return false;
	const next = open( body, there( p ), sim.state.systems.clock.tick ).find( ( c ) => c.id === id );
	// (the same thing planned again further on waits its turn)
	if ( ! next || ! ( next.asked || ( task && wants( sim, body, p, task ) ) ) ) return false;
	begin( sim, body, next );
	return true;

}

/** The activity under way ends because something else takes the islander over: another activity, a
 * call from outside one (agent.ts `act`), its death. Its action is the caller's to stop. */
export function interruptActivity( sim: Sim, body: Villager, reason: string ): void {

	const doing = body.activity;
	if ( ! doing ) return;
	creditSoFar( sim, body );
	finish( sim, body, doing, 'interrupted', reason );

}

/** The next step of the activity under way, while no action of it runs (see the header); `know`:
 * what the islander perceives, asked for at a trip's end. */
export function stepActivity( sim: Sim, body: Villager, know: () => Perception ): void {

	const doing = body.activity;
	if ( ! doing || body.action || body.path ) return;
	const def = activityDef( doing.does )!, id = activityId( doing.does, doing.args );
	const hurdle = settle( body, doing ), task = taskOf( sim, body, id ), left = task ? wanted( sim, body, { ...task, got: task.got + ( doing.got ?? 0 ) } ) : Infinity;
	delete doing.left;
	if ( left < Infinity ) doing.left = left;
	let step: ActivityStep = doing.left !== undefined && doing.left <= 0 ? { end: 'done' } : def.step( sim, body, doing );
	if ( ! ( 'end' in step ) && hurdle !== null && ( doing.misses >= MISSES || JSON.stringify( step ) === JSON.stringify( body.last!.call ) ) ) step = { end: 'failed', reason: hurdle };
	if ( 'end' in step ) {

		credit( task, doing, step.end === 'done' );
		if ( step.end === 'done' && minded( sim ) && ! def.content && goesOn( sim, body, doing, task, know ) ) return;
		finish( sim, body, doing, step.end, step.end === 'failed' ? hurdle ?? step.reason : step.end === 'interrupted' ? step.reason : undefined );
		if ( step.end === 'failed' && task && ! open( body, there( know() ), sim.state.systems.clock.tick ).some( ( c ) => isNamed( task.what, c.id ) ) ) wakeMind( sim, body, 'stuck' );
		return;

	}

	doing.ran = true;
	run( sim, body, step.tool, ACTIONS.get( step.tool )!, step.args as never );

}

/** Each tick: what an islander could not do is offered again once its time is up. */
export function coolActivities( sim: Sim, body: Villager ): void {

	for ( const id in body.couldNot ) if ( body.couldNot[ id ] <= sim.state.systems.clock.tick ) delete body.couldNot[ id ];

}
