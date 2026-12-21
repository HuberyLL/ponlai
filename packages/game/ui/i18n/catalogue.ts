import i18next from 'i18next';
import en from './en.json';
import zh from './zh-CN.json';
import { LOCALES, SOURCE_LOCALE, type Locale } from './locales.ts';

// The catalogues, read in any language: no page, no settings, so whatever runs without one reads them.
//
// The catalogues (zh-CN.json, the source, and its translations), on i18next
// (https://www.i18next.com), by language: `wordsIn( 'zh-CN' ).t( 'list.and' )`. Nothing here knows
// which language the interface shows; that is i18n.ts, whose header has the rules of writing text.
// The islanders read and write in one language, set at the start and saved (sim/types.ts
// `language`), whichever the interface shows, so theirs is read from here. A key a catalogue lacked
// would give the Chinese (i18next's fallback, key by key).

/** The catalogue's shape (the source's), for typed ids of a list's rows. */
export type Catalogue = typeof zh;

const i18n = i18next.createInstance();
i18n.init( {
	lng: SOURCE_LOCALE,
	fallbackLng: SOURCE_LOCALE,
	supportedLngs: LOCALES,
	load: 'currentOnly',
	// the catalogues are bundled: ready before the first word is asked for
	initAsync: false,
	resources: { 'zh-CN': { translation: zh }, en: { translation: en } },
	interpolation: { escapeValue: false },
} );
i18n.services.formatter?.add( 'chinese', ( value ) => chineseNumber( Number( value ) ) );
i18n.services.formatter?.add( 'ordinal', ( value ) => englishOrdinal( Number( value ) ) );
i18n.services.formatter?.add( 'counted', ( value ) => chineseCount( Number( value ) ) );

const source = i18n.getFixedT( SOURCE_LOCALE );

/** One language's words: `t`, a word by its key; `lookup`, words for one of the simulation's ids,
 * the catalogue's `key` or `fallback` where it has none. */
export interface Words {
	locale: Locale;
	t: typeof source;
	lookup( key: string, fallback: string, values?: Record<string, unknown> ): string;
}

const made = new Map<Locale, Words>();

/** The words of a language. */
export function wordsIn( locale: Locale ): Words {

	let words = made.get( locale );
	if ( ! words ) {

		const t = i18n.getFixedT( locale );
		words = {
			locale, t,
			// (a key built from a simulation's id is not one the type check can know)
			lookup: ( key, fallback, values ) => i18n.exists( key, { lng: locale } ) ? ( t as unknown as ( key: string, values?: Record<string, unknown> ) => string )( key, values ) : fallback,
		};
		made.set( locale, words );

	}
	return words;

}

const DIGITS = '〇一二三四五六七八九';

/** A whole number in Chinese numerals, as days are named (第十二日); from 100 on, in digits. */
function chineseNumber( v: number ): string {

	if ( ! Number.isInteger( v ) || v < 0 || v >= 100 ) return String( v );
	if ( v < 10 ) return DIGITS[ v ];
	const tens = Math.floor( v / 10 ), ones = v % 10;
	return ( tens > 1 ? DIGITS[ tens ] : '' ) + '十' + ( ones ? DIGITS[ ones ] : '' );

}

/** How many of something, in Chinese words (两回, 十二根, 一百零五根); from 1000 on, in digits. */
function chineseCount( v: number ): string {

	if ( v === 2 ) return '两';
	if ( ! Number.isInteger( v ) || v < 100 || v >= 1000 ) return chineseNumber( v );
	const hundreds = Math.floor( v / 100 ), rest = v % 100;
	return ( hundreds === 2 ? '两' : DIGITS[ hundreds ] ) + '百' + ( rest === 0 ? '' : rest < 10 ? '零' + DIGITS[ rest ] : ( rest < 20 ? '一' : '' ) + chineseNumber( rest ) );

}

const ORDINALS = [ '', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth' ];
const SUFFIXES: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' };
const ordinalOf = new Intl.PluralRules( 'en', { type: 'ordinal' } );

/** Which of several, in English (the second); from the eleventh on, in digits (the 11th). */
function englishOrdinal( v: number ): string {

	return ORDINALS[ v ] || `${ v }${ SUFFIXES[ ordinalOf.select( v ) ] ?? 'th' }`;

}
