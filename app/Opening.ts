// Where the page opens: the title alone before any world, the title over a world, or play; chosen once.
//
// The choice: `opening` where the address names one; else what the last page asked for as it
// reloaded (session storage, read once and forgotten); else the world's page on its title where the
// address is a tool's or names a world; else the title alone.
//
// A new world's `seed`, `size` and `new` are for the next load alone: the session names those
// options, and that page forgets them in its address as it opens. So a reload of it, at any point
// of its load or play, is a fresh visit: the title alone, 继续 resuming the save, and never a second
// new world. An address a tool or a person wrote keeps its options, and its reload opens that world
// again. tools/game/verify-opening.mjs holds both.
import { settings as params, type PageSettingName } from './AppSettings.ts';
import { reloadWith } from './PageSettings.ts';

/** `sea`: the title alone, no world generated; `title`: the title over the live island; `play`:
 * straight into play. */
export type Opening = 'sea' | 'title' | 'play';

// the session's choice for the next load, and the address's options for that load alone
const OPENING_KEY = 'ponlai.front.opening';
const ONCE_KEY = 'ponlai.front.once';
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

let names: string | null = null;

export const OPENING: Opening = chooseOpening();

/** The names the player gave the new game on the create page, as they were handed over; null:
 * none. */
export const NEW_GAME_NAMES: unknown = ( () => {

	try {

		return names === null ? null : JSON.parse( names ) as unknown;

	} catch {

		return null;

	}

} )();

/** `sea` opens the title alone, unless the address names a world. `changes` are options of the
 * address to set or remove. */
export function reloadInto( into: Opening, changes: Parameters<typeof reloadWith>[ 0 ] = {} ): void {

	reload( into, changes, [] );

}

/** Reloads into play on a new world; `given` is the names the player gave the game. */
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
