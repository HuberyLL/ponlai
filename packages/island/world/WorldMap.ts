// The world's map for the loading screen: the island from above, one coarse tile per chunk.
//
// The world's map, which the loading screen draws while the world is generated (game/front/
// Loading.ts): the land's outline as soon as the land is made (`mapFrame`), then one tile per chunk
// as the chunk arrives (`mapTile`), so the island fills in chunk by chunk, nearest the camera's pivot
// first, and a cached world draws whole at once. Both are read from what the world's workers already
// return, on the main thread, and change nothing they make: the land's lattice (LandLattice.ts), and
// a chunk's height map, walk tile and turf anchors (Chunks.ts `ChunkData`). A tile costs a pass
// over those arrays, under a millisecond.
//
// A tile has MAP_CELLS x MAP_CELLS cells of 1 m over its 16 m chunk, row by row (z, then x) from
// the chunk's corner ( ci * 16, cj * 16 ), each with its kind and its height (m above the sea; the
// sea floor's depth below it is negative):
// - sea: the height map under the sea level, and the whole of a chunk of the open sea, which carries
//   no height map (Chunks.ts), at a height of -Infinity;
// - meadow: land where the turf grows (its anchors, WorldShapes.ts `grassAt`);
// - sand: other land people can walk on (the bare beach and dune), and the swash's land below it;
// - rock: the rest of the land (the cliff and the slopes too steep to walk).
// What colour each kind takes is the loading screen's.
import type { LandData } from './ChunkMerge.ts';
import type { ChunkData } from './Chunks.ts';
import { LandLattice } from './LandLattice.ts';
import { VEGETATION_STRIDE } from './types.ts';

/** A tile's cells along a side (1 m cells over the 16 m chunk). */
export const MAP_CELLS = 16;
/** What a cell of the map shows. */
export const MAP_KINDS = { sea: 0, sand: 1, meadow: 2, rock: 3 } as const;

/** One chunk's tile: MAP_CELLS x MAP_CELLS cells, row by row (z, then x) from its corner. */
export interface MapTile { ci: number; cj: number; kind: Uint8Array; height: Float32Array }

/** The map's frame, before its chunks: its extent ( i0, j0 ) and ( ni, nj ) chunks (the land's
 * chunks and MARGIN of sea round them; a tile outside falls off the map), the world's chunk count,
 * and the land's outline over it at the tiles' cells (1 on land), row by row. */
export interface MapFrame { i0: number; j0: number; ni: number; nj: number; chunks: number; land: Uint8Array }

// the chunk's side (m): Chunks.ts S
const CHUNK = 16;
const CELL = CHUNK / MAP_CELLS;
// the land under this height (m) that is neither turf nor walked on is the swash's: sand
const SWASH = 0.6;
// turf anchors (one per 0.235 m square: about 18 a square metre) that make a cell meadow
const TURF = 4;
// the chunks of sea the map shows round the land's: the shallows, past which the sea has faded
const MARGIN = 2;

/** The map's frame for a land: its chunks' extent and the land's outline. */
export function mapFrame( land: LandData ): MapFrame {

	let i0 = Infinity, j0 = Infinity, i1 = - Infinity, j1 = - Infinity;
	for ( let k = 0; k < land.chunks.length; k += 2 ) {

		i0 = Math.min( i0, land.chunks[ k ] ); i1 = Math.max( i1, land.chunks[ k ] );
		j0 = Math.min( j0, land.chunks[ k + 1 ] ); j1 = Math.max( j1, land.chunks[ k + 1 ] );

	}
	// the map frames the land's chunks and a margin of sea round them (MARGIN), within the chunks
	const lattice = LandLattice.fromBytes( land.land );
	const inside = ( i: number, j: number, x: number, y: number ) => lattice.inside( i * CHUNK + ( x + 0.5 ) * CELL, j * CHUNK + ( y + 0.5 ) * CELL );
	let li0 = Infinity, lj0 = Infinity, li1 = - Infinity, lj1 = - Infinity;
	for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

		let any = false;
		for ( let y = 0; y < MAP_CELLS && ! any; y ++ ) for ( let x = 0; x < MAP_CELLS && ! any; x ++ ) any = inside( i, j, x, y );
		if ( ! any ) continue;
		li0 = Math.min( li0, i ); li1 = Math.max( li1, i );
		lj0 = Math.min( lj0, j ); lj1 = Math.max( lj1, j );

	}
	if ( li0 <= li1 ) {

		i0 = Math.max( i0, li0 - MARGIN ); i1 = Math.min( i1, li1 + MARGIN );
		j0 = Math.max( j0, lj0 - MARGIN ); j1 = Math.min( j1, lj1 + MARGIN );

	}
	const ni = i1 - i0 + 1, nj = j1 - j0 + 1, w = ni * MAP_CELLS, h = nj * MAP_CELLS;
	const outline = new Uint8Array( w * h );
	for ( let y = 0; y < h; y ++ ) for ( let x = 0; x < w; x ++ ) outline[ y * w + x ] = inside( i0, j0, x, y ) ? 1 : 0;
	return { i0, j0, ni, nj, chunks: land.chunks.length / 2, land: outline };

}

/** A chunk's tile of the map. */
export function mapTile( chunk: ChunkData ): MapTile {

	const n = MAP_CELLS, kind = new Uint8Array( n * n ), height = new Float32Array( n * n );
	// a chunk of the open sea, with no height map (Chunks.ts): sea deeper than any the map tells apart
	if ( chunk.surface.length === 0 ) return { ci: chunk.ci, cj: chunk.cj, kind, height: height.fill( - Infinity ) };
	// the height map's cells per tile cell, and the walk tile's
	const sn = Math.round( Math.sqrt( chunk.surface.length ) ), sk = sn / n;
	const wn = Math.round( Math.sqrt( chunk.walk.length ) ), wk = wn / n;
	const turf = new Uint16Array( n * n );
	const x0 = chunk.ci * CHUNK, z0 = chunk.cj * CHUNK, a = chunk.anchors;
	for ( let k = 0; k < a.length; k += VEGETATION_STRIDE ) {

		const i = Math.floor( ( a[ k ] - x0 ) / CELL ), j = Math.floor( ( a[ k + 2 ] - z0 ) / CELL );
		if ( i >= 0 && j >= 0 && i < n && j < n ) turf[ j * n + i ] ++;

	}
	for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

		let sum = 0;
		for ( let y = 0; y < sk; y ++ ) for ( let x = 0; x < sk; x ++ ) sum += chunk.surface[ ( j * sk + y ) * sn + i * sk + x ];
		let walks = false;
		for ( let y = 0; y < wk && ! walks; y ++ ) for ( let x = 0; x < wk; x ++ ) if ( chunk.walk[ ( j * wk + y ) * wn + i * wk + x ] ) { walks = true; break; }
		const c = j * n + i, h = sum / ( sk * sk );
		height[ c ] = h;
		kind[ c ] = h < 0 ? MAP_KINDS.sea : turf[ c ] >= TURF ? MAP_KINDS.meadow : walks || h < SWASH ? MAP_KINDS.sand : MAP_KINDS.rock;

	}
	return { ci: chunk.ci, cj: chunk.cj, kind, height };

}
