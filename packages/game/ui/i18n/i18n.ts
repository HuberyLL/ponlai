import { settings } from '../../GameSettings.ts';
import { wordsIn } from './catalogue.ts';
import { LOCALES, SOURCE_LOCALE, matchLocale, type Locale } from './locales.ts';

// The interface's language and its words: every word the player reads is a catalogue's key.
//
// Every word the player reads is a key of a catalogue here, one JSON file per language: zh-CN.json
// is the source, written with the game; en.json is its translation, kept complete with it
// (tools/game/verify-i18n.mjs fails on a key it lacks). The catalogues themselves, read in any
// language without a page, are catalogue.ts; this module is the interface's one language of them.
// The languages and how a tag names one are in locales.ts. The words stay in the catalogues, never
// in code, so that a translation is a catalogue and changes no code.
//
// The load's language is read from `?lang=` (zh-CN or en; none or another: zh-CN). On a player's
// page the app fills it in when the address names none: the language chosen in the settings menu,
// or with 自动 (the default) the browser's own (app/LanguageSettings.ts). It changes on the running
// page (`setLocale`: the settings menu's 语言 row, the debug panel's Interface folder), as a game's
// menu changes it: every word taken after the change is the new language's, the data tables' words
// follow it (`localized`), the parts' fixed words are bound to their keys (ui/dom.ts `words`) and
// each part that keeps words it wrote forgets them (`onLanguage`). The English page is laid out with
// the Chinese page's measures and letter spacing, untuned.
//
// What is content rather than the interface's words stays out of the catalogues: the islanders'
// names (sim/Sim.ts) and what people say (the player's lines, the islanders' answers, the debug
// panel's placeholder days and hearing agent).
//
// Writing text:
// - A new string is a key in zh-CN.json, read through `t( 'part.key' )`; the keys are typed from
//   zh-CN.json (i18next.d.ts), so a key that is not there fails the type check. A list's row names
//   its words by its id (`building.hut.name`), so a new row is a row in data/ and its words here.
// - Values go in by name (`{{place}}`); the order and the words around them are the language's.
//   `{{n, chinese}}` writes a whole number in Chinese numerals (第十二日), `{{n, counted}}` how many of
//   something (两回), and a count by which a
//   language's words change goes in as `count`, its forms as i18next's plural keys (`_one`, `_other`;
//   Chinese has one form, so its key has no suffix). A variant by context is `_own` and the like.
// - Lists are joined by `list.and` (、) and clauses by `list.then` (，), never by a character in code;
//   a sentence's full stop is `list.stop` (。), for the part that shows a sentence without it.
// - Words for the simulation's own ids (an item's kind, a place, an action, a refusal) are looked up
//   with `lookup`, which falls back to the id where the catalogue has no row.
// - Interpolation is not HTML-escaped: the interface sets text, never markup.
//
// Rules: no player-facing string is written in code outside these files (tools/game/verify-i18n.mjs
// fails on a Chinese literal elsewhere and on a key en.json lacks or no longer needs). A
// call costs a few microseconds, so per-frame code calls `t` only when what it says or the language
// changed. Fixed words are never written as strings taken once: an element's are bound
// (ui/dom.ts `words`), a table's are `localized`, and a part that skips writing what did not change
// forgets what it wrote on `onLanguage`.

export { LOCALES, SOURCE_LOCALE, type Locale } from './locales.ts';
export type { Catalogue } from './catalogue.ts';

/** The interface's language: `?lang=`, else the source, until `setLocale` changes it. */
export let locale: Locale = ( () => {

	const asked = settings.get( 'lang' );
	if ( asked === null ) return SOURCE_LOCALE;
	const found = matchLocale( asked );
	if ( ! found ) console.warn( `?lang=${ asked }: no such language (${ LOCALES.join( ', ' ) }); showing ${ SOURCE_LOCALE }` );
	return found ?? SOURCE_LOCALE;

} )();

let words = wordsIn( locale );

/** A word of the catalogue in the interface's language. */
export const t = ( ( ...args: unknown[] ) => ( words.t as unknown as ( ...a: unknown[] ) => string )( ...args ) ) as unknown as typeof words.t;

/** Words for one of the simulation's ids: the catalogue's `key`, or `fallback` where it has none. */
export function lookup( key: string, fallback: string, values?: Record<string, unknown> ): string {

	return words.lookup( key, fallback, values );

}

// the changes of language so far, which `localized` words are kept against
let changes = 0;
const listeners: Array<() => void> = [];

/** Calls `listener` after each change of the interface's language. */
export function onLanguage( listener: () => void ): void {

	listeners.push( listener );

}

/** Changes the interface's language on the running page; a tag with no catalogue changes nothing. */
export function setLocale( tag: string ): void {

	const next = matchLocale( tag );
	if ( ! next || next === locale ) return;
	locale = next;
	words = wordsIn( locale );
	changes ++;
	for ( const listener of listeners ) listener();

}

/** Words that follow the language: `say` is taken again only after a change of language, so a
 * table's row can hold its words as a getter read each frame. */
export function localized( say: () => string ): () => string {

	let at = - 1, held = '';
	return () => {

		if ( at !== changes ) {

			held = say();
			at = changes;

		}
		return held;

	};

}
