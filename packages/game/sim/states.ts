import { states } from './registry.ts';
import type { StateDef } from './registry.ts';
import type { Villager } from './types.ts';

// The states an islander is in: each a registered row that holds or not, from the numbers on the body.
//
// Every effect of a need or of the body temperature on an islander goes through a state
// (registry.ts StateDef: rows in content/), so the chain is the same for all of them: a number past
// a line, a state, slower work and walking, then lost health, then death. A new state (an illness,
// a heavy load, a pregnancy) is a new row; the core names none.
//
// States are not stored: they are a function of the body. The simulation keeps the list each
// islander is in only to tell when one starts or ends (Sim.ts `feel`). Between ticks the list is
// always the body's, which tools/game/verify-invariants.mjs checks.

/** In the order registered. */
export function statesOf( v: Readonly<Villager> ): StateDef[] {

	return states().filter( ( s ) => s.holds( v ) );

}

export function sameStates( a: readonly StateDef[], b: readonly StateDef[] ): boolean {

	return a.length === b.length && a.every( ( s, i ) => s === b[ i ] );

}
