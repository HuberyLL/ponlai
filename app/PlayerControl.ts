// The player's settings besides the graphics: kept in the browser's storage, applied to the camera and the image.
//
// The player's settings besides the graphics options (game/settings/PlayerSettings.ts) are one
// record under STORAGE_KEY in the page's storage (PageSettings.ts `pageStore`), read once as the
// front end starts and written after every change, on the pages that read the player's graphics
// settings (GraphicsSettings.ts `readsGraphicsStore`): an automated browser, the art-review page
// and `graphicsStore=off` keep the standard values. Here they are applied where the game cannot
// reach: the island camera's speeds, ways and keys (IslandCameraControls.ts) and the image's
// brightness (post/Pipeline.ts `setGamma`), each from the value the code starts with, so the
// standard settings change nothing. The game and its interface read the rest themselves.
import { renderEvent, type RenderParts } from '../packages/render/index.ts';
import { CAMERA_KEYS, type CameraAction, type IslandParts } from '../packages/island/index.ts';
import type { Game } from '../packages/game/index.ts';

const STORAGE_KEY = 'ponlai.player';

type Store = Pick<Storage, 'getItem' | 'setItem'> | null;
type Scale = typeof import( '../packages/game/index.ts' ).scale;

/** Loads the stored settings into the game's and keeps the camera, the image and the storage with them. */
export function applyPlayerSettings( render: RenderParts, island: IslandParts, game: Game, scale: Scale, store: Store ): void {

	const { settings } = game, { controls } = island;
	const { turnPerHeight, keyPanSpeed, edgePanSpeed, keyTurnSpeed, keyTiltSpeed, keyZoomSpeed } = controls;
	let gamma = 1;
	const apply = () => {

		const by = ( id: string ) => scale( settings.number( id ) );
		controls.turnPerHeight = turnPerHeight * by( 'turnSpeed' );
		controls.zoomScale = by( 'zoomSpeed' );
		controls.invertTurn = settings.on( 'invertTurn' );
		controls.invertTilt = settings.on( 'invertTilt' );
		controls.invertZoom = settings.on( 'invertZoom' );
		controls.turnButton = settings.choice( 'turnButton' ) as typeof controls.turnButton;
		controls.scrollMode = settings.choice( 'scroll' ) as typeof controls.scrollMode;
		controls.zoomToPointer = settings.on( 'zoomToPointer' );
		controls.glides = settings.on( 'glide' );
		controls.edgePan = settings.on( 'edgePan' );
		controls.edgePanSpeed = edgePanSpeed * by( 'edgeSpeed' );
		controls.keyPanSpeed = keyPanSpeed * by( 'keyMoveSpeed' );
		controls.keyTurnSpeed = keyTurnSpeed * by( 'keyTurnSpeed' );
		controls.keyTiltSpeed = keyTiltSpeed * by( 'keyTiltSpeed' );
		controls.keyZoomSpeed = keyZoomSpeed * by( 'keyZoomSpeed' );
		controls.bindings = Object.fromEntries( ( Object.keys( CAMERA_KEYS ) as CameraAction[] ).map( ( action ) => [ action, settings.bound( action ) ] ) ) as unknown as typeof CAMERA_KEYS;
		// (the range is half a stop of gamma either way: an exponent from 0.71 to 1.41)
		const next = 2 ** ( ( 50 - settings.number( 'brightness' ) ) / 100 );
		if ( next === gamma ) return;
		gamma = next;
		render.pipeline.setGamma( gamma );
		renderEvent( 'apply quality' );

	};
	let stored: unknown = null;
	try { stored = JSON.parse( store?.getItem( STORAGE_KEY ) ?? 'null' ); } catch { /* unreadable, or storage refused: the standard settings */ }
	settings.load( stored );
	apply();
	settings.onChange = () => {

		apply();
		try { store?.setItem( STORAGE_KEY, JSON.stringify( settings.save() ) ); } catch { /* storage refused: kept for this page only */ }

	};

}
