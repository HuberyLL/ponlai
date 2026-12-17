// Checks that every world holds the least of each resource the game needs, each where people walk to it from the start.
//
// It answers "can every island be played": a world whose land holds no palm, no pine or no stone
// leaves its first islanders without drink, timber or tools, whatever its look. The generator
// assures each kind (packages/island/world/IslandPlants.ts PLANTS: the palms', the pines' and the
// shrubs' `assured`; Outcrops.ts OUTCROPS `least` and `near`; BambooGroves.ts GROVES `narrow`: a
// grove on every land) by a wider placement where its first leaves too few; this check counts what
// it placed. Run it after a change to the land's placement (LandPlacement.ts and what it calls) or
// to the island's shapes; `npm run check -- --full` runs it.
//
// Usage:
//   node tools/island/verify-world-minimums.mjs [--seeds 1..40] [--threads n] [--force]
//
// Options:
//   --seeds list   the seeds, each in the three sizes: a range a..b, a list a,b,c or both (1..40)
//   --threads n    the worker threads (min( 8, cores - 4 ), one per 4 GiB of the machine's memory at
//                  most, at least 1: a world takes about 1 GB at its peak)
//   --force        runs even when these inputs passed before
//
// On each world it builds the land (WorldLand.ts `worldLand`) and the game's grid on it with every
// block of the roster standing (as a new game has them: the game's sim/grid.ts), counts the
// resources people can walk to (an open cell of the main walkable ground within REACH of a block's
// edge, as verify-walkable's `reach`) and asserts:
//   palms    at least the palms' `assured`
//   pines    at least the pines' `assured`
//   shrubs   at least the shrubs' `assured` (PLANTS.islands)
//   stones   at least OUTCROPS `least` outcrops with PIECES loose pieces or more each, and the
//            nearest of them within OUTCROPS `near` of the start (the first is a short walk away)
//   grove    a grove of GROVE culms or more: the bamboo's clumps (Resources.ts CLUMP) joined where
//            they touch, a real grove to cut, not a few strays
//   reach    every resource of the roster can be walked to
// Before the worlds it plants a fault for each assertion in a copy of the first world's roster (its
// palms, pines or shrubs cut to one under the least, its outcrops' pieces taken, its outcrops moved
// out to sea, the start moved far from them, its clumps cut to strays) and sees it fail, so a check
// that cannot fail is seen.
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files prints `skipped, these inputs passed at <commit> on
// <time>` and exits 0. Failures and interrupted runs record nothing.
//
// Output: stdout, a line per world that falls short (what it lacks) and a summary line with the
// worlds' least of each count and the assertions' count; a failure's message on stderr.
//
// GPU lock and browser: neither; plain node, CPU only, node strips the imported TypeScript itself.
//
// Cost: a few seconds a world, spread over the worker threads (the 120 worlds of the default seeds
// take one and a half to two minutes on eight threads, at a peak of about 4.5 GB resident); a
// recorded pass only hashes the sources.
//
// Exit codes: 0 every world holds its least, or the run was skipped; 1 a world falls short; 2 bad
// usage.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { availableParallelism, totalmem } from 'node:os';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { assert, assertions } from '../kit/assert-count.mjs';
import { verifyCache } from './verify-cache.mjs';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { PLANTS } from '../../packages/island/world/IslandPlants.ts';
import { OUTCROPS } from '../../packages/island/world/Outcrops.ts';
import { CLUMP } from '../../packages/island/world/Resources.ts';
import { Grid } from '../../packages/game/sim/grid.ts';

// how near a resource's edge the main ground must come (m, verify-walkable's), the loose pieces an
// outcrop holds to count (several to gather by hand), and the culms of a real grove
const REACH = 1, PIECES = OUTCROPS.loose, GROVE = 60;
const SIZES = [ 'small', 'medium', 'large' ];

// ------------------------------------------------------------------ what a world holds

// What of `roster` people can walk to on `grid` from the start: the count of each kind, the
// outcrops with their loose pieces and distances from the start, the largest grove's culms and the
// resources out of reach.
function holdings( roster, outcrops, grid ) {

	const reach = ( r ) => ( r.blocks?.length ? r.blocks : [ { x: r.x, z: r.z, r: 0 } ] ).some( ( b ) => grid.nearestOpen( grid.indexAt( b.x, b.z ), Math.ceil( ( b.r + REACH ) / grid.size ), grid.main ) >= 0 );
	const held = { palm: 0, pine: 0, shrub: 0, stones: [], grove: 0, unreached: [] };
	const pieces = new Map( outcrops.map( ( o ) => [ `stone:${ o.i },${ o.j }`, o.stones.filter( ( s ) => ! s.block ).length ] ) );
	const clumps = new Map();
	for ( const r of roster ) {

		if ( ! reach( r ) ) {

			held.unreached.push( r.id );
			continue;

		}
		if ( r.kind === 'bamboo' ) clumps.set( r.id, r.full );
		else if ( r.kind === 'stone' ) held.stones.push( { pieces: pieces.get( r.id ) ?? 0, from: Math.hypot( r.x - grid.start.x, r.z - grid.start.z ) } );
		else if ( r.kind in held ) held[ r.kind ] ++;

	}
	// the groves: clumps joined where they touch (a clump's eight neighbours)
	const seen = new Set();
	for ( const id of clumps.keys() ) {

		if ( seen.has( id ) ) continue;
		let culms = 0;
		const queue = [ id ];
		seen.add( id );
		while ( queue.length ) {

			const at = queue.pop(), [ I, J ] = at.slice( 'bamboo:'.length ).split( ',' ).map( Number );
			culms += clumps.get( at );
			for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

				const next = `bamboo:${ I + di },${ J + dj }`;
				if ( clumps.has( next ) && ! seen.has( next ) ) {

					seen.add( next );
					queue.push( next );

				}

			}

		}
		held.grove = Math.max( held.grove, culms );

	}
	return held;

}

// What a world's holdings lack (an empty list when nothing).
function short( held ) {

	const wrong = [], stones = held.stones.filter( ( s ) => s.pieces >= PIECES );
	if ( held.palm < PLANTS.palms.assured ) wrong.push( `palms ${ held.palm }, under ${ PLANTS.palms.assured }` );
	if ( held.pine < PLANTS.pines.assured ) wrong.push( `pines ${ held.pine }, under ${ PLANTS.pines.assured }` );
	if ( held.shrub < PLANTS.islands.assured ) wrong.push( `shrubs ${ held.shrub }, under ${ PLANTS.islands.assured }` );
	if ( stones.length < OUTCROPS.least ) wrong.push( `outcrops of ${ PIECES } pieces or more ${ stones.length }, under ${ OUTCROPS.least }` );
	const nearest = Math.min( ...stones.map( ( s ) => s.from ) );
	if ( stones.length > 0 && nearest > OUTCROPS.near ) wrong.push( `the nearest outcrop ${ nearest.toFixed( 1 ) } m from the start, over ${ OUTCROPS.near }` );
	if ( held.grove < GROVE ) wrong.push( `the largest grove ${ held.grove } culms, under ${ GROVE }` );
	if ( held.unreached.length ) wrong.push( `out of reach: ${ held.unreached.join( ', ' ) }` );
	return wrong;

}

// The land of a world, its grid with the roster's blocks standing, and its holdings.
function world( seed, size ) {

	const land = worldLand( seed, size ), roster = land.placed.resources;
	const grid = new Grid( { land: land.land, grids: land.grids, resources: roster } );
	grid.obstructAll( roster.flatMap( ( r ) => r.blocks ?? [] ) );
	return { land, grid, held: holdings( roster, land.placed.outcrops, grid ) };

}

// The planted faults, each in a copy of the holdings of `seed`'s medium world (built here and let
// go before the worlds are built).
function plantFaults( seed ) {

	const first = world( seed, 'medium' ), roster = first.land.placed.resources;
	assert.deepEqual( short( first.held ), [], `${ seed } medium falls short, so the faults cannot be planted on it: ${ short( first.held ).join( '; ' ) }` );
	const fails = ( wrong, fault ) => assert.ok( wrong.length > 0, `the check missed a planted fault: ${ fault }` );
	const held = ( change ) => {

		const copy = structuredClone( first.held );
		change( copy );
		return copy;

	};
	fails( short( held( ( h ) => h.palm = PLANTS.palms.assured - 1 ) ), 'a palm too few' );
	fails( short( held( ( h ) => h.pine = PLANTS.pines.assured - 1 ) ), 'a pine too few' );
	fails( short( held( ( h ) => h.shrub = PLANTS.islands.assured - 1 ) ), 'a shrub too few' );
	fails( short( held( ( h ) => h.stones.forEach( ( s ) => s.pieces = PIECES - 1 ) ) ), 'the outcrops\' pieces taken' );
	fails( short( held( ( h ) => h.grove = GROVE - 1 ) ), 'a grove a culm short' );
	const outcrops = first.land.placed.outcrops;
	fails( short( holdings( roster.map( ( r ) => r.kind === 'stone' ? { ...r, x: - 250, blocks: r.blocks.map( ( b ) => ( { ...b, x: - 250 } ) ) } : r ), outcrops, first.grid ) ), 'the outcrops out at sea' );
	fails( short( holdings( roster.filter( ( r, k ) => r.kind !== 'bamboo' || k % 9 === 0 ), outcrops, first.grid ) ), 'the clumps cut to strays' );
	const far = Object.create( first.grid, { start: { value: { x: first.grid.start.x + 400, z: first.grid.start.z } } } );
	fails( short( holdings( roster, outcrops, far ) ), 'the start far from every outcrop' );

}

// ------------------------------------------------------------------ the workers

if ( ! isMainThread ) {

	parentPort.on( 'message', ( { id, seed, size } ) => {

		const t0 = performance.now(), { held } = world( seed, size );
		parentPort.postMessage( { id, held, ms: performance.now() - t0 } );

	} );

}

// ------------------------------------------------------------------ the run

// the worker threads by default: min( 8, cores - 4 ), and no more than one per MEMORY of the
// machine's memory, at least 1
const MEMORY = 4 * 2 ** 30;
const defaultThreads = () => Math.max( 1, Math.min( 8, availableParallelism() - 4, Math.floor( totalmem() / MEMORY ) ) );

function seedList( text ) {

	const seeds = [];
	for ( const part of text.split( ',' ) ) {

		const m = /^(-?\d+)(?:\.\.(-?\d+))?$/.exec( part );
		if ( ! m ) return null;
		for ( let s = Number( m[ 1 ] ); s <= Number( m[ 2 ] ?? m[ 1 ] ); s ++ ) seeds.push( s );

	}
	return seeds;

}

async function main() {

	const argument = ( name, fallback ) => {

		const i = process.argv.indexOf( name );
		return i < 0 ? fallback : process.argv[ i + 1 ];

	};
	const seeds = seedList( argument( '--seeds', '1..40' ) ), threads = Number( argument( '--threads', String( defaultThreads() ) ) );
	const known = [ '--seeds', '--threads', '--force' ];
	if ( ! seeds?.length || ! Number.isInteger( threads ) || threads < 1 || process.argv.slice( 2 ).some( ( a, k, all ) => a.startsWith( '--' ) ? ! known.includes( a ) : ! [ '--seeds', '--threads' ].includes( all[ k - 1 ] ) ) ) {

		console.error( 'usage: node tools/island/verify-world-minimums.mjs [--seeds 1..40] [--threads n] [--force]' );
		process.exit( 2 );

	}
	const cache = verifyCache( import.meta.url );
	cache.check();

	plantFaults( seeds[ 0 ] );

	// the worlds, on the pool
	const workers = Array.from( { length: threads }, () => new Worker( fileURLToPath( import.meta.url ) ) );
	const jobs = seeds.flatMap( ( seed ) => SIZES.map( ( size ) => ( { seed, size } ) ) ), results = new Array( jobs.length );
	const t0 = performance.now();
	await Promise.all( workers.map( ( worker ) => new Promise( ( resolve, reject ) => {

		const next = () => {

			const id = results.findIndex( ( r, k ) => r === undefined && ! jobs[ k ].taken );
			if ( id < 0 ) return void resolve();
			jobs[ id ].taken = true;
			worker.postMessage( { id, ...jobs[ id ] } );

		};
		worker.on( 'message', ( reply ) => {

			results[ reply.id ] = reply.held;
			next();

		} );
		worker.on( 'error', reject );
		next();

	} ) ) );
	for ( const worker of workers ) await worker.terminate();

	let failed = 0;
	const least = { palm: Infinity, pine: Infinity, shrub: Infinity, stones: Infinity, grove: Infinity };
	jobs.forEach( ( { seed, size }, k ) => {

		const h = results[ k ], wrong = short( h );
		for ( const kind of [ 'palm', 'pine', 'shrub', 'grove' ] ) least[ kind ] = Math.min( least[ kind ], h[ kind ] );
		least.stones = Math.min( least.stones, h.stones.filter( ( s ) => s.pieces >= PIECES ).length );
		if ( wrong.length === 0 ) return;
		failed ++;
		console.error( `FAIL ${ seed } ${ size }: ${ wrong.join( '; ' ) }` );

	} );
	const leastText = `the least: ${ least.palm } palms, ${ least.pine } pines, ${ least.shrub } shrubs, ${ least.stones } outcrops, a grove of ${ least.grove } culms`;
	if ( failed ) {

		console.error( `FAIL ${ failed } of ${ jobs.length } worlds fall short (${ leastText })` );
		process.exit( 1 );

	}
	console.log( `ok   every world holds its least, each where people walk to it (${ jobs.length } worlds in ${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 0 ) } s on ${ threads } threads; ${ leastText }; ${ assertions() } assertions)` );
	cache.record();

}

if ( isMainThread ) await main();
