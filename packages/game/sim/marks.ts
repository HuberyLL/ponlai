import type { Resource } from '../../island/land.ts';
import { reachable } from './resources.ts';
import { yieldOf, yieldsOf } from './registry.ts';
import type { Sim } from './Sim.ts';

// The player's marks: the resources the islanders are asked to take, known to everyone.
//
// The player's marks (docs/design/game-design.md, Gathering): a resource of the land marked to be
// taken by one of its ways of taking (registry.ts YieldDef), meaning "take all of it": the pieces of
// an outcrop, the dry branches of a shrub. The list is the rules' state (SimState.systems.marks, in
// the order marked), saved, and known to every islander wherever they are (agent.ts perception's
// `work`). A way of taking that is not the islanders' own (`own` false: felling) can be taken only
// from a resource marked for it (resources.ts).
//
// The player marks and clears through the session (../Session.ts `mark`, `unmark`), its arguments
// checked at the entrance; the rules refuse with a reason (`markRefusal`): no such resource,
// nothing that can be taken from its kind yet (no way of taking registered for it: a tree today),
// a way its kind does not have, nothing left to take, no way to walk there, or marked already. A
// mark set or cleared is an event (events.ts `marked`, `unmarked`); a mark ends by itself once its
// way has nothing left to take there (`endSpent`, after every take), its event saying so (`done`).

/** Whether a resource is marked for a way of taking. */
export function isMarked( sim: Sim, place: string, action: string ): boolean {

	return sim.state.systems.marks.list.some( ( m ) => m.place === place && m.action === action );

}

/** The way of taking a mark of a resource means: the one named, else its kind's first. */
function wayOf( r: Resource, action: string | undefined ) {

	return action === undefined ? yieldsOf( r.kind )[ 0 ] : yieldOf( r.kind, action );

}

/** Why a resource cannot be marked for a way of taking (its kind's first when none is named), or
 * null when it can. */
export function markRefusal( sim: Sim, place: string, action?: string ): string | null {

	const r = sim.resources.get( place );
	if ( ! r ) return `There is no ${ place } on the island`;
	if ( yieldsOf( r.kind ).length === 0 ) return `Nothing can be taken from ${ place } yet`;
	const y = wayOf( r, action );
	if ( ! y ) return `${ place } cannot be taken by ${ action }`;
	if ( isMarked( sim, place, y.id ) ) return `${ place } is marked to ${ y.id } already`;
	if ( sim.resources.available( r, y ) === 0 ) return `Nothing left to ${ y.id } at ${ place }`;
	if ( ! reachable( sim, r ) ) return `No way to ${ place }`;
	return null;

}

/** Mark a resource for a way of taking (its kind's first when none is named): null when marked,
 * else why not. */
export function mark( sim: Sim, place: string, action?: string ): string | null {

	const reason = markRefusal( sim, place, action );
	if ( reason ) return reason;
	const y = wayOf( sim.resources.get( place )!, action )!, tick = sim.state.systems.clock.tick;
	sim.state.systems.marks.list.push( { place, action: y.id, tick } );
	sim.emit( { kind: 'marked', tick, place, action: y.id } );
	return null;

}

/** Clear a mark (every way the resource is marked for when none is named): null when cleared, else
 * why not. `done`: it ended by itself, nothing being left to take. */
export function unmark( sim: Sim, place: string, action?: string, done = false ): string | null {

	const marks = sim.state.systems.marks, tick = sim.state.systems.clock.tick;
	const gone = marks.list.filter( ( m ) => m.place === place && ( action === undefined || m.action === action ) );
	if ( gone.length === 0 ) return `${ place } is not marked${ action === undefined ? '' : ` to ${ action }` }`;
	marks.list = marks.list.filter( ( m ) => ! gone.includes( m ) );
	for ( const m of gone ) sim.emit( { kind: 'unmarked', tick, place, action: m.action, done } );
	return null;

}

/** After a take: the marks of a resource whose way has nothing left to take there end. */
export function endSpent( sim: Sim, r: Resource ): void {

	for ( const m of sim.state.systems.marks.list.filter( ( m ) => m.place === r.id ) ) {

		const y = yieldOf( r.kind, m.action );
		if ( ! y || sim.resources.available( r, y ) === 0 ) unmark( sim, r.id, m.action, true );

	}

}
