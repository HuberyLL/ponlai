// The sea floor's zones, for what lives on it.
//
// They name the terrain under the sea (Terrain.ts) by what a point of the floor is.
// The floor is sand: the level sand flat round the island and the fall from its edge to the deep
// floor, the shallows being what lies above the depth at which the floor fades from the island
// view. The island's own rock goes down into the sand at a rocky coast's foot, and the reef is the
// rock standing through the sand along the flat's edge (Reef.ts). The zones say which of these a
// point lies in, as shares that are smooth over metres, so a lattice of a couple of metres carries
// them (life/SeaHabitat.ts).
// Nothing here has a shape of its own: every zone is read from the terrain's sample and the reef's.

import { smoothstep } from '../../render/data.ts';
import { TERRAIN_HALF, terrainAt, terrainSample, type TerrainGrids } from './Terrain.ts';
import { reefAt, reefSample } from './Reef.ts';

/** How far from the world's centre the floor's zones are known (m): the terrain's rasters' reach. */
export const SEA_HALF = TERRAIN_HALF;

// The heights (m) of the rock over the sand's top across which the floor turns to hard ground where
// the island's face goes down into the sand, and how far off a rocky coast (m) its foot reaches:
// the stretch the waves scour.
const HARD = [ - 0.3, 0.05 ] as const, FOOT = [ 3, 8 ] as const;
// The depths (m) over which the upper shallows, bright and stirred by the waves, give way to the
// lower.
const UPPER = [ 3, 5 ] as const;
/** The seagrass's cover (`meadow`) from which shoots grow, and from which the meadow is full: the
 * floor's life lays its clumps out by it (life/FloorLife.ts) and the floor's material shades the
 * sand under them by it (materials/TerrainMaterial.ts). */
export const MEADOW_COVER = [ 0.2, 0.4 ] as const;
// How far outside a reef body's outline (m) a meadow ends and from where it is whole.
const OFF_REEF = [ 1, 2.5 ] as const;

/**
 * The floor's zones at a point, each the share (0 .. 1) of the point that lies in it: `hard`, the
 * ground of the bed that life attaches to (the island's `rock` on top), and a rocky coast's `foot`,
 * which the waves scour; the `reef`, how far inside its outline the point lies (m; negative outside
 * it, -REEF_LIMIT far from any); a seagrass `meadow` on the sand, off the reef's bodies; the `upper`
 * shallows, the `lower` shallows down to where the floor fades from view and its life thins out,
 * and the `deep` floor beyond; the floor's `depth` (m, positive below the sea), the `distance` from
 * the coast (m) and the coast's `exposure` (the sea cliff's share of the coast near by: the
 * headlands and the coast that faces the swell).
 */
export interface SeaZones {
	depth: number; distance: number; exposure: number;
	hard: number; rock: number; foot: number; reef: number; meadow: number;
	upper: number; lower: number; deep: number;
}

/** A zones record to fill (`seaZones`). */
export function seaZonesRecord(): SeaZones {

	return { depth: 0, distance: 0, exposure: 0, hard: 0, rock: 0, foot: 0, reef: 0, meadow: 0, upper: 0, lower: 0, deep: 0 };

}

const sample = terrainSample(), reef = reefSample();

/** The floor's zones at ( x, z ) into `out` (see SeaZones), `d` m from the coast (the terrain's own
 * distance, Terrain.ts `terrainDistance`). */
export function seaZones( terrain: TerrainGrids, d: number, x: number, z: number, out: SeaZones ): SeaZones {

	const t = terrainAt( terrain, d, x, z, sample );
	out.depth = - t.height; out.distance = Math.max( 0, d ); out.exposure = t.cliff;
	out.rock = smoothstep( HARD[ 0 ], HARD[ 1 ], t.rock - t.sand );
	out.hard = out.rock;
	out.foot = ( 1 - smoothstep( 0.1, 0.5, t.beach ) ) * ( 1 - smoothstep( FOOT[ 0 ], FOOT[ 1 ], out.distance ) );
	out.reef = reefAt( terrain, t, d, x, z, reef ).inside;
	out.meadow = t.meadow > 0 ? t.meadow * smoothstep( OFF_REEF[ 0 ], OFF_REEF[ 1 ], - out.reef ) : 0;
	// (the floor's life reaches a run past the shallows' edge and half as much again)
	out.upper = 1 - smoothstep( UPPER[ 0 ], UPPER[ 1 ], out.depth );
	out.deep = smoothstep( t.edgeRun, 1.5 * t.edgeRun, t.edge );
	out.lower = Math.max( 0, 1 - out.upper - out.deep );
	return out;

}
