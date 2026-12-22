// Where the page opens: the title alone before any world, the title over a world, or play; chosen once.
//
// Where the game's page opens, chosen once as the page loads, before the loading screen shows
// (Boot.ts loads one of two pages by it):
// - `sea`: the title alone, before any world (TitlePage.ts): the page generates no world, and the
//   title stands over the app's title backdrop (TitleBackdrop.ts). A plain visit opens here.
// - `title`: the world's page (main.ts) on the title over the live island;
// - `play`: the world's page straight into play.
// The choice: `opening` where the address names one; else what the last page asked for as it
// reloaded (session storage, read once and forgotten: the title's 继续 and a new world reload into
// play, a reload for a setting into where its menu was opened); else the world's page on its title
// where the address is a tool's or names a world (`review`, `seed`, `size`, `load`, `new`, `paused`
// and the debug pages' `debug` and `profile`, docs/reference/url-options.md), so every page the tools
// and checks load opens on its world as it did before the title came first; else the title alone.
//
// A reload says where the next page opens through `reloadInto`, which writes the session's choice
// and reloads with the address's changes (PageSettings.ts `reloadWith`). The front end's hand-off
// into a new world (`reloadIntoNewWorld`: its `seed`, `size` and `new`, and the names the player
// gave the game, which the session holds) is for the next load alone:
// the session names those options, and that page forgets them in its address as it opens
// (history.replaceState, once the settings have read the address). So a reload of it, at any point
// of its load or play, is a fresh visit: the title alone, 继续 resuming the save, and never a second
// new world. An address a tool or a person wrote keeps its options, and its reload opens that world
// again. tools/game/verify-opening.mjs holds both.
import { settings as params, type PageSettingName } from './AppSettings.ts';
import { reloadWith } from './PageSettings.ts';

/** Where a page opens. */
export type Opening = 'sea' | 'title' | 'play';

// the session's choice for the next load, and the address's options for that load alone
const OPENING_KEY = 'ponlai.front.opening';
const ONCE_KEY = 'ponlai.front.once';
// the names the player gave the new world's game, for the next load alone
const NAMES_KEY = 'ponlai.front.names';
// the address's options that name a world or make the page a tool's
const WORLD_PAGE: readonly PageSettingName[] = [ 'review', 'seed', 'size', 'load', 'new', 'paused', 'debug', 'profile' ];
const isOpening = ( v: string | null ): v is Opening => v === 'sea' || v === 'title' || v === 'play';

function chooseOpening(): Opening {

	let stored: string | null = null;
	let once: string | null = null;
	try {

		stored = sessionStorage.getItem( OPENING_KEY );
		once = sessionStorage.getItem( ONCE_KEY );
		names = sessionStorage.getItem( NAMES_KEY );
		sessionStorage.removeItem( OPENING_KEY );
		sessionStorage.removeItem( ONCE_KEY );
		sessionStorage.removeItem( NAMES_KEY );

	} catch { /* storage refused: as without one */ }
	if ( once ) {

		const url = new URL( location.href );
		for ( const name of once.split( ',' ) ) url.searchParams.delete( name );
		history.replaceState( history.state, '', url );

	}
	const asked = params.get( 'opening' );
	if ( isOpening( asked ) ) return asked;
	if ( isOpening( stored ) ) return stored;
	return WORLD_PAGE.some( ( name ) => params.has( name ) ) ? 'title' : 'sea';

}

// the names handed over by the last page, as it reloaded into a new world (read with the opening)
let names: string | null = null;

/** Where this page opens. */
export const OPENING: Opening = chooseOpening();

/** The names the player gave the new game on the create page before the page reloaded into its
 * world (`reloadIntoNewWorld`), as they were handed over; null: none. */
export const NEW_GAME_NAMES: unknown = ( () => {

	try {

		return names === null ? null : JSON.parse( names ) as unknown;

	} catch {

		return null;

	}

} )();

/** Reloads the page into `into` (`sea`: the title alone, unless the address names a world) with
 * the address's options set or removed (PageSettings.ts `reloadWith`). */
export function reloadInto( into: Opening, changes: Parameters<typeof reloadWith>[ 0 ] = {} ): void {

	reload( into, changes, [] );

}

/** Reloads into play on a new world (the create page's): the world's name and a new game asked for
 * in the address for the next load alone, which forgets them as it opens, and the names the player
 * gave the game, handed over in the session for that load alone. */
export function reloadIntoNewWorld( world: { readonly seed: string; readonly size: string }, given: unknown = null ): void {

	try {

		if ( given !== null ) sessionStorage.setItem( NAMES_KEY, JSON.stringify( given ) );

	} catch { /* storage refused: the new game takes its own names */ }
	reload( 'play', { seed: world.seed, size: world.size, new: '', load: null }, [ 'seed', 'size', 'new' ] );

}

function reload( into: Opening, changes: Parameters<typeof reloadWith>[ 0 ], once: readonly PageSettingName[] ): void {

	try {

		if ( into === 'sea' ) sessionStorage.removeItem( OPENING_KEY );
		else sessionStorage.setItem( OPENING_KEY, into );
		if ( once.length > 0 ) sessionStorage.setItem( ONCE_KEY, once.join( ',' ) );
		else sessionStorage.removeItem( ONCE_KEY );

	} catch { /* storage refused: the next load opens as its address says */ }
	reloadWith( changes );

}
