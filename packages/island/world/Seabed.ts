// The sea floor's zones, for what lives on it.
//
// They name the terrain under the sea (Terrain.ts) by what a point of the floor is.
// The floor is the terrain's two layers: a platform of sand round the island that ends in an edge
// and a slope down to the deep floor, and the rock that stands through the sand in outcrops (at a
// rocky coast's foot, in clusters on the platform and down the edge's upper slope, along the
// platform's rim where its edge is steep). The zones say which of these a point lies in, as shares
// that are smooth over metres, so a lattice of a couple of metres carries them (life/SeaHabitat.ts).
// Nothing here has a shape of its own: every zone is read from the terrain's sample.

import { smoothstep } from '../../render/data.ts';
import { TERRAIN_HALF, terrainAt, terrainSample, type TerrainGrids } from './Terrain.ts';

/** How far from the world's centre the floor's zones are known (m): the terrain's rasters' reach. */
export const SEA_HALF = TERRAIN_HALF;

// The heights (m) of the rock over the sand's top across which the floor turns to hard ground, as
// the floor's material draws it (Bathymetry.ts HARD).
const HARD = [ - 0.3, 0.05 ] as const;

/**
 * The floor's zones at a point, each the share (0 .. 1) of the point that lies in it: `hard`, the
 * rock on top (the outcrops), and of it the rocky coast's `foot` and the platform's `rim`; a
 * seagrass `meadow` on the platform's sand; the `platform` inside its edge, the edge's `slope` and
 * the `deep` floor beyond; the floor's `depth` (m, positive below the sea), the `distance` from the
 * coast (m) and the coast's `exposure` (the sea cliff's share of the coast near by: the headlands
 * and the coast that faces the swell).
 */
export interface SeaZones {
	depth: number; distance: number; exposure: number;
	hard: number; foot: number; rim: number; meadow: number;
	platform: number; slope: number; deep: number;
}

/** A zones record to fill (`seaZones`). */
export function seaZonesRecord(): SeaZones {

	return { depth: 0, distance: 0, exposure: 0, hard: 0, foot: 0, rim: 0, meadow: 0, platform: 0, slope: 0, deep: 0 };

}

const sample = terrainSample();

/** The floor's zones at ( x, z ) into `out` (see SeaZones), `d` m from the coast (the terrain's own
 * distance, Terrain.ts `terrainDistance`). */
export function seaZones( terrain: TerrainGrids, d: number, x: number, z: number, out: SeaZones ): SeaZones {

	const t = terrainAt( terrain, d, x, z, sample );
	out.depth = - t.height; out.distance = Math.max( 0, d ); out.exposure = t.cliff;
	out.hard = smoothstep( HARD[ 0 ], HARD[ 1 ], t.rock - t.sand );
	out.foot = t.apron; out.rim = t.rim; out.meadow = t.meadow;
	// (the edge's slope is its run and half as much again, where the floor is still within the
	// depths its life reaches)
	out.platform = 1 - smoothstep( - 2, 0, t.edge );
	out.deep = smoothstep( t.edgeRun, 1.5 * t.edgeRun, t.edge );
	out.slope = 1 - out.platform - out.deep;
	return out;

}
