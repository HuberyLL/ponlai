// Data shared between the world's workers (chunkWorker.ts) and the main thread.

import type { GroundGrid } from './ChunkDerived.ts';
import type { WorldSize } from './IslandShape.ts';
import type { IslandRecord } from './IslandRecord.ts';
import type { WorldGrids } from './WorldShapes.ts';
import type { LandPlacement } from './LandPlacement.ts';
import type { OutcropMeshes } from '../things/outcrop/Mesh.ts';
import type { CasterColumns, SubmergedSubset, AmbientLattice, ShoreField } from '../../render/data.ts';

// a signed distance function (m), optionally with per-point values baked onto the mesh: one
// float (`tint`), four more (`detail`, written to out[ o .. o + 3 ]) and four more (`detail2`)
export interface SDF {
	( x: number, y: number, z: number ): number;
	tint?: ( x: number, y: number, z: number ) => number;
	detail?: ( x: number, y: number, z: number, out: Float32Array, o: number ) => void;
	detail2?: ( x: number, y: number, z: number, out: Float32Array, o: number ) => void;
	// how much rock a cliff has recently shed above a point of the sea floor (0 .. 1)
	shed?: ( x: number, z: number ) => number;
	// the cliff wall's rock alone as a field (+Infinity where the coast has no wall)
	rock?: ( x: number, y: number, z: number ) => number;
}

export interface MeshData {
	positions: Float32Array;
	normals: Float32Array;
	ao: Float32Array;
	tint: Float32Array;
	curv: Float32Array;
	// the island's cliff detail (see makeIslandSDF), four floats per vertex each
	detail?: Float32Array;
	detail2?: Float32Array;
	indices: Uint32Array;
}

export interface Rock { x: number; z: number; s: number; sy: number; y: number; floor: number; rot: number; seed: number }

export const VEGETATION_STRIDE = 9;
// The turf anchors' jittered grid (m): one anchor per this square of meadow.
export const VEGETATION_SPACING = 0.235;

// RGBA: actual upper-coast distance, local roof height, turf retreat and exposed root depth.
export interface RimGroundField extends ShoreField {}

// RG: the sea floor's seagrass cover and pale-sand share (Bathymetry's seabedBeds).
export interface SeabedBedField extends ShoreField {}

// The rim's lip, built for tufts draped over the edge (the app reads none of it today): LIP_POINTS root points ( x, y, z ) per coast
// sample, per sample its place on the coast ( x, z ), the outward direction ( x, z ), presence,
// the roof's height and the wall below it (LIP_INFO), and ( first sample, count ) per piece: a
// stretch of the coast inside one box, between the points where it crosses the box's border (or a
// whole loop).
export interface RimLipData { points: Float32Array; info: Float32Array; pieces: Int32Array }

// A land chunk's part of the island's surface (Chunks.ts: its owned quads, in world space) and what
// its job derived from it for the app (ChunkDerived.ts): the sun's caster columns, the camera's
// ground grid, the triangles the refracted sun's map draws and whether no water reaches it.
export interface IslandChunk {
	ci: number; cj: number;
	mesh: MeshData;
	columns: CasterColumns;
	ground: GroundGrid;
	refracted: SubmergedSubset;
	// whether the water can reach none of its triangles (ChunkDerived.ts `wholeDry`)
	dry: boolean;
}

// One land version's world, merged from its chunks (ChunkMerge.ts).
export interface WorldData {
	// the land (LandLattice.toBytes)
	land: Uint8Array;
	// ci, cj per chunk (Chunks.ts), in the merge's order: rows ( cj, then ci )
	chunks: Int32Array;
	// The island's surface, a part per land chunk (with at least one triangle), in that order.
	islands: IslandChunk[];
	// The stones (their meshes concatenated in that order) and their placements.
	stones: MeshData;
	rocks: Rock[];
	// The stone outcrops' stones as one mesh, each stone's range of indices in it (things/outcrop/Mesh.ts).
	outcrops: OutcropMeshes;
	// The sea floor as one mesh: its near tiles, then the far floor (SeabedTile.ts). ao: contact
	// visibility of the island and stones; bed: seagrass cover and pale-sand share; ground: the hard
	// ground's share and its kind, and the reef there (all seabedBeds).
	seabed: { positions: Float32Array; normals: Float32Array; ao: Float32Array; bed: Float32Array; ground: Float32Array; indices: Uint32Array };
	// The triangles of the stones and the sea floor the refracted sun's map draws at `level`
	// (ChunkDerived.ts `submergedIndex`; null: all), the chunks' subsets joined.
	refracted: { level: number; stones: Uint32Array | null; seabed: Uint32Array | null };
	// Turf anchors: x, y, z, normal x, y, z, rim distance (m, < 0 inside), kind
	// (0 island), local sky visibility. Placement still uses the first eight.
	vegetation: Float32Array;
	rimGround: RimGroundField;
	rimLip: RimLipData;
	// The sea-level section's signed distance (m, clamped to +-LAND_REACH) over the chunks' box and
	// a margin round it, out to the world's 32 m grid (ChunkMerge.ts fieldBounds).
	shore: ShoreField;
	// The height map (WorldShapes.ts `landHeight`) over the same bounds at 0.25 m: the land's top the main thread reads
	// (ChunkMerge.ts `surfaceHeights`).
	surface: ShoreField;
	// the world's grids (WorldShapes.ts `WorldGrids`: the terrain's rasters, the far floor's grid)
	grids: WorldGrids;
	// The rendered floor's height (m) over the shoreline field's bounds, at half its resolution.
	seabedField: ShoreField;
	// The floor's beds over the same bounds at 0.5 m.
	seabedBeds: SeabedBedField;
	// The islander's walking loop (WalkLoop.ts): x, z per waypoint.
	walk: Float64Array;
	// What stands on the land, placed from it alone (LandPlacement.ts): the culms and the island's
	// plants but the shade's last lattice, their feet on the land's height (the land's record's).
	placed: LandPlacement;
	ambient: AmbientLattice;
	timings: Record<string, number>;
}

export interface WorldOptions {
	// the island: the world's seed and size (Playability.ts generateIsland)
	worldSeed?: number;
	worldSize?: WorldSize;
	// a saved island, built from its record instead of the seed (WorldLand.ts `recordedLand`)
	island?: IslandRecord | null;
	// Disable only the cross-object contact bake for CPU comparison; geometry stays identical.
	contactOcclusion?: boolean;
	// the bamboo's canopy in the sky visibility the chunks bake (Chunks.ts ChunkOptions); by default
	// the app's (lighting/AmbientSample.ts CANOPY_SHADE)
	canopyShadow?: boolean;
	// whether the land holds its plants (PlantSwitch.ts); on by default
	plants?: boolean;
	// the groves' look (`bamboo=cover,height`, things/bamboo/Groves.ts `loadBambooLook`), which the
	// land's placement reads (LandPlacement.ts); null, the default
	bamboo?: string | null;
}
