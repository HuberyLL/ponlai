import type { Resource } from '../../island/land.ts';
import { buildingById } from './buildings.ts';
import { reachable } from './resources.ts';
import { markable, yieldOf, yieldsOf } from './registry.ts';
import type { YieldDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { EntityId, Mark } from './types.ts';

// The player's marks: what the islanders are asked to take or do, known to everyone.
//
// - A resource of the land marked to be taken by one of its ways of taking (registry.ts YieldDef)
//   means "take all of it" (docs/design/game-design.md, Gathering). A way that is not the
//   islanders' own (`own` false: felling) can be taken only from a resource marked for it
//   (resources.ts).
// - A building marked for one of its options means "do it until it is done": a campfire marked to
//   be fed (content/feed.ts) until it holds all it takes. The option decides when it is done; this
//   module names none.
// - What grows in a patch (resources.ts `patchOf`: a bamboo grove) is marked whole, by pointing at
//   any clump of it: the mark keeps the clump pointed at (`place`) and those with something left to
//   take (`left`). A save from before patches holds marks of one clump, without `left`, which ask
//   for that clump alone.

/** Whether a resource is marked for a way of taking (or a building for an option). A clump already
 * cut of a patch marked is not any more. */
export function isMarked( sim: Sim, place: string, action: string ): boolean {

	return sim.state.systems.marks.list.some( ( m ) => m.action === action && ( m.left ? m.left.includes( place ) : m.place === place ) );

}

/** The mark that covers a place for an action, whichever clump of its patch was pointed at. */
export function markOver( sim: Sim, place: string, action: string ): Mark | undefined {

	const patch = sim.resources.patchOf( place );
	return sim.state.systems.marks.list.find( ( m ) => m.action === action && ( m.place === place || ( patch?.includes( m.place ) ?? false ) ) );

}

// what has something left to take of the patch a resource grows in, else of itself
function growing( sim: Sim, r: Resource, y: YieldDef ): Resource[] {

	return ( sim.resources.patchOf( r.id )?.map( ( id ) => sim.resources.get( id )! ) ?? [ r ] ).filter( ( one ) => sim.resources.available( one, y ) > 0 );

}

// what a mark on a resource asks to be taken: of the same, what can be walked to
function covered( sim: Sim, r: Resource, y: YieldDef ): Resource[] {

	return growing( sim, r, y ).filter( ( one ) => reachable( sim, one ) );

}

/** The one named, else its kind's first. */
function wayOf( r: Resource, action: string | undefined ) {

	return action === undefined ? yieldsOf( r.kind )[ 0 ] : yieldOf( r.kind, action );

}

/** Why a resource cannot be marked for a way of taking (its kind's first when none is named), or a
 * building for an option (which must be named); null when it can. */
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

function buildingRefusal( sim: Sim, place: string, action: string | undefined ): string | null {

	const b = buildingById( sim, place );
	if ( ! b ) return `There is no ${ place } on the island`;
	if ( action === undefined || ! Object.hasOwn( b.options, action ) ) return `${ place } offers no ${ action ?? 'option' }`;
	if ( ! markable( [ 'building', b.kind ], action ) ) return `${ action } at ${ place } is not for marking`;
	if ( isMarked( sim, place, action ) ) return `${ place } is marked to ${ action } already`;
	if ( ! b.options[ action ].open( sim ) ) return `Nothing to ${ action } at ${ place } now`;
	return null;

}

/** Null when marked, else why not; `action` as in `markRefusal`. */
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
 * end. */
export function endDone( sim: Sim ): void {

	for ( const m of sim.state.systems.marks.list ) {

		if ( sim.resources.get( m.place ) ) continue;
		const b = buildingById( sim, m.place );
		if ( ! b?.options[ m.action ]?.open( sim ) ) unmark( sim, m.place, m.action, true );

	}

}
