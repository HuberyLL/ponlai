import { count } from '../../sim/items.ts';
import { itemKinds } from '../../sim/registry.ts';
import type { Items } from '../../sim/types.ts';
import { localized, t } from '../i18n/i18n.ts';
import type { Catalogue } from '../i18n/i18n.ts';
import { itemName } from './words.ts';

// The resources the build bar's costs name: one row per kind, with its name, icon and count.
//
// The resources the build bar's costs name (data/buildings.ts), one row per kind, in groups
// (materials, food, water), each with its icon and its count. A kind the simulation has as an item
// (sim/items.ts) counts what lies on the island of it, in its stores and its piles (sim/stock.ts
// islandStock); a kind it does not have yet shows its placeholder count, so the build bar's costs
// can be seen at work before the materials exist. No row of them is drawn: items
// are where they lie (docs/design/ui.md, Top row). The rows are placeholders too: the game's
// resources are not settled, and a new kind is a new row here with its name in the catalogue
// (i18n/zh-CN.json `resource`, by id), following the interface's language. An item the simulation
// has (sim/registry.ts) that no row counts gets the default row (`withItems`): its item's name, the
// 未绘 glyph, among the materials, until it is given a row of its own.

export type ResourceGroup = 'material' | 'food' | 'water';
type ResourceId = keyof Catalogue[ 'resource' ];

export interface ResourceRow {
	/** the key costs name it by (data/buildings.ts) */
	id: string;
	/** its name (for screen readers and the record) */
	name: string;
	group: ResourceGroup;
	/** its icon (IconArt.ts); null: not drawn yet */
	icon: string | null;
	/** the simulation's item kind it counts in the stores; none: the placeholder count shows */
	item?: string;
	/** the count read while the simulation has no such item */
	placeholder: number;
}

const row = ( id: ResourceId, group: ResourceGroup, icon: string | null, placeholder: number, item?: string ): ResourceRow => {

	const name = localized( () => t( `resource.${ id }` ) );
	return { id, get name() { return name(); }, group, icon, placeholder, ...( item !== undefined ? { item } : {} ) };

};

export const RESOURCES: readonly ResourceRow[] = [
	row( 'wood', 'material', 'wood', 9 ),
	row( 'bamboo', 'material', 'bamboo', 4 ),
	row( 'stone', 'material', 'stone', 6, 'stone' ),
	row( 'branch', 'material', 'branch', 0, 'branch' ),
	row( 'leaf', 'material', 'leaf', 12 ),
	row( 'fish', 'food', 'fish', 0, 'fish' ),
	row( 'water', 'water', 'drop', 8 ),
];

/** The rows with a default one after them for each item the simulation has that none counts. */
export function withItems( rows: readonly ResourceRow[] ): ResourceRow[] {

	const counted = new Set( rows.map( ( r ) => r.item ) );
	const extra = itemKinds().filter( ( k ) => ! counted.has( k.id ) )
		.map( ( k ): ResourceRow => {

			const name = localized( () => itemName( k.id ) );
			return { id: k.id, get name() { return name(); }, group: 'material', icon: null, item: k.id, placeholder: 0 };

		} );
	return [ ...rows, ...extra ];

}

/** A resource's count: what the stores hold of its item, or its placeholder. */
export function resourceCount( row: ResourceRow, stock: Items ): number {

	return row.item !== undefined ? count( stock, row.item ) : row.placeholder;

}

/** Every resource's count, by id: the stock the build bar's costs are read against. */
export function resourceStock( rows: readonly ResourceRow[], stock: Items ): Items {

	const out: Items = {};
	for ( const row of rows ) out[ row.id ] = resourceCount( row, stock );
	return out;

}

/** What a thing's card shows of a kind of the land's resources beside what it gives (CardContent.ts),
 * by the land's kind: a tree's or a shrub's size among its kind, a clump's culms, or nothing (an
 * outcrop: what it is shows in what it gives). A kind without a row shows nothing. */
const LAND_READINGS: Readonly<Record<string, 'size' | 'culms'>> = { pine: 'size', palm: 'size', shrub: 'size', bamboo: 'culms' };

export const landReading = ( kind: string ): 'size' | 'culms' | null => LAND_READINGS[ kind ] ?? null;
