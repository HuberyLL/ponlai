// The island's headless entry point: the land, a world's name, islanders' ages and the look's numbers.
//
// The island's headless entry point: the land's shapes, a world's name (its seed and size) and the
// generator's version, the roster of the land's resources (world/Resources.ts), the record a save
// keeps of its island (world/IslandRecord.ts), the world's map's
// kinds (the loading screen's), the islanders' ages and what shows of their looks, the island's
// numbers for the render pipeline's look (island/look/), its URL options (IslandSettings.ts) and its part of the quality
// (IslandQuality.ts). All of these load without three.js: the headless game plays on them in node,
// and the app's settings (PageSettings.ts, AppSettings.ts, Graphics.ts) take the look, the options
// and the quality from here before any of the render pipeline loads. Every file it loads imports
// relative paths only (tools/repo/verify-layers.mjs), and it loads in plain node
// (tools/repo/verify-entry-points.mjs).
// Each name is exported from one entry point only: these are not in island/index.ts.
export { paceAt, parseBodies } from './characters/Ages.ts';
export type { Body, Sex } from './characters/Ages.ts';
export { featuresOf } from './characters/LookFeatures.ts';
export type { Features } from './characters/LookFeatures.ts';
export { ISLAND_LOOK } from './look/IslandLook.ts';
export { ISLAND_GRAPHICS } from './IslandQuality.ts';
export { ISLAND_SETTINGS } from './IslandSettings.ts';
export { LAND } from './world/LandLattice.ts';
export type { LandLattice } from './world/LandLattice.ts';
export { resourceParts } from './world/ResourceParts.ts';
export { resourcePatches } from './world/ResourcePatches.ts';
export type { Resource } from './world/Resources.ts';
export { islandRecord, readIsland, recordWalk } from './world/IslandRecord.ts';
export type { IslandRecord } from './world/IslandRecord.ts';
export { ISLAND_PEAK, buildFootprint, landHeight, walkableAt } from './world/WorldShapes.ts';
export { landStart } from './world/Terrain.ts';
export type { Footprint, HeightFn, WorldGrids } from './world/WorldShapes.ts';
export { WORLD_SIZES } from './world/IslandShape.ts';
export type { WorldSize } from './world/IslandShape.ts';
export { DEFAULT_WORLD, SEED_LENGTH, WORLD_GENERATOR, randomSeed, sameWorld, seedText, worldName } from './world/WorldSeed.ts';
export type { WorldName } from './world/WorldSeed.ts';
export { MAP_CELLS, MAP_KINDS } from './world/WorldMap.ts';
export type { MapFrame, MapTile } from './world/WorldMap.ts';
