import { ATTRIBUTES, PEAK, attributeNow } from './attributes.ts';
import type { Attribute } from './attributes.ts';
import type { Villager } from './types.ts';

// What an islander can do now: walking and working, from its attributes and the states it is in.
//
// What an islander can do now, each as a share of what an ordinary adult at their peak does
// (1 = PEAK): `walk`, its walking speed (athletics), and one ability per attribute for the work that
// leans on it (fishing on dexterity, building on strength: each kind of work names its attribute
// where it is registered, content/). An ability is the attribute as it is now (its peak scaled by
// age: attributes.ts) times the effect of each state the islander is in, multiplied.
// More abilities join as a new key here (a load limit from strength, and the slowing of a heavy
// load, come with the items' weights).
//
// Abilities are not stored: the simulation works them out again on what changes them (a state
// starting or ending, a birthday) and keeps them in memory meanwhile (Sim.ts `ability`), so a loaded
// game works them out afresh. ABILITY_MIN keeps an ability above zero, so no work takes forever.

/** walking, or the work that leans on an attribute */
export type Ability = 'walk' | Attribute;
export type Abilities = Record<Ability, number>;
/** what a state does to the abilities it names (a factor each; those it does not name: 1) */
export type Effects = Readonly<Partial<Record<Ability, number>>>;

export const ABILITIES: readonly Ability[] = [ 'walk', ...ATTRIBUTES ];
/** the least an ability can be */
export const ABILITY_MIN = 0.05;

/** A body's abilities at a tick, in the states whose effects are given. */
export function abilitiesOf( v: Pick<Villager, 'born' | 'attributes'>, tick: number, effects: readonly Effects[] ): Abilities {

	const out = { walk: attributeNow( v, 'athletics', tick ) / PEAK } as Abilities;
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
