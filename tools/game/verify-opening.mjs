// Checks where the game's page opens on each visit and reload (app/Opening.ts), with no browser.
//
// The page opens on the title alone, the title over a world, or play (app/Opening.ts). The front
// end's hand-off into a new world puts the world's name and a new game in the address for the next
// load alone: a reload of that page, during its load or in play, must open as a fresh visit does
// (the title alone, 继续 for the save), and never make a new world again. An address a tool or a
// person wrote keeps its options, and its reload opens that world again. It loads app/Opening.ts
// once per page, over a stand-in for the browser's address, history and session storage, and walks
// a player's and a tool's paths through visits and reloads. Run it after a change to the opening or
// to a reload the front end makes; it is part of `npm run check`.
//
// Usage:
//   node tools/game/verify-opening.mjs
//
// Options: none.
//
// Output: one line on stdout naming what passed and the count of assertions made; a failed
// assertion's message and stack on stderr.
//
// GPU lock and browser: neither. Cost: under a second, CPU only. The page's settings
// (app/AppSettings.ts) and its reload (app/PageSettings.ts) are stand-ins: the settings read the
// address as the page loaded, and the reload records the address it would load.
//
// Exit codes: 0 every check passes; 1 a check failed (the assertion is thrown).
import '../kit/help.mjs';
import { registerHooks } from 'node:module';
import { assert, assertions } from '../kit/assert-count.mjs';

// ------------------------------------------------------------------ the browser's stand-in

let href = 'https://ponlai.test/';
let next = null;
const session = new Map();
globalThis.location = { get href() { return href; }, get search() { return new URL( href ).search; } };
globalThis.history = { state: null, replaceState( state, unused, url ) { href = String( url ); } };
globalThis.sessionStorage = {
	getItem: ( key ) => session.get( key ) ?? null,
	setItem: ( key, value ) => session.set( key, String( value ) ),
	removeItem: ( key ) => session.delete( key ),
};
globalThis.__reloadWith = ( changes ) => {

	const url = new URL( href );
	for ( const [ name, value ] of Object.entries( changes ) ) {

		if ( value === null || value === undefined ) url.searchParams.delete( name );
		else url.searchParams.set( name, value );

	}
	next = String( url );

};
// the settings read the address as the page loads (a snapshot, as render/Settings.ts installs it)
registerHooks( { resolve( specifier, context, nextResolve ) {

	if ( specifier === './AppSettings.ts' ) {

		const search = new URL( href ).search;
		return { url: `data:text/javascript,${ encodeURIComponent( `const q = new URLSearchParams( ${ JSON.stringify( search ) } ); export const settings = { get: ( n ) => q.get( n ), has: ( n ) => q.has( n ) };` ) }`, shortCircuit: true };

	}
	if ( specifier === './PageSettings.ts' ) return { url: `data:text/javascript,${ encodeURIComponent( 'export const reloadWith = ( c ) => globalThis.__reloadWith( c );' ) }`, shortCircuit: true };
	return nextResolve( specifier, context );

} } );

let loads = 0;
/** Loads the page at its address: where it opened, the address it shows then, and its module. */
async function load() {

	const page = await import( `../../app/Opening.ts?load=${ ++ loads }` );
	return { opening: page.OPENING, address: new URL( href ).search, page };

}
/** The browser's address bar, then a load (a visit). */
async function visit( search ) {

	href = `https://ponlai.test/${ search }`;
	session.clear();
	return load();

}
/** The reload the page asked for (`reloadInto`), then its load. */
async function reloaded() {

	assert.ok( next !== null, 'the page asked for a reload' );
	href = next;
	next = null;
	return load();

}
/** The player's reload of the page as it stands (F5): its address and session as they are. */
const refresh = () => load();

// ------------------------------------------------------------------ a player's paths

let page = await visit( '' );
assert.equal( page.opening, 'sea', 'a plain visit opens on the title alone' );
// 新游戏 on the title alone: into play on the new world
page.page.reloadIntoNewWorld( { seed: 'mountain spring', size: 'small' } );
page = await reloaded();
assert.equal( page.opening, 'play', 'a new world opens into play' );
assert.equal( page.address, '', 'the new world\'s page forgets the hand-off in its address as it opens' );
page = await refresh();
assert.equal( page.opening, 'sea', 'a reload of the new world\'s page, in its load or in play, opens on the title alone' );
// 继续: into play, and a reload is a fresh visit again
page.page.reloadInto( 'play' );
page = await reloaded();
assert.equal( page.opening, 'play', '继续 opens into play' );
assert.equal( ( await refresh() ).opening, 'sea', 'a reload of the resumed game opens on the title alone' );
// a new world from the world's page, with the player's own options in the address
page = await visit( '?lang=en' );
page.page.reloadInto( 'title' );
page = await reloaded();
page.page.reloadIntoNewWorld( { seed: 'reed', size: 'large' } );
page = await reloaded();
assert.deepEqual( [ page.opening, page.address ], [ 'play', '?lang=en' ], 'the hand-off forgets only its own options' );
assert.equal( ( await refresh() ).opening, 'sea', 'a reload after a new world from the world\'s page opens on the title alone' );
// a setting that reloads, from play on the new world: back into play once
page = await visit( '' );
page.page.reloadIntoNewWorld( { seed: 'reed', size: 'large' } );
page = await reloaded();
page.page.reloadInto( 'play', { quality: null } );
page = await reloaded();
assert.deepEqual( [ page.opening, page.address ], [ 'play', '' ], 'a setting\'s reload in play returns to play, the hand-off not brought back' );

// ------------------------------------------------------------------ a tool's or a person's address

for ( const search of [ '?seed=reed&size=large', '?seed=reed&new', '?review', '?debug', '?paused&seed=3', '?load' ] ) {

	page = await visit( search );
	assert.deepEqual( [ page.opening, page.address ], [ 'title', search ], `${ search } opens on its world, its address kept` );
	assert.equal( ( await refresh() ).opening, 'title', `a reload of ${ search } opens on its world again` );

}
page = await visit( '?seed=reed' );
page.page.reloadInto( 'title', { quality: null } );
page = await reloaded();
assert.deepEqual( [ page.opening, page.address ], [ 'title', '?seed=reed' ], 'a setting\'s reload keeps the world an address named' );
for ( const opening of [ 'sea', 'title', 'play' ] ) assert.equal( ( await visit( `?seed=reed&opening=${ opening }` ) ).opening, opening, `opening=${ opening } is where the page opens` );

console.log( `The page's opening: a player's visits and reloads, and the tools' addresses passed (${ assertions() } assertions).` );
