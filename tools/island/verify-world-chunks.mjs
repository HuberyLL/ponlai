// Checks the world generator's chunks: determinism, seams and locality, over a land of each size.
//
// It answers "is every chunk a function of its window alone, the same however and wherever it is
// built, with seams that meet bit for bit" (packages/island/world/Chunks.ts, whose header has the
// rules). Run it before captures after any change to the world's generator. The world is generated
// per chunk: S = 16 m squares on the world grid, each from its window (the chunk grown by R = 32 m)
// of the land field alone.
//
// Usage:
//   node tools/island/verify-world-chunks.mjs [--lands 1:small,1:medium,1:large] [--threads n] [--long] [--force]
//
// Options:
//   --lands a,b     the lands built, each a seed and a size (1:small,1:medium,1:large; WorldLand.ts
//                   `worldLand`)
//   --threads n     the main pool's worker threads (min( 8, cores - 4 ), at least 1)
//   --long          D2 on all chunks of both seeds, and the `columns` check
//   --force         runs even when these inputs passed before
//
// For every land it builds every chunk of the land on a pool of worker threads (`buildChunk`, each
// job handed its window as the page's workers are) and runs the checks on the hashes and on what
// the chunks hold. Each check prints `ok` / `FAIL` lines; the definitions are beside `main`:
//   D1  build order: the chunks built one after another in reverse key order in a fresh process
//       hash as the pool's
//   D2  thread counts: pools of 1 and 4 workers hash as the main pool (each land's 15 costliest
//       chunks; --long all)
//   S1  the welded island, stones and sea floor leave no edge open in sight
//   S2  island seams: shared vertices bit for bit, and a 2 x 2 block meshed whole equals its chunks
//   S3  floor seams, the open sea's floor under the sea, open sides on the open sea's lattice
//   S4  the rim's lip's border crossings meet
//   S5  a 2 x 2 block's share-out (rim ground, shore, walk texels, anchors) equals its four chunks
//   S6  every stone owned once, and the contact shade's copies are their owners' stones
//   S7  no island vertex or anchor near a chunk that carries no rim ground tile
//   I1  no buried wall inland
//   W1  the chunks' walk tiles are the ground the game's grid finds in node (game/sim/grid.ts:
//       `topFromTiles` on the page, WorldShapes.ts `walkableAt` over the whole land), cell for cell
//   columns  (--long) the inland column range meshes byte-identical to whole columns
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files (the script's whole import graph, a comment
// included) prints `skipped, these inputs passed at <commit> on <time>` and exits 0. Failures and
// interrupted runs record nothing. The records live in the main checkout's artifacts/verify-cache/,
// shared by every worktree; delete the folder to forget them.
//
// Output: stdout, the checks' lines.
//
// GPU lock and browser: neither (docs/reference/gpu-lock.md); plain node, CPU only.
//
// Cost: the default builds every chunk of the three lands twice (the pool and D1's fresh process; a
// coastal chunk takes up to four times an inland one's CPU), which dominates the run; --long adds
// D2 on every chunk and the columns check; a recorded pass only hashes the sources.
//
// Exit codes: 0 every check passed, or the run was skipped; 1 a check failed.
import '../kit/help.mjs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { LandLattice } from '../../packages/island/world/LandLattice.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { Grid, topFromTiles } from '../../packages/game/sim/grid.ts';
import {
	buildChunk, chunkBlock, chunkBox, chunkIsland, chunkKeys, contactStones, landField, landWindow,
	parseChunkKey, windowFootprint, R, S,
} from '../../packages/island/world/Chunks.ts';
import { ISLAND_BOTTOM, landHeight, makeIslandSDF } from '../../packages/island/world/WorldShapes.ts';
import { LIP_INFO, LIP_POINTS } from '../../packages/island/world/RimGround.ts';
import { GROUND_SIZE, TILE_SIDE } from '../../packages/island/world/SeabedTile.ts';
import { farHeight, floorAt, openSeaBeds, FLOOR_STEP, OPEN_TOP } from '../../packages/island/world/Bathymetry.ts';
import { SHALLOWS } from '../../packages/island/world/Heights.ts';
import { VEGETATION_STRIDE } from '../../packages/island/world/types.ts';
import { hashBuffers, meshClosure, positionKey } from './world-node.mjs';
import { verifyCache } from './verify-cache.mjs';
import { simplifierReady } from '../../packages/island/world/IslandSimplify.ts';

// the island's simplifier (wasm) is ready before any chunk is built, in every thread
await simplifierReady;

// the island mesh's lattice (Chunks.ts)
const VOXEL = 0.125, Y0 = ISLAND_BOTTOM + 0.5;

// ------------------------------------------------------------------ the worker

// A job: one chunk from its window and the land; the reply carries its hash and timings and, when
// asked (`keep`), what the seam checks compare (its meshes, floor tile, lip, rasters, items, the
// stones it places round it, the inland columns). A `block` job makes a 2 x 2 block's share-out
// instead (S5), an `islandBlock` job its island mesh (S2).
if ( ! isMainThread ) {

	let land = null, seed = - 1;
	parentPort.on( 'message', ( job ) => {

		if ( job.block ) {

			const t = performance.now(), members = chunkBlock( job.window, job.ci, job.cj, 2 );
			parentPort.postMessage( { id: job.id, members, ms: performance.now() - t } );
			return;

		}
		if ( job.islandBlock ) {

			const t = performance.now(), island = chunkIsland( job.window, job.ci, job.cj, 2 );
			parentPort.postMessage( { id: job.id, island, ms: performance.now() - t } );
			return;

		}
		if ( job.seed !== seed ) { land = LandLattice.fromBytes( job.land ); seed = job.seed; }
		const c = buildChunk( job.window, job.ci, job.cj );
		const reply = { id: job.id, hash: c.hash, timings: c.timings };
		const transfer = [];
		if ( job.keep ) {

			reply.island = c.island;
			reply.stones = c.stones.mesh;
			for ( const m of [ c.island, c.stones.mesh ] ) if ( m ) for ( const a of Object.values( m ) ) if ( ! transfer.includes( a.buffer ) ) transfer.push( a.buffer );
			Object.assign( reply, {
				floor: c.floor, lip: c.lip, rimGround: c.rimGround, shore: c.shore, walk: c.walk,
				anchors: c.anchors, rocks: c.stones.rocks,
				contact: contactStones( job.window, job.ci, job.cj ),
				inland: inlandColumns( job.window, job.ci, job.cj, c.island ),
			} );

		}
		parentPort.postMessage( reply, transfer );

	} );

}

// I1's sampling, in the job: the chunk's inland columns (land distance below INLAND, the island
// mesh's column range) on a COLUMN grid, the window's island SDF solid at every LAYER from the
// lattice's bottom to 0.35 m below the meadow's top and clear 0.6 m above it; and no island vertex
// inland (a voxel farther in) below that floor. Returns the counts and the first few failures.
const INLAND = - 3.5, COLUMN = 0.5, LAYER = 0.25;
function inlandColumns( window, ci, cj, island ) {

	const fp = windowFootprint( window ), box = chunkBox( ci, cj );
	const sdf = makeIslandSDF( fp, { x0: box.x0 - R, z0: box.z0 - R, x1: box.x1 + R, z1: box.z1 + R } );
	let columns = 0, samples = 0, vertices = 0;
	const bad = [];
	for ( let z = box.z0 + COLUMN / 2; z < box.z1; z += COLUMN ) for ( let x = box.x0 + COLUMN / 2; x < box.x1; x += COLUMN ) {

		if ( fp.dist( x, z ) >= INLAND ) continue;
		columns ++;
		const top = landHeight( fp, x, z );
		for ( let y = Y0; y <= top - 0.35; y += LAYER ) {

			samples ++;
			if ( sdf( x, y, z ) >= 0 ) { bad.push( `open at ( ${ x }, ${ y.toFixed( 2 ) }, ${ z } )` ); break; }

		}
		if ( sdf( x, top + 0.6, z ) <= 0 ) bad.push( `solid above the top at ( ${ x }, ${ z } )` );

	}
	if ( island ) for ( let v = 0; v < island.positions.length; v += 3 ) {

		const x = island.positions[ v ], y = island.positions[ v + 1 ], z = island.positions[ v + 2 ];
		// (the ground runs on lowered under the cliff's wall, inside its rock: GroundMesh.ts)
		if ( fp.dist( x, z ) >= INLAND - VOXEL || sdf.rock( x, y, z ) < 0 ) continue;
		vertices ++;
		if ( y < landHeight( fp, x, z ) - 0.35 ) bad.push( `a vertex below the top at ( ${ x.toFixed( 2 ) }, ${ y.toFixed( 2 ) }, ${ z.toFixed( 2 ) } )` );

	}
	return { columns, samples, vertices, failures: bad.length, bad: bad.slice( 0, 3 ) };

}

const argument = ( name, fallback ) => {

	const i = process.argv.indexOf( name );
	return i < 0 ? fallback : process.argv[ i + 1 ];

};

// ------------------------------------------------------------------ D1's fresh process

// a land's label ( seed:size ) and its land and grids
function labelledLand( label ) {

	const [ seed, size ] = label.split( ':' );
	return worldLand( Number( seed ), size );

}

// `--scratch land`: builds every chunk of the land ( seed:size ), one after another in reverse key
// order, and prints one JSON line: { seed: land, hashes: { key: hash } }.
if ( isMainThread && process.argv.includes( '--scratch' ) ) {

	const seed = process.argv[ process.argv.indexOf( '--scratch' ) + 1 ];
	const { land, grids } = labelledLand( seed ), field = landField( land, grids ), hashes = {};
	for ( const key of chunkKeys( land, grids ).reverse() ) {

		const [ ci, cj ] = parseChunkKey( key );
		hashes[ key ] = buildChunk( landWindow( field, ci, cj ), ci, cj ).hash;

	}
	process.stdout.write( JSON.stringify( { seed, hashes } ) + '\n' );
	process.exit( 0 );

}

// ------------------------------------------------------------------ the run

// The checks, in full. A check prints `ok` / `FAIL` lines and returns whether it passed; any failure
// sets the exit code.
//
//   D1  build order: every chunk built in a fresh process, one after another in reverse key order,
//       hashes as the same chunk built on the main pool.
//   D2  thread counts: the chunks built on pools of 1 and of 4 workers hash as on the main pool
//       (the default each land's 15 costliest chunks by the main pool's time, the coastal
//       ones, --long all).
//   S1  the welded union of the chunks' island and stone meshes and the tiles' sea floor triangles
//       leaves no edge open in sight, and has at most 1.3 non-manifold edges per 1000 triangles
//       (the ambiguous cells of surface nets; the page's single island mesh had 0.65 - 0.88 per
//       1000 on seeds 1 - 2: x 1.5). The ground's two materials share their lattice points, so
//       they weld; the cliff's rock is set into the ground (GroundMesh.ts), so its open edges lie
//       at most UNDER_GROUND (0.03 m) over the drawn ground, and the ground's open edges round the
//       triangles it leaves out lie inside the rock. Also open by design: the rock's foot at the
//       lattice's bottom row (y < -5.1 + one voxel; SurfaceNets.ts) and the near tiles' sides with
//       no chunk beyond, where the far floor meets them (S3).
//   S2  island seams. Every island vertex two chunks share (the same position bits) carries the
//       same bits in every attribute in both, contact shade included; and the 2 x 2 block of chunks
//       holding the most triangles, meshed in one call from its own window on the same lattice
//       (`chunkIsland`), has exactly the vertices (all attributes) and triangles of its four chunks.
//   S3  floor seams: the lattice points two (or four) neighbouring floor tiles both compute (their
//       common border rows, corners) are bit-identical in height, normal, ao and bed. Every floor
//       point past the land's material (more than Heights.ts SHALLOWS[ 1 ] off the land) lies at
//       or below Bathymetry.ts OPEN_TOP, under the sea; every tile side with no
//       chunk beyond it, where the far floor meets the tile, is the open sea's lattice bit for bit
//       (the far grid's height, the far floor's normals, openSeaBeds, ao 1).
//   S4  lip seams: every piece of the rim's lip that ends on a chunk border meets exactly one
//       piece that starts there in a neighbouring chunk, with the same crossing sample (root
//       points, coast data) to 1e-5 (the count of bit-identical ones is printed); no piece
//       ends inside its chunk.
//   S5  shared-out content: the 2 x 2 block with the most coast (lip samples), made in one
//       pass from its own window (`chunkBlock`) and shared out by chunk, equals its four chunks bit
//       for bit in the rim ground, shore and walk texels and the anchors.
//   S6  stones: every stone is owned once, by the chunk its centre lies in; and every stone a chunk
//       places round itself for the contact shade (`contactStones`) whose centre lies in another
//       chunk is that chunk's own stone, bit for bit, so two chunks shade with the same stone.
//   S7  rim tiles: a chunk without island carries no rim ground tile (Chunks.ts; ChunkMerge.ts
//       fills its square with the open sea's constant), no lip and no anchors, and no island
//       vertex or anchor of any chunk lies within 0.5 m of its square: the merged field's readers
//       (the cliff material's linear lookups on the island, the meadow's tufts at the anchors)
//       never reach those texels. Prints the nearest such point.
//   I1  no buried wall inland: where the land distance is below -3.5 m (inland, the island mesh's
//       column range: no wall, only the meadow's top) the window's island SDF is solid from the
//       lattice's bottom to 0.35 m below the meadow's top and clear 0.6 m above it, sampled every
//       0.5 m across and 0.25 m down; and no inland island vertex lies below that, but the
//       ground's inside the wall's rock (lowered under it, GroundMesh.ts). A wall left standing
//       inside the land would show as an open sample.
//   columns  (--long) every chunk with inland columns meshed with the inland column range
//       (WorldShapes.islandColumnRange) is byte-identical to the chunk meshed with whole columns.
//
async function main() {

	const start = performance.now();
	const long = process.argv.includes( '--long' );
	const cache = verifyCache( import.meta.url );
	cache.check();
	// each land by its label, seed:size
	const seeds = argument( '--lands', '1:small,1:medium,1:large' ).split( ',' );
	for ( const label of seeds ) if ( ! /^\d+:(small|medium|large)$/.test( label ) ) throw new Error( `--lands takes seed:size labels, not ${ label }` );
	const threads = Number( argument( '--threads', String( Math.max( 1, Math.min( 8, availableParallelism() - 4 ) ) ) ) );
	console.log( `lands ${ seeds.join( ', ' ) }, ${ threads } threads${ long ? ', long' : '' }` );

	// D1's fresh processes, one per seed, run alongside the pool
	const scratch = seeds.map( ( seed ) => runScratch( seed ) );

	const pool = new Pool( threads );
	// D2's pools of 1 and 4 workers (their own threads, alongside the main pool)
	const pools = [ new Pool( 1 ), new Pool( 4 ) ];
	const others = [];
	const runs = [];
	for ( const seed of seeds ) {

		const { land, grids } = labelledLand( seed ), field = landField( land, grids ), keys = chunkKeys( land, grids ), bytes = land.toBytes();
		const job = ( ci, cj, keep ) => () => ( { window: landWindow( field, ci, cj ), land: bytes, ci, cj, seed, keep } );
		runs.push( { seed, keys, field, job, land, grids, chunks: Promise.all( keys.map( ( key ) => {

			const [ ci, cj ] = parseChunkKey( key );
			return pool.run( job( ci, cj, true ) ).then( ( reply ) => ( { key, ci, cj, ...reply } ) );

		} ) ) } );
		// let the pool's replies in: a land field takes the main thread a moment
		await new Promise( ( resolve ) => setImmediate( resolve ) );

	}

	let failed = 0;
	const timings = {};
	let built = 0;
	for ( const run of runs ) {

		run.chunks = await run.chunks;
		run.hashes = new Map( run.chunks.map( ( c ) => [ c.key, c.hash ] ) );
		for ( const c of run.chunks ) { built ++; for ( const [ k, v ] of Object.entries( c.timings ) ) timings[ k ] = ( timings[ k ] ?? 0 ) + v; }
		// D2: the chunks on both pools (the default each land's 15 costliest by the main pool's
		// time, the coastal ones, where most of the work and its order lie)
		const sample = long ? run.keys : [ ...run.chunks ].sort( ( a, b ) => b.timings.total - a.timings.total ).slice( 0, 15 ).map( ( c ) => c.key );
		for ( const p of pools ) others.push( Promise.all( sample.map( ( key ) => p.run( run.job( ...parseChunkKey( key ), false ) ).then( ( r ) => [ key, r.hash ] ) ) )
			.then( ( hashes ) => ( { seed: run.seed, threads: p.size, hashes } ) ) );
		run.job = null;
		console.log( `---- land ${ run.seed }: ${ run.keys.length } chunks (${ ( ( performance.now() - start ) / 1000 ).toFixed( 0 ) } s)` );
		const ctx = { label: `land ${ run.seed }`, field: run.field, chunks: run.chunks, land: run.land, grids: run.grids };
		for ( const check of [ closed, seams, floorSeams, lipSeams, blockShare, stoneOwners, rimTiles, inland, walkTiles, ...( long ? [ columns ] : [] ) ] ) if ( ! await check( ctx, pool ) ) failed ++;
		run.field = null;
		// the meshes and rasters are not needed past the checks
		for ( const c of run.chunks ) for ( const k of [ 'island', 'stones', 'floor', 'lip', 'rimGround', 'shore', 'walk', 'anchors', 'contact' ] ) delete c[ k ];

	}
	pool.close();
	const per = Object.entries( timings ).map( ( [ k, v ] ) => `${ k } ${ ( v / built ).toFixed( 0 ) }` ).join( ', ' );
	console.log( `     ${ built } chunks built on the pool, ms per chunk: ${ per }` );

	if ( ! threadCounts( runs, await Promise.all( others ) ) ) failed ++;
	for ( const p of pools ) p.close();
	for ( const [ n, run ] of runs.entries() ) if ( ! buildOrder( run, await scratch[ n ] ) ) failed ++;

	console.log( `     done in ${ ( ( performance.now() - start ) / 1000 ).toFixed( 0 ) } s` );
	if ( failed ) {

		console.log( `${ failed } checks failed.` );
		process.exit( 1 );

	}
	console.log( 'All chunk checks passed.' );
	cache.record();

}

// A pool of worker threads. `run( make, first )` queues a job (`first`: ahead of the others, for a
// check waiting on it); `make` builds its message when a worker takes it (a window is 4 MB: they
// are cut only then). Each worker holds up to DEPTH jobs, so it keeps working while the main
// thread is busy with a check and cannot hand it the next one.
const DEPTH = 2;
class Pool {

	constructor( n ) {

		this.size = n;
		this.queue = [];
		this.waiting = new Map();
		this.id = 0;
		this.workers = Array.from( { length: n }, () => {

			const worker = new Worker( fileURLToPath( import.meta.url ) );
			worker.jobs = 0;
			worker.on( 'message', ( reply ) => {

				const resolve = this.waiting.get( reply.id );
				this.waiting.delete( reply.id );
				worker.jobs --;
				this.next();
				resolve( reply );

			} );
			worker.on( 'error', ( error ) => { throw error; } );
			return worker;

		} );

	}

	run( make, first = false ) {

		return new Promise( ( resolve ) => {

			this.queue[ first ? 'unshift' : 'push' ]( { make, resolve } );
			this.next();

		} );

	}

	next() {

		while ( this.queue.length ) {

			// the least loaded worker
			const worker = this.workers.reduce( ( a, b ) => b.jobs < a.jobs ? b : a );
			if ( worker.jobs >= DEPTH ) return;
			const { make, resolve } = this.queue.shift(), id = this.id ++;
			const job = { id, ...make() };
			this.waiting.set( id, resolve );
			worker.jobs ++;
			worker.postMessage( job, [ job.window.data.buffer ] );

		}

	}

	close() {

		// every job is answered by now
		for ( const worker of this.workers ) worker.terminate();

	}

}

// D1's fresh process for one land: the hashes of every chunk, by key.
function runScratch( seed ) {

	return new Promise( ( resolve, reject ) => {

		const child = spawn( process.execPath, [ fileURLToPath( import.meta.url ), '--scratch', String( seed ) ], { stdio: [ 'ignore', 'pipe', 'inherit' ] } );
		let out = '';
		child.stdout.on( 'data', ( d ) => out += d );
		child.on( 'error', reject );
		child.on( 'close', ( code ) => {

			if ( code !== 0 ) return reject( new Error( `the scratch process for land ${ seed } exited with ${ code }` ) );
			resolve( new Map( Object.entries( JSON.parse( out ).hashes ) ) );

		} );

	} );

}

// ------------------------------------------------------------------ the checks

const ms = ( t ) => `${ t.toFixed( 0 ) } ms`;

// D1: the pool's chunks equal the fresh process's, built one after another in reverse key order.
function buildOrder( run, fresh ) {

	let ok = true;
	if ( [ ...fresh.keys() ].sort().join( ' ' ) !== [ ...run.hashes.keys() ].sort().join( ' ' ) ) {

		console.log( `FAIL D1 land ${ run.seed }: the fresh process built other chunks` );
		return false;

	}
	const differ = [ ...run.hashes.keys() ].filter( ( key ) => run.hashes.get( key ) !== fresh.get( key ) );
	if ( differ.length ) ok = false;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } D1 land ${ run.seed }: ${ run.hashes.size } chunks built in a fresh process in reverse key order, ` +
		`${ differ.length } differ from the pool's${ differ.length ? `: ${ differ.slice( 0, 6 ).join( '; ' ) }` : '' }` );
	return ok;

}

const NON_MANIFOLD_PER_1000 = 1.3;

// How far (m) an open edge of the rock may stand over the drawn ground: the rock keeps a triangle
// whose corner rises 0.01 m over the ground's function (GroundMesh.ts STAND), and the drawn ground
// is that function on the 0.5 m lattice, linear between.
const UNDER_GROUND = 0.03;

// S1: the welded chunks leave no edge open where it can be seen.
function closed( ctx ) {

	const foot = Y0 + VOXEL;
	const fp = windowFootprint( ctx.field ), ground = floorAt( fp ), solid = makeIslandSDF( fp );
	const has = new Set( ctx.chunks.map( ( k ) => `${ k.ci },${ k.cj }` ) );
	// an edge along a side of the chunks' set, where the far floor meets the near tiles
	const outer = ( p, q ) => {

		for ( const [ a, b ] of [ [ 0, 2 ], [ 2, 0 ] ] ) {

			if ( p[ a ] !== q[ a ] || p[ a ] % S !== 0 ) continue;
			const line = p[ a ] / S, along = Math.floor( ( p[ b ] + q[ b ] ) / 2 / S );
			const cell = ( c ) => a === 0 ? `${ c },${ along }` : `${ along },${ c }`;
			if ( has.has( cell( line - 1 ) ) !== has.has( cell( line ) ) ) return true;

		}
		return false;

	};
	let excess = 0, excessAt = null;
	const hidden = ( p ) => {

		const over = p[ 1 ] - ground( p[ 0 ], p[ 2 ] );
		if ( over <= UNDER_GROUND || solid( p[ 0 ], p[ 1 ], p[ 2 ] ) < 0 ) return true;
		if ( over > excess ) { excess = over; excessAt = p; }
		return false;

	};
	// the island (the cliff's rock and the ground that takes the land's material), the stones, and
	// the ground that takes the sea floor's (each tile's `sea` triangles)
	const N = TILE_SIDE;
	const meshes = ctx.chunks.flatMap( ( k ) => {

		// (the lattice points, then the points where the land's edge cuts the lattice)
		const positions = new Float32Array( N * N * 3 + k.floor.cut.length );
		for ( let v = 0; v < N * N; v ++ ) positions.set( [ k.ci * S + ( v % N ) * FLOOR_STEP, k.floor.height[ v ], k.cj * S + Math.floor( v / N ) * FLOOR_STEP ], v * 3 );
		positions.set( k.floor.cut, N * N * 3 );
		const sea = { positions, indices: k.floor.sea };
		return k.island ? [ k.island, k.stones, sea ] : [ k.stones, sea ];

	} );
	const c = meshClosure( meshes, { open: ( p, q ) => p[ 1 ] < foot && q[ 1 ] < foot || outer( p, q ) || hidden( p ) && hidden( q ) } );
	const rate = 1000 * c.nonManifold / c.triangles;
	const ok = c.boundary === 0 && rate <= NON_MANIFOLD_PER_1000;
	const islands = ctx.chunks.filter( ( k ) => k.island ).length;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } S1 ${ ctx.label }: ${ ctx.chunks.length } chunks (${ islands } with island nets), ${ c.triangles } triangles with the stones and the sea floor, ${ c.welded } welded vertices: ` +
		`${ c.boundary } open edges in sight (+ ${ c.open } under the ground, inside the rock, at the rock's foot or on the near tiles' outer sides; ` +
		`an edge in sight stands up to ${ excess.toFixed( 3 ) } m over the ground${ excessAt ? ` at ( ${ [ ...excessAt ].map( ( v ) => v.toFixed( 2 ) ).join( ', ' ) } )` : '' }, at most ${ UNDER_GROUND }), ${ c.nonManifold } non-manifold (${ rate.toFixed( 2 ) } per 1000 triangles, at most ${ NON_MANIFOLD_PER_1000 }), ` +
		`${ c.flipped } flipped, ${ c.degenerate } degenerate${ c.firstBoundary ? `; an edge in sight at ( ${ c.firstBoundary.map( ( v ) => v.toFixed( 2 ) ).join( ', ' ) } )` : '' }` );
	return ok;

}

// Every attribute of vertex v as one key per attribute, by its float bits.
const ATTRIBUTES = [ [ 'normals', 3 ], [ 'ao', 1 ], [ 'tint', 1 ], [ 'curv', 1 ], [ 'detail', 4 ], [ 'detail2', 4 ] ];
function attributes( mesh, v ) {

	return ATTRIBUTES.map( ( [ name, n ] ) => {

		const a = mesh[ name ], bits = new Uint32Array( a.buffer, a.byteOffset, a.length );
		return Array.from( bits.subarray( v * n, v * n + n ) ).join( ',' );

	} );

}

// The vertices of a mesh by position key (a position twice in one mesh keeps every copy).
function byPosition( mesh ) {

	const map = new Map();
	for ( let v = 0; v < mesh.positions.length / 3; v ++ ) {

		const key = positionKey( mesh.positions, v );
		const list = map.get( key );
		if ( list ) list.push( v ); else map.set( key, [ v ] );

	}
	return map;

}

// Whether the copies of one position in two meshes agree: every copy on the side with fewer
// copies must equal one on the other side (a position duplicated in one chunk may be used by
// only one of the chunks across the border). Returns the first differing attribute's name or null.
function sameVertex( ma, va, mb, vb ) {

	const [ small, sv, large, lv ] = va.length <= vb.length ? [ ma, va, mb, vb ] : [ mb, vb, ma, va ];
	const others = lv.map( ( v ) => attributes( large, v ) );
	for ( const v of sv ) {

		const mine = attributes( small, v );
		if ( others.some( ( o ) => o.every( ( a, i ) => a === mine[ i ] ) ) ) continue;
		const nearest = others[ 0 ];
		return ATTRIBUTES[ mine.findIndex( ( a, i ) => a !== nearest[ i ] ) ][ 0 ];

	}
	return null;

}

// S2: chunks agree on their shared vertices, and a 2 x 2 block meshed whole equals its chunks.
async function seams( ctx, pool ) {

	let ok = true;
	const chunks = ctx.chunks.filter( ( c ) => c.island && c.island.indices.length > 0 ).map( ( c ) => ( { key: c.key, ci: c.ci, cj: c.cj, island: c.island } ) );
	if ( chunks.length === 0 ) { console.log( `ok   S2 ${ ctx.label }: no chunk holds a island mesh` ); return true; }
	const maps = chunks.map( ( c ) => byPosition( c.island ) );
	const index = new Map( chunks.map( ( c, n ) => [ c.key, n ] ) );

	// shared vertices between every pair of neighbouring chunks (8-neighbourhood)
	let shared = 0, duplicated = 0, failures = 0;
	const differs = {};
	for ( let n = 0; n < chunks.length; n ++ ) {

		const a = chunks[ n ];
		for ( const [ di, dj ] of [ [ 1, 0 ], [ 0, 1 ], [ 1, 1 ], [ 1, - 1 ] ] ) {

			const m = index.get( `${ a.ci + di },${ a.cj + dj }` );
			if ( m === undefined ) continue;
			const mapB = maps[ m ];
			for ( const [ key, va ] of maps[ n ] ) {

				const vb = mapB.get( key );
				if ( ! vb ) continue;
				shared ++;
				if ( va.length > 1 || vb.length > 1 ) duplicated ++;
				const bad = sameVertex( a.island, va, chunks[ m ].island, vb );
				if ( bad ) {

					differs[ bad ] = ( differs[ bad ] ?? 0 ) + 1;
					if ( ++ failures <= 3 ) console.log( `FAIL S2 ${ ctx.label }: chunks ( ${ a.key } ) and ( ${ chunks[ m ].key } ) differ in ${ bad } at a shared vertex` );

				}

			}

		}

	}
	if ( failures ) ok = false;
	console.log( `${ failures ? 'FAIL' : 'ok  ' } S2 ${ ctx.label }: ${ shared } island vertices shared by neighbouring chunks compared in position and ${ ATTRIBUTES.length } attributes, ` +
		`${ failures } differ${ failures ? ` (${ JSON.stringify( differs ) })` : '' }; ${ duplicated } of them sit twice at one position in a chunk` );

	// the 2 x 2 block whose chunks hold the most triangles, meshed in one call
	let best = null, most = - 1;
	for ( const c of chunks ) {

		const quad = [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ].map( ( [ di, dj ] ) => index.get( `${ c.ci + di },${ c.cj + dj }` ) );
		const tris = quad.reduce( ( sum, m ) => sum + ( m === undefined ? 0 : chunks[ m ].island.indices.length / 3 ), 0 );
		if ( tris > most ) { most = tris; best = { ci: c.ci, cj: c.cj, members: quad.filter( ( m ) => m !== undefined ) }; }

	}
	const { island: block, ms: netsMs } = await pool.run( () => ( { islandBlock: true, window: landWindow( ctx.field, best.ci, best.cj, 2 ), ci: best.ci, cj: best.cj } ), true );
	const blockMap = byPosition( block );
	let compared = 0, missing = 0, wrong = 0;
	const wrongBy = {};
	const triangles = new Map();
	const triangleKeys = ( mesh, sign ) => {

		for ( let k = 0; k < mesh.indices.length; k += 3 ) {

			const key = [ 0, 1, 2 ].map( ( o ) => positionKey( mesh.positions, mesh.indices[ k + o ] ) ).join( '|' );
			triangles.set( key, ( triangles.get( key ) ?? 0 ) + sign );

		}

	};
	triangleKeys( block, 1 );
	const chunkVertices = new Set();
	for ( const m of best.members ) {

		const c = chunks[ m ];
		triangleKeys( c.island, - 1 );
		for ( const [ key, va ] of maps[ m ] ) {

			chunkVertices.add( key );
			const vb = blockMap.get( key );
			compared ++;
			if ( ! vb ) { missing ++; continue; }
			const bad = sameVertex( c.island, va, block, vb );
			if ( bad ) { wrong ++; wrongBy[ bad ] = ( wrongBy[ bad ] ?? 0 ) + 1; }

		}

	}
	let unmatched = 0;
	for ( const n of triangles.values() ) unmatched += Math.abs( n );
	const extra = [ ...blockMap.keys() ].filter( ( key ) => ! chunkVertices.has( key ) ).length;
	const blockOk = missing === 0 && wrong === 0 && unmatched === 0 && extra === 0;
	if ( ! blockOk ) ok = false;
	console.log( `${ blockOk ? 'ok  ' : 'FAIL' } S2 ${ ctx.label }: island block ( ${ best.ci }, ${ best.cj } ) - ( ${ best.ci + 1 }, ${ best.cj + 1 } ) in one call ` +
		`(${ block.indices.length / 3 } triangles, ${ ms( netsMs ) }) against its ${ best.members.length } chunks: ` +
		`${ compared } chunk vertices compared, ${ missing } missing, ${ wrong } differ${ wrong ? ` (${ JSON.stringify( wrongBy ) })` : '' }, ${ extra } block vertices in no chunk, ${ unmatched } triangles unmatched` );
	return ok;

}

// columns (--long): the inland column range must not change a bit.
function columns( ctx ) {

	let ok = true, inlandChunks = 0;
	for ( const c of ctx.chunks ) {

		if ( ! c.island ) continue;
		const window = landWindow( ctx.field, c.ci, c.cj );
		const whole = chunkIsland( window, c.ci, c.cj, 1, { columns: false } );
		inlandChunks ++;
		if ( hashBuffers( whole ) !== hashBuffers( c.island ) ) {

			ok = false;
			console.log( `FAIL columns ${ ctx.label } chunk ( ${ c.key } ): the column range changes the mesh` );

		}

	}
	console.log( `${ ok ? 'ok  ' : 'FAIL' } columns ${ ctx.label }: ${ inlandChunks } island chunks identical with whole columns` );
	return ok;

}

// D2: the chunks the pools of 1 and 4 workers built hash as the main pool's.
function threadCounts( runs, results ) {

	let ok = true;
	for ( const { seed, threads, hashes } of results ) {

		const main = runs.find( ( r ) => r.seed === seed ).hashes;
		const differ = hashes.filter( ( [ key, hash ] ) => main.get( key ) !== hash ).map( ( [ key ] ) => key );
		if ( differ.length ) ok = false;
		console.log( `${ differ.length ? 'FAIL' : 'ok  ' } D2 land ${ seed }: a pool of ${ threads } worker${ threads > 1 ? 's' : '' } built ${ hashes.length } chunks, ` +
			`${ differ.length } differ from the main pool's${ differ.length ? `: ${ differ.slice( 0, 6 ).join( '; ' ) }` : '' }` );

	}
	return ok;

}

const chunkMap = ( chunks ) => new Map( chunks.map( ( c ) => [ c.key, c ] ) );
const f32bits = ( a ) => new Uint32Array( a.buffer, a.byteOffset, a.length );
const sameBits = ( a, b ) => a.length === b.length && Buffer.compare( Buffer.from( a.buffer, a.byteOffset, a.byteLength ), Buffer.from( b.buffer, b.byteOffset, b.byteLength ) ) === 0;

// S3: the floor tiles' border lattice points, which two (or four) tiles both compute.
function floorSeams( ctx ) {

	const N = TILE_SIDE, map = chunkMap( ctx.chunks );
	const bits = ( f, v ) => [ ...f32bits( f.height ).subarray( v, v + 1 ), ...f32bits( f.normal ).subarray( v * 3, v * 3 + 3 ), ...f32bits( f.ao ).subarray( v, v + 1 ), ...f32bits( f.bed ).subarray( v * 2, v * 2 + 2 ), ...f32bits( f.ground ).subarray( v * GROUND_SIZE, ( v + 1 ) * GROUND_SIZE ) ].join( ',' );
	let shared = 0, differ = 0, tiles = 0;
	for ( const a of ctx.chunks ) {

		if ( ! a.floor ) continue;
		tiles ++;
		// the neighbour's offset, then the pairs of point indices on the common border
		const pairs = [
			[ 1, 0, Array.from( { length: N }, ( _, k ) => [ k * N + N - 1, k * N ] ) ],
			[ 0, 1, Array.from( { length: N }, ( _, k ) => [ ( N - 1 ) * N + k, k ] ) ],
			[ 1, 1, [ [ N * N - 1, 0 ] ] ],
			[ 1, - 1, [ [ N - 1, ( N - 1 ) * N ] ] ],
		];
		for ( const [ di, dj, list ] of pairs ) {

			const b = map.get( `${ a.ci + di },${ a.cj + dj }` );
			if ( ! b?.floor ) continue;
			for ( const [ va, vb ] of list ) {

				shared ++;
				if ( bits( a.floor, va ) !== bits( b.floor, vb ) && ++ differ <= 3 ) console.log( `FAIL S3 ${ ctx.label }: floor tiles ( ${ a.key } ) and ( ${ b.key } ) differ at a shared point` );

			}

		}

	}
	console.log( `${ differ ? 'FAIL' : 'ok  ' } S3 ${ ctx.label }: ${ tiles } floor tiles, ${ shared } shared lattice points compared in height, normal, ao, bed and ground: ${ differ } differ` );

	// Past the land's material (more than Heights.ts SHALLOWS[ 1 ] off the land) the ground lies
	// under the sea (OPEN_TOP), and a tile side with no tile beyond it meets the far floor there: it
	// must lie on the open sea's lattice, bit for bit (the far floor's heights, its normals by the
	// same differences, its beds, unshaded), or the seam between the near tiles and the far floor
	// cracks.
	const fp = windowFootprint( ctx.field ), h = farHeight( fp.far );
	const open = new Float32Array( 7 + GROUND_SIZE ), tile = new Float32Array( 7 + GROUND_SIZE );
	let high = 0, past = 0, highestOpen = - Infinity, border = 0, off = 0, sides = 0;
	for ( const a of ctx.chunks ) {

		const { height, normal, ao, bed, ground } = a.floor;
		for ( let v = 0; v < N * N; v ++ ) {

			const x = a.ci * S + ( v % N ) * FLOOR_STEP, z = a.cj * S + Math.floor( v / N ) * FLOOR_STEP;
			if ( fp.dist( x, z ) < SHALLOWS[ 1 ] ) continue;
			past ++;
			highestOpen = Math.max( highestOpen, height[ v ] );
			if ( height[ v ] > Math.fround( OPEN_TOP ) && ++ high <= 3 ) console.log( `FAIL S3 ${ ctx.label }: floor tile ( ${ a.key } ) rises to ${ height[ v ] } m past the land's material at ( ${ x }, ${ z } )` );

		}
		for ( const [ di, dj ] of [ [ - 1, 0 ], [ 1, 0 ], [ 0, - 1 ], [ 0, 1 ] ] ) {

			// a neighbouring chunk (with a tile, or under the land) is no border with the far floor
			if ( map.has( `${ a.ci + di },${ a.cj + dj }` ) ) continue;
			sides ++;
			for ( let k = 0; k < N; k ++ ) {

				const i = di === - 1 ? 0 : di === 1 ? N - 1 : k, j = dj === - 1 ? 0 : dj === 1 ? N - 1 : k, v = j * N + i;
				const x = a.ci * S + i * FLOOR_STEP, z = a.cj * S + j * FLOOR_STEP;
				// as SeabedTile.ts buildFarFloor makes a node, in float32
				const nx = ( h( x - FLOOR_STEP, z ) - h( x + FLOOR_STEP, z ) ) / ( 2 * FLOOR_STEP ), nz = ( h( x, z - FLOOR_STEP ) - h( x, z + FLOOR_STEP ) ) / ( 2 * FLOOR_STEP );
				const l = Math.hypot( nx, 1, nz );
				// (the far floor's hard ground: none, its kind the middle one, no reef and no growth,
				// ChunkMerge.ts mergeFloor)
				open.set( [ h( x, z ), nx / l, 1 / l, nz / l, ...openSeaBeds( x, z, Math.fround( h( x, z ) ) ), 0, 0.5, 0, 0, 1 ] );
				tile.set( [ height[ v ], ...normal.subarray( v * 3, v * 3 + 3 ), ...bed.subarray( v * 2, v * 2 + 2 ), ...ground.subarray( v * GROUND_SIZE, ( v + 1 ) * GROUND_SIZE ), ao[ v ] ] );
				border ++;
				if ( ! sameBits( open, tile ) && ++ off <= 3 ) console.log( `FAIL S3 ${ ctx.label }: floor tile ( ${ a.key } ) leaves the open sea's lattice at its outer border ( ${ x }, ${ z } ): ${ [ ...tile ].join( ', ' ) } against ${ [ ...open ].join( ', ' ) }` );

			}

		}

	}
	console.log( `${ high ? 'FAIL' : 'ok  ' } S3 ${ ctx.label }: ${ past } floor points past the land's material, the highest at ${ highestOpen.toFixed( 3 ) } m: ${ high } above ${ OPEN_TOP.toFixed( 2 ) } m` );
	console.log( `${ off ? 'FAIL' : 'ok  ' } S3 ${ ctx.label }: ${ sides } tile sides with no chunk beyond, ${ border } points compared with the open sea's lattice in height, normal, bed, ground and ao (1): ${ off } differ` );
	return differ === 0 && high === 0 && off === 0;

}

// S4: the lip's pieces that cross a chunk border meet a piece of the neighbour there, with the
// same crossing sample (root points, coast data).
const RING = 1e-5;
function lipSeams( ctx ) {

	const map = chunkMap( ctx.chunks );
	const endsOf = ( c ) => {

		const { points, info, pieces } = c.lip, ends = [];
		const sample = ( q, start ) => ( {
			key: c.key, start, x: info[ q * LIP_INFO ], z: info[ q * LIP_INFO + 1 ],
			data: [ ...points.subarray( q * LIP_POINTS * 3, ( q + 1 ) * LIP_POINTS * 3 ), ...info.subarray( q * LIP_INFO, ( q + 1 ) * LIP_INFO ) ],
		} );
		for ( let k = 0; k < pieces.length; k += 2 ) {

			const a = sample( pieces[ k ], true ), b = sample( pieces[ k ] + pieces[ k + 1 ] - 1, false );
			// a loop inside the chunk ends where it starts
			if ( a.x !== b.x || a.z !== b.z ) ends.push( a, b );

		}
		return ends;

	};
	const ends = new Map( ctx.chunks.map( ( c ) => [ c.key, endsOf( c ) ] ) );
	let crossings = 0, identical = 0, worst = 0, failures = 0;
	const fail = ( text ) => { if ( ++ failures <= 3 ) console.log( `FAIL S4 ${ ctx.label }: ${ text }` ); };
	for ( const c of ctx.chunks ) for ( const e of ends.get( c.key ) ) {

		const b = chunkBox( c.ci, c.cj ), on = ( v, line ) => Math.abs( v - line ) < 1e-9;
		if ( ! ( on( e.x, b.x0 ) || on( e.x, b.x1 ) || on( e.z, b.z0 ) || on( e.z, b.z1 ) ) ) { fail( `chunk ( ${ c.key } ): a lip piece ends inside it at ( ${ e.x }, ${ e.z } )` ); continue; }
		// a start meets an end: count each crossing once, at its start
		if ( ! e.start ) continue;
		const found = [];
		for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

			if ( ! di && ! dj ) continue;
			const n = map.get( `${ c.ci + di },${ c.cj + dj }` );
			if ( n ) for ( const o of ends.get( n.key ) ) if ( ! o.start && Math.abs( o.x - e.x ) <= RING && Math.abs( o.z - e.z ) <= RING ) found.push( o );

		}
		if ( found.length !== 1 ) { fail( `chunk ( ${ c.key } ): a lip piece starting at ( ${ e.x }, ${ e.z } ) meets ${ found.length } pieces across the border` ); continue; }
		crossings ++;
		let d = 0;
		for ( let k = 0; k < e.data.length; k ++ ) d = Math.max( d, Math.abs( e.data[ k ] - found[ 0 ].data[ k ] ) );
		worst = Math.max( worst, d );
		if ( d === 0 ) identical ++;
		else if ( d > RING ) fail( `chunks ( ${ c.key } ) and ( ${ found[ 0 ].key } ): the crossing at ( ${ e.x }, ${ e.z } ) differs by ${ d }` );

	}
	// every end was paired: as many ends as starts were matched
	const unpaired = ctx.chunks.reduce( ( n, c ) => n + ends.get( c.key ).filter( ( e ) => ! e.start ).length, 0 ) - crossings;
	if ( unpaired && ! failures ) fail( `${ unpaired } lip pieces end on a border where none starts` );
	console.log( `${ failures ? 'FAIL' : 'ok  ' } S4 ${ ctx.label }: ${ crossings } lip crossings of chunk borders, each one piece ending where one starts across it; ` +
		`${ identical } bit-identical, the largest difference ${ worst.toExponential( 1 ) } (at most ${ RING })` );
	return failures === 0;

}

// S6: every stone is owned by the one chunk its centre lies in, and the stones a chunk places
// round itself for the contact shade are, bit for bit, the stones their own chunks keep.
const ROCK = [ 'x', 'z', 's', 'sy', 'y', 'floor', 'rot', 'seed' ];
function stoneOwners( ctx ) {

	const map = chunkMap( ctx.chunks ), owner = new Map();
	const at = ( r ) => `${ r.x },${ r.z }`;
	let owned = 0, twice = 0, astray = 0, compared = 0, differ = 0, missing = 0, nowhere = 0, own = 0;
	for ( const c of ctx.chunks ) for ( const r of c.rocks ) {

		const b = chunkBox( c.ci, c.cj );
		owned ++;
		if ( r.x < b.x0 || r.x >= b.x1 || r.z < b.z0 || r.z >= b.z1 ) astray ++;
		if ( owner.has( at( r ) ) ) twice ++;
		owner.set( at( r ), r );

	}
	for ( const c of ctx.chunks ) for ( const r of c.contact ) {

		// the chunk's own stones are among those it places round itself: no other chunk to compare with
		if ( Math.floor( r.x / S ) === c.ci && Math.floor( r.z / S ) === c.cj ) { own ++; continue; }
		if ( ! map.has( `${ Math.floor( r.x / S ) },${ Math.floor( r.z / S ) }` ) ) { nowhere ++; continue; }
		const o = owner.get( at( r ) );
		compared ++;
		if ( ! o ) missing ++;
		else if ( ! ROCK.every( ( k ) => Object.is( o[ k ], r[ k ] ) ) ) differ ++;

	}
	const ok = twice === 0 && astray === 0 && missing === 0 && differ === 0;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } S6 ${ ctx.label }: ${ owned } stones owned, ${ twice } twice, ${ astray } outside their chunk; ` +
		`${ compared } contact copies of neighbours' stones held by chunks against their owners: ${ missing } unowned, ${ differ } differ (${ nowhere } more lie in no chunk, ${ own } are the chunk's own)` );
	return ok;

}

// S7: chunks without island carry no rim tile, and nothing that reads the merged rim field lies
// near their squares.
function rimTiles( ctx ) {

	const bare = ctx.chunks.filter( ( c ) => c.rimGround.length === 0 ).map( ( c ) => chunkBox( c.ci, c.cj ) );
	let wrong = 0, nearest = Infinity, nearestAt = null, points = 0;
	for ( const c of ctx.chunks ) if ( c.rimGround.length === 0 && ( c.island || c.anchors.length > 0 || c.lip.points.length > 0 ) ) wrong ++;
	const visit = ( near, x, z ) => {

		points ++;
		for ( const b of near ) {

			const d = Math.hypot( Math.max( b.x0 - x, 0, x - b.x1 ), Math.max( b.z0 - z, 0, z - b.z1 ) );
			if ( d < nearest ) { nearest = d; nearestAt = [ x, z ]; }

		}

	};
	for ( const c of ctx.chunks ) {

		// (a chunk's points lie within a voxel of its square: only the bare squares beside it matter)
		const own = chunkBox( c.ci, c.cj ), near = bare.filter( ( b ) => b.x0 <= own.x1 + 1 && b.x1 >= own.x0 - 1 && b.z0 <= own.z1 + 1 && b.z1 >= own.z0 - 1 );
		if ( near.length === 0 ) continue;
		const p = c.island?.positions ?? [];
		for ( let k = 0; k < p.length; k += 3 ) visit( near, p[ k ], p[ k + 2 ] );
		for ( let k = 0; k < c.anchors.length; k += VEGETATION_STRIDE ) visit( near, c.anchors[ k ], c.anchors[ k + 2 ] );

	}
	const ok = wrong === 0 && nearest > 0.5;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } S7 ${ ctx.label }: ${ bare.length } chunks without a rim tile (${ wrong } with island, anchors or lip); ` +
		`the nearest of ${ points } island vertices and anchors beside them lies ${ nearest.toFixed( 2 ) } m from their squares${ nearestAt ? ` ( ${ nearestAt.map( ( v ) => v.toFixed( 2 ) ).join( ', ' ) } )` : '' }` );
	return ok;

}

// I1: no buried wall inland (inlandColumns, in the job).
function inland( ctx ) {

	let columns = 0, samples = 0, vertices = 0, failures = 0;
	const bad = [];
	for ( const c of ctx.chunks ) {

		const r = c.inland;
		columns += r.columns; samples += r.samples; vertices += r.vertices; failures += r.failures;
		for ( const b of r.bad ) if ( bad.length < 3 ) bad.push( `chunk ( ${ c.key } ): ${ b }` );

	}
	for ( const b of bad ) console.log( `FAIL I1 ${ ctx.label }: ${ b }` );
	console.log( `${ failures ? 'FAIL' : 'ok  ' } I1 ${ ctx.label }: ${ columns } inland columns (land distance < ${ INLAND } m, every ${ COLUMN } m) solid from the lattice's bottom to 0.35 m below the top ` +
		`(${ samples } samples every ${ LAYER } m) and clear 0.6 m above it, ${ vertices } inland island vertices none below that: ${ failures } failures` );
	return failures === 0;

}

// S5: the 2 x 2 block with the most coast (lip samples), made in one pass from its own
// window (`chunkBlock`), shares out exactly its four chunks' rim ground, shore and walk texels and
// anchors.
async function blockShare( ctx, pool ) {

	const map = chunkMap( ctx.chunks );
	let best = null, most = - 1;
	for ( const c of ctx.chunks ) {

		const quad = [ [ 0, 0 ], [ 1, 0 ], [ 0, 1 ], [ 1, 1 ] ].map( ( [ di, dj ] ) => map.get( `${ c.ci + di },${ c.cj + dj }` ) );
		if ( quad.some( ( q ) => ! q ) ) continue;
		const items = quad.reduce( ( n, q ) => n + q.lip.info.length / LIP_INFO, 0 );
		if ( items > most ) { most = items; best = c; }

	}
	// (the worker's own time: queueing behind the pool's other jobs left out)
	const { members, ms: blockMs } = await pool.run( () => ( { block: true, window: landWindow( ctx.field, best.ci, best.cj, 2 ), ci: best.ci, cj: best.cj } ), true );
	const fields = [ 'rimGround', 'shore', 'walk', 'anchors' ];
	const differ = [], counts = { texels: 0, anchors: 0 };
	for ( const m of members ) {

		const c = map.get( m.key );
		counts.texels += c.rimGround.length / 4 + c.shore.length + c.walk.length;
		counts.anchors += c.anchors.length / VEGETATION_STRIDE;
		for ( const f of fields ) {

			if ( ! sameBits( m[ f ], c[ f ] ) ) differ.push( `${ f } of ( ${ m.key } )` );

		}

	}
	const ok = differ.length === 0;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } S5 ${ ctx.label }: block ( ${ best.ci }, ${ best.cj } ) - ( ${ best.ci + 1 }, ${ best.cj + 1 } ) in one pass (${ ms( blockMs ) }) against its chunks: ` +
		`${ counts.texels } texels (rim ground, shore, walk), ${ counts.anchors } anchors: ` +
		`${ ok ? 'all equal, bit for bit' : `differ in ${ differ.join( ', ' ) }` }` );
	return ok;

}

// W1: the walk tiles the page's game reads its ground from (`topFromTiles`) against the ground the
// game's grid finds in node over the whole land's footprint (the headless game's), cell for cell: a
// chunk's footprint over its window must judge every cell as the whole land's does, the slope's
// samples a quarter metre round the cell included.
function walkTiles( ctx ) {

	const page = topFromTiles( ctx.chunks.map( ( c ) => ( { ci: c.ci, cj: c.cj, walk: c.walk } ) ) );
	const node = new Grid( { land: ctx.land, grids: ctx.grids, resources: [] } ).top;
	let differ = 0, first = - 1, walkable = 0;
	for ( let k = 0; k < node.length; k ++ ) {

		walkable += node[ k ];
		if ( page[ k ] !== node[ k ] ) { differ ++; if ( first < 0 ) first = k; }

	}
	const ok = differ === 0 && walkable > 0;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } W1 ${ ctx.label }: ${ walkable } walkable cells in node, the chunks' walk tiles ${ ok ? 'the same, cell for cell' : `differ in ${ differ } (the first #${ first })` }` );
	return ok;

}

if ( isMainThread && ! process.argv.includes( '--scratch' ) ) await main();
