// The entry's first step: chooses the world and starts its generation as the app's modules load.
//
// main.ts imports this module before the app's own, so the world's workers run while the app sets
// up the renderer.
//
// The world is the one the address names (`seed`, `size`); else, where the page resumes a save it
// can read, the saved game's; else the default world, which the tools and the checks look at. A
// resumed world is built from the record of its island the save keeps
// (island/world/IslandRecord.ts), never from its name, so a change to the generator leaves a saved
// island as it was. A save from before the record has none: its world is generated from its name.
//
// Debug pages say when the world is in, as `window.__PONLAI_WORLD__` (`ready`, and `ms`, the page's
// clock then): the capture tool loads a page with its GPU use held back and without a GPU slot, and
// takes the slot only once the world is generated (tools/kit/capture.mjs, "The slot after the
// world").
import { namedWorld, startWorld } from '../packages/island/index.ts';
import { DEFAULT_WORLD, sameWorld, type IslandRecord, type WorldName } from '../packages/island/land.ts';
import { inspectSave, readSlot, resumesSave } from '../packages/game/sim/index.ts';
import { settings } from './AppSettings.ts';
import { LOADING } from './LoadingScreen.ts';

const params = settings;

/** `version`: the version of the generator that made it. */
export interface SavedIsland { record: IslandRecord; version: number }

function chooseWorld(): { world: WorldName; saved: SavedIsland | null } {

	const named = namedWorld();
	const slot = ! params.has( 'review' ) && resumesSave( params ) ? inspectSave( readSlot() ) : null;
	const save = slot?.kind === 'readable' ? slot.save.world : null;
	// (a page that resumes the save stands on its island, the address naming its world or not)
	const world = named ?? ( save ? { seed: save.seed, size: save.size } : DEFAULT_WORLD );
	return { world, saved: save?.island && sameWorld( save, world ) ? { record: save.island, version: save.land } : null };

}

const chosen = chooseWorld();
export const world: WorldName = chosen.world;
/** Null: a world generated from its name. */
export const savedIsland: SavedIsland | null = chosen.saved;

LOADING.world( world );
export const { landOptions, worldJob } = startWorld( { webgpu: 'gpu' in navigator, world, island: savedIsland?.record, progress: LOADING.chunks, map: { frame: LOADING.frame, tile: LOADING.tile } } );
if ( import.meta.env.DEV || params.has( 'debug' ) || params.has( 'profile' ) ) {

	const state: { ready: boolean; ms?: number } = { ready: false };
	( window as unknown as { __PONLAI_WORLD__: typeof state } ).__PONLAI_WORLD__ = state;
	// (a failed world is in too: the app goes on and reports it)
	// eslint-disable-next-line ponlai/scene-clock -- when the world was ready, a readout for the tools
	const done = () => { state.ready = true; state.ms = performance.now(); };
	worldJob.then( done, done );

}
