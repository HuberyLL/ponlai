// The player's language: kept in the browser's storage, or the browser's own, filled into `lang` at load.
//
// Under `auto`, which is also what no stored value means, the language is the first of the
// browser's (`navigator.languages`, which follow the system's unless the player set the browser's
// own) that has a catalogue, else English. An address that names `lang` keeps naming it for its
// reloads.
//
// It is read on the pages that read the player's graphics settings (GraphicsSettings.ts
// `readsGraphicsStore`): the others show the address's `lang`, else the source language, Chinese,
// whatever the browser's language, so captures and checks see the same page on every machine.
import { LOCALES, detectLocale, type Locale } from '../packages/game/sim/index.ts';
import type { LanguageControl } from '../packages/game/index.ts';

export const STORAGE_KEY = 'ponlai.lang';

export type LanguageChoice = 'auto' | Locale;
export const LANGUAGE_CHOICES: readonly LanguageChoice[] = [ 'auto', ...LOCALES ];

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;

/** Auto where none is stored, it is unreadable (it is then removed) or storage is refused. */
export function loadLanguage( store: Store ): LanguageChoice {

	if ( ! store ) return 'auto';
	try {

		const raw = store.getItem( STORAGE_KEY );
		if ( raw === null || raw === 'auto' ) return 'auto';
		const found = LOCALES.find( ( l ) => l === raw );
		if ( found ) return found;
		store.removeItem( STORAGE_KEY );
		console.warn( `[language] the stored language ${ raw } has no catalogue: dropped` );
		return 'auto';

	} catch {

		return 'auto';

	}

}

/** False where the browser keeps nothing. */
export function saveLanguage( store: Store, choice: LanguageChoice ): boolean {

	if ( ! store ) return false;
	try {

		store.setItem( STORAGE_KEY, choice );
		return true;

	} catch {

		return false;

	}

}

/** `tags`: the browser's languages, most preferred first. */
export function resolveLanguage( choice: LanguageChoice, tags: readonly string[] ): Locale {

	return choice === 'auto' ? detectLocale( tags ) : choice;

}

export function browserLanguages(): readonly string[] {

	return navigator.languages?.length ? navigator.languages : navigator.language ? [ navigator.language ] : [];

}

/** `store` null: a change is kept for this page only. */
export function createLanguageControl( store: Store, start: LanguageChoice ): LanguageControl {

	let language = start;
	const isChoice = ( c: string ): c is LanguageChoice => ( LANGUAGE_CHOICES as readonly string[] ).includes( c );
	return {
		choices: LANGUAGE_CHOICES,
		get choice() { return language; },
		set( choice ) {

			if ( ! isChoice( choice ) ) return;
			language = choice;
			saveLanguage( store, language );

		},
		resolve: ( choice ) => isChoice( choice ) ? resolveLanguage( choice, browserLanguages() ) : choice,
	};

}

export function withLanguage( search: string, choice: LanguageChoice, tags: readonly string[] ): string {

	const params = new URLSearchParams( search );
	if ( params.has( 'lang' ) ) return search;
	params.set( 'lang', resolveLanguage( choice, tags ) );
	return params.toString();

}
