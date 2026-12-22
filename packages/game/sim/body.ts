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
// A key added here, or registered by content, changes no save's shape: a game loaded from an older
// save fills it (Sim.ts `loadGame`), and tools/game/verify-save.mjs asserts every declaration's
// filling.
//
// `make` draws nothing from the game's seeded generator (SimState.systems.rng), so adding a key
// never changes the game's later draws; what it draws is a function of the game's seed and the
// body's id, so `fill` can give a body of an older save what it would have got. `fill` keeps what
// the save holds and adds only what is missing.

const CORE_KEYS: readonly BodyKeyDef[] = [
	// a need registered since the save was written is added at its start after those the body has
	{ id: 'needs', make: () => startNeeds(), fill: ( saved ) => fillNeeds( ( saved === undefined ? {} : saved ) as Villager[ 'needs' ] ) },
	{ id: 'attributes', make: ( sim, v ) => drawAttributes( sim.state.systems.rng.seed, v.id, v.sex ), fill: ( saved, sim, v ) => fillAttributes( saved, sim.state.systems.rng.seed, v ) },
	{ id: 'health', make: () => HEALTH_MAX, fill: ( saved ) => saved ?? HEALTH_MAX },
	{ id: 'temperature', make: () => NORMAL_BODY, fill: ( saved ) => saved ?? NORMAL_BODY },
	{ id: 'activity', make: () => null, fill: ( saved ) => saved ?? null },
	{ id: 'stores', make: () => ( {} ), fill: ( saved ) => saved ?? {} },
	{ id: 'recent', make: () => [], fill: ( saved ) => saved ?? [] },
	{ id: 'knownDead', make: () => [], fill: ( saved ) => saved ?? [] },
	{ id: 'knownNames', make: () => [], fill: ( saved ) => saved ?? [] },
	{ id: 'sighted', make: () => ( {} ), fill: ( saved ) => saved ?? {} },
	{ id: 'known', make: ( sim, v ) => newKnown( sim, v ), fill: ( saved, sim, v ) => saved ?? newKnown( sim, v ) },
	{ id: 'wake', make: () => newWake(), fill: ( saved ) => ( { ...newWake(), ...saved as object } ) },
	{ id: 'mind', make: () => newMind(), fill: ( saved ) => saved ?? newMind() },
	// a new game's first islanders lie (Sim.ts `newGame` lays them down); one loaded from a save
	// without it is up
	{ id: 'lying', make: () => false, fill: ( saved ) => saved ?? false },
];

/** The core's, then content's; a body holds them in this order after its core fields. */
export function bodyKeys(): readonly BodyKeyDef[] {

	return [ ...CORE_KEYS, ...bodyKeyDefs() ];

}

/** Onto the core fields the body already has. */
export function makeBody( sim: Sim, body: Villager ): void {

	const held = body as unknown as Record<string, unknown>;
	for ( const key of bodyKeys() ) held[ key.id ] = key.make( sim, body );

}

export function fillBody( sim: Sim, body: Villager ): void {

	const held = body as unknown as Record<string, unknown>;
	for ( const key of bodyKeys() ) held[ key.id ] = key.fill( held[ key.id ], sim, body );

}
