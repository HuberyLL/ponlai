import { drawAttributes, fillAttributes } from './attributes.ts';
import { HEALTH_MAX } from './health.ts';
import { NORMAL_BODY } from './warmth.ts';
import { fillNeeds, startNeeds } from './needs.ts';
import { newMind } from './mind.ts';
import { newKnown } from './known.ts';
import { bodyKeyDefs } from './registry.ts';
import { newWake } from './senses.ts';
import type { BodyKeyDef } from './registry.ts';
import type { Sim } from './Sim.ts';
import type { Villager } from './types.ts';

// The keys an islander's body holds beyond its core fields: each declared with how it is made and filled.
//
// The keys an islander's body holds beyond the core fields every body has (its id, name, sex, birth,
// position, bag, action: types.ts Villager): each is declared once (registry.ts BodyKeyDef) with how
// a new body gets it (`make`, as it appears: a new game's islanders at its start) and how a body
// loaded from a save that lacks it, or holds only part of it, gets it (`fill`). The core's own come
// first (CORE_KEYS, in this order), then those content registers, in the order registered; a body
// holds them in that order after its core fields. So a key added to the body changes no save's
// shape: a game loaded from an older save fills it (Sim.ts `loadGame`), and
// tools/game/verify-save.mjs asserts every declaration's filling.
//
// Rules: `make` draws nothing from the game's seeded generator (SimState.systems.rng), so adding a
// key never changes the game's later draws; what it draws is a function of the game's seed and the
// body's id, so `fill` can give a body of an older save what it would have got. `fill` keeps what
// the save holds and adds only what is missing.

const CORE_KEYS: readonly BodyKeyDef[] = [
	// the needs: each registered need at its start; a need registered since the save was written
	// is added at its start after those the body has (needs.ts)
	{ id: 'needs', make: () => startNeeds(), fill: ( saved ) => fillNeeds( ( saved === undefined ? {} : saved ) as Villager[ 'needs' ] ) },
	// the attributes' peaks, from the game's seed and the body's id (attributes.ts)
	{ id: 'attributes', make: ( sim, v ) => drawAttributes( sim.state.systems.rng.seed, v.id, v.sex ), fill: ( saved, sim, v ) => fillAttributes( saved, sim.state.systems.rng.seed, v ) },
	// the health, at the top (health.ts)
	{ id: 'health', make: () => HEALTH_MAX, fill: ( saved ) => saved ?? HEALTH_MAX },
	// the body temperature, normal (warmth.ts)
	{ id: 'temperature', make: () => NORMAL_BODY, fill: ( saved ) => saved ?? NORMAL_BODY },
	// what it set out to do (activities.ts)
	{ id: 'activity', make: () => null, fill: ( saved ) => saved ?? null },
	// what it saw in the stores, what happened to it and round it, whose death and whose name it knows
	// of, when it last saw each other, and what its agent is to be asked (senses.ts)
	{ id: 'stores', make: () => ( {} ), fill: ( saved ) => saved ?? {} },
	{ id: 'recent', make: () => [], fill: ( saved ) => saved ?? [] },
	{ id: 'knownDead', make: () => [], fill: ( saved ) => saved ?? [] },
	{ id: 'knownNames', make: () => [], fill: ( saved ) => saved ?? [] },
	{ id: 'sighted', make: () => ( {} ), fill: ( saved ) => saved ?? {} },
	// what it has seen of the island (known.ts)
	{ id: 'known', make: ( sim, v ) => newKnown( sim, v ), fill: ( saved, sim, v ) => saved ?? newKnown( sim, v ) },
	{ id: 'wake', make: () => newWake(), fill: ( saved ) => ( { ...newWake(), ...saved as object } ) },
	// what its mind keeps (mind.ts)
	{ id: 'mind', make: () => newMind(), fill: ( saved ) => saved ?? newMind() },
	// whether it still lies where it came to, just woken: a new game's first islanders do (Sim.ts
	// `newGame` lays them down), until something takes the body over (actions.ts `stopAction`);
	// one loaded from a save without it is up
	{ id: 'lying', make: () => false, fill: ( saved ) => saved ?? false },
];

/** Every key a body holds beyond its core fields: the core's, then content's, in their order. */
export function bodyKeys(): readonly BodyKeyDef[] {

	return [ ...CORE_KEYS, ...bodyKeyDefs() ];

}

/** A new body's keys, made in their order onto the core fields it already has. */
export function makeBody( sim: Sim, body: Villager ): void {

	const held = body as unknown as Record<string, unknown>;
	for ( const key of bodyKeys() ) held[ key.id ] = key.make( sim, body );

}

/** A loaded body's keys made whole: each one filled from what the save held (undefined: nothing). */
export function fillBody( sim: Sim, body: Villager ): void {

	const held = body as unknown as Record<string, unknown>;
	for ( const key of bodyKeys() ) held[ key.id ] = key.fill( held[ key.id ], sim, body );

}
