// The land's chunks merged into the WorldData the app draws.
//
// The land's chunks (Chunks.ts `ChunkData`) merged into the WorldData the app draws: the
// app's worker pool (WorldChunks.ts) and the node tools' serial path (tools/island/world-node.mjs) both end
// here, so they draw and check the same world. Pure (no three, no DOM).
//
// - Everything is concatenated in rows of chunks ( cj, then ci ), each chunk's owned items in its
//   own order (Chunks.ts), so the merged arrays, the meadow's pools and a paused frame are the
//   same whatever order the workers finished in.
// - The island stays a part per land chunk, with what its job derived from it (ChunkDerived.ts),
//   for the app to draw a mesh per chunk (World.ts). The stones are one mesh, the chunks' meshes
//   concatenated, and the sea floor one mesh of the chunks' near tiles in that order, then the far
//   floor. The refracted sun's triangle subsets of those two are the chunks' subsets joined in the
//   same order (the far floor cut here, by the same rule), so the app cuts none of the world's
//   meshes itself.
// - The world fields cover the chunks' box and FIELD_PAD round it, out to the world's 32 m grid
//   (`fieldBounds`), which holds every chunk; each chunk's texels are copied into its square:
//   the shore's distance (0.125 m; +LAND_REACH where no chunk is, as the chunks clamp it), the
//   height map (0.25 m, the land's top the main thread reads: `surfaceHeights`; 0 where no chunk
//   is), the floor's height (0.25 m) and its beds (0.5 m).
// - The rim ground (0.1 m) is read only on the land and its cliff (the meadow's tufts, the cliff
//   material), so it keeps its own, smaller bounds: the RIM_BOX boxes that meet the land's box and
//   RIM_PAD (`rimBounds`, the extent RimGround's assembly covered before chunks), copied from the
//   chunks inside them that have island; elsewhere (no chunk, or a chunk without island, which
//   carries no tile: Chunks.ts) it holds the open sea's constant ( RIM_REACH, ISLAND_TOP, 0, 0 ).
//   Those squares lie more than 2 m from any island surface and meadow anchor, and the texture is
//   filtered linearly without mips, so nothing reads them. Over the fields' bounds it would hold
//   many times the texels. Its CPU field stays Float32 although the texture is half float (World.ts):
//   the tufts read it on the CPU, and packing it would move their placement by ~1e-3 m; the
//   texture halves only the GPU's copy. The last two are interpolated from the chunk's
//   floor tile's lattice at the texels' centres on the meshes' diagonal, as Bathymetry's `floorAt`
//   reads the rendered floor; elsewhere they are what the land job put there (chunkWorker.ts
//   `buildLand`: the open sea's).
// - The ambient light's probes are one lattice over the box of the chunks that baked them, each
//   chunk's copied into its square and the open sea's in the gaps, the invalid ones then filled from
//   their neighbours (AmbientProbes.ts `mergeProbes`).

import type { ChunkData } from './Chunks.ts';
import { LandLattice } from './LandLattice.ts';
import { GROUND_SIZE, SEABED_TILE, TILE_SIDE, type FarFloor } from './SeabedTile.ts';
import { gridBoxes, mergeRimLips, RIM_BOX, RIM_CELL, RIM_PAD, RIM_REACH } from './RimGround.ts';
import { coastGround, landBounds, ISLAND_TOP, LAND_REACH, type HeightFn, type WorldGrids } from './WorldShapes.ts';
import type { WorldSize } from './IslandShape.ts';
import type { Bounds, ShoreField } from '../../render/data.ts';
import { submergedIndex, SEA_LEVEL } from './ChunkDerived.ts';
import { mergeProbes } from './AmbientProbes.ts';
import type { IslandChunk, MeshData, Rock, WorldData } from './types.ts';
import type { LandPlacement } from './LandPlacement.ts';
import type { OutcropMeshes } from './OutcropMesh.ts';

// The world fields' cells (m): the shore's distance, the floor's height and the floor's beds.
export const SHORE_CELL = 0.125, FLOOR_CELL = 0.25, BED_CELL = 0.5, SURFACE_CELL = 0.25;
// the floor tile's lattice step (m): SEABED_TILE over its TILE_SIDE - 1 cells
const STEP = SEABED_TILE / ( TILE_SIDE - 1 );

/** A land and what the main thread needs of it before its chunks (chunkWorker.ts `buildLand`). */
export interface LandData {
	seed: number;
	size: WorldSize;
	// which of the seed's candidates was played (Playability.ts)
	candidate: number;
	// what the terrain is built from with the land (WorldLand.ts `area`, `tail`)
	area: number;
	tail: [ number, number ] | null;
	// the land's name in the cache (IslandRecord.ts `landIdentity`), which the chunks' keys hold
	identity: string;
	// LandLattice.toBytes
	land: Uint8Array;
	// the terrain's rasters and the far floor's grid, which the chunks read
	grids: WorldGrids;
	// ci, cj per chunk, in rows ( cj, then ci ) (Chunks.ts chunkKeys)
	chunks: Int32Array;
	// the open sea's floor round the chunks (SeabedTile.ts)
	far: FarFloor;
	// the world fields' bounds (`fieldBounds`), and the floor's height (FLOOR_CELL) and beds
	// (BED_CELL, RG) over them before any chunk's are copied in
	bounds: Bounds;
	floor: Float32Array;
	beds: Float32Array;
	// the islander's walking loop on this land (WalkLoop.ts): x, z per waypoint, as computed (doubles)
	walk: Float64Array;
	// what stands on the land, placed from it alone (LandPlacement.ts)
	placed: LandPlacement;
	// the outcrops' stones as meshes, each with its range of indices (OutcropMesh.ts)
	outcrops: OutcropMeshes;
}

/** How far round the chunks' box (m) the world fields reach: the open sea's floor round the reef's
 * outer chunks, which the coast's swell crosses on its way in (render/ocean/ShoreWaveField.ts). */
const FIELD_PAD = 16;

/** The world fields' bounds: the chunks' box (`chunks`: ci, cj per chunk) and FIELD_PAD round it,
 * out to the world's 32 m grid, so every chunk lies inside. A chunk lies within 26 m of the land
 * or where the floor has detail (SeabedTile.ts `floorCells`), which takes a reef's platform tens of
 * metres beyond the land; past the bounds every field holds its edge's texels. */
export function fieldBounds( chunks: Int32Array ): Bounds {

	const b = { x0: Infinity, z0: Infinity, x1: - Infinity, z1: - Infinity };
	for ( let k = 0; k < chunks.length; k += 2 ) {

		const x0 = chunks[ k ] * SEABED_TILE, z0 = chunks[ k + 1 ] * SEABED_TILE;
		b.x0 = Math.min( b.x0, x0 ); b.z0 = Math.min( b.z0, z0 );
		b.x1 = Math.max( b.x1, x0 + SEABED_TILE ); b.z1 = Math.max( b.z1, z0 + SEABED_TILE );

	}
	const out = ( v: number, round: ( v: number ) => number, by: number ) => round( ( v + by ) / 32 ) * 32;
	return { x0: out( b.x0, Math.floor, - FIELD_PAD ), z0: out( b.z0, Math.floor, - FIELD_PAD ), x1: out( b.x1, Math.ceil, FIELD_PAD ), z1: out( b.z1, Math.ceil, FIELD_PAD ) };

}

/** The rim ground's bounds: the extent of the RIM_BOX boxes that meet the land's box grown by
 * RIM_PAD. RIM_BOX is the chunks' side, so a chunk lies either inside or outside. */
export function rimBounds( land: LandLattice ): Bounds {

	const b = landBounds( land ), boxes = gridBoxes( { x0: b.x0 - RIM_PAD, z0: b.z0 - RIM_PAD, x1: b.x1 + RIM_PAD, z1: b.z1 + RIM_PAD }, RIM_BOX );
	return {
		x0: Math.min( ...boxes.map( ( r ) => r.x0 ) ), z0: Math.min( ...boxes.map( ( r ) => r.z0 ) ),
		x1: Math.max( ...boxes.map( ( r ) => r.x1 ) ), z1: Math.max( ...boxes.map( ( r ) => r.z1 ) ),
	};

}

/** The WorldData of the land from all its chunks (in any order). */
export function mergeChunks( land: LandData, unordered: readonly ChunkData[] ): WorldData {

	// eslint-disable-next-line ponlai/scene-clock -- the merge's time, a readout
	const t0 = performance.now();
	const chunks = [ ...unordered ].sort( ( a, b ) => a.cj - b.cj || a.ci - b.ci );
	const { bounds } = land;
	const width = bounds.x1 - bounds.x0, depth = bounds.z1 - bounds.z0;

	// --- meshes
	const islands: IslandChunk[] = chunks.flatMap( ( c ) => c.island && c.island.indices.length > 0 ? [ {
		ci: c.ci, cj: c.cj, mesh: c.island, columns: c.casterColumns, ground: c.ground,
		refracted: { level: c.refracted.level, index: c.refracted.island }, dry: c.dry,
	} ] : [] );
	const rocks: Rock[] = chunks.flatMap( ( c ) => c.stones.rocks );
	const stones = mergeMeshes( chunks.map( ( c ) => c.stones.mesh ) );
	const seabed = mergeFloor( chunks, land.far );
	const stoneSubset = joinSubsets( chunks.map( ( c ): Subset => [ c.refracted.stones, c.stones.mesh.indices, c.stones.mesh.positions.length / 3 ] ) );
	const far = submergedIndex( land.far.positions, land.far.indices );
	const seabedSubset = joinSubsets( [
		...chunks.map( ( c ): Subset => [ c.refracted.floor, c.floor.sea, tileVertices( c ) ] ),
		[ far, land.far.indices, land.far.positions.length / 3 ],
	] );
	const refracted = { level: chunks[ 0 ]?.refracted.level ?? SEA_LEVEL, stones: stoneSubset, seabed: seabedSubset };

	// --- owned items
	const concat = ( parts: Float32Array[] ) => {

		const out = new Float32Array( parts.reduce( ( n, p ) => n + p.length, 0 ) );
		parts.reduce( ( offset, p ) => { out.set( p, offset ); return offset + p.length; }, 0 );
		return out;

	};

	// --- the world fields
	const shore = { data: new Float32Array( width / SHORE_CELL * depth / SHORE_CELL ), nx: width / SHORE_CELL, nz: depth / SHORE_CELL, x0: bounds.x0, z0: bounds.z0, cell: SHORE_CELL };
	shore.data.fill( LAND_REACH );
	const rim = rimBounds( LandLattice.fromBytes( land.land ) );
	const rx = Math.round( ( rim.x1 - rim.x0 ) / RIM_CELL ), rz = Math.round( ( rim.z1 - rim.z0 ) / RIM_CELL ), ri0 = Math.round( rim.x0 / RIM_CELL ), rj0 = Math.round( rim.z0 / RIM_CELL );
	const rimGround = { data: new Float32Array( rx * rz * 4 ), nx: rx, nz: rz, x0: ri0 * RIM_CELL, z0: rj0 * RIM_CELL, cell: RIM_CELL };
	for ( let k = 0; k < rx * rz; k ++ ) { rimGround.data[ k * 4 ] = RIM_REACH; rimGround.data[ k * 4 + 1 ] = ISLAND_TOP; }
	const surface = { data: new Float32Array( width / SURFACE_CELL * depth / SURFACE_CELL ), nx: width / SURFACE_CELL, nz: depth / SURFACE_CELL, x0: bounds.x0, z0: bounds.z0, cell: SURFACE_CELL };
	const seabedField = { data: land.floor.slice(), nx: width / FLOOR_CELL, nz: depth / FLOOR_CELL, x0: bounds.x0, z0: bounds.z0, cell: FLOOR_CELL };
	const seabedBeds = { data: land.beds.slice(), nx: width / BED_CELL, nz: depth / BED_CELL, x0: bounds.x0, z0: bounds.z0, cell: BED_CELL };
	for ( const c of chunks ) {

		const x0 = c.ci * SEABED_TILE, z0 = c.cj * SEABED_TILE;
		if ( x0 < bounds.x0 || x0 >= bounds.x1 || z0 < bounds.z0 || z0 >= bounds.z1 ) continue;
		if ( c.shore.length > 0 ) copyTile( shore.data, shore.nx, c.shore, SEABED_TILE / SHORE_CELL, ( x0 - bounds.x0 ) / SHORE_CELL, ( z0 - bounds.z0 ) / SHORE_CELL, 1 );
		if ( c.surface.length > 0 ) copyTile( surface.data, surface.nx, c.surface, SEABED_TILE / SURFACE_CELL, ( x0 - bounds.x0 ) / SURFACE_CELL, ( z0 - bounds.z0 ) / SURFACE_CELL, 1 );
		if ( c.rimGround.length > 0 && x0 >= rim.x0 && x0 < rim.x1 && z0 >= rim.z0 && z0 < rim.z1 ) copyTile( rimGround.data, rx, c.rimGround, Math.round( SEABED_TILE / RIM_CELL ), Math.round( x0 / RIM_CELL ) - ri0, Math.round( z0 / RIM_CELL ) - rj0, 4 );
		if ( c.floor ) {

			fromTile( seabedField.data, seabedField.nx, c.floor.height, 1, FLOOR_CELL, ( x0 - bounds.x0 ) / FLOOR_CELL, ( z0 - bounds.z0 ) / FLOOR_CELL );
			fromTile( seabedBeds.data, seabedBeds.nx, c.floor.bed, 2, BED_CELL, ( x0 - bounds.x0 ) / BED_CELL, ( z0 - bounds.z0 ) / BED_CELL );

		}

	}

	const chunkList = new Int32Array( chunks.length * 2 );
	chunks.forEach( ( c, k ) => { chunkList[ k * 2 ] = c.ci; chunkList[ k * 2 + 1 ] = c.cj; } );
	const vegetation = concat( chunks.map( ( c ) => c.anchors ) );
	const rimLip = mergeRimLips( chunks.map( ( c ) => c.lip ) );
	const ambient = mergeProbes( chunks );
	const data: WorldData = {
		land: land.land, chunks: chunkList,
		islands, stones, rocks, seabed, refracted,
		vegetation,
		rimGround,
		rimLip,
		shore, surface, grids: land.grids, seabedField, seabedBeds,
		walk: land.walk,
		placed: land.placed,
		outcrops: land.outcrops,
		ambient,
		timings: {},
	};
	// eslint-disable-next-line ponlai/scene-clock -- the merge's time, a readout
	data.timings = { merge: Math.round( performance.now() - t0 ) };
	return data;

}

/** A world field bilinear over its cell centres, the edge continued. */
export function sampleField( f: ShoreField, x: number, z: number ): number {

	const fx = Math.min( Math.max( ( x - f.x0 ) / f.cell - 0.5, 0 ), f.nx - 1 ), fz = Math.min( Math.max( ( z - f.z0 ) / f.cell - 0.5, 0 ), f.nz - 1 );
	const i = Math.min( Math.floor( fx ), f.nx - 2 ), j = Math.min( Math.floor( fz ), f.nz - 2 ), u = fx - i, v = fz - j;
	const d = f.data, k = j * f.nx + i;
	return ( d[ k ] * ( 1 - u ) + d[ k + 1 ] * u ) * ( 1 - v ) + ( d[ k + f.nx ] * ( 1 - u ) + d[ k + f.nx + 1 ] * u ) * v;

}

/** The land's top on the main thread: the chunks' height map (WorldShapes.ts `landHeight`), bilinear at 0.25 m. */
export const surfaceHeights = ( data: { surface: ShoreField } ): HeightFn => ( x, z ) => sampleField( data.surface, x, z );

/** The share of the ground that is a bank's (WorldShapes.ts `coastGround`) at ( x, z ), from the
 * merged world's shore field and terrain. */
export function bankShares( data: { shore: ShoreField; grids: WorldGrids } ): HeightFn {

	const c = { sand: 0, bank: 0 };
	return ( x, z ) => {

		const d = sampleField( data.shore, x, z );
		if ( Math.abs( d ) >= LAND_REACH ) return 0;
		coastGround( data.grids.terrain, d, x, z, c );
		return c.bank;

	};

}

// A square tile of n x n texels ( `channels` floats each) into a field nx wide at texel ( i0, j0 ).
function copyTile( out: Float32Array, nx: number, tile: Float32Array, n: number, i0: number, j0: number, channels: number ): void {

	for ( let j = 0; j < n; j ++ ) out.set( tile.subarray( j * n * channels, ( j + 1 ) * n * channels ), ( ( j0 + j ) * nx + i0 ) * channels );

}

// The floor tile's lattice values ( `channels` per point) at the centres of a field's cells of
// `cell` m over the tile's square, interpolated on the triangles the floor's meshes draw (split by
// the diagonal from ( i + 1, j ) to ( i, j + 1 ), as Bathymetry's `floorAt`), into a field nx
// wide at cell ( i0, j0 ).
function fromTile( out: Float32Array, nx: number, tile: Float32Array, channels: number, cell: number, i0: number, j0: number ): void {

	const n = SEABED_TILE / cell, side = TILE_SIDE;
	for ( let q = 0; q < n; q ++ ) for ( let p = 0; p < n; p ++ ) {

		const fx = ( p + 0.5 ) * cell / STEP, fz = ( q + 0.5 ) * cell / STEP;
		const i = Math.floor( fx ), j = Math.floor( fz ), u = fx - i, v = fz - j;
		const o = ( ( j0 + q ) * nx + i0 + p ) * channels;
		for ( let ch = 0; ch < channels; ch ++ ) {

			const at = ( a: number, b: number ) => tile[ ( b * side + a ) * channels + ch ];
			if ( u + v <= 1 ) {

				const a = at( i, j );
				out[ o + ch ] = a + ( at( i + 1, j ) - a ) * u + ( at( i, j + 1 ) - a ) * v;

			} else {

				const d = at( i + 1, j + 1 );
				out[ o + ch ] = d + ( at( i, j + 1 ) - d ) * ( 1 - u ) + ( at( i + 1, j ) - d ) * ( 1 - v );

			}

		}

	}

}

// A part's refracted subset (null: every triangle), its whole index and its vertex count.
type Subset = [ Uint32Array | null, Uint32Array, number ];

// The subsets of meshes concatenated in order (as `mergeMeshes`, `mergeFloor`), in their one index
// space: the triangles a cut of the whole would keep, in its order; null when that is every one.
function joinSubsets( parts: Subset[] ): Uint32Array | null {

	let total = 0, kept = 0;
	for ( const [ subset, index ] of parts ) { total += index.length; kept += ( subset ?? index ).length; }
	if ( kept === total ) return null;
	const out = new Uint32Array( kept );
	let offset = 0, k = 0;
	for ( const [ subset, index, vertices ] of parts ) {

		for ( const v of subset ?? index ) out[ k ++ ] = v + offset;
		offset += vertices;

	}
	return out;

}

// Meshes concatenated in order, one index space (the stones: they carry no cliff detail).
function mergeMeshes( parts: MeshData[] ): MeshData {

	let nv = 0, ni = 0;
	for ( const p of parts ) { nv += p.positions.length / 3; ni += p.indices.length; }
	const out: MeshData = {
		positions: new Float32Array( nv * 3 ), normals: new Float32Array( nv * 3 ), ao: new Float32Array( nv ),
		tint: new Float32Array( nv ), curv: new Float32Array( nv ), indices: new Uint32Array( ni ),
	};
	let ov = 0, oi = 0;
	for ( const p of parts ) {

		out.positions.set( p.positions, ov * 3 );
		out.normals.set( p.normals, ov * 3 );
		out.ao.set( p.ao, ov );
		out.tint.set( p.tint, ov );
		out.curv.set( p.curv, ov );
		for ( let k = 0; k < p.indices.length; k ++ ) out.indices[ oi + k ] = p.indices[ k ] + ov;
		ov += p.positions.length / 3;
		oi += p.indices.length;

	}
	return out;

}

// A chunk's floor tile's vertices: its lattice points, then its cut points.
const tileVertices = ( c: ChunkData ) => TILE_SIDE * TILE_SIDE + c.floor.cut.length / 3;

// The sea floor as one mesh: the chunks' near tiles in order (their lattice points placed as
// SeabedTile's `buildFloorTile` places them, then their cut points; their triangles that take the
// sea floor's material), then the far floor (its contact shade 1).
function mergeFloor( tiles: readonly ChunkData[], far: FarFloor ): WorldData[ 'seabed' ] {

	const n = TILE_SIDE, nt = tiles.reduce( ( k, c ) => k + tileVertices( c ), 0 ), nv = nt + far.positions.length / 3;
	const positions = new Float32Array( nv * 3 ), normals = new Float32Array( nv * 3 );
	const ao = new Float32Array( nv ).fill( 1 ), bed = new Float32Array( nv * 2 );
	// (the far floor has no hard ground and no reef: its share 0, its kind the middle one, which is
	// never seen)
	const ground = new Float32Array( nv * GROUND_SIZE );
	for ( let v = nt; v < nv; v ++ ) ground[ v * GROUND_SIZE + 1 ] = 0.5;
	const near = tiles.reduce( ( k, c ) => k + c.floor.sea.length, 0 );
	const indices = new Uint32Array( near + far.indices.length );
	let k0 = 0, v0 = 0;
	for ( const c of tiles ) {

		const floor = c.floor, x0 = c.ci * SEABED_TILE, z0 = c.cj * SEABED_TILE;
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const v = v0 + j * n + i;
			positions[ v * 3 ] = x0 + i * STEP; positions[ v * 3 + 1 ] = floor.height[ j * n + i ]; positions[ v * 3 + 2 ] = z0 + j * STEP;

		}
		positions.set( floor.cut, ( v0 + n * n ) * 3 );
		normals.set( floor.normal, v0 * 3 );
		ao.set( floor.ao, v0 );
		bed.set( floor.bed, v0 * 2 );
		ground.set( floor.ground, v0 * GROUND_SIZE );
		for ( const v of floor.sea ) indices[ k0 ++ ] = v + v0;
		v0 += tileVertices( c );

	}
	positions.set( far.positions, nt * 3 );
	normals.set( far.normals, nt * 3 );
	bed.set( far.bed, nt * 2 );
	for ( let k = 0; k < far.indices.length; k ++ ) indices[ near + k ] = far.indices[ k ] + nt;
	return { positions, normals, ao, bed, ground, indices };

}
