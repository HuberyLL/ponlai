// The island's part of the quality: its settings per tier, its runtime parts and its menu options.
//
// The island declares its quality settings beside its own code, as the render pipeline declares
// its own (render/Quality.ts, which holds the rules every layer's table follows, and
// render/GraphicsOptions.ts `QualityLayer`): the app merges the layers (app/Graphics.ts) and a
// name two layers declare throws. Its table is the home of the values; the island's modules read
// their tier's row through `islandQuality`, with the installed `tier.*` options over it, as they
// load or are built. The settings all change on a running page: each runtime part's function is
// registered by the stage that builds the part (IslandStages.ts), and the parts apply in the order
// `ISLAND_RUNTIME_PARTS` lists them. Every tier holds the same values today but the reef's share.
//
// This module imports the render pipeline's setup entry point and the island's settings only, so it
// loads in plain node with the island's headless entry point (land.ts).
import { choices, levels, loadTier, on, option, profileOf, type QualityLayer, type QualityTable } from '../render/setup.ts';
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
	// whether leaves fall from the bamboo
	// applied by: world/FallingLeaves.ts `enabled`
	fallingLeaves: boolean;
}

export const ISLAND_QUALITY: QualityTable<IslandQualityProfile> = {
	high: { grassDensity: 1, seaFloor: 1, fallingLeaves: true },
	medium: { grassDensity: 1, seaFloor: 0.6, fallingLeaves: true },
	low: { grassDensity: 1, seaFloor: 0.35, fallingLeaves: true },
};

/** The island's runtime parts, in the order they apply. */
export const ISLAND_RUNTIME_PARTS = {
	reef: [ 'seaFloor' ],
	meadow: [ 'grassDensity' ],
	fallingLeaves: [ 'fallingLeaves' ],
} as const;

/** The island's part of the quality. */
export const ISLAND_GRAPHICS: QualityLayer<IslandQualityProfile, typeof ISLAND_RUNTIME_PARTS> = {
	name: 'island',
	table: ISLAND_QUALITY,
	parts: ISLAND_RUNTIME_PARTS,
	read: {},
	options: [
		option( 'vegetation', 'world', [ 'grassDensity' ], choices( 'grassDensity', [ [ 'low', 0.6 ], [ 'medium', 0.8 ], [ 'high', 1 ] ] ), { preset: true } ),
		// the reef's colonies laid out (a share of them, thinned evenly)
		option( 'seaFloor', 'world', [ 'seaFloor' ], levels( ISLAND_QUALITY, [ 'seaFloor' ] ), { preset: true } ),
		option( 'fallingLeaves', 'world', [ 'fallingLeaves' ], on( 'fallingLeaves' ), { preset: true } ),
	],
};

/** The island's profile this page builds: its tier's row with the installed `tier.*` options over it. */
export function islandQuality(): IslandQualityProfile {

	return profileOf( ISLAND_QUALITY, loadTier(), settings.prefixed( 'tier.' ) );

}
