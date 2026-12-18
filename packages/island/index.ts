// The island's main entry point: the names the game and the app take from the island.
//
// The island's main entry point: the names the game and the app take from the island, and no
// others. Another package imports the island through this file (or through island/land.ts, for the
// land and the look's numbers), never one of its modules by its path (tools/repo/verify-layers.mjs).
// It holds re-exports only; no module it loads awaits or reads a browser global at load
// (tools/repo/verify-entry-points.mjs). The wind probe (debug/WindProbe.ts), which the app loads on
// demand, is a lazy entry point (tools/repo/layers.json).
export { awaitWorld, bakeIslandGround, createBirdSplash, createIslandCamera, createIslandFrame, createIslandShadows, createLand, createTrample, createVegetation, createWorld, createWorldViews, holdOpaque, registerIslandHistories, surfCoast } from './IslandStages.ts';
export type { IslandFraming, IslandParts } from './IslandStages.ts';
export { isCameraInputTarget } from './camera/FreeCameraControls.ts';
export { CAMERA_KEYS, CLICK_SLOP, IslandCameraControls, type CameraAction } from './camera/IslandCameraControls.ts';
export { ISLAND_NEAREST, farthestDistance, frameIsland, startDistance } from './camera/IslandFraming.ts';
export { PROPORTIONS, PROPORTION_NAMES } from './characters/Proportions.ts';
export type { ProportionName } from './characters/Proportions.ts';
export { CLIPS, FIGURE_HEIGHT, Villagers, animate, bakedFor, loadVillager } from './characters/Villagers.ts';
export type { Clip, Villager } from './characters/Villagers.ts';
export { bareLook } from './characters/looks.ts';
export type { LookColours } from './characters/looks.ts';
export { islandBounceGround } from './materials/BounceGround.ts';
export { MEADOW_EXTENT, groundGains, setGroundGain } from './materials/Meadow.ts';
export { setSoilStrength, soilUniforms } from './materials/Soil.ts';
export { FallingLeaves, leavesPass } from './world/FallingLeaves.ts';
export { swardField } from './world/SwardField.ts';
export { namedWorld, startWorld } from './world/WorldStart.ts';
export { resourceBox, resourceCopies, type Copies } from './world/ResourceHighlight.ts';
export { surfaceHeights } from './world/ChunkMerge.ts';
export { looseStone } from './world/LooseStone.ts';
export { TRAMPLE } from './world/Trample.ts';
export type { TrampleWalker } from './world/Trample.ts';
