// The world's worker: each job builds one chunk from the land's window round it, or the land.
//
// The world's worker: WorldChunks.ts runs a pool of these, and each job
// is one chunk, built from the land field's window round it (Chunks.ts `buildChunk`), or the land
// itself. Any worker can run any job; a job's result depends only on what it names (the chunk, the
// options) and the land the main thread gave this worker, never on the jobs before it.
//
// - `land`: the island of a seed and a size (Playability.ts `generateIsland`), or the one a save's
//   record holds (IslandRecord.ts; WorldLand.ts `recordedLand`), the world's grids
//   (the terrain's rasters, the far floor's grid) and what stands on the land by the page's plant
//   options (LandPlacement.ts: the culms, the island's plants and the stone outcrops, and the
//   outcrops' meshes: things/outcrop/Mesh.ts), with what the main thread needs
//   before any chunk arrives (ChunkMerge.ts `LandData`: the chunks, the far floor, the floor's
//   fields over the fields' bounds, the walking loop). Cached under its own key, which holds those
//   options.
// - `field`: the land field (Chunks.ts `landField`, with the world's grids: a few tenths of a
//   second), once, and only when the land or a chunk was not in the cache.
//   The worker keeps it, and its reply carries a copy for every other worker, which the main thread hands
//   on (`use`); each cuts the chunks' windows from its own.
// - `chunk`: the chunk from the cache when it holds it, else built (when the worker has the field,
//   once the island's simplifier is ready: IslandSimplify.ts) and stored; without the field the worker answers `need` and the main thread sends the job again once
//   it has the field. The cache (WorldCache.ts) is read and written here, off the main thread.
// - `probes`: a chunk's ambient probes alone, baked again with what people built round it and the
//   light of its lamps (Chunks.ts `bakeChunkProbes`; BuiltProbes.ts sends them after the load), never
//   cached; without the field the worker answers `need`.
// - `keep`: after a load, the keys of every record of its land (the land's first): the cache keeps
//   them and the land loaded before, and deletes the rest (WorldCache.ts `keep`).
// - `close`: closes the worker once every write has reached the cache.
//
// `buildLand` is a plain function, so the node tools build the same land (tools/island/world-node.mjs).
//
// A reply transfers every buffer under it (`post`), which detaches them here: a reply never holds a
// view of a module-level or cached array (a table, a lattice kept for the next job, the field), only
// what the job built or read from the cache for it.

import { bakeChunkProbes, buildChunk, landField, landWindow, type ChunkData, type ChunkOptions, type LandField } from './Chunks.ts';
import type { BuiltLamp, BuiltPiece } from './BuiltSolids.ts';
import { simplifierReady } from './IslandSimplify.ts';
import { LAND_N, LandLattice } from './LandLattice.ts';
import { buildFarFloor, floorCells } from './SeabedTile.ts';
import { farHeight, openSeaBeds } from './Bathymetry.ts';
import { meshOutcrops } from '../things/outcrop/Mesh.ts';
import { recordedLand, worldLand } from './WorldLand.ts';
import { landIdentity, recordedPlacement, writeBits, type IslandRecord } from './IslandRecord.ts';
import type { PlantOptions } from './LandPlacement.ts';
import { copyTerrain } from './Terrain.ts';
import type { WorldSize } from './IslandShape.ts';
import type { WorldGrids } from './WorldShapes.ts';
import { fieldBounds, BED_CELL, FLOOR_CELL, type LandData } from './ChunkMerge.ts';
import { openChunkStore, type ChunkStore } from './WorldCache.ts';
import { walkLoop } from './WalkLoop.ts';

/** The island of `seed` and `size`, or the one a save's `record` holds, the world's grids and what
 * stands on it with the plant `options` (WorldLand.ts), and what the main thread needs of them
 * before the chunks. */
export function buildLand( seed: number, size: WorldSize, options: PlantOptions = {}, record: IslandRecord | null = null ): LandData {

	const { land, grids, candidate, area, tail, placed, footprint } = record ? recordedLand( record, options ) : worldLand( seed, size, options );
	const identity = landIdentity( { land: record ? record.land : writeBits( LAND_N, ( i, j ) => land.has( i, j ) ), area, tail, draw: grids.terrain.draw } );
	const open = farHeight( grids.far );
	const near = floorCells( land, grids.far );
	const chunks = new Int32Array( near.flat() );
	const bounds = fieldBounds( chunks );
	const w = bounds.x1 - bounds.x0, h = bounds.z1 - bounds.z0;
	const fx = w / FLOOR_CELL, fz = h / FLOOR_CELL, bx = w / BED_CELL, bz = h / BED_CELL;
	const floor = new Float32Array( fx * fz ), beds = new Float32Array( bx * bz * 2 );
	for ( let j = 0; j < fz; j ++ ) for ( let i = 0; i < fx; i ++ ) {

		floor[ j * fx + i ] = open( bounds.x0 + ( i + 0.5 ) * FLOOR_CELL, bounds.z0 + ( j + 0.5 ) * FLOOR_CELL );

	}
	for ( let j = 0; j < bz; j ++ ) for ( let i = 0; i < bx; i ++ ) {

		const x = bounds.x0 + ( i + 0.5 ) * BED_CELL, z = bounds.z0 + ( j + 0.5 ) * BED_CELL;
		const [ grass, pale ] = openSeaBeds( x, z, open( x, z ) );
		beds[ ( j * bx + i ) * 2 ] = grass; beds[ ( j * bx + i ) * 2 + 1 ] = pale;

	}
	return {
		seed, size, candidate, area, tail, identity, land: land.toBytes(), grids, chunks, far: buildFarFloor( near, grids.far ),
		bounds, floor, beds, walk: new Float64Array( walkLoop( land ).flat() ), placed,
		// (a land without its plants has no outcrops and no footprint)
		outcrops: meshOutcrops( placed.outcrops, footprint! ),
	};

}

// ------------------------------------------------------------------ messages

export type ChunkJob =
	| { kind: 'init'; generator: string | null }
	| { kind: 'land'; seed: number; size: WorldSize; island: IslandRecord | null; key: string | null; fresh: string | null; plants: boolean; bamboo: string | null }
	| { kind: 'field'; land: Uint8Array; grids: WorldGrids; copies: number }
	| { kind: 'use'; land: Uint8Array; field: LandField }
	| { kind: 'chunk'; ci: number; cj: number; key: string | null; contactOcclusion: boolean; canopyShadow: boolean; plants: boolean }
	| { kind: 'probes'; ci: number; cj: number; options: ChunkOptions; built: BuiltPiece[]; lamps: BuiltLamp[] }
	| { kind: 'keep'; keys: string[] }
	| { kind: 'close' };

// 'hit': read from the cache; 'miss': built and stored; 'error': built, the cache is unavailable;
// 'off': built without the cache
export type CacheResult = 'hit' | 'miss' | 'error' | 'off';

export type ChunkReply =
	| { kind: 'land'; data: LandData; cache: CacheResult }
	| { kind: 'field'; copies: LandField[] }
	| { kind: 'chunk'; data: ChunkData; cache: CacheResult; ms: number }
	| { kind: 'probes'; ci: number; cj: number; ambient: Float32Array; lamps: Float32Array }
	| { kind: 'need'; ci: number; cj: number };

let store: Promise<ChunkStore | null> | null = null;
let land: LandLattice | null = null, field: LandField | null = null;
const writes = new Set<Promise<void>>();

// Every buffer under a value, once each, to transfer it.
function buffersOf( value: unknown, out = new Set<ArrayBufferLike>() ): ArrayBuffer[] {

	if ( ArrayBuffer.isView( value ) ) out.add( value.buffer );
	else if ( value && typeof value === 'object' ) for ( const v of Object.values( value ) ) buffersOf( v, out );
	return [ ...out ] as ArrayBuffer[];

}

function post( reply: ChunkReply ): void {

	self.postMessage( reply, { transfer: buffersOf( reply ) } );

}

// Holds a write to the cache until it lands, so `close` waits for it.
function track( write: Promise<void> ): void {

	writes.add( write );
	void write.then( () => writes.delete( write ) );

}

/** Whether the fresh land of a name (`buildLand` from the seed) is the land a saved island's
 * `record` builds: the same land and terrain (`identity`) and the same resources, so the placement
 * made on the record would be this one (WorldLand.ts `recordedLand`;
 * tools/island/verify-island-record.mjs checks the two builds equal where this holds). */
export function freshMatches( fresh: LandData, record: IslandRecord ): boolean {

	const { culms, pines, palms, shrubs, outcrops, resources } = record;
	return fresh.identity === landIdentity( record ) && JSON.stringify( recordedPlacement( fresh.placed ) ) === JSON.stringify( { culms, pines, palms, shrubs, outcrops, resources } );

}

// A saved island's land from the fresh land of its name in the cache (`fresh`), where that is the
// record's (`freshMatches`); stored under the record's key too.
async function freshOf( cache: ChunkStore, job: Extract<ChunkJob, { kind: 'land' }> ): Promise<LandData | undefined> {

	const record = job.island;
	if ( ! record || job.fresh === null ) return undefined;
	const fresh = await cache.read<LandData>( job.fresh );
	if ( ! fresh || ! freshMatches( fresh, record ) ) return undefined;
	track( cache.write( job.key!, fresh ) );
	return fresh;

}

async function run( job: ChunkJob ): Promise<void> {

	switch ( job.kind ) {

		case 'init':
			store = job.generator !== null ? openChunkStore( job.generator ) : null;
			break;

		case 'land': {

			const cache = job.key !== null ? await store : null;
			const hit = cache ? await cache.read<LandData>( job.key! ) ?? await freshOf( cache, job ) : undefined;
			if ( hit ) { post( { kind: 'land', data: hit, cache: 'hit' } ); break; }
			const data = buildLand( job.seed, job.size, { plants: job.plants, bamboo: job.bamboo }, job.island );
			if ( cache ) track( cache.write( job.key!, data ) );
			post( { kind: 'land', data, cache: cache ? 'miss' : job.key !== null ? 'error' : 'off' } );
			break;

		}

		case 'field': {

			// kept here, and copied for the other workers
			land = LandLattice.fromBytes( job.land );
			field = landField( land, job.grids );
			// (each copy with its own grids: a reply transfers every buffer under it)
			const g = field.grids;
			const copies = Array.from( { length: job.copies }, () => ( {
				...field!, data: field!.data.slice(), grids: { terrain: copyTerrain( g.terrain ), far: { data: g.far.data.slice() } },
			} ) );
			post( { kind: 'field', copies } );
			break;

		}

		case 'use':
			land = LandLattice.fromBytes( job.land );
			field = job.field;
			break;

		case 'chunk': {

			// eslint-disable-next-line ponlai/scene-clock -- a chunk's build time, a readout
			const t = performance.now();
			const cache = job.key !== null ? await store : null;
			const hit = cache ? await cache.read<ChunkData>( job.key! ) : undefined;
			if ( hit ) {

				// eslint-disable-next-line ponlai/scene-clock -- a chunk's build time, a readout
				post( { kind: 'chunk', data: hit, cache: 'hit', ms: performance.now() - t } );
				break;

			}
			if ( ! land || ! field ) { post( { kind: 'need', ci: job.ci, cj: job.cj } ); break; }
			await simplifierReady;
			const data = buildChunk( landWindow( field, job.ci, job.cj ), job.ci, job.cj, { contactOcclusion: job.contactOcclusion, canopyShadow: job.canopyShadow, plants: job.plants } );
			if ( cache ) track( cache.write( job.key!, data ) );
			// eslint-disable-next-line ponlai/scene-clock -- a chunk's build time, a readout
			post( { kind: 'chunk', data, cache: cache ? 'miss' : job.key !== null ? 'error' : 'off', ms: performance.now() - t } );
			break;

		}

		case 'probes': {

			if ( ! land || ! field ) { post( { kind: 'need', ci: job.ci, cj: job.cj } ); break; }
			const { ambient, lamps } = bakeChunkProbes( landWindow( field, job.ci, job.cj ), job.ci, job.cj, job.options, job.built, job.lamps );
			post( { kind: 'probes', ci: job.ci, cj: job.cj, ambient, lamps } );
			break;

		}

		case 'keep': {

			const cache = await store;
			if ( cache ) track( cache.keep( job.keys ) );
			break;

		}

		case 'close':
			await Promise.all( writes );
			( await store )?.close();
			self.close();
			break;

	}

}

// Only in a worker: the node tools import this module for `buildLand`.
if ( 'WorkerGlobalScope' in globalThis ) {

	// one job at a time, in the order they came (a cache read awaits)
	let queue = Promise.resolve();
	self.onmessage = ( e: MessageEvent<ChunkJob> ) => {

		queue = queue.then( () => run( e.data ) ).catch( ( error: unknown ) => {

			// an uncaught error reaches the main thread's worker.onerror; a rejected promise would not
			setTimeout( () => { throw error; } );

		} );

	};

}
