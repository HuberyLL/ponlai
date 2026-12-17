import { lookup } from '../i18n/i18n.ts';

// The ways of taking from the land's resources, as the interface shows them: an icon and words per way.
//
// The ways of taking from the land's resources (sim/registry.ts YieldDef, the rules' content in
// sim/content/) as the interface shows them, by the way's id: the icon that stands for it on the
// card's action and on a resource marked for it (Marks.ts), and its words in the catalogue
// (i18n/zh-CN.json `way.<id>`): `name`, the action (采集, 砍伐); `marked`, the card's line while it is
// marked and nobody is on it yet; `by`, the line while someone is at it; `gives`, what the card's
// count of what it gives means; `spent`, the reason given where nothing is left to take. A new way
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
export const wayWords = ( id: string, part: 'name' | 'marked' | 'by' | 'gives' | 'spent', values?: Record<string, unknown> ): string => lookup( `way.${ id }.${ part }`, part === 'name' ? id : '', values );
