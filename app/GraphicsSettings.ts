// The player's graphics settings: kept in the browser's storage, resolved into the tier and its overrides.
//
// The stored record's tier becomes the load's unless the URL names one (`?quality`), and its custom
// choices become `tier.<path>` overrides installed before the URL's own options, so an override in
// the URL (`?tier.<path>`, `?aa`) still wins setting by setting.
//
// It is not read in an automated browser (captures, profiles and checks load what their address
// names, as the game's save is not resumed there), on the art-review page (`?review`), nor under
// `?quality`; `graphicsStore=on` reads it anywhere (the menu's own checks), `off` never.
import { GRAPHICS_VERSION, type GraphicsRecord } from '../packages/render/setup.ts';
import { GRAPHICS } from './Graphics.ts';
import type { QualityTier } from '../packages/render/setup.ts';
import type { PageSettingsQuery } from './AppSettings.ts';

export const STORAGE_KEY = 'ponlai.graphics';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;

export function readsGraphicsStore( query: PageSettingsQuery, automated: boolean ): boolean {

	const asked = query.get( 'graphicsStore' );
	if ( asked === 'on' ) return true;
	if ( asked === 'off' ) return false;
	return ! automated && ! query.has( 'review' );

}

/** Null: none, unreadable (it is then removed), or storage refused. */
export function loadGraphics( store: Store ): GraphicsRecord | null {

	if ( ! store ) return null;
	try {

		const raw = store.getItem( STORAGE_KEY );
		if ( raw === null ) return null;
		let parsed: unknown = null;
		try { parsed = JSON.parse( raw ); } catch { /* not JSON: dropped below */ }
		const record = GRAPHICS.readGraphicsRecord( parsed );
		if ( ! record ) {

			store.removeItem( STORAGE_KEY );
			console.warn( `[graphics] the stored settings are not of version ${ GRAPHICS_VERSION }: dropped` );

		}
		return record;

	} catch {

		return null;

	}

}

/** False where the browser keeps nothing. */
export function saveGraphics( store: Store, record: GraphicsRecord ): boolean {

	if ( ! store ) return false;
	try {

		store.setItem( STORAGE_KEY, JSON.stringify( record ) );
		return true;

	} catch {

		return false;

	}

}

/** The stored overrides come first, so the URL's own win. */
export function withStoredOverrides( search: string, record: GraphicsRecord | null ): string {

	if ( ! record ) return search;
	const overrides = new URLSearchParams( GRAPHICS.resolveGraphics( record ).overrides );
	const own = search.replace( /^\?/, '' );
	return [ overrides.toString(), own ].filter( Boolean ).join( '&' );

}

export function currentGraphics( stored: GraphicsRecord | null, tier: QualityTier ): GraphicsRecord {

	return stored ?? GRAPHICS.presetRecord( tier );

}
