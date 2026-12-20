import { COLD_BELOW, HOT_ABOVE, ILL_BELOW } from '../sim/content/condition.ts';
import { LOW_NEED, CRITICAL_NEED } from '../sim/needs.ts';
import { needs as needDefs } from '../sim/registry.ts';
import type { Villager } from '../sim/types.ts';
import { NORMAL_BODY } from '../sim/warmth.ts';
import { needLook } from './data/needs.ts';
import { mix, type Palette, type PaletteColour } from './Palette.ts';

// What the interface reads of an islander's body: its bars' colours, and what is wrong with it now.
//
// What the interface reads of an islander's body (docs/design/ui.md, Alerts): the card's bars,
// the icons over the head and the events all take it from here, so one danger line decides what
// shows in danger's 鹅黄 everywhere, and the line is the rules' own (a need's critical line, the
// cold, hot and ill states of sim/content/condition.ts). `troubles` are in a fixed order, the same
// for everyone, so an icon keeps its place over every head.
//
// The body's temperature is no need that runs low but a quantity with two ends: `lean` says how far
// it leans to the cold or the hot side of normal.

/** a health at or below this is near death */
const DYING = 20;

/** a need's id, or cold, hot, ill, dying */
export type Trouble = string;

const ICONS: Readonly<Record<string, string>> = { cold: 'cold', hot: 'hot', ill: 'ill', dying: 'health' };
export const troubleIcon = ( trouble: Trouble ): string | null => ICONS[ trouble ] ?? needLook( trouble ).icon;

export const isIll = ( v: Readonly<Villager> ): boolean => v.health < ILL_BELOW;

/** What is wrong with a body now, in the fixed order. One near death is told so instead of ill. */
export function troubles( v: Readonly<Villager> ): Trouble[] {

	const out: Trouble[] = [];
	for ( const need of needDefs() ) if ( v.needs[ need.id ] <= CRITICAL_NEED ) out.push( need.id );
	if ( v.temperature < COLD_BELOW ) out.push( 'cold' );
	if ( v.temperature > HOT_ABOVE ) out.push( 'hot' );
	if ( v.health <= DYING ) out.push( 'dying' );
	else if ( isIll( v ) ) out.push( 'ill' );
	return out;

}

// how far above its danger line a bar begins to turn
const TURNING = LOW_NEED - CRITICAL_NEED;
/** A bar's colour: its own, turning to danger's over the last stretch above its danger line. */
const turning = ( palette: Palette, own: PaletteColour, value: number, line: number ): string => mix( palette[ own ], palette.ehuang, ( line + TURNING - value ) / TURNING );

/** How far a body's temperature leans to the cold (below 0) or the hot side of normal, -1..1: half way at the danger lines. */
export function lean( temperature: number ): number {

	const off = temperature - NORMAL_BODY;
	return off / ( Math.abs( off ) + ( off < 0 ? NORMAL_BODY - COLD_BELOW : HOT_ABOVE - NORMAL_BODY ) );

}

/** The colours of the bar the body's temperature is read on, from cold to hot. */
export const temperatureScale = ( palette: Palette ): readonly string[] => [ palette.qinglan, palette.gao, palette.xinghuang, palette.dan ];

export const needColour = ( palette: Palette, need: string, value: number ): string => turning( palette, needLook( need ).colour, value, CRITICAL_NEED );
export const healthColour = ( palette: Palette, value: number ): string => turning( palette, 'gao', value, ILL_BELOW );
