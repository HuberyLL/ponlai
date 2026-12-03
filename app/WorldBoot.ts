// The entry's first step: chooses the world and starts its generation as the app's modules load.
//
// The entry's first step: chooses the world the page shows and starts its generation as the app's
// modules load (the island's world/WorldStart.ts `startWorld`). main.ts imports this module before
// the app's own (app/), so the world's workers run while the app sets up the renderer.
//
// The world, by its name (the seed's text and the size: island/world/WorldSeed.ts):
// - the one the address names (`seed`, `size`): the tools' pages and the create page's reload
//   (game/front/Front.ts asks for `seed`, `size` and `new`);
// - else, on the game's page, the saved game's, where the page resumes it and can read it
//   (game/save.ts), so 继续 enters the player's own island without another wait;
// - else the default world (seed 1, medium): the world the tools and the checks look at.
// A player's first visit opens on the title alone and loads no world (Opening.ts, TitlePage.ts):
// this page loads only once a world is named, chosen or resumed, or for a tool.
// The loading screen (LoadingScreen.ts) hears the world's name, its map as the land and each chunk
// arrive (a cached world's all at once), and the chunks' count, which its bar moves with.
//
// Debug pages (main.ts's DEBUG: the dev server, ?debug, ?profile) say when the world is in, as
// `window.__PONLAI_WORLD__` (`ready`, and `ms`, the page's clock then), set as the world starts: the
// capture tool loads a page with its GPU use held back and without a GPU slot, and takes the slot
// only once the world is generated (tools/kit/capture.mjs, "The slot after the world").
import { namedWorld, startWorld } from '../packages/island/index.ts';
import { DEFAULT_WORLD, type WorldName } from '../packages/island/land.ts';
import { inspectSave, readSlot, resumesSave } from '../packages/game/sim/index.ts';
import { settings } from './AppSettings.ts';
import { LOADING } from './LoadingScreen.ts';

const params = settings;

function chooseWorld(): WorldName {

	const named = namedWorld();
	if ( named ) return named;
	if ( ! params.has( 'review' ) && resumesSave( params ) ) {

		const slot = inspectSave( readSlot() );
		if ( slot.kind === 'readable' ) return { seed: slot.save.world.seed, size: slot.save.world.size };

	}
	return DEFAULT_WORLD;

}

/** The world the page shows, by name. */
export const world: WorldName = chooseWorld();

/** The land's options (the world's seed) and the world's job, which main.ts awaits. */
LOADING.world( world );
export const { landOptions, worldJob } = startWorld( { webgpu: 'gpu' in navigator, world, progress: LOADING.chunks, map: { frame: LOADING.frame, tile: LOADING.tile } } );
if ( import.meta.env.DEV || params.has( 'debug' ) || params.has( 'profile' ) ) {

	const state: { ready: boolean; ms?: number } = { ready: false };
	( window as unknown as { __PONLAI_WORLD__: typeof state } ).__PONLAI_WORLD__ = state;
	// (a failed world is in too: the app goes on and reports it)
	// eslint-disable-next-line ponlai/scene-clock -- when the world was ready, a readout for the tools
	const done = () => { state.ready = true; state.ms = performance.now(); };
	worldJob.then( done, done );

}
