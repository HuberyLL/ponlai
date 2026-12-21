import type { Resource } from '../../island/land.ts';
import { buildingById } from './buildings.ts';
import { reachable } from './resources.ts';
import { markable, yieldOf, yieldsOf } from './registry.ts';
import type { YieldDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Mark } from './types.ts';

// The player's marks: what the islanders are asked to take or do, known to everyone.
//
// The player's marks (docs/design/game-design.md, Gathering): a resource of the land marked to be
// taken by one of its ways of taking (registry.ts YieldDef), meaning "take all of it": the pieces of
// an outcrop, the dry branches of a shrub; or a building marked for one of its options, meaning "do
// it until it is done": a campfire marked to be fed (content/feed.ts) until it holds all it takes. The list is the rules' state (SimState.systems.marks, in
// the order marked), saved, and known to every islander wherever they are (agent.ts perception's
// `work`). A way of taking that is not the islanders' own (`own` false: felling) can be taken only
// from a resource marked for it (resources.ts).
//
// The player marks and clears through the session (../Session.ts `mark`, `unmark`), its arguments
// checked at the entrance; the rules refuse with a reason (`markRefusal`): no such resource,
// nothing that can be taken from its kind yet (no way of taking registered for it: a tree today),
// a way its kind does not have, nothing left to take, no way to walk there, or marked already; no
// such building, an option it does not offer, one its definition does not let the player mark
// (registry.ts OptionDef `marked`: feeding a fire may be, sleeping in a bed not), one not open now
// (nothing to do), or marked already.
// A mark set or cleared is an event (events.ts `marked`, `unmarked`); a mark ends by itself once its
// way has nothing left to take there (`endSpent`, after every take), or once its building's option
// is no longer open (`endDone`, every tick: the fire fed full), its event saying so (`done`), and
// whose take ended it (`by`). The option decides when it is done; this module names none.
//
// What grows in a patch (resources.ts `patchOf`: a bamboo grove) is marked whole, by pointing at
// any clump of it: the mark keeps the clump pointed at (`place`) and those with something left to
// take (`left`), and whichever of its clumps is asked about finds it (`markOver`). A tree, a shrub
// or an outcrop is marked by itself. A save from before patches holds marks of one clump, without
// `left`, which ask for that clump alone.

/** Whether a resource is marked for a way of taking (or a building for an option), so that it may
 * be taken from: a clump already cut of a patch marked is not any more. */
export function isMarked( sim: Sim, place: string, action: string ): boolean {

	return sim.state.systems.marks.list.some( ( m ) => m.action === action && ( m.left ? m.left.includes( place ) : m.place === place ) );

}

/** The mark that covers a place for an action, whichever clump of its patch was pointed at;
 * undefined when it is not marked. */
export function markOver( sim: Sim, place: string, action: string ): Mark | undefined {

	const patch = sim.resources.patchOf( place );
	return sim.state.systems.marks.list.find( ( m ) => m.action === action && ( m.place === place || ( patch?.includes( m.place ) ?? false ) ) );

}

// what has something left to take of the patch a resource grows in, else of itself
function growing( sim: Sim, r: Resource, y: YieldDef ): Resource[] {

	return ( sim.resources.patchOf( r.id )?.map( ( id ) => sim.resources.get( id )! ) ?? [ r ] ).filter( ( one ) => sim.resources.available( one, y ) > 0 );

}

// what a mark on a resource asks to be taken: what has something left and can be walked to, of its
// patch, else itself
function covered( sim: Sim, r: Resource, y: YieldDef ): Resource[] {

	return growing( sim, r, y ).filter( ( one ) => reachable( sim, one ) );

}

/** The way of taking a mark of a resource means: the one named, else its kind's first. */
function wayOf( r: Resource, action: string | undefined ) {

	return action === undefined ? yieldsOf( r.kind )[ 0 ] : yieldOf( r.kind, action );

}

/** Why a resource cannot be marked for a way of taking (its kind's first when none is named), or
 * null when it can. */
export function markRefusal( sim: Sim, place: string, action?: string ): string | null {

	const r = sim.resources.get( place );
	if ( ! r ) return buildingRefusal( sim, place, action );
	if ( yieldsOf( r.kind ).length === 0 ) return `Nothing can be taken from ${ place } yet`;
	const y = wayOf( r, action );
	if ( ! y ) return `${ place } cannot be taken by ${ action }`;
	if ( markOver( sim, place, y.id ) ) return `${ place } is marked to ${ y.id } already`;
	if ( growing( sim, r, y ).length === 0 ) return `Nothing left to ${ y.id } at ${ place }`;
	if ( covered( sim, r, y ).length === 0 ) return `No way to ${ place }`;
	return null;

}

// why a building cannot be marked for an option (one must be named), or null when it can
function buildingRefusal( sim: Sim, place: string, action: string | undefined ): string | null {

	const b = buildingById( sim, place );
	if ( ! b ) return `There is no ${ place } on the island`;
	if ( action === undefined || ! Object.hasOwn( b.options, action ) ) return `${ place } offers no ${ action ?? 'option' }`;
	if ( ! markable( [ 'building', b.kind ], action ) ) return `${ action } at ${ place } is not for marking`;
	if ( isMarked( sim, place, action ) ) return `${ place } is marked to ${ action } already`;
	if ( ! b.options[ action ].open( sim ) ) return `Nothing to ${ action } at ${ place } now`;
	return null;

}

/** Mark a resource for a way of taking (its kind's first when none is named), or a building for one
 * of its options: null when marked, else why not. */
export function mark( sim: Sim, place: string, action?: string ): string | null {

	const reason = markRefusal( sim, place, action );
	if ( reason ) return reason;
	const r = sim.resources.get( place ), y = r && wayOf( r, action )!, id = y ? y.id : action!, tick = sim.state.systems.clock.tick;
	const made: Mark = { place, action: id, tick };
	if ( r && y && sim.resources.patchOf( place ) ) made.left = covered( sim, r, y ).map( ( one ) => one.id );
	sim.state.systems.marks.list.push( made );
	sim.emit( { kind: 'marked', tick, place, action: id } );
	return null;

}

/** Clear a mark (every way the resource is marked for when none is named): null when cleared, else
 * why not. `done`: it ended by itself, nothing being left to take; `by`: whose take ended it. */
export function unmark( sim: Sim, place: string, action?: string, done = false, by?: EntityId ): string | null {

	const marks = sim.state.systems.marks, tick = sim.state.systems.clock.tick;
	const patch = sim.resources.patchOf( place );
	const gone = marks.list.filter( ( m ) => ( m.place === place || ( patch?.includes( m.place ) ?? false ) ) && ( action === undefined || m.action === action ) );
	if ( gone.length === 0 ) return `${ place } is not marked${ action === undefined ? '' : ` to ${ action }` }`;
	marks.list = marks.list.filter( ( m ) => ! gone.includes( m ) );
	for ( const m of gone ) sim.emitResult( by === undefined ? { kind: 'unmarked', tick, place: m.place, action: m.action, done } : { kind: 'unmarked', tick, place: m.place, action: m.action, done, by } );
	return null;

}

/** After a take: a resource whose way has nothing left to take is done with, and a mark with
 * nothing else to take ends. A patch's clump cut to the ground is struck off its mark, so the culms
 * it puts up again are not asked for, and the mark of a whole grove does end. `by`: who took. */
export function endSpent( sim: Sim, r: Resource, by?: EntityId ): void {

	for ( const m of [ ...sim.state.systems.marks.list ] ) {

		if ( m.left ? ! m.left.includes( r.id ) : m.place !== r.id ) continue;
		const y = yieldOf( r.kind, m.action );
		if ( y && sim.resources.available( r, y ) > 0 ) continue;
		if ( m.left ) m.left = m.left.filter( ( id ) => id !== r.id );
		if ( ! m.left || m.left.length === 0 ) unmark( sim, m.place, m.action, true, by );

	}

}

/** Each tick: the marks of a building whose option is no longer open, or whose building is gone,
 * end (see the header). */
export function endDone( sim: Sim ): void {

	for ( const m of sim.state.systems.marks.list ) {

		if ( sim.resources.get( m.place ) ) continue;
		const b = buildingById( sim, m.place );
		if ( ! b?.options[ m.action ]?.open( sim ) ) unmark( sim, m.place, m.action, true );

	}

}
