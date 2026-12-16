import { LOW_NEED, CRITICAL_NEED } from '../sim/needs.ts';
import { needs as needDefs } from '../sim/registry.ts';
import type { EntityId, Items, Villager } from '../sim/types.ts';
import { needLook } from './data/needs.ts';
import { mix, type Palette, type PaletteColour } from './Palette.ts';

// What the interface reads of an islander's body: its gauges, and what is wrong with it now.
//
// What the interface reads of an islander's body (docs/design/ui.md, Islanders): the card's gauges,
// the icons over the head, the events and the record's page all take it from here, so one red line
// decides what is red everywhere. `troubles` are in a fixed order, the same for everyone, so an icon
// keeps its place over every head.
//
// `stage` holds readings the prototype's panel sets in place of the simulation's (Lab.ts).

/** a body temperature below or above which an islander is cold or hot (°C) */
export const COLD_BODY = 35, HOT_BODY = 39;
/** a health below this is in danger */
export const LOW_HEALTH = 50;
/** the most icons over a head */
export const MOST_TROUBLES = 5;

export type Trouble = string;
export interface Reading { needs: Record<string, number>; health: number; temperature: number; sick: boolean; bag: Items }

export const TROUBLE_ICONS: Readonly<Record<string, string>> = { cold: 'cold', hot: 'hot', sick: 'sick', health: 'health' };
export const troubleIcon = ( trouble: Trouble ): string | null => TROUBLE_ICONS[ trouble ] ?? needLook( trouble ).icon;

/** readings set in place of an islander's own (the prototype's panel) */
export const stage = new Map<EntityId, Partial<Reading>>();

export function reading( v: Readonly<Villager> ): Reading {

	const set = stage.get( v.id );
	return {
		needs: { ...v.needs, ...set?.needs },
		health: set?.health ?? v.health,
		temperature: set?.temperature ?? v.temperature,
		sick: set?.sick ?? false,
		bag: set?.bag ?? v.bag,
	};

}

/** What is wrong with a body now, in the fixed order, the most pressing first. */
export function troubles( r: Reading ): Trouble[] {

	const out: Trouble[] = [];
	for ( const need of needDefs() ) if ( r.needs[ need.id ] <= CRITICAL_NEED ) out.push( need.id );
	if ( r.temperature < COLD_BODY ) out.push( 'cold' );
	if ( r.temperature > HOT_BODY ) out.push( 'hot' );
	if ( r.sick ) out.push( 'sick' );
	if ( r.health < LOW_HEALTH ) out.push( 'health' );
	return out.slice( 0, MOST_TROUBLES );

}

// how far above its red line a bar begins to turn
const TURNING = LOW_NEED - CRITICAL_NEED;
/** A bar's colour: its own, turning to the alerts' over the last stretch above its red line. */
const turning = ( palette: Palette, own: PaletteColour, value: number, line: number ): string => mix( palette[ own ], palette.zhu, ( line + TURNING - value ) / TURNING );

export const needColour = ( palette: Palette, need: string, value: number ): string => turning( palette, needLook( need ).colour, value, CRITICAL_NEED );
export const healthColour = ( palette: Palette, value: number ): string => turning( palette, 'gao', value, LOW_HEALTH );
