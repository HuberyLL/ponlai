import { yieldsOf } from '../../sim/registry.ts';
import type { YieldDef } from '../../sim/registry.ts';
import { lookup } from '../i18n/i18n.ts';

// The ways of taking from the land's resources, as the interface shows them: an icon and words per way.
//
// The ways of taking from the land's resources (sim/registry.ts YieldDef, the rules' content in
// sim/content/) as the interface shows them, by the way's id: the icon that stands for it on the
// card's action and on a resource marked for it (Marks.ts), and its words in the catalogue
// (i18n/zh-CN.json `way.<id>`): `name`, the action (采集, 砍伐); `marked`, the card's line while it is
// marked and nobody is on it yet; `by`, the line while someone is at it; `gives`, what the card's
// count of what it gives means; `spent`, the reason given where nothing is left to take; `lacking`,
// how the islanders come by what the island lacks this way (by themselves, or once it is marked). A new way
// in the rules is a row here and its words there; a way without either shows the 未绘 glyph and
// its id, so a way is never missing from the card. The components read only this table and the
// rules' registered ways: none of them names a way or a resource.

/** the icon of each way of taking (IconArt.ts), by the way's id */
const ICONS: Readonly<Record<string, string>> = {
	gather: 'gather',
	fell: 'log',
};

/** A way's icon; null (the 未绘 glyph) for a way without a row. */
export const wayIcon = ( id: string ): string | null => ICONS[ id ] ?? null;

/** A way's words by part (see the header): its id for the name where the catalogue has none. */
export const wayWords = ( id: string, part: 'name' | 'marked' | 'by' | 'gives' | 'spent' | 'lacking', values?: Record<string, unknown> ): string => lookup( `way.${ id }.${ part }`, part === 'name' ? id : '', values );

/** How the islanders come by items the island lacks, in words: by a way that waits for the player's
 * mark where one of them has no other, since only the player can start it; else by the way they take
 * themselves; empty where nothing gives any of them. */
export function lackingWords( items: readonly string[] ): string {

	const ways = items.map( ( item ) => {

		const all = yieldsOf().filter( ( y ) => y.item === item );
		return all.find( ( y ) => y.own ) ?? all[ 0 ];

	} ).filter( ( y ): y is YieldDef => y !== undefined );
	const way = ways.find( ( y ) => ! y.own ) ?? ways[ 0 ];
	return way ? wayWords( way.id, 'lacking' ) : '';

}
