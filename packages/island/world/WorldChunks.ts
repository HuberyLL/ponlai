// The app's world: the land and its chunks generated on a worker pool, cached and merged.
//
// The workers (chunkWorker.ts) read each chunk from the cache where it holds it (WorldCache.ts), and the
// chunks are merged into one WorldData (ChunkMerge.ts) that the app draws (World.ts).
//
// - The pool: hardwareConcurrency - 2 workers, leaving the main thread and the compositor a core
//   each, at most MOST_WORKERS: generation is nearly all of a new world's wait, and shortens with
//   every core up to about there.
// - Order of work: the land first (one job: the land, the chunks it has, the far floor), then every
//   chunk, nearest the camera's pivot first. A chunk job looks the chunk up in the cache; the first one
//   that misses asks for the land field (a few tenths of a second, once per land), which the main
//   thread hands to every worker, and the chunks that missed run again and are built. A land that
//   missed the cache (a new land: some chunk will miss too) asks for the field at once, before any
//   chunk's lookup has come back. A reload that finds the land and every chunk never builds the field.
//   (The worker that builds the field sends a copy for every other worker, which the main thread passes
//   on: a window sent with each job, 4 MB, would copy several times the field's bytes over a load, and
//   a clone on the main thread about 10 MB there.)
// - The merge runs once every chunk has arrived, in rows ( cj, then ci ), so the world is the same
//   whatever order the workers finish in, and the same as the node tools' serial path
//   (tools/island/world-node.mjs).
// - Cache keys: a format version, the generator's hash (tools/repo/vite-world-generator.mjs: every
//   source the worker imports), what the record is made from, and the browser. The land's: the seed,
//   the size, `plants` and the groves' look (`bamboo`), which only the land's job reads (its placement,
//   LandPlacement.ts), and for a saved island the hash of its record (IslandRecord.ts), which it is
//   built from instead: where that misses, the land's job takes the fresh land of the save's name if the
//   cache holds it and it holds the record's land and resources (as a new game and its first 继续 do),
//   so a saved island costs no second land while the generator is the same. A chunk's: its land's name
//   (IslandRecord.ts `landIdentity`), its options and the chunk; a chunk reads nothing else of the land,
//   so a saved island shares its chunks with the fresh one of its seed while the generator is the same.
//   `worldCache=off` (WorldStart.ts) builds every chunk and stores none.
// - Eviction: once every chunk has arrived, one worker gets a `keep` job with this load's keys (the
//   land's first; WorldCache.ts).

import { WORLD_GENERATOR_HASH } from 'virtual:world-generator';
import { mergeChunks, type LandData } from './ChunkMerge.ts';
import { landCentroid } from './WorldShapes.ts';
import { LandLattice } from './LandLattice.ts';
import type { ChunkData, ChunkOptions } from './Chunks.ts';
import { cacheBrowser } from './WorldCache.ts';
import { textHash } from './IslandRecord.ts';
import type { ChunkJob, ChunkReply, CacheResult } from './chunkWorker.ts';
import type { WorldData, WorldOptions } from './types.ts';
import { CANOPY_SHADE } from '../../render/index.ts';

// bumped whenever what a record holds changes without the generator's sources changing
const CACHE_FORMAT = 9;
// the chunk's side (m): Chunks.ts S
const CHUNK = 16;
// the most workers a load runs: past them each gains little and holds its own copy of the land's field
const MOST_WORKERS = 12;

export interface LoadedWorld {
	data: WorldData;
	// the land and its chunks before the merge, in rows ( cj, then ci ), as the land lists them
	land: LandData;
	tiles: ChunkData[];
	// the options the chunks were built with, which a chunk's probes baked again take
	// (BuiltProbes.ts)
	options: Required<ChunkOptions>;
	// how many workers the load ran, which a bake after it may run as well (BuiltProbes.ts)
	threads: number;
	// 'hit': the land and every chunk from the cache; 'partial': some of them; 'miss': none (all
	// generated and stored); 'error': generated, the cache is unavailable; 'off': without the cache
	cache: 'hit' | 'partial' | 'miss' | 'error' | 'off';
	// records read from the cache, of chunks + 1 (the land)
	hits: number;
	chunks: number;
	// from the request to the merged world
	ms: number;
}

export interface LoadOptions {
	cache?: boolean;
	// the point the camera turns round on this land (by default its centroid): the chunks nearest
	// it come first
	pivot?: ( land: LandLattice ) => { x: number; z: number };
	// called once the land is made (none done yet) and as chunks arrive; `cached` while the land
	// and every chunk so far came from the cache (the loading screen says 载入, not 生成)
	progress?: ( done: number, total: number, cached: boolean ) => void;
	// called with the land once it is made, and with each chunk as it arrives, before `progress`
	// (the loading screen's map: WorldMap.ts)
	land?: ( land: LandData ) => void;
	chunk?: ( chunk: ChunkData ) => void;
	// workers (default: hardwareConcurrency - 2, at least 1 and at most MOST_WORKERS)
	threads?: number;
}

/** A new chunk worker (chunkWorker.ts): the world's own, and the one that bakes the probes round
 * what people build again (BuiltProbes.ts). */
export function startChunkWorker(): Worker {

	return new Worker( new URL( './chunkWorker.ts', import.meta.url ), { type: 'module' } );

}

interface Slot { worker: Worker; job: ChunkJob[ 'kind' ] | null }
interface Pending { ci: number; cj: number; distance: number }

/** The world of `options`' land, from its chunks. */
export function loadWorld( options: WorldOptions = {}, { cache = true, pivot, progress, land: onLand, chunk: onChunk, threads: wanted }: LoadOptions = {} ): Promise<LoadedWorld> {

	// eslint-disable-next-line ponlai/scene-clock -- the load's timings, a readout
	const t0 = performance.now();
	const { worldSeed = 1, worldSize = 'medium', island = null, contactOcclusion = true, canopyShadow = CANOPY_SHADE, plants = true, bamboo = null } = options;
	const generator = cache ? WORLD_GENERATOR_HASH : null;
	const named = ( ...parts: unknown[] ) => generator === null ? null : JSON.stringify( [ CACHE_FORMAT, generator, ...parts, cacheBrowser() ] );
	const landKey = named( 'land', { worldSeed, worldSize, plants, bamboo, island: island && textHash( JSON.stringify( island ) ) } );
	// the fresh land of its name, which a saved island's job may take
	const freshKey = island ? named( 'land', { worldSeed, worldSize, plants, bamboo, island: null } ) : null;
	const key = ( ci: number, cj: number ) => named( 'chunk', { land: land!.identity, contactOcclusion, canopyShadow, plants }, ci, cj );
	const threads = wanted ?? Math.min( MOST_WORKERS, Math.max( 1, ( navigator.hardwareConcurrency || 4 ) - 2 ) );
	let land: LandData | null = null;

	return new Promise( ( resolve, reject ) => {

		const pool: Slot[] = [];
		let settled = false;
		let landCache: CacheResult = 'off', field = false, fieldAsked = false;
		// every chunk by its key; those not yet asked for, nearest first; those that missed the cache
		// before the field came
		const chunks = new Map<string, Pending>(), queue: Pending[] = [], needs: Pending[] = [];
		const done = new Map<string, ChunkData>();
		let hits = 0, built = 0, buildMs = 0;
		const cached = () => generator !== null && landCache === 'hit' && built === 0;
		const marks: Record<string, number> = {};
		// eslint-disable-next-line ponlai/scene-clock -- the load's timings, a readout
		const mark = ( name: string ) => { marks[ name ] = Math.round( performance.now() - t0 ); };

		const fail = ( error: unknown ) => {

			if ( settled ) return;
			settled = true;
			for ( const slot of pool ) slot.worker.terminate();
			reject( error );

		};
		const send = ( slot: Slot, job: ChunkJob, transfer: Transferable[] = [] ) => {

			if ( job.kind !== 'use' ) slot.job = job.kind;
			slot.worker.postMessage( job, { transfer } );

		};
		const pump = () => {

			for ( const slot of pool ) {

				if ( slot.job || ! land ) continue;
				// without the cache every chunk needs the field, and a land that missed it is new
				if ( ! fieldAsked && ( needs.length > 0 || ( landCache !== 'hit' && queue.length > 0 ) ) ) {

					fieldAsked = true;
					send( slot, { kind: 'field', land: land.land.slice(), grids: land.grids, copies: pool.length - 1 } );
					continue;

				}
				const next = field ? needs.shift() ?? queue.shift() : generator !== null ? queue.shift() : undefined;
				if ( ! next ) continue;
				send( slot, { kind: 'chunk', ci: next.ci, cj: next.cj, key: key( next.ci, next.cj ), contactOcclusion, canopyShadow, plants } );

			}

		};
		const finish = () => {

			mark( 'chunks' );
			// sent before `close`, which waits for it
			if ( generator !== null ) {

				const keys = [ landKey!, ...[ ...chunks.values() ].map( ( c ) => key( c.ci, c.cj )! ) ];
				pool[ 0 ].worker.postMessage( { kind: 'keep', keys } satisfies ChunkJob );

			}
			// the workers close once their writes have reached the cache
			for ( const slot of pool ) slot.worker.postMessage( { kind: 'close' } satisfies ChunkJob );
			settled = true;
			// in the land's order: rows ( cj, then ci )
			const ordered: ChunkData[] = [];
			for ( let k = 0; k < land!.chunks.length; k += 2 ) ordered.push( done.get( `${ land!.chunks[ k ] },${ land!.chunks[ k + 1 ] }` )! );
			const records = done.size + 1, read = hits + ( landCache === 'hit' ? 1 : 0 );
			const data = mergeChunks( land!, ordered );
			// eslint-disable-next-line ponlai/scene-clock -- the load's timings, a readout
			const ms = performance.now() - t0;
			data.timings = { ...marks, build: Math.round( buildMs ), built, hits: read, merge: data.timings.merge, total: Math.round( ms ) };
			resolve( {
				data, land: land!, tiles: ordered, options: { contactOcclusion, canopyShadow, plants }, threads,
				cache: generator === null ? 'off' : landCache === 'error' ? 'error' : read === records ? 'hit' : read === 0 ? 'miss' : 'partial',
				hits: read, chunks: ordered.length, ms,
			} );

		};
		const receive = ( slot: Slot, reply: ChunkReply ) => {

			if ( settled ) return;
			slot.job = null;
			switch ( reply.kind ) {

				case 'land': {

					land = reply.data;
					landCache = reply.cache;
					mark( 'land' );
					const lattice = LandLattice.fromBytes( land.land );
					const p = pivot?.( lattice ) ?? landCentroid( lattice );
					for ( let k = 0; k < land.chunks.length / 2; k ++ ) {

						const ci = land.chunks[ k * 2 ], cj = land.chunks[ k * 2 + 1 ], name = `${ ci },${ cj }`;
						const chunk = { ci, cj, distance: Math.hypot( ( ci + 0.5 ) * CHUNK - p.x, ( cj + 0.5 ) * CHUNK - p.z ) };
						chunks.set( name, chunk );
						queue.push( chunk );

					}
					queue.sort( ( a, b ) => a.distance - b.distance );
					onLand?.( land );
					progress?.( 0, chunks.size, cached() );
					break;

				}
				case 'field': {

					field = true;
					mark( 'field' );
					// every other worker cuts its chunks' windows from a copy
					const copies = [ ...reply.copies ];
					for ( const other of pool ) {

						if ( other === slot ) continue;
						const copy = copies.pop()!;
						send( other, { kind: 'use', land: land!.land, field: copy }, [ copy.data.buffer ] );

					}
					needs.sort( ( a, b ) => a.distance - b.distance );
					break;

				}
				case 'need':
					needs.push( chunks.get( `${ reply.ci },${ reply.cj }` )! );
					break;
				case 'chunk':
					done.set( `${ reply.data.ci },${ reply.data.cj }`, reply.data );
					if ( reply.cache === 'hit' ) hits ++;
					else { built ++; buildMs += reply.data.timings.total ?? 0; }
					onChunk?.( reply.data );
					progress?.( done.size, chunks.size, cached() );
					if ( done.size === chunks.size ) { finish(); return; }
					break;

			}
			pump();

		};

		for ( let i = 0; i < threads; i ++ ) {

			const slot: Slot = { worker: startChunkWorker(), job: null };
			// a throw here (the land's bytes, the caller's pivot or progress) would end in the event
			// loop and leave the load pending for ever: it rejects the load instead
			slot.worker.onmessage = ( e: MessageEvent<ChunkReply> ) => {

				try {

					receive( slot, e.data );

				} catch ( error ) {

					fail( error );

				}

			};
			// (an ErrorEvent names the throw; a plain Event, a worker that could not load: a page left
			// open over a rebuild of its bundle asks for a worker script that is gone)
			slot.worker.onerror = ( e ) => fail( new Error( e.message ? `A chunk worker failed: ${ e.message } (${ e.filename }:${ e.lineno })` : 'A chunk worker could not start' ) );
			slot.worker.onmessageerror = () => fail( new Error( 'A chunk worker\'s reply could not be read' ) );
			slot.worker.postMessage( { kind: 'init', generator } satisfies ChunkJob );
			pool.push( slot );

		}
		send( pool[ 0 ], { kind: 'land', seed: worldSeed, size: worldSize, island, key: landKey, fresh: freshKey, plants, bamboo } );

	} );

}
