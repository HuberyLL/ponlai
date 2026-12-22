// The island for the CPU-only game checks (verify-game.mjs, verify-save.mjs): the page's default land (seed 1, the
// medium size: WorldLand.ts `worldLand`), its grids, its resources' roster and its record (`island`);
// the game's version its saves record (`VERSION`, package.json's, as the page's); the steps the
// checks play a game with (game-steps.mjs, passed on); and the interface's catalogues as node can
// import them (`importCatalogues`), for the tools that write in the interface's words (play-game.mjs,
// verify-game.mjs).
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { landMiddle } from '../../packages/island/world/Terrain.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';
export { HOUR, acquaint, cellNear, farthestOpen, placeFirst, run, seenAll, showAround, supply, without, worldInput } from './game-steps.mjs';

/** The page's default island (seed 1, medium), standing on its record as a page's game does
 * (packages/game/sim/grid.ts `islandRecordOf`, `recordInput`): the walkable ground, the start and the
 * resources the land's job places on it, and the record a session's saves keep. */
const own = worldLand( 1, 'medium' );
export const island = islandRecordOf( own );
export const input = { ...recordInput( island, own.land, own.grids ), world: { seed: '1', size: 'medium' }, island };

/** The same island with the game's start on its open middle: for the checks of sentences, which lay
 * out buildings close together, near what grows, whatever the ground of the beach it starts on. */
export const inland = { ...input, start: landMiddle( own.grids.terrain ) };

/** The game's version, which a save records (Session.save): package.json's, as the page passes. */
export const VERSION = JSON.parse( readFileSync( new URL( '../../package.json', import.meta.url ), 'utf8' ) ).version;

/** Let node import the interface's catalogues (packages/game/ui/i18n/*.json) as the page's bundler does:
 * as a module whose default export is the JSON. Call it before importing the interface's data
 * tables (data/*.ts), which load them, with a dynamic import. */
export function importCatalogues() {

	registerHooks( { load( url, context, next ) {

		if ( ! url.endsWith( '.json' ) || ! url.includes( '/packages/game/ui/i18n/' ) ) return next( url, context );
		return { format: 'module', shortCircuit: true, source: `export default ${ readFileSync( new URL( url ), 'utf8' ) };` };

	} } );

}
