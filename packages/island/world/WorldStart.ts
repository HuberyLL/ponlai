// The world's generation started as the app's modules load, chunk by chunk, nearest first.
//
// The world's generation needs nothing from the app, so its workers start as the app's modules
// load: the app's entry calls `startWorld` (WorldBoot.ts, which main.ts imports early, after the
// app's settings), so they run while the adapter, renderer, sky, textures and frame graph are set
// up; main.ts awaits the result. It comes in chunks (WorldChunks.ts), nearest the camera's pivot
// first, each from the browser's IndexedDB cache while the generator, its options and the land in
// the chunk's reach are unchanged (WorldCache.ts); ?worldCache=off generates every chunk
// regardless, as on a first visit. A browser without WebGPU stops at the render pipeline, so it
// starts no workers (its job never settles).
//
// The land's options and the framing it sets live here too, since the job asks for the camera's
// pivot as soon as the land is made, which may be before main.ts runs.
//
// Which world it generates is the app's choice (app/WorldBoot.ts: the one the address names, else
// the saved game's, else the default), handed in by its name (WorldSeed.ts), and for a saved game
// with the record of its island (IslandRecord.ts), which the world is built from instead of the
// name (WorldLand.ts `recordedLand`); `namedWorld` reads the name the address gives (`seed`, `size`). Its other options (`worldCache`, `plants`, `bamboo`)
// are the island's settings (IslandSettings.ts).
//
// It touches nothing of the app: the entry says whether the browser has WebGPU (`webgpu`), which
// world, and who hears the chunks' progress and draws their map (the loading screen: WorldMap.ts
// makes the land's outline and each chunk's tile from what the workers return), and mounts the
// world's readiness for the capture tool (WorldBoot.ts).
import * as THREE from 'three/webgpu';
import { loadWorld, type LoadedWorld } from './WorldChunks.ts';
import type { LandLattice } from './LandLattice.ts';
import { landArea, landCentroid } from './WorldShapes.ts';
import { isWorldSize, type WorldSize } from './IslandShape.ts';
import { DEFAULT_WORLD, seedOf, seedText, type WorldName } from './WorldSeed.ts';
import type { IslandRecord } from './IslandRecord.ts';
import { mapFrame, mapTile, type MapFrame, type MapTile } from './WorldMap.ts';
import { settings } from '../IslandSettings.ts';
import { groundBase } from '../materials/GroundBake.ts';

const params = settings;

/** The island: the island a world seed and size make (Playability.ts `generateIsland`), the
 * generator's seed from the world's name (WorldSeed.ts `seedOf`). */
export interface LandOptions { worldSeed: number; worldSize: WorldSize }

// The framing a land sets: the first island's (the tile layout's 384 m^2 round ( 1/3, -1 ), which
// the views were placed for) moved to the land's centroid and scaled by the ratio of their
// equivalent radii (a disc's of the same area).
const FIRST_ISLAND = { x: 1 / 3, z: - 1, radius: Math.sqrt( 384 / Math.PI ) };
export const landFraming = ( land: LandLattice ) => {

	const centroid = landCentroid( land ), scale = Math.sqrt( landArea( land ) / Math.PI ) / FIRST_ISLAND.radius;
	/** The first island's point ( x, y, z ) on this land. */
	const onLand = ( x: number, y: number, z: number ) => new THREE.Vector3( centroid.x + ( x - FIRST_ISLAND.x ) * scale, y, centroid.z + ( z - FIRST_ISLAND.z ) * scale );
	return { centroid, scale, onLand, pivot: onLand( 1.5, 0.5, 1 ) };

};

/** The chunks' progress (' done / total', and whether all so far came from the cache), and who
 * shows it once the loading screen reaches the island (main.ts). */
export const worldProgress = { text: '', cached: false, show: null as ( ( text: string ) => void ) | null };

/** Whether the world's chunks come from and go to the cache (`worldCache=off`: never). */
export const worldCacheOn = ! params.getAll( 'worldCache' ).some( ( v ) => v === 'off' || v === '0' );

/** Whether the land holds its plants (`plants=off`, debug pages: none; BambooGroves.ts `setPlants`). */
export const plantsOn = ! ( ( import.meta.env.DEV || params.has( 'debug' ) || params.has( 'profile' ) ) && params.get( 'plants' ) === 'off' );

/** The world the address names (`seed`, `size`; the other one's default where it names one), or
 * null where it names none. An empty or blank `seed` is its default. */
export function namedWorld(): WorldName | null {

	const seed = params.get( 'seed' ), size = params.get( 'size' );
	if ( seed === null && size === null ) return null;
	return { seed: seedText( seed ?? '' ) || DEFAULT_WORLD.seed, size: isWorldSize( size ) ? size : DEFAULT_WORLD.size };

}

/** Who draws the world's map as it is generated (the loading screen: WorldMap.ts). */
export interface WorldMapView {
	/** the land is made: the map's frame and the land's outline */
	frame( frame: MapFrame ): void;
	/** a chunk arrived: its tile */
	tile( tile: MapTile ): void;
}

/** Starts the world's generation, once, as the app's modules load: `webgpu` is whether the browser
 * has it, `world` the world, `progress` hears the chunks as they arrive (`cached` while all so far
 * came from the cache) and `map` draws them. Returns the land's options and the job main.ts awaits. */
export function startWorld( start: { webgpu: boolean; world: WorldName; island?: IslandRecord | null; progress?: ( done: number, total: number, cached: boolean ) => void; map?: WorldMapView } ): { landOptions: LandOptions; worldJob: Promise<LoadedWorld> } {

	const landOptions: LandOptions = { worldSeed: seedOf( start.world.seed ), worldSize: start.world.size };
	const { map } = start;
	// the ground's position-only maps, baked off the main thread while the chunks come
	// (materials/GroundBake.ts)
	if ( start.webgpu ) void groundBase();
	const worldJob: Promise<LoadedWorld> = start.webgpu ? loadWorld( { ...landOptions, island: start.island ?? null, plants: plantsOn, bamboo: params.get( 'bamboo' ) }, {
		cache: worldCacheOn,
		pivot: ( land ) => landFraming( land ).pivot,
		land: map ? ( land ) => map.frame( mapFrame( land ) ) : undefined,
		chunk: map ? ( chunk ) => map.tile( mapTile( chunk ) ) : undefined,
		progress: ( done, total, cached ) => {

			worldProgress.text = ` ${ done } / ${ total }`;
			worldProgress.cached = cached;
			worldProgress.show?.( worldProgress.text );
			start.progress?.( done, total, cached );

		},
	} ) : new Promise( () => undefined );
	worldJob.catch( () => undefined ); // reported where it is awaited, under main.ts's world section
	return { landOptions, worldJob };

}
