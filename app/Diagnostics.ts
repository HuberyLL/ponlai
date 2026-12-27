// The island page's diagnostics and debug handles for the tools and the console, on debug pages only.
//
// They exist only on the dev server or with `?debug` / `?profile`; the render pipeline publishes
// its own (packages/render/assemble/SceneHandles.ts).
import { type RenderParts, type SceneHandlesContent } from '../packages/render/index.ts';
import type { IslandParts } from '../packages/island/index.ts';
import { recordedPlacement } from '../packages/island/land.ts';
import type { PageParts } from './Page.ts';

// how many of each kind there are, by its name
const counted = ( sites: Partial<Record<string, readonly unknown[]>> ) => Object.fromEntries( Object.entries( sites ).map( ( [ name, list ] ) => [ name, list?.length ?? 0 ] ) );

export function islandHandles( render: RenderParts, island: IslandParts, page: PageParts ): SceneHandlesContent {

	const { renderer } = render;
	return {
		diagnostics() {

			const { worldCache, data, worldInfo } = island;
			return {
				worldTriangles: worldInfo.worldTriangles,
				timings: data.timings,
				worldCache: worldCache.cache === 'off' ? 'off' : { cache: worldCache.cache, hits: worldCache.hits, chunks: worldCache.chunks, ms: + worldCache.ms.toFixed( 1 ) },
				cameraMode: page.cameraSettings.mode,
			};

		},
		handles() {

			const { controls, freeControls, landInfo } = island;
			return {
				land: landInfo, controls, freeControls, cameraSettings: page.cameraSettings, setCameraMode: page.setCameraMode, setCameraView: page.setCameraView,
				characters: island.characters, resources: island.resources, game: page.game, weatherEffects: page.weatherEffects,
				// what the drawn world stands on its land, as its land job placed it (a saved
				// island's from its record: tools/game/verify-saved-island.mjs)
				placement: () => {

					const { placed, identity } = island.worldCache.land;
					return { identity, ...recordedPlacement( placed ) };

				},
				islandPlants: counted( island.plants ),
				// the ambient light's irradiance on open level ground, from the probes (debug/AmbientProbe.ts)
				ambientProbe: async ( options?: Record<string, number> ) => ( await import( '../packages/render/debug/AmbientProbe.ts' ) ).ambientProbe( { renderer, heightAt: ( x, z ) => controls.ground.heightAt( x, z ), land: island.landBox }, options ),
			};

		},
	};

}
