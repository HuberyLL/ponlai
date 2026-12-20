import { lookup } from '../i18n/i18n.ts';
import type { PaletteColour } from '../Palette.ts';

// The supplies buildings run on, as the interface shows them: icons, a bar's colour and words per supply.
//
// The supplies a building may run on (sim/registry.ts SupplyDef; a campfire on fuel: sim/supply.ts)
// as the interface shows them, by the supply's id: the icon its gauge on the card leads with, the
// icon that stands over a building that has run out (Outages.ts) and on its events, the icon of
// the action that marks a building to be given more, and the bar's colour. Its words are the
// catalogue's (i18n/zh-CN.json `supply.<id>`): `name` (the gauge's), `feed` (the action), `marked`,
// `by`, `running`, `out` (the card's line), `left`, `empty` (the gauge's explanation), `lasts` (what
// a piece of an item that gives it keeps the building going: an item's explanation), `stock` (what
// the counts of the items that give it mean), `event` (the events' line when one runs low),
// `started` and `stopped` (theirs when one is lit and goes out). A
// building that runs on another supply (power, one day) is a row here and its words there: the card,
// the alerts and the events read only this table and the rules.

export interface SupplyLook {
	/** the gauge's icon (IconArt.ts) */
	icon: string;
	/** the icon of a building out of it */
	out: string;
	/** the icon of the action that marks a building to be given more */
	feed: string;
	/** the gauge's colour, by name (Palette.ts) */
	colour: PaletteColour;
}

const LOOKS: Readonly<Record<string, SupplyLook>> = {
	fuel: { icon: 'fuel', out: 'fuelOut', feed: 'branch', colour: 'gao' },
};

// a supply without a row: the 未绘 glyph, in 缟
const DEFAULT: SupplyLook = { icon: 'b_none', out: 'b_none', feed: 'b_none', colour: 'gao' };

export const supplyLook = ( supply: string ): SupplyLook => ( Object.hasOwn( LOOKS, supply ) ? LOOKS[ supply ] : DEFAULT );

/** A supply's words by part (see the header); where the catalogue has none, its id for the name and
 * the action's, else nothing. */
export const supplyWords = ( supply: string, part: string, values?: Record<string, unknown> ): string => lookup( `supply.${ supply }.${ part }`, part === 'name' || part === 'feed' ? supply : '', values );
