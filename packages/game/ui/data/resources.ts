import { count } from '../../sim/items.ts';
import { itemKinds } from '../../sim/registry.ts';
import type { Items } from '../../sim/types.ts';
import { localized, t } from '../i18n/i18n.ts';
import type { Catalogue } from '../i18n/i18n.ts';
import { itemName } from './words.ts';

// The resources the build bar's costs name: one row per kind, with its name, icon and count.
//
// A kind the simulation has as an item counts what lies on the island of it, in its stores and its
// piles (sim/stock.ts islandStock); a kind it does not have yet shows its placeholder count, so the
// build bar's costs can be seen at work before the materials exist. The rows are placeholders too:
// the game's resources are not settled. A new kind is a new row here, with its name in the
// catalogue (i18n/zh-CN.json `resource`, by id).

export type ResourceGroup = 'material' | 'food' | 'water';
type ResourceId = keyof Catalogue[ 'resource' ];

export interface ResourceRow {
	id: string;
	/** for screen readers and the record */
	name: string;
	group: ResourceGroup;
	/** null: not drawn yet */
	icon: string | null;
	/** the simulation's item kind it counts; none: the placeholder count shows */
	item?: string;
	placeholder: number;
}

const row = ( id: ResourceId, group: ResourceGroup, icon: string | null, placeholder: number, item?: string ): ResourceRow => {

	const name = localized( () => t( `resource.${ id }` ) );
	return { id, get name() { return name(); }, group, icon, placeholder, ...( item !== undefined ? { item } : {} ) };

};

export const RESOURCES: readonly ResourceRow[] = [
	row( 'log', 'material', 'log', 9, 'log' ),
	row( 'culm', 'material', 'culm', 4, 'culm' ),
	row( 'stone', 'material', 'stone', 6, 'stone' ),
	row( 'branch', 'material', 'branch', 0, 'branch' ),
	row( 'leaf', 'material', 'leaf', 12 ),
	row( 'water', 'water', 'drop', 8 ),
];

/** With a default row after them for each item the simulation has that none counts. */
export function withItems( rows: readonly ResourceRow[] ): ResourceRow[] {

	const counted = new Set( rows.map( ( r ) => r.item ) );
	const extra = itemKinds().filter( ( k ) => ! counted.has( k.id ) )
		.map( ( k ): ResourceRow => {

			const name = localized( () => itemName( k.id ) );
			return { id: k.id, get name() { return name(); }, group: 'material', icon: null, item: k.id, placeholder: 0 };

		} );
	return [ ...rows, ...extra ];

}

export function resourceCount( row: ResourceRow, stock: Items ): number {

	return row.item !== undefined ? count( stock, row.item ) : row.placeholder;

}

/** By id. */
export function resourceStock( rows: readonly ResourceRow[], stock: Items ): Items {

	const out: Items = {};
	for ( const row of rows ) out[ row.id ] = resourceCount( row, stock );
	return out;

}

/** What a thing's card shows of a kind of the land's resources beside what it gives, by the
 * land's kind: a tree's or a shrub's size among its kind, a grove's culms. A kind without a row
 * shows nothing more. */
const LAND_READINGS: Readonly<Record<string, 'size' | 'culms'>> = { pine: 'size', palm: 'size', shrub: 'size', bamboo: 'culms' };

export const landReading = ( kind: string ): 'size' | 'culms' | null => LAND_READINGS[ kind ] ?? null;
