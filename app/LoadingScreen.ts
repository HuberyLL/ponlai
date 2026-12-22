// The page's loading screen, shown by the entry before the app loads.
//
// Made right after the settings are installed, so it shows while the app's own modules load: plain
// dark before the title alone, else the world's face.
//
// On a debug page it keeps the load's events, published as `window.__PONLAI_LOAD__` (`timeline()`:
// each event's time and the bar's share after it, which is how the bar's weights are measured).
import { showLoading, type LoadingScreen } from '../packages/game/front.ts';
import { numberSetting } from '../packages/render/setup.ts';
import { DEBUG_PAGE } from './PageSettings.ts';
import { settings as params } from './AppSettings.ts';
import { OPENING } from './Opening.ts';

export const LOADING: LoadingScreen = showLoading( document.getElementById( 'loading' )!, { world: OPENING !== 'sea', record: DEBUG_PAGE } );
if ( DEBUG_PAGE ) ( window as unknown as { __PONLAI_LOAD__: LoadingScreen } ).__PONLAI_LOAD__ = LOADING;

/** With `loadingView`, shows the screen as it stood at that share of the bar, for a capture of it
 * mid-load. */
export function showLoadingView(): void {

	if ( ! DEBUG_PAGE || ! params.has( 'loadingView' ) ) return;
	const share = numberSetting( 'loadingView', NaN, params );
	if ( Number.isFinite( share ) ) LOADING.replay( share );

}
