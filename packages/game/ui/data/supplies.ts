import { lookup } from '../i18n/i18n.ts';
import type { PaletteColour } from '../Palette.ts';

// The supplies buildings run on, as the interface shows them: icons, a bar's colour and words per supply.
//
// A building that runs on another supply (power, one day) is a row here and its words in the
// catalogue (i18n/zh-CN.json `supply.<id>`): `name` (the gauge's), `feed` (the action), `marked`,
// `by`, `running`, `out` (the card's line), `left` (the gauge's explanation), `lasts` (what a piece
// of an item that gives it keeps the building going). The card and the alerts read only this table
// and the rules.

export interface SupplyLook {
	/** the gauge's */
	icon: string;
	/** over a building that has run out of it */
	out: string;
	/** of the action that marks a building to be given more */
	feed: string;
	/** the gauge's */
	colour: PaletteColour;
}

const LOOKS: Readonly<Record<string, SupplyLook>> = {
	fuel: { icon: 'fuel', out: 'fuelOut', feed: 'branch', colour: 'gao' },
};

// the 未绘 glyph, in 缟
const DEFAULT: SupplyLook = { icon: 'b_none', out: 'b_none', feed: 'b_none', colour: 'gao' };

export const supplyLook = ( supply: string ): SupplyLook => ( Object.hasOwn( LOOKS, supply ) ? LOOKS[ supply ] : DEFAULT );

/** Where the catalogue has none: the id for the name and the action's, else nothing. */
export const supplyWords = ( supply: string, part: string, values?: Record<string, unknown> ): string => lookup( `supply.${ supply }.${ part }`, part === 'name' || part === 'feed' ? supply : '', values );
