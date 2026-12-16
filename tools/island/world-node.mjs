// Helpers for running the world generators in plain node (CPU only, with TypeScript stripping):
// the page's world built serially, hashes of generated buffers, the weld that tells whether
// meshes close up (tools/island/verify-world-chunks.mjs), and a saved island's record made unlike
// what today's generator makes (`unlikeRecord`: tools/island/verify-island-record.mjs,
// tools/game/verify-saved-island.mjs).
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { buildLand } from '../../packages/island/world/chunkWorker.ts';
import { mergeChunks } from '../../packages/island/world/ChunkMerge.ts';
import { buildChunk, landField, landWindow } from '../../packages/island/world/Chunks.ts';
import { LAND, LandLattice } from '../../packages/island/world/LandLattice.ts';
import { simplifierReady } from '../../packages/island/world/IslandSimplify.ts';
import { WALK_SIDE, recordWalk, writeBits } from '../../packages/island/world/IslandRecord.ts';
import { GROUND_CELL } from '../../packages/island/world/Resources.ts';

// the island's simplifier (wasm) is ready before any chunk is built, in every thread
await simplifierReady;

// The page's world (packages/island/world/WorldChunks.ts) without its workers and cache: the land, its field
// and every chunk built here one after another, then merged as the page merges them. The result
// is the page's WorldData bit for bit (each chunk is a function of its window, the merge of the
// chunks' order), with the stages' times summed over the chunks. `plants: false` builds it as
// `plants=off` does (BambooGroves.ts `setPlants`): the land's placement (LandPlacement.ts) and every
// chunk without the plants.
export function generateWorld( { worldSeed = 1, worldSize = 'medium', island = null, contactOcclusion = true, plants = true } = {} ) {

	const t0 = performance.now();
	const land = buildLand( worldSeed, worldSize, { plants }, island );
	const lattice = LandLattice.fromBytes( land.land );
	const field = landField( lattice, land.grids );
	const chunks = [], timings = {};
	for ( let k = 0; k < land.chunks.length; k += 2 ) {

		const ci = land.chunks[ k ], cj = land.chunks[ k + 1 ];
		const chunk = buildChunk( landWindow( field, ci, cj ), ci, cj, { contactOcclusion, plants } );
		for ( const [ stage, ms ] of Object.entries( chunk.timings ) ) timings[ stage ] = ( timings[ stage ] ?? 0 ) + ms;
		chunks.push( chunk );

	}
	const world = mergeChunks( land, chunks );
	world.timings = { ...timings, merge: world.timings.merge, total: Math.round( performance.now() - t0 ) };
	return world;

}

// SHA-256 over a generated object: typed arrays by their raw bytes, everything else by value, keys in
// sorted order so the hash does not depend on construction order; `timings` are left out.
export function hashBuffers( obj ) {

	const hash = createHash( 'sha256' );
	const visit = ( value ) => {

		if ( ArrayBuffer.isView( value ) ) {

			hash.update( `${ value.constructor.name }:${ value.length }:` );
			hash.update( new Uint8Array( value.buffer, value.byteOffset, value.byteLength ) );

		} else if ( Array.isArray( value ) ) {

			hash.update( `[${ value.length }:` );
			for ( const item of value ) visit( item );
			hash.update( ']' );

		} else if ( value !== null && typeof value === 'object' ) {

			hash.update( '{' );
			for ( const key of Object.keys( value ).sort() ) {

				if ( key === 'timings' ) continue;
				hash.update( `${ JSON.stringify( key ) }:` );
				visit( value[ key ] );

			}
			hash.update( '}' );

		} else {

			hash.update( `${ typeof value }:${ String( value ) };` );

		}

	};
	visit( obj );
	return hash.digest( 'hex' );

}

// The key of a vertex position by the exact bits of its three floats: meshes that meet are welded
// where their vertices are bit-identical, as chunks of one surface must be.
export function positionKey( positions, v ) {

	const bits = new Uint32Array( positions.buffer, positions.byteOffset, positions.length );
	return `${ bits[ v * 3 ] },${ bits[ v * 3 + 1 ] },${ bits[ v * 3 + 2 ] }`;

}

// Welds meshes ({ positions, indices }) by `positionKey` and counts how many triangles use each
// undirected edge: `boundary` edges have one (a crack or a hole), `nonManifold` three or more,
// `flipped` two that run it the same way (an inconsistent winding); `degenerate` triangles repeat a
// welded vertex and are skipped. `open( p, q )`, given a boundary edge's two positions ([ x, y, z ]),
// says whether the edge is open by design; those are counted as `open`, not `boundary`.
export function meshClosure( meshes, { open = () => false } = {} ) {

	const ids = new Map(), at = [];
	const edges = new Map();
	let triangles = 0, degenerate = 0;
	for ( const m of meshes ) {

		const id = new Uint32Array( m.positions.length / 3 );
		for ( let v = 0; v < id.length; v ++ ) {

			const key = positionKey( m.positions, v );
			let w = ids.get( key );
			if ( w === undefined ) {

				w = ids.size;
				ids.set( key, w );
				at.push( m.positions[ v * 3 ], m.positions[ v * 3 + 1 ], m.positions[ v * 3 + 2 ] );

			}
			id[ v ] = w;

		}
		for ( let t = 0; t < m.indices.length; t += 3 ) {

			const a = id[ m.indices[ t ] ], b = id[ m.indices[ t + 1 ] ], c = id[ m.indices[ t + 2 ] ];
			triangles ++;
			if ( a === b || b === c || c === a ) { degenerate ++; continue; }
			for ( const [ p, q ] of [ [ a, b ], [ b, c ], [ c, a ] ] ) {

				// forward and reverse uses, packed in one number per edge
				const key = p < q ? p * 0x4000000 + q : q * 0x4000000 + p;
				edges.set( key, ( edges.get( key ) ?? 0 ) + ( p < q ? 1 : 0x10000 ) );

			}

		}

	}
	let boundary = 0, openEdges = 0, nonManifold = 0, flipped = 0, firstBoundary = null;
	for ( const [ key, uses ] of edges ) {

		const forward = uses & 0xffff, reverse = uses >>> 16, n = forward + reverse;
		if ( n === 1 ) {

			const p = Math.floor( key / 0x4000000 ), q = key % 0x4000000;
			if ( open( at.slice( p * 3, p * 3 + 3 ), at.slice( q * 3, q * 3 + 3 ) ) ) openEdges ++;
			else if ( boundary ++ === 0 ) firstBoundary = at.slice( p * 3, p * 3 + 3 );

		} else if ( n > 2 ) nonManifold ++;
		else if ( forward !== 1 ) flipped ++;

	}
	return { welded: ids.size, triangles, degenerate, boundary, firstBoundary, open: openEdges, nonManifold, flipped };

}

// A record of the same land as `record` that today's generator would not make: an older
// generator's, as a save keeps it. The first `pines` pines and their resources stand 0.6 m east,
// the start is the walkable cell nearest 10 m east of it, and the walkable cells of a 2.5 m square
// nearest 10 m west of it are cleared. What reads the record must build and play these, not what
// the generator makes of the land. Returns the record and what was changed.
export function unlikeRecord( record, { pines = 4 } = {} ) {

	const other = structuredClone( record ), walk = recordWalk( other );
	const cell = ( k ) => ( { x: - LAND.half + ( k % WALK_SIDE + 0.5 ) * GROUND_CELL, z: - LAND.half + ( Math.floor( k / WALK_SIDE ) + 0.5 ) * GROUND_CELL } );
	const nearest = ( x, z ) => {

		let best = - 1, d = Infinity;
		for ( let k = 0; k < walk.length; k ++ ) {

			if ( ! walk[ k ] ) continue;
			const c = cell( k ), e = Math.hypot( c.x - x, c.z - z );
			if ( e < d ) { d = e; best = k; }

		}
		return best;

	};
	const moved = other.pines.slice( 0, pines ).map( ( site ) => {

		const resource = other.resources.find( ( r ) => r.kind === 'pine' && r.x === site.x && r.z === site.z );
		site.x += 0.6;
		if ( resource ) {

			resource.x += 0.6;
			for ( const b of resource.blocks ?? [] ) b.x += 0.6;

		}
		return resource?.id ?? null;

	} );
	const { x, z } = other.start;
	const start = cell( nearest( x + 10, z ) ), hole = cell( nearest( x - 10, z ) );
	let cleared = 0;
	for ( let k = 0; k < walk.length; k ++ ) {

		const c = cell( k );
		if ( walk[ k ] && Math.abs( c.x - hole.x ) < 1.25 && Math.abs( c.z - hole.z ) < 1.25 ) { walk[ k ] = 0; cleared ++; }

	}
	other.start = start;
	other.walk = writeBits( WALK_SIDE, ( i, j ) => walk[ j * WALK_SIDE + i ] === 1 );
	return { record: other, moved, start, cleared };

}
