import { ATTRIBUTES, PEAK, attributeNow } from './attributes.ts';
import type { Attribute } from './attributes.ts';
import type { Villager } from './types.ts';

// What an islander can do now: walking and working, from its attributes and the states it is in.
//
// What an islander can do now, each as a share of what an ordinary adult at their peak does
// (1 = PEAK): `walk`, its walking speed (athletics), `rest`, how much sleep gives back (1 at any
// age), and one ability per attribute for the work that leans on it (picking branches on dexterity,
// felling on strength: each way of taking names its attribute where it is registered, content/;
// building on both, its heavy work on strength and its fine work on dexterity: buildings.ts). An
// ability is the attribute as it is now (its peak scaled by age: attributes.ts; `rest` none) times
// the effect of each state the islander is in, multiplied (a cold body sleeps less deeply:
// content/condition.ts).
// More abilities join as a new key here.
//
// The load: what an islander can carry (Sim.loadLimit) is LOAD_AT_PEAK kilograms times their
// strength ability, so whatever slows their work (hunger, tiredness, cold, heat, illness) lowers it
// too, and their age with their strength. What they carry slows their walking (`loadedWalk`, on
// top of the walking ability): a factor falling in a straight line from 1 with nothing carried to
// LOADED_WALK at the load limit, and no lower when they carry more (a load limit fallen below
// what they carry drops nothing: items.ts). The load is read off the bag whenever a step is
// walked (Sim.walkSpeed), so it is never kept.
//
// Abilities are not stored: the simulation works them out again on what changes them (a state
// starting or ending, a birthday) and keeps them in memory meanwhile (Sim.ts `ability`), so a loaded
// game works them out afresh. ABILITY_MIN keeps an ability above zero, so no work takes forever.

/** walking, resting, or the work that leans on an attribute */
export type Ability = 'walk' | 'rest' | Attribute;
export type Abilities = Record<Ability, number>;
/** what a state does to the abilities it names (a factor each; those it does not name: 1) */
export type Effects = Readonly<Partial<Record<Ability, number>>>;

export const ABILITIES: readonly Ability[] = [ 'walk', 'rest', ...ATTRIBUTES ];
/** the least an ability can be */
export const ABILITY_MIN = 0.05;
/** what an ordinary adult at their peak can carry (kg; first value) */
export const LOAD_AT_PEAK = 30;
/** what walking is at the load limit and above, as a share of walking with nothing carried (first
 * value) */
export const LOADED_WALK = 0.6;

/** A body's abilities at a tick, in the states whose effects are given. */
export function abilitiesOf( v: Pick<Villager, 'born' | 'attributes'>, tick: number, effects: readonly Effects[] ): Abilities {

	const out = { walk: attributeNow( v, 'athletics', tick ) / PEAK, rest: 1 } as Abilities;
	for ( const attribute of ATTRIBUTES ) out[ attribute ] = attributeNow( v, attribute, tick ) / PEAK;
	for ( const ability of ABILITIES ) {

		for ( const effect of effects ) out[ ability ] *= effect[ ability ] ?? 1;
		out[ ability ] = Math.max( ABILITY_MIN, out[ ability ] );

	}
	return out;

}

/** A factor for every work, whatever its attribute (a state that slows all work alike). */
export function allWork( factor: number ): Effects {

	return Object.fromEntries( ATTRIBUTES.map( ( a ) => [ a, factor ] ) );

}

/** What a load does to walking: 1 with nothing carried, LOADED_WALK at the load limit and above. */
export function loadedWalk( load: number, limit: number ): number {

	return 1 - ( 1 - LOADED_WALK ) * Math.min( 1, load / limit );

}
