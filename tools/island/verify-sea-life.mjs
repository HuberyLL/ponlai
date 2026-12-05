// Checks that every kind of the sea's swimmers gets its groups on worlds of every size.
//
// It answers "does every kind of swimming animal get the groups its habitat asks for, on every
// size of world": a kind whose habitat test is too narrow for the terrain finds no route and
// silently gets no group, which nothing on screen points to until someone looks for the animal.
// Run it after a change to the sea's life (packages/island/life/SeaLife.ts, SeaHabitat.ts) or to
// the sea floor's generator (packages/island/world/Terrain.ts, Reef.ts); `npm run check -- --full`
// runs it.
//
// Usage:
//   node tools/island/verify-sea-life.mjs [--sizes small,medium,large] [--seeds 1,2,3] [--threads n] [--json] [--force]
//
// Options:
//   --sizes a,b     the world sizes built (small,medium,large)
//   --seeds a,b     the seeds built at every size (1,2,3)
//   --threads n     the worker threads (min( worlds, cores - 4 ), at least 1)
//   --json          prints the census as JSON (one entry per world) instead of the table; always runs
//   --force         runs even when these inputs passed before
//
// Each world (a size and a seed) is built whole in a worker thread as the page builds it
// (tools/island/world-node.mjs `generateWorld`; the contact shade off, which changes only the
// shading the habitat does not read), and its habitat (SeaHabitat.ts) laid out by the sea's life
// without drawing anything (SeaLife.ts `seaLifeCensus`). SeaLife.ts and SeaHabitat.ts import
// modules plain node cannot strip, so they load through Vite's SSR loader in each worker.
//
// The table has a row per kind and a column per world, each cell `groups/wanted (members)`: the
// groups the kind asks for on that world, the groups its routes gave it and their members. A kind
// is short on a world when it asked for at least one group and got fewer than half of them
// (rounded down, at least 1); a kind that asks for none (no seagrass meadow, no reef) passes.
// Each short kind is named with its world; the fault lies in its `home` and `route` habitat tests
// in SeaLife.ts, read against the world's terrain (tools/island/top-view.mjs, tools/island/sea-map.mjs).
//
// Output: stdout, the table (or the JSON), then a line per short kind and the run's time.
//
// GPU lock and browser: neither (docs/reference/gpu-lock.md); plain node, CPU only (three's WebGPU
// build is imported, never run on a GPU).
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files (the generator's and the sea's life's, a comment
// included) prints one line and exits 0 without building a world.
//
// Cost: a build of each world, the large size the slowest, on the worker pool, some three minutes;
// a recorded pass only hashes the sources.
//
// Exit codes: 0 every kind got its groups on every world; 1 a kind is short; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs'; // first: the worlds are built here, CPU-heavy
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { ROOT } from '../kit/root.mjs';
import { generateWorld } from './world-node.mjs';
import { verifyCache } from './verify-cache.mjs';

const SIZES = [ 'small', 'medium', 'large' ];

// ------------------------------------------------------------------ the worker

// A job: one world ( size, seed ), built and censused. SeaLife.ts and SeaHabitat.ts load once per
// worker, through Vite's SSR loader (they import modules with constructor parameter properties,
// which node's type stripping cannot erase).
if ( ! isMainThread ) {

	const { createServer } = await import( 'vite' );
	const server = await createServer( {
		root: `${ ROOT }/`, configFile: false, logLevel: 'error', appType: 'custom',
		server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
	} );
	const { SeaHabitat } = await server.ssrLoadModule( '/packages/island/life/SeaHabitat.ts' );
	const { seaLifeCensus } = await server.ssrLoadModule( '/packages/island/life/SeaLife.ts' );
	await server.close();
	parentPort.on( 'message', ( { size, seed } ) => {

		const t0 = performance.now();
		const world = generateWorld( { worldSeed: seed, worldSize: size, contactOcclusion: false } );
		const t1 = performance.now();
		const census = seaLifeCensus( new SeaHabitat( world ) );
		parentPort.postMessage( { size, seed, census, build: t1 - t0, layout: performance.now() - t1 } );

	} );
	parentPort.postMessage( { ready: true } );

}

// ------------------------------------------------------------------ the run

function usage( message ) {

	console.error( `verify-sea-life: ${ message } (--help for the manual)` );
	process.exit( 2 );

}

function parseArgs( argv ) {

	const o = { sizes: SIZES, seeds: [ 1, 2, 3 ], threads: null, json: false, force: false };
	for ( let i = 0; i < argv.length; i ++ ) {

		const a = argv[ i ], v = () => { if ( i + 1 >= argv.length ) usage( `${ a } needs a value` ); return argv[ ++ i ]; };
		if ( a === '--sizes' ) o.sizes = v().split( ',' );
		else if ( a === '--seeds' ) o.seeds = v().split( ',' ).map( Number );
		else if ( a === '--threads' ) o.threads = Number( v() );
		else if ( a === '--json' ) o.json = true;
		else if ( a === '--force' ) o.force = true;
		else usage( `unknown option ${ a }` );

	}
	for ( const s of o.sizes ) if ( ! SIZES.includes( s ) ) usage( `unknown size ${ s } (small, medium, large)` );
	for ( const s of o.seeds ) if ( ! Number.isInteger( s ) ) usage( '--seeds takes whole numbers, a,b,c' );
	if ( o.threads !== null && ! ( Number.isInteger( o.threads ) && o.threads >= 1 ) ) usage( '--threads takes a whole number of at least 1' );
	return o;

}

// The worlds on a pool of workers, each taking the next world when it is free; the results in
// the order asked.
function census( worlds, threads ) {

	return new Promise( ( resolve, reject ) => {

		const out = new Array( worlds.length );
		let next = 0, done = 0;
		const workers = Array.from( { length: Math.min( threads, worlds.length ) }, () => {

			const worker = new Worker( fileURLToPath( import.meta.url ) );
			const send = () => {

				if ( next >= worlds.length ) { worker.terminate(); return; }
				worker.index = next ++;
				worker.postMessage( worlds[ worker.index ] );

			};
			worker.on( 'message', ( reply ) => {

				if ( ! reply.ready ) {

					out[ worker.index ] = reply;
					if ( ++ done === worlds.length ) resolve( out );

				}
				send();

			} );
			worker.on( 'error', reject );
			return worker;

		} );
		if ( workers.length === 0 ) resolve( out );

	} );

}

// The least groups a kind passes with: half of what it wanted, rounded down, at least 1 (none
// when it wanted none).
const least = ( wanted ) => wanted > 0 ? Math.max( 1, Math.floor( wanted / 2 ) ) : 0;

function table( results ) {

	const names = results[ 0 ]?.census.map( ( c ) => c.name ) ?? [];
	const head = [ 'kind', ...results.map( ( r ) => `${ r.size } ${ r.seed }` ) ];
	const rows = names.map( ( name ) => [ name, ...results.map( ( r ) => {

		const c = r.census.find( ( k ) => k.name === name );
		return c ? `${ c.groups }/${ c.wanted } (${ c.members })${ c.groups < least( c.wanted ) ? ' !' : '' }` : '-';

	} ) ] );
	const widths = head.map( ( h, k ) => Math.max( h.length, ...rows.map( ( row ) => row[ k ].length ) ) );
	const line = ( cells ) => cells.map( ( c, k ) => k === 0 ? c.padEnd( widths[ k ] ) : c.padStart( widths[ k ] ) ).join( '  ' );
	console.log( line( head ) );
	for ( const row of rows ) console.log( line( row ) );

}

async function main() {

	const start = performance.now();
	const o = parseArgs( process.argv.slice( 2 ) );
	const cache = verifyCache( import.meta.url );
	if ( ! o.json ) cache.check();
	const worlds = o.sizes.flatMap( ( size ) => o.seeds.map( ( seed ) => ( { size, seed } ) ) );
	const threads = o.threads ?? Math.max( 1, Math.min( worlds.length, availableParallelism() - 4 ) );
	const results = await census( worlds, threads );

	const short = [];
	for ( const r of results ) for ( const c of r.census ) if ( c.groups < least( c.wanted ) ) short.push( { ...c, size: r.size, seed: r.seed } );
	const seconds = ( ( performance.now() - start ) / 1000 ).toFixed( 1 );
	if ( o.json ) {

		console.log( JSON.stringify( results.map( ( { size, seed, census } ) => ( { size, seed, census } ) ), null, '\t' ) );

	} else {

		console.log( `${ worlds.length } worlds, ${ threads } threads; each cell groups/wanted (members), ! short\n` );
		table( results );
		console.log( '' );
		for ( const s of short ) console.log( `FAIL ${ s.name } on ${ s.size } ${ s.seed }: ${ s.groups } of the ${ s.wanted } groups it wanted (at least ${ least( s.wanted ) })` );
		if ( short.length ) console.log( `     look at each short kind's \`home\` and \`route\` habitat tests in packages/island/life/SeaLife.ts against that world's terrain` );
		else console.log( 'ok   every kind got at least half the groups it wanted on every world' );
		const s = ( ms ) => `${ ( ms / 1000 ).toFixed( 1 ) } s`;
		console.log( `     done in ${ seconds } s; per world, the build ${ results.map( ( r ) => s( r.build ) ).join( ', ' ) }; the layout ${ results.map( ( r ) => s( r.layout ) ).join( ', ' ) }` );

	}
	if ( ! short.length && ! o.json ) cache.record();
	process.exit( short.length ? 1 : 0 );

}

if ( isMainThread ) await main();
