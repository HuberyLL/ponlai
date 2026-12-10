// The app's settings at its entry: the URL parsed, the tier chosen and the look picked.
//
// The app's settings at its entry: the entry (Boot.ts) loads this module before the app
// (main.ts), so it runs before any module that reads a setting as it loads. It parses the address
// once, reports in one form each option nobody declared and each value outside its declared range
// (a console warning per option; the option keeps whatever its reader makes of it, as before),
// refuses a `tier.*` option that names no layer's quality setting (Graphics.ts), chooses the quality
// tier (QualityDetect.ts) and installs both for every module (Settings.ts). It
// also picks the look the render pipeline draws with (look/Look.ts): the island's
// (island/look/IslandLook.ts), or on a debug page with `renderLook=neutral` the render pipeline's
// own neutral one, which the app (main.ts) hands to the render pipeline's stages (`PAGE_LOOK`).
// The rest of the app's own state outside the scene lives here too: the reload with changed
// options (a load setting's new value) and the browser's storage for what a page remembers between
// visits (the dynamic resolution's scale, the player's graphics settings: GraphicsSettings.ts,
// language: LanguageSettings.ts, and HDR: PlayerControl.ts, read here before the settings are
// installed, since their tier, overrides, language and HDR are load settings).
import { installSettings, parseSettings, settingProblems, NEUTRAL_LOOK, type Look } from '../packages/render/setup.ts';
import { PAGE_SETTINGS, type PageSettingName } from './AppSettings.ts';
import { adapterName, chooseQuality, type QualityChoice } from './QualityDetect.ts';
import { ISLAND_LOOK } from '../packages/island/land.ts';
import { loadGraphics, readsGraphicsStore, withStoredOverrides } from './GraphicsSettings.ts';
import { GRAPHICS } from './Graphics.ts';
import type { GraphicsRecord } from '../packages/render/setup.ts';
import { browserLanguages, loadLanguage, withLanguage, type LanguageChoice } from './LanguageSettings.ts';

/** The browser's storage for what the page remembers between visits, or null where it has none
 * (reading it throws where site data is blocked). Its own calls may still throw: callers catch. */
export const pageStore: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = ( () => {

	try {

		return globalThis.localStorage ?? null;

	} catch {

		return null;

	}

} )();

const address = parseSettings( location.search );
for ( const problem of settingProblems( address, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
/** Whether this load reads and writes the player's graphics settings (GraphicsSettings.ts). */
export const GRAPHICS_STORE = readsGraphicsStore( address, navigator.webdriver === true );
/** The player's stored graphics settings this load builds (null: none, or not read: `?quality`, an
 * automated browser). */
export const STORED_GRAPHICS: GraphicsRecord | null = GRAPHICS_STORE && ! address.has( 'quality' ) ? loadGraphics( pageStore ) : null;
/** Whether the display reports a high dynamic range (the menu offers HDR only there). */
export const HDR_DISPLAY: boolean = globalThis.matchMedia?.( '( dynamic-range: high )' ).matches ?? false;
/** The player's settings' key in the page's storage (PlayerControl.ts). */
export const PLAYER_STORAGE_KEY = 'ponlai.player';
// the player's HDR on a display that reports a high dynamic range, where the address names none
// (render/post/HdrOutput.ts)
function withHdr( search: string ): string {

	const params = new URLSearchParams( search );
	if ( params.has( 'hdr' ) || ! HDR_DISPLAY ) return search;
	let on = false;
	try { on = JSON.parse( pageStore?.getItem( PLAYER_STORAGE_KEY ) ?? 'null' )?.values?.hdr === 'on'; } catch { /* unreadable, or storage refused: SDR */ }
	if ( on ) params.set( 'hdr', 'on' );
	return params.toString();

}
/** The player's language choice (LanguageSettings.ts; auto where the store is not read). */
export const STORED_LANGUAGE: LanguageChoice = GRAPHICS_STORE ? loadLanguage( pageStore ) : 'auto';
// the stored choices' overrides first, the address's own after them (Quality.ts: a later one wins);
// on a player's page the language chosen, or the browser's, and the HDR chosen, where the address
// names none
const stored = withStoredOverrides( location.search, STORED_GRAPHICS );
const query = parseSettings( GRAPHICS_STORE ? withHdr( withLanguage( stored, STORED_LANGUAGE, browserLanguages() ) ) : stored );
/** The tier this load builds and how it was chosen (QualityDetect.ts). */
// (the adapter's name only where a remembered measurement may be read: no `?quality`, no stored
// choice, a player's browser or `autoQuality=detect`; a tool's browser holds the GPU back until the
// world is generated, and the world starts after this module: tools/kit/capture.mjs)
const measures = ! address.has( 'quality' ) && ! STORED_GRAPHICS && ( navigator.webdriver !== true && ! address.has( 'review' ) || address.get( 'autoQuality' ) === 'detect' );
const adapter = measures ? await adapterName() : '';
export const QUALITY_CHOICE: QualityChoice = chooseQuality( query, STORED_GRAPHICS?.base ?? null, adapter, navigator.webdriver === true );
// (a layer reads only the `tier.*` options of its own fields: one that names no layer's is refused here)
for ( const key of GRAPHICS.unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, QUALITY_CHOICE.tier );
/** Whether this is a debug page: the dev server's, or one asked for (`debug`, `profile`). */
export const DEBUG_PAGE: boolean = import.meta.env.DEV || query.has( 'debug' ) || query.has( 'profile' );
/** The look this load draws with, which the app (main.ts) hands to the render pipeline's stages. */
export const PAGE_LOOK: Look = DEBUG_PAGE && query.get( 'renderLook' ) === 'neutral' ? NEUTRAL_LOOK : ISLAND_LOOK;

/** Reloads the page with options set (a string; '' names one bare) or removed (null), in order. */
export function reloadWith( changes: Partial<Record<PageSettingName, string | null>> ): void {

	const url = new URL( location.href );
	for ( const [ name, value ] of Object.entries( changes ) ) {

		if ( value === null || value === undefined ) url.searchParams.delete( name );
		else url.searchParams.set( name, value );

	}
	location.assign( url );

}
