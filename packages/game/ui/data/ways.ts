import { lookup } from '../i18n/i18n.ts';

// The ways of taking from the land's resources, as the interface shows them: an icon and words per way.
//
// A new way in the rules is a row here and its words in the catalogue (i18n/zh-CN.json `way.<id>`):
// `name`, the action (采集, 砍伐); `marked`, the card's line while it is marked and nobody is on it
// yet; `by`, the line while someone is at it; `spent`, the reason given where nothing is left to
// take. A way without either shows the 未绘 glyph and its id. No component names a way or a resource.

const ICONS: Readonly<Record<string, string>> = {
	gather: 'gather',
	fell: 'log',
};

/** Null: the 未绘 glyph. */
export const wayIcon = ( id: string ): string | null => ICONS[ id ] ?? null;

/** The id for the name where the catalogue has none. */
export const wayWords = ( id: string, part: 'name' | 'marked' | 'by' | 'spent', values?: Record<string, unknown> ): string => lookup( `way.${ id }.${ part }`, part === 'name' ? id : '', values );
