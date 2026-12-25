import { ATTRIBUTES, MEANS, PEAK, ageing, attributeNow } from './attributes.ts';
import type { Attribute } from './attributes.ts';
import type { Sex } from '../../island/land.ts';
import type { Villager } from './types.ts';

// What an islander can do now: walking and working, from its attributes and the states it is in.
//
// Each ability is a share of what an ordinary adult at their peak does (1 = PEAK): `walk` its
// walking speed (athletics), `rest` how much sleep gives back (1 at any age), and one per attribute
// for the work that leans on it. It is the attribute as it is now (attributes.ts) times the effect
// of each state the islander is in.
//
// What an islander can carry (Sim.loadLimit) is LOAD_AT_PEAK times their strength ability, so
// whatever slows their work lowers it too. A limit fallen below what they carry drops nothing.
//
// Abilities are not stored: the simulation works them out again on what changes them (a state
// starting or ending, a birthday) and keeps them in memory meanwhile (Sim.ts `ability`), so a
// loaded game works them out afresh.

export type Ability = 'walk' | 'rest' | Attribute;
export type Abilities = Record<Ability, number>;
/** a factor on each ability it names */
export type Effects = Readonly<Partial<Record<Ability, number>>>;

export const ABILITIES: readonly Ability[] = [ 'walk', 'rest', ...ATTRIBUTES ];
/** the least an ability can be, so no work takes forever */
export const ABILITY_MIN = 0.05;
/** kg; first value */
export const LOAD_AT_PEAK = 30;
/** walking at the load limit and above, as a share of walking with nothing carried (first value) */
export const LOADED_WALK = 0.6;

export function abilitiesOf( v: Pick<Villager, 'born' | 'attributes'>, tick: number, effects: readonly Effects[] ): Abilities {

	const out = { walk: attributeNow( v, 'athletics', tick ) / PEAK, rest: 1 } as Abilities;
	for ( const attribute of ATTRIBUTES ) out[ attribute ] = attributeNow( v, attribute, tick ) / PEAK;
	for ( const ability of ABILITIES ) {

		for ( const effect of effects ) out[ ability ] *= effect[ ability ] ?? 1;
		out[ ability ] = Math.max( ABILITY_MIN, out[ ability ] );

	}
	return out;

}

/** A factor for every work, whatever its attribute. */
export function allWork( factor: number ): Effects {

	return Object.fromEntries( ATTRIBUTES.map( ( a ) => [ a, factor ] ) );

}

/** What a load does to walking: a straight line from 1 with nothing carried to LOADED_WALK at the
 * load limit, and no lower above it. */
export function loadedWalk( load: number, limit: number ): number {

	return 1 - ( 1 - LOADED_WALK ) * Math.min( 1, load / limit );

}

/** How fast the mean islander of an age walks with so much on them (kg), as a share of `WALK_SPEED` (types.ts). */
export function usualWalk( sex: Sex, years: number, load: number ): number {

	const now = ( attribute: Attribute ) => MEANS[ sex ][ attribute ] / PEAK * ageing( attribute, years );
	return now( 'athletics' ) * loadedWalk( load, LOAD_AT_PEAK * now( 'strength' ) );

}
