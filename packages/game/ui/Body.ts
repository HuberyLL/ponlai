import { COLD_BELOW, HOT_ABOVE, ILL_BELOW } from '../sim/content/condition.ts';
import { LOW_NEED, CRITICAL_NEED } from '../sim/needs.ts';
import { needs as needDefs } from '../sim/registry.ts';
import type { Villager } from '../sim/types.ts';
import { NORMAL_BODY } from '../sim/warmth.ts';
import { needLook } from './data/needs.ts';
import { mix, type Palette, type PaletteColour } from './Palette.ts';

// What the interface reads of an islander's body: its bars' colours, and what is wrong with it now.
//
// The card's bars and the icons over the head both take it from here, so one danger line decides
// what shows in danger's 朱 everywhere, and the line is the rules' own.

const DYING = 20;

/** a need's id, or cold, hot, ill, dying */
export type Trouble = string;

const ICONS: Readonly<Record<string, string>> = { cold: 'cold', hot: 'hot', ill: 'ill', dying: 'health' };
export const troubleIcon = ( trouble: Trouble ): string | null => ICONS[ trouble ] ?? needLook( trouble ).icon;

export const isIll = ( v: Readonly<Villager> ): boolean => v.health < ILL_BELOW;

/** In a fixed order, the same for everyone, so an icon keeps its place over every head. One near
 * death is told so instead of ill. */
export function troubles( v: Readonly<Villager> ): Trouble[] {

	const out: Trouble[] = [];
	for ( const need of needDefs() ) if ( v.needs[ need.id ] <= CRITICAL_NEED ) out.push( need.id );
	if ( v.temperature < COLD_BELOW ) out.push( 'cold' );
	if ( v.temperature > HOT_ABOVE ) out.push( 'hot' );
	if ( v.health <= DYING ) out.push( 'dying' );
	else if ( isIll( v ) ) out.push( 'ill' );
	return out;

}

const TURNING = LOW_NEED - CRITICAL_NEED;
/** The bar turns to danger's colour over the last stretch above its danger line. */
const turning = ( palette: Palette, own: PaletteColour, value: number, line: number ): string => mix( palette[ own ], palette.zhu, ( line + TURNING - value ) / TURNING );

/** -1 (cold) to 1 (hot), 0 at normal, half way at the danger lines. */
export function lean( temperature: number ): number {

	const off = temperature - NORMAL_BODY;
	return off / ( Math.abs( off ) + ( off < 0 ? NORMAL_BODY - COLD_BELOW : HOT_ABOVE - NORMAL_BODY ) );

}

/** From cold to hot. */
export const temperatureScale = ( palette: Palette ): readonly string[] => [ palette.qinglan, palette.gao, palette.xinghuang, palette.dan ];

export const needColour = ( palette: Palette, need: string, value: number ): string => turning( palette, needLook( need ).colour, value, CRITICAL_NEED );
export const healthColour = ( palette: Palette, value: number ): string => turning( palette, 'gao', value, ILL_BELOW );
