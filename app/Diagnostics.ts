// The island page's diagnostics and debug handles for the tools and the console, on debug pages only.
//
// They exist only on the dev server or with `?debug` / `?profile`; the render pipeline publishes
// its own (packages/render/assemble/SceneHandles.ts).
import { renderEvent, type RenderParts, type SceneHandlesContent } from '../packages/render/index.ts';
import { soilUniforms, setGroundGain, MEADOW_EXTENT, swardField, type DrawnThing, type IslandParts } from '../packages/island/index.ts';
import { recordedPlacement } from '../packages/island/land.ts';
import type { PageParts } from './Page.ts';

// how many of each kind there are, by its name
const counted = ( sites: Partial<Record<string, readonly unknown[]>> ) => Object.fromEntries( Object.entries( sites ).map( ( [ name, list ] ) => [ name, list?.length ?? 0 ] ) );

export function islandHandles( render: RenderParts, island: IslandParts, page: PageParts ): SceneHandlesContent {

	const { renderer, scene, sky, wind, weather, fft, seaDetail } = render;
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
		handles( jump ) {

			const { controls, freeControls, landInfo, grass, yunpeng, bamboo } = island;
			const { establishScene, setTime } = jump;
			return {
				land: landInfo, controls, freeControls, cameraSettings: page.cameraSettings, setCameraMode: page.setCameraMode, setCameraView: page.setCameraView,
				setLawnGain: ( gain: number ) => { setGroundGain( 'lawnGain', gain ); renderEvent( 'retune' ); },
				setRockGain: ( gain: number ) => { setGroundGain( 'rockGain', gain ); renderEvent( 'retune' ); },
				grass, fallingLeaves: island.fallingLeaves, seaLife: island.seaLife, birds: island.birds, crabs: island.crabs, floorLife: island.floorLife, characters: island.characters, resources: island.resources, game: page.game, soilUniforms, weatherEffects: page.weatherEffects,
				// what the drawn world stands on its land, as its land job placed it (a saved
				// island's from its record: tools/game/verify-saved-island.mjs)
				placement: () => {

					const { placed, identity } = island.worldCache.land;
					return { identity, ...recordedPlacement( placed ) };

				},
				// the meadow map (world/SwardField.ts: RGBA bytes, G the sward's cover) and the
				// extent it spans round the origin
				meadowMap: async () => {

					const image = swardField.value.image as { data: Uint8Array; width: number };
					return { data: image.data, size: image.width, extent: MEADOW_EXTENT };

				},
				// a thing of the island built again from its edited module's exports (tools/kit/look-page.mjs
				// `rebuild`, by the configuration's rule)
				rebuildThing: ( exports: Record<string, DrawnThing> ) => island.rebuildThing( Object.values( exports ).find( ( thing ) => 'build' in thing )! ),
				// where the bamboo's culms stand (x, z, ... flat)
				bambooSites: () => {

					return bamboo.sites().culms.flatMap( ( c ) => [ c.x, c.z ] );

				},
				// null without a plant bed; with `plantStand`, the counts are the stand's too
				plantBed: island.plantBed && {
					centre: island.plantBed.centre, toward: island.plantBed.toward, across: island.plantBed.across, radius: island.plantBed.radius,
					plants: { broadleaf: island.plantBed.trees.length, fern: island.plantBed.ferns.length, banana: island.plantBed.bananas.length, ...counted( island.plantBed.things ) },
				},
				hamlet: island.hamlet && { centre: island.hamlet.centre, toward: island.hamlet.toward, across: island.hamlet.across, fire: island.hamlet.fire },
				islandPlants: {
					broadleaf: island.plants.trees.length, pine: island.plants.pines.length, fern: island.plants.ferns.length, banana: island.plants.bananas.length, ...counted( island.plants.things ),
					...counted( island.plants.understory ),
				},
				yunpengSites: () => ( { clumps: yunpeng.sites().flatMap( ( c ) => [ c.x, c.z, c.size ] ), lights: yunpeng.lights().map( ( l ) => ( { position: l.position.toArray(), intensity: l.intensity.toArray(), range: l.range } ) ) } ),
				// the ambient light's irradiance on open level ground, from the probes (debug/AmbientProbe.ts)
				ambientProbe: async ( options?: Record<string, number> ) => ( await import( '../packages/render/debug/AmbientProbe.ts' ) ).ambientProbe( { renderer, heightAt: ( x, z ) => controls.ground.heightAt( x, z ), land: island.landBox }, options ),
				windProbe: async ( options?: Record<string, unknown> ) => ( await import( '../packages/island/debug/WindProbe.ts' ) ).windProbe( { renderer, scene, shared: page.shared, wind, weather, sky, fft, establishScene, setTime, data: () => island.data, seaDetail, land: () => island.landBox }, options ),
			};

		},
	};

}
