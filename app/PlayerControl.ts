// The player's settings besides the graphics: kept in the browser's storage, applied to the camera and the image.
//
// The player's settings besides the graphics options (game/settings/PlayerSettings.ts) are one
// record under STORAGE_KEY in the page's storage (PageSettings.ts `pageStore`), read once as the
// front end starts and written after every change, on the pages that read the player's graphics
// settings (GraphicsSettings.ts `readsGraphicsStore`): an automated browser, the art-review page
// and `graphicsStore=off` keep the standard values. Here they are applied where the game cannot
// reach: the island camera's speeds, ways and keys (IslandCameraControls.ts) and the image's
// brightness (post/Pipeline.ts `setGamma`), each from the value the code starts with, so the
// standard settings change nothing. The game and its interface read the rest themselves. The title
// alone (TitlePage.ts) has no island camera and no game: it keeps the same record and applies the
// brightness (`keepPlayerSettings`, `applyBrightness`).
import { renderEvent, type RenderParts } from '../packages/render/index.ts';
import type { CameraAction, IslandParts } from '../packages/island/index.ts';
import type { Game, PlayerSettings } from '../packages/game/index.ts';

const STORAGE_KEY = 'ponlai.player';

type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
type Scale = typeof import( '../packages/game/index.ts' ).scale;

/** Loads the stored record into `settings`, applies it (`apply`) and keeps applying and storing it after every change. */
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

/** The image's brightness from the settings' (an exponent of the output's gamma), applied where it changed; returns the exponent. */
export function applyBrightness( render: RenderParts, settings: PlayerSettings, gamma: number ): number {

	// (the range is half a stop of gamma either way: an exponent from 0.71 to 1.41)
	const next = 2 ** ( ( 50 - settings.number( 'brightness' ) ) / 100 );
	if ( next === gamma ) return gamma;
	render.pipeline.setGamma( next );
	renderEvent( 'apply quality' );
	return next;

}

/** Loads the stored settings into the game's and keeps the camera, the image and the storage with them. */
export function applyPlayerSettings( render: RenderParts, island: IslandParts, game: Game, scale: Scale, store: Store ): void {

	const { settings } = game, { controls } = island;
	const { turnPerHeight, keyPanSpeed, keyTurnSpeed } = controls;
	let gamma = 1;
	keepPlayerSettings( settings, store, () => {

		const by = ( id: string ) => scale( settings.number( id ) );
		controls.keyPanSpeed = keyPanSpeed * by( 'moveSpeed' );
		controls.turnPerHeight = turnPerHeight * by( 'turnSpeed' );
		controls.keyTurnSpeed = keyTurnSpeed * by( 'turnSpeed' );
		controls.zoomScale = by( 'zoomSpeed' );
		controls.invertTurn = settings.on( 'invertTurn' );
		controls.invertTilt = settings.on( 'invertTilt' );
		controls.turnButton = settings.choice( 'turnButton' ) as typeof controls.turnButton;
		controls.edgePan = settings.on( 'edgePan' );
		// (the camera's own actions, from its bindings: the island is imported for its types only, so
		// the title alone, which keeps the record too, loads none of it)
		controls.bindings = Object.fromEntries( ( Object.keys( controls.bindings ) as CameraAction[] ).map( ( action ) => [ action, settings.bound( action ) ] ) ) as unknown as typeof controls.bindings;
		gamma = applyBrightness( render, settings, gamma );

	} );

}
