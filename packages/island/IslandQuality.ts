// The island's part of the quality: its settings per tier, its runtime parts and its menu options.
//
// The island declares its quality settings beside its own code, as the render pipeline declares
// its own (render/Quality.ts, which holds the rules every layer's table follows, and
// render/GraphicsOptions.ts `QualityLayer`): the app merges the layers (app/Graphics.ts) and a
// name two layers declare throws. Its table is the home of the values; the island's modules read
// their tier's row through `islandQuality`, with the installed `tier.*` options over it, as they
// load or are built. The settings all change on a running page: each runtime part's function is
// registered by the stage that builds the part (IslandStages.ts), and the parts apply in the order
// `ISLAND_RUNTIME_PARTS` lists them.
//
// This module imports the render pipeline's setup entry point and the island's settings only, so it
// loads in plain node with the island's headless entry point (land.ts).
import { QUALITY, QUALITY_TIERS, levels, loadTier, option, profileOf, type QualityLayer, type QualityTable } from '../render/setup.ts';
import { settings } from './IslandSettings.ts';

/** The island's settings that change the frame's cost. */
export interface IslandQualityProfile {
	// the meadow's blades per square metre over its own density (1 the look's; `flags=grassDensity`
	// overrides it)
	// applied by: world/Grass.ts `setMeadowDensity` (the blades' kernels built again)
	grassDensity: number;
	// the share of the sea floor's living colonies laid out (the reef's corals and seaweed; the
	// seagrass stays whole), each kept or left by a hash of its place, so a lower share thins the reef
	// evenly and keeps the same colonies on every load
	// applied by: life/FloorLife.ts `setDensity` (the sites found at load kept or left again)
	seaFloor: number;
	// the share of the understory's herbs and ferns kept, each kept or left by a fixed rank, so a
	// lower share thins them evenly and keeps the same plants on every load; the trees and the
	// shrubs (resources the game's rules count) are never thinned
	// applied by: world/Understory.ts `setUnderstoryDensity` (their culls run again)
	understoryDensity: number;
	// whether leaves fall from the bamboo
	// applied by: world/FallingLeaves.ts `enabled`
	fallingLeaves: boolean;
}

export const ISLAND_QUALITY: QualityTable<IslandQualityProfile> = {
	ultra: { grassDensity: 1, understoryDensity: 1, seaFloor: 1, fallingLeaves: true },
	high: { grassDensity: 1, understoryDensity: 1, seaFloor: 1, fallingLeaves: true },
	medium: { grassDensity: 0.8, understoryDensity: 0.75, seaFloor: 0.6, fallingLeaves: true },
	low: { grassDensity: 0.6, understoryDensity: 0.5, seaFloor: 0.35, fallingLeaves: false },
};

// the effects' quality: the render pipeline's rain (its drops and its veil's and ripples' shading)
// and the island's falling leaves, one option over both layers' rows
const VEGETATION = [ 'grassDensity', 'understoryDensity' ];
const PARTICLES = [ 'rainDrops', 'rainShading', 'fallingLeaves' ];
const BOTH_LAYERS = Object.fromEntries( QUALITY_TIERS.map( ( tier ) => [ tier, { ...QUALITY[ tier ], ...ISLAND_QUALITY[ tier ] } ] ) ) as QualityTable<object>;

/** The island's runtime parts, in the order they apply. */
export const ISLAND_RUNTIME_PARTS = {
	reef: [ 'seaFloor' ],
	meadow: [ 'grassDensity' ],
	understory: [ 'understoryDensity' ],
	fallingLeaves: [ 'fallingLeaves' ],
} as const;

/** The island's part of the quality. */
export const ISLAND_GRAPHICS: QualityLayer<IslandQualityProfile, typeof ISLAND_RUNTIME_PARTS> = {
	name: 'island',
	table: ISLAND_QUALITY,
	parts: ISLAND_RUNTIME_PARTS,
	read: {},
	options: [
		// the meadow's blades and the understory's herbs and ferns (the trees and the shrubs never thin)
		option( 'vegetation', 'world', VEGETATION, levels( ISLAND_QUALITY, VEGETATION ), { preset: true } ),
		// the reef's colonies laid out (a share of them, thinned evenly)
		option( 'seaFloor', 'world', [ 'seaFloor' ], levels( ISLAND_QUALITY, [ 'seaFloor' ] ), { preset: true } ),
		option( 'particles', 'world', PARTICLES, levels( BOTH_LAYERS, PARTICLES ), { preset: true } ),
	],
};

/** The island's profile this page builds: its tier's row with the installed `tier.*` options over it. */
export function islandQuality(): IslandQualityProfile {

	return profileOf( ISLAND_QUALITY, loadTier(), settings.prefixed( 'tier.' ) );

}
