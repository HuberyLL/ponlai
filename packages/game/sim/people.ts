import { cellsWithin } from './ground.ts';
import { ageOf } from './life.ts';
import type { DoArgs, Place } from './places.ts';
import { optionsAt } from './registry.ts';
import type { Sim } from './Sim.ts';
import { planar } from './maths.ts';
import type { Vec2, Villager } from './types.ts';

// The people system: the other islanders as places that move.
//
// The people system: the other islanders as places (docs/design/game-design.md, "People"). A person is a
// place that moves, one per living islander by its id (v2), of kind `person`, and offers the
// options registered at `person` (registry.ts; today give and follow: content/person.ts) to
// whoever stands beside them (within PERSON_REACH). There is no action of their own: what passes
// between islanders goes through the four actions like everything else.
//
// What islanders see of one another, and that something was handed to them, reaches them as every
// event does (senses.ts); nothing here needs the other's consent.
//
// What a person shows to anyone who sees them is their sex, their age in whole years (their hair,
// beard and skin: agent.ts `people`; never their name, which whoever sees them may not know:
// senses.ts), what they are doing (a `do` by its option, `go`, `wait`, `walk` for a walk without
// an action, or `woke` while they still lie where they came to), the place they do it to (`at`: a
// `do`'s) and what they stand at (`beside`: agent.ts), and to someone near (senses.ts NEAR) what they
// could take one more of, as one sees full hands (agent.ts `takes`: so handing them something is an
// option only where they can take one, and the reading says only whether their hands are full); never
// their needs or their bag. A body never stands at or sees itself (places.ts `placesFor`).

/** standing within this distance (m: a cell's centre from the person) is standing beside them */
export const PERSON_REACH = 1.2;
const distance = ( a: Vec2, b: Vec2 ) => planar( a.x - b.x, a.z - b.z );

/** What a person is seen doing: an option under way by its name, `go` or `wait`, `walk` for a
 * walk without an action (the debug panel's), `woke` while it still lies where it came to
 * (Villager.lying), else nothing. */
function doingOf( v: Villager ): string | null {

	const call = v.action?.call;
	if ( call?.tool === 'do' ) return String( ( call.args as DoArgs ).action );
	if ( call ) return call.tool;
	return v.path ? 'walk' : v.lying ? 'woke' : null;

}

// the place an option under way is done at, by its id; undefined for none
function doneAt( v: Villager ): string | undefined {

	const call = v.action?.call;
	return call?.tool === 'do' ? ( call.args as DoArgs ).place : undefined;

}

/** A living islander as a place. */
export function personPlace( sim: Sim, v: Villager ): Place {

	const grid = sim.grid, p = v.pos;
	return {
		id: v.id,
		kind: 'person',
		reaches: ( k ) => k >= 0 && planar( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) <= PERSON_REACH,
		near: () => cellsWithin( grid, p, PERSON_REACH ),
		distance: ( q ) => distance( q, p ),
		shows: () => ( { sex: v.sex, age: Math.floor( ageOf( v, sim.state.systems.clock.tick ) ), doing: doingOf( v ), at: doneAt( v ) } ),
		moves: PERSON_REACH,
		options: optionsAt( 'person', v ),
	};

}

/** The living islanders as places (places.ts). */
export function people( sim: Sim ): Place[] {

	return sim.state.villagers.map( ( v ) => personPlace( sim, v ) );

}

/** The living islander with an id as a place, or null (places.ts `placeById`). */
export function personById( sim: Sim, id: string ): Place | null {

	const v = sim.villager( id );
	return v ? personPlace( sim, v ) : null;

}
