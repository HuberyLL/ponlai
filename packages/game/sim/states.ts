import { states } from './registry.ts';
import type { StateDef } from './registry.ts';
import type { Villager } from './types.ts';

// The states an islander is in: each a registered row that holds or not, from the numbers on the body.
//
// The states an islander can be in (hungry, cold, ill, ...): each is a row content registers
// (registry.ts StateDef: today's in content/), saying when it holds, read from the numbers on the
// body alone (its needs, its body temperature, its health), and what it does while it holds: the
// abilities it scales (abilities.ts) and, while a further condition of its own holds too, the health
// it takes a day and the cause of death it is recorded as (health.ts). Every effect of a need or of
// the body temperature on an islander goes through a state, so the chain is the same for all of
// them: a number past a line, a state, slower work and walking, then lost health, then death. A new
// state (an illness, a heavy load, a pregnancy) is a new row; the core names none.
//
// States are not stored: they are a function of the body. The simulation keeps the list each
// islander is in only to tell when one starts or ends (Sim.ts), which is an event (events.ts
// `state`) and works the abilities out again. It finds them again at the end of every tick and
// whenever something changes a body between ticks, so between ticks the list is the body's; a
// loaded game finds them afresh, starting none. tools/game/verify-invariants.mjs checks this.

/** The states a body is in now, in the order registered. */
export function statesOf( v: Readonly<Villager> ): StateDef[] {

	return states().filter( ( s ) => s.holds( v ) );

}

/** Whether two lists of states are the same, in order. */
export function sameStates( a: readonly StateDef[], b: readonly StateDef[] ): boolean {

	return a.length === b.length && a.every( ( s, i ) => s === b[ i ] );

}
