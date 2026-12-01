// The entry's first step: starts the world's generation as the app's modules load.
//
// The entry's first step: starts the world's generation as the app's modules load (the island's
// world/WorldStart.ts `startWorld`). main.ts imports this module before the app's own (app/), so
// the world's workers run while the app sets up the renderer.
//
// Debug pages (main.ts's DEBUG: the dev server, ?debug, ?profile) say when the world is in, as
// `window.__PONLAI_WORLD__` (`ready`, and `ms`, the page's clock then), set as the world starts: the
// capture tool loads a page with its GPU use held back and without a GPU slot, and takes the slot
// only once the world is generated (tools/kit/capture.mjs, "The slot after the world").
import { startWorld } from '../packages/island/index.ts';
import { settings } from './AppSettings.ts';

const params = settings;

/** The land's options (the world's seed) and the world's job, which main.ts awaits. */
export const { landOptions, worldJob } = startWorld( { webgpu: 'gpu' in navigator } );
if ( import.meta.env.DEV || params.has( 'debug' ) || params.has( 'profile' ) ) {

	const state: { ready: boolean; ms?: number } = { ready: false };
	( window as unknown as { __PONLAI_WORLD__: typeof state } ).__PONLAI_WORLD__ = state;
	// (a failed world is in too: the app goes on and reports it)
	// eslint-disable-next-line ponlai/scene-clock -- when the world was ready, a readout for the tools
	const done = () => { state.ready = true; state.ms = performance.now(); };
	worldJob.then( done, done );

}
