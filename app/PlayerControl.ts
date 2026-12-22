// The player's settings besides the graphics: kept in the browser's storage, applied to the camera and the image.
//
// Read once as the front end starts and written after every change, on the pages that read the
// player's graphics settings (GraphicsSettings.ts `readsGraphicsStore`); the others keep the
// standard values. Each setting scales the value the code starts with, so the standard settings
// change nothing. HDR itself is a load setting (PageSettings.ts).
import { renderEvent, type RenderParts } from '../packages/render/index.ts';
import type { CameraAction, IslandParts } from '../packages/island/index.ts';
import type { Game, PlayerSettings } from '../packages/game/index.ts';
import { PLAYER_STORAGE_KEY as STORAGE_KEY } from './PageSettings.ts';

type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
type Scale = typeof import( '../packages/game/index.ts' ).scale;

/** Loads the stored record, applies it, and applies and stores it again after every change. */
export function keepPlayerSettings( settings: PlayerSettings, store: Store, apply: () => void ): void {

	let stored: unknown = null;
	try { stored = JSON.parse( store?.getItem( STORAGE_KEY ) ?? 'null' ); } catch { /* unreadable, or storage refused: the standard settings */ }
	settings.load( stored );
	apply();
	settings.onChange = () => {

		apply();
		try { store?.setItem( STORAGE_KEY, JSON.stringify( settings.save() ) ); } catch { /* storage refused: kept for this page only */ }

	};

}

/** What `applyPicture` returns for the picture the pipeline starts with: the gamma's exponent,
 * the HDR peak and paper white (multiples of SDR white). */
export const STANDARD_PICTURE = '1 4 1';

/** Applies the picture where it differs from `last`; returns what is applied now. */
export function applyPicture( render: RenderParts, settings: PlayerSettings, last: string ): string {

	// (the brightness's range is half a stop of gamma either way: an exponent from 0.71 to 1.41; the
	// peak is set in tenths of SDR white, the paper white in %)
	const gamma = 2 ** ( ( 50 - settings.number( 'brightness' ) ) / 100 );
	const peak = settings.number( 'hdrPeak' ) / 10, paperWhite = settings.number( 'paperWhite' ) / 100;
	const next = `${ gamma } ${ peak } ${ paperWhite }`;
	if ( next === last ) return last;
	render.pipeline.setGamma( gamma );
	render.pipeline.setHdr( peak, paperWhite );
	renderEvent( 'apply quality' );
	return next;

}

export function applyPlayerSettings( render: RenderParts, island: IslandParts, game: Game, scale: Scale, store: Store ): void {

	const { settings } = game, { controls } = island;
	const { turnPerHeight, keyPanSpeed, keyTurnSpeed } = controls;
	let picture = STANDARD_PICTURE;
	keepPlayerSettings( settings, store, () => {

		const by = ( id: string ) => scale( settings.number( id ) );
		controls.keyPanSpeed = keyPanSpeed * by( 'moveSpeed' );
		controls.turnPerHeight = turnPerHeight * by( 'turnSpeed' );
		controls.keyTurnSpeed = keyTurnSpeed * by( 'turnSpeed' );
		controls.zoomScale = by( 'zoomSpeed' );
		controls.invertTurn = settings.on( 'invertTurn' );
		controls.edgePan = settings.on( 'edgePan' );
		// (the actions come from the camera's bindings: the island is imported for its types only,
		// so the title alone, which loads this module too, loads none of it)
		controls.bindings = Object.fromEntries( ( Object.keys( controls.bindings ) as CameraAction[] ).map( ( action ) => [ action, settings.bound( action ) ] ) ) as unknown as typeof controls.bindings;
		picture = applyPicture( render, settings, picture );

	} );

}
