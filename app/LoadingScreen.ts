// The page's loading screen, shown by the entry before the app loads.
//
// The page's loading screen (game/front.ts `showLoading`), made from index.html's `#loading` by the
// entry (Boot.ts) right after the settings are installed, so it shows while the app's own modules
// load: plain dark before the title alone (Opening.ts `sea`: no world loads), else the world's
// face, with the map, the bar and the step. The app hands it to the render pipeline's host, which
// lifts it once the scene shows and tells it each load stage passed; the world's start tells it the
// world, its map and its chunks (WorldBoot.ts).
//
// On a debug page the screen keeps the load's events, published as `window.__PONLAI_LOAD__`
// (`timeline()`: each event's time and the bar's share after it, which is how the bar's weights are
// measured), and `loadingView=<share>` shows the screen again over the loaded page as it stood at that
// share (`showLoadingView`), for a capture of it mid-load.
import { showLoading, type LoadingScreen } from '../packages/game/front.ts';
import { numberSetting } from '../packages/render/setup.ts';
import { DEBUG_PAGE } from './PageSettings.ts';
import { settings as params } from './AppSettings.ts';
import { OPENING } from './Opening.ts';

export const LOADING: LoadingScreen = showLoading( document.getElementById( 'loading' )!, { world: OPENING !== 'sea', record: DEBUG_PAGE } );
if ( DEBUG_PAGE ) ( window as unknown as { __PONLAI_LOAD__: LoadingScreen } ).__PONLAI_LOAD__ = LOADING;

/** On a debug page with `loadingView`, shows the loading screen as it stood at that share of the bar. */
export function showLoadingView(): void {

	if ( ! DEBUG_PAGE || ! params.has( 'loadingView' ) ) return;
	const share = numberSetting( 'loadingView', NaN, params );
	if ( Number.isFinite( share ) ) LOADING.replay( share );

}
