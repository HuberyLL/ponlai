import { cellsWithin } from './ground.ts';
import { ageOf } from './life.ts';
import type { DoArgs, Place } from './places.ts';
import { optionsAt } from './registry.ts';
import type { Sim } from './Sim.ts';
import { planar } from './maths.ts';
import type { Vec2, Villager } from './types.ts';

// The people system: the other islanders as places that move.
//
// A person is a place (docs/design/game-design.md, "People") of kind `person`, by the islander's
// id, and offers the options registered at `person` (registry.ts; content/person.ts) to whoever
// stands beside them. There is no action of their own: what passes between islanders goes through
// the four actions like everything else, and nothing here needs the other's consent.
//
// What a person shows never tells their name, which whoever sees them may not know (senses.ts), nor
// their needs or their bag. Whether their hands are full shows only to someone near (agent.ts
// `takes`).

/** standing within this distance (m: a cell's centre from the person) is standing beside them */
export const PERSON_REACH = 1.2;
const distance = ( a: Vec2, b: Vec2 ) => planar( a.x - b.x, a.z - b.z );

/** An option under way by its name, `go` or `wait`, `walk` for a walk without an action (the debug
 * panel's), `woke` while it still lies where it came to (Villager.lying), else nothing. */
function doingOf( v: Villager ): string | null {

	const call = v.action?.call;
	if ( call?.tool === 'do' ) return String( ( call.args as DoArgs ).action );
	if ( call ) return call.tool;
	return v.path ? 'walk' : v.lying ? 'woke' : null;

}

function doneAt( v: Villager ): string | undefined {

	const call = v.action?.call;
	return call?.tool === 'do' ? ( call.args as DoArgs ).place : undefined;

}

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

export function people( sim: Sim ): Place[] {

	return sim.state.villagers.map( ( v ) => personPlace( sim, v ) );

}

export function personById( sim: Sim, id: string ): Place | null {

	const v = sim.villager( id );
	return v ? personPlace( sim, v ) : null;

}
