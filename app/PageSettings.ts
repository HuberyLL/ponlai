// The app's settings at its entry: the URL parsed, the tier chosen and the look picked.
//
// The entry (Boot.ts) loads this module before the app, so it runs before any module that reads a
// setting as it loads. The tier, its overrides, the language and HDR are load settings, so the
// player's stored ones are read here, before the install.
import { installSettings, parseSettings, settingProblems, NEUTRAL_LOOK, type Look } from '../packages/render/setup.ts';
import { PAGE_SETTINGS, type PageSettingName } from './AppSettings.ts';
import { adapterName, chooseQuality, type QualityChoice } from './QualityDetect.ts';
import { ISLAND_LOOK } from '../packages/island/land.ts';
import { loadGraphics, readsGraphicsStore, withStoredOverrides } from './GraphicsSettings.ts';
import { GRAPHICS } from './Graphics.ts';
import type { GraphicsRecord } from '../packages/render/setup.ts';
import { browserLanguages, loadLanguage, withLanguage, type LanguageChoice } from './LanguageSettings.ts';

/** Null where the browser has no storage (reading it throws where site data is blocked). Its own
 * calls may still throw: callers catch. */
export const pageStore: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = ( () => {

	try {

		return globalThis.localStorage ?? null;

	} catch {

		return null;

	}

} )();

const address = parseSettings( location.search );
for ( const problem of settingProblems( address, PAGE_SETTINGS ) ) console.warn( `[settings] ${ problem }` );
export const GRAPHICS_STORE = readsGraphicsStore( address, navigator.webdriver === true );
/** Null: none, or not read (`?quality`, an automated browser). */
export const STORED_GRAPHICS: GraphicsRecord | null = GRAPHICS_STORE && ! address.has( 'quality' ) ? loadGraphics( pageStore ) : null;
/** The menu offers HDR only on such a display. */
export const HDR_DISPLAY: boolean = globalThis.matchMedia?.( '( dynamic-range: high )' ).matches ?? false;
export const PLAYER_STORAGE_KEY = 'ponlai.player';
// the player's HDR, where the display has it and the address names none
function withHdr( search: string ): string {

	const params = new URLSearchParams( search );
	if ( params.has( 'hdr' ) || ! HDR_DISPLAY ) return search;
	let on = false;
	try { on = JSON.parse( pageStore?.getItem( PLAYER_STORAGE_KEY ) ?? 'null' )?.values?.hdr === 'on'; } catch { /* unreadable, or storage refused: SDR */ }
	if ( on ) params.set( 'hdr', 'on' );
	return params.toString();

}
/** Auto where the store is not read. */
export const STORED_LANGUAGE: LanguageChoice = GRAPHICS_STORE ? loadLanguage( pageStore ) : 'auto';
// the stored choices' overrides first, the address's own after them (Quality.ts: a later one wins);
// on a player's page the language chosen, or the browser's, and the HDR chosen, where the address
// names none
const stored = withStoredOverrides( location.search, STORED_GRAPHICS );
const query = parseSettings( GRAPHICS_STORE ? withHdr( withLanguage( stored, STORED_LANGUAGE, browserLanguages() ) ) : stored );
// (the adapter's name only where a remembered measurement may be read: no `?quality`, no stored
// choice, a player's browser or `autoQuality=detect`; a tool's browser holds the GPU back until the
// world is generated, and the world starts after this module: tools/kit/capture.mjs)
const measures = ! address.has( 'quality' ) && ! STORED_GRAPHICS && ( navigator.webdriver !== true && ! address.has( 'review' ) || address.get( 'autoQuality' ) === 'detect' );
const adapter = measures ? await adapterName() : '';
export const QUALITY_CHOICE: QualityChoice = chooseQuality( query, STORED_GRAPHICS?.base ?? null, adapter, navigator.webdriver === true );
// (a layer reads only the `tier.*` options of its own fields: one that names no layer's is refused here)
for ( const key of GRAPHICS.unknownOverrides( query.prefixed( 'tier.' ) ) ) throw new RangeError( `Unknown quality setting: ${ key }` );
installSettings( query, QUALITY_CHOICE.tier );
export const DEBUG_PAGE: boolean = import.meta.env.DEV || query.has( 'debug' ) || query.has( 'profile' );
export const PAGE_LOOK: Look = DEBUG_PAGE && query.get( 'renderLook' ) === 'neutral' ? NEUTRAL_LOOK : ISLAND_LOOK;

/** A string sets an option ('' names it bare), null removes it. */
export function reloadWith( changes: Partial<Record<PageSettingName, string | null>> ): void {

	const url = new URL( location.href );
	for ( const [ name, value ] of Object.entries( changes ) ) {

		if ( value === null || value === undefined ) url.searchParams.delete( name );
		else url.searchParams.set( name, value );

	}
	location.assign( url );

}
