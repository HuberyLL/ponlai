// Checks that every world holds the least of each resource the game needs where people walk to it, and a beach on the open sea its first islanders wake on.
//
// It answers "can every island be played": a world whose land holds no palm, no pine or no stone
// leaves its first islanders without drink, timber or tools, whatever its look, and they wake on a
// beach by the palms. The generator
// assures each kind (the palms' `assured`, packages/island/things/palm/Place.ts; the pines' and the
// shrubs', packages/island/world/IslandPlants.ts PLANTS; Outcrops.ts OUTCROPS `least` and `near`; BambooGroves.ts GROVES `narrow`: a
// grove on every land) by a wider placement where its first leaves too few; this check counts what
// it placed, and measures the beach (Terrain.ts BEACH, `beachStart`). Run it after a change to the
// land's placement (LandPlacement.ts and what it calls), to the island's shapes, to its beach or to
// the game's start; `npm run check -- --slow` runs it.
//
// Usage:
//   node tools/island/verify-world-minimums.mjs [--seeds 1..40] [--threads n] [--force] [--beaches]
//
// Options:
//   --seeds list   the seeds, each in the three sizes: a range a..b, a list a,b,c or both (1..40)
//   --threads n    the worker threads (min( 8, cores - 4 ), one per 4 GiB of the machine's memory at
//                  most, at least 1: a world takes about 1 GB at its peak)
//   --force        runs even when these inputs passed before
//   --beaches      also prints the beaches' table (below); such a run is never skipped or recorded
//
// On each world it builds the land (WorldLand.ts `worldLand`) and the game's grid on it with every
// block of the roster standing (as a new game has them: the game's sim/grid.ts), counts the
// resources people can walk to (an open cell of the main walkable ground within REACH of a block's
// edge, as verify-walkable's `reach`) and asserts:
//   palms    at least the palms' `assured`
//   pines    at least the pines' `assured`
//   shrubs   at least the shrubs' `assured` (PLANTS.islands)
//   stones   at least OUTCROPS `least` outcrops with PIECES loose pieces or more each, and the
//            nearest of them within OUTCROPS `near` of the land's middle (Terrain.ts `landMiddle`:
//            a stone by the open ground people build on)
//   grove    a grove of GROVE culms or more: the bamboo's clumps (Resources.ts CLUMP) joined where
//            they touch, a real grove to cut, not a few strays
//   reach    every resource of the roster can be walked to
//   beach    the coast on the open sea has sand people walk on with room to lie on it (sand all
//            round within ROOM), a palm within Terrain.ts WAKE `palm` of such a place; and a new
//            game's first islanders (the game's sim/Sim.ts `newGame`, on the island's record) are
//            all on a beach's sand, within hearing of one another (the game's sim/senses.ts NEAR),
//            their start within WAKE `palm` of a palm and on the open sea's sand, not a lagoon's
// Before the worlds it plants a fault for each assertion in a copy of the first world's roster (its
// palms, pines or shrubs cut to one under the least, its outcrops' pieces taken, its outcrops moved
// out to sea, the middle moved far from them, its clumps cut to strays; its beach without room, the
// palms far from it, an islander off the sand, the islanders out of hearing, the start far from the
// palms, the start on a lagoon's beach) and sees it fail, so a check that cannot fail is seen.
//
// The beaches' table (--beaches), a row per world: a hash of the island but its start (`island`:
// its land, its terrain's draw, its walkable ground and what stands on it, so two generators'
// tables show which islands a change moved); how the coast was drawn and whether it has a lagoon;
// the area of the sand people walk on, on the open sea's coast and on a lagoon's, and of the places
// on each with room to lie (m^2); the nearest palm to such a place on the open sea's coast and on
// either (m); how far the game's start lies from the nearest sand, from the open sea's and from the
// nearest palm (m); how many of the first islanders are on the sand; and how far apart the farthest
// two are (m). Then the counts and the least, median and most over the worlds.
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files prints `skipped, these inputs passed at <commit> on
// <time>` and exits 0. Failures and interrupted runs record nothing.
//
// Output: stdout, the beaches' table when asked for, a line per world that falls short (what it
// lacks) and a summary line with the worlds' least of each count and the assertions' count; a
// failure's message on stderr.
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
import { PALMS } from '../../packages/island/things/palm/Place.ts';
import { PLANTS } from '../../packages/island/world/IslandPlants.ts';
import { OUTCROPS } from '../../packages/island/world/Outcrops.ts';
import { CLUMP } from '../../packages/island/world/Resources.ts';
import { textHash } from '../../packages/island/world/IslandRecord.ts';
import { landMiddle, TERRAIN_CELL, TERRAIN_HALF, terrainAt, terrainSample, WAKE } from '../../packages/island/world/Terrain.ts';
import { Grid, islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';
import { newGame } from '../../packages/game/sim/Sim.ts';
import { NEAR } from '../../packages/game/sim/senses.ts';

// how near a resource's edge the main ground must come (m, verify-walkable's), the loose pieces an
// outcrop holds to count (several to gather by hand), and the culms of a real grove
const REACH = 1, PIECES = OUTCROPS.loose, GROVE = 60;
const SIZES = [ 'small', 'medium', 'large' ];

// ------------------------------------------------------------------ what a world holds

// What of `roster` people can walk to on `grid`: the count of each kind, the outcrops with their
// loose pieces and distances from the land's `middle`, the largest grove's culms and the resources
// out of reach.
function holdings( roster, outcrops, grid, middle ) {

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
		else if ( r.kind === 'stone' ) held.stones.push( { pieces: pieces.get( r.id ) ?? 0, from: Math.hypot( r.x - middle.x, r.z - middle.z ) } );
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

// ------------------------------------------------------------------ the beach

// how far round a place on the sand the sand reaches for three people to lie there, and how far
// past the waterline a beach's water is read, the open sea's or a lagoon's (m: the start's own,
// Terrain.ts WAKE)
const ROOM = WAKE.room, OFF = WAKE.off;
// how near the middle of a cell of the open sea's sand the start lies when it lies on that sand (m:
// a ground cell is half a metre)
const ON = 1;

// The beaches of a land as people walk them, and a new game's first islanders on it. A beach cell
// is a cell of the game's main ground with sand on top (Terrain.ts `sandTop`); it is the outer
// coast's or a lagoon's by the water it faces. Areas in m^2, distances in m (null where there is
// nothing to measure to).
function beachOf( land ) {

	const fp = land.footprint, g = land.grids.terrain, s = terrainSample(), n = Math.round( 2 * TERRAIN_HALF / TERRAIN_CELL ) + 1;
	const record = islandRecordOf( land ), sim = newGame( recordInput( record, land.land, land.grids ) ), grid = sim.grid, { cols, size } = grid;
	const lagoonAt = ( x, z ) => g.lagoon[ Math.round( ( z + TERRAIN_HALF ) / TERRAIN_CELL ) * n + Math.round( ( x + TERRAIN_HALF ) / TERRAIN_CELL ) ] > 0.5;
	// 1 the outer coast's sand, 2 a lagoon's
	const sand = new Uint8Array( grid.top.length ), cells = [ [], [], [] ];
	for ( let k = 0; k < sand.length; k ++ ) {

		if ( ! grid.open[ k ] || grid.region[ k ] !== grid.main ) continue;
		const x = grid.centreX( k ), z = grid.centreZ( k ), d = fp.dist( x, z );
		if ( terrainAt( g, d, x, z, s ).sandTop <= 0.5 ) continue;
		const e = 0.5, gx = fp.dist( x + e, z ) - fp.dist( x - e, z ), gz = fp.dist( x, z + e ) - fp.dist( x, z - e ), l = Math.hypot( gx, gz ) || 1;
		sand[ k ] = lagoonAt( x + gx / l * ( OFF - d ), z + gz / l * ( OFF - d ) ) ? 2 : 1;
		cells[ sand[ k ] ].push( k );

	}
	// the cells with the sand of their own beach all round them
	const r = Math.ceil( ROOM / size ), room = [ [], [], [] ];
	for ( const side of [ 1, 2 ] ) for ( const k of cells[ side ] ) {

		let whole = true;
		for ( let dj = - r; dj <= r && whole; dj ++ ) for ( let di = - r; di <= r && whole; di ++ ) if ( ( di * di + dj * dj ) * size * size <= ROOM * ROOM && sand[ k + dj * cols + di ] !== side ) whole = false;
		if ( whole ) room[ side ].push( k );

	}
	const from = ( p, list ) => list.reduce( ( least, k ) => Math.min( least, Math.hypot( grid.centreX( k ) - p.x, grid.centreZ( k ) - p.z ) ), Infinity );
	const metres = ( v ) => Number.isFinite( v ) ? Math.round( v * 10 ) / 10 : null;
	const palms = land.placed.resources.filter( ( q ) => q.kind === 'palm' ), people = sim.state.villagers.map( ( v ) => v.pos );
	let apart = 0;
	for ( const a of people ) for ( const b of people ) apart = Math.max( apart, Math.hypot( a.x - b.x, a.z - b.z ) );
	const { draw } = g;
	return {
		// the island but its start: its land, its terrain's draw, its walkable ground and what stands on it
		island: textHash( JSON.stringify( { ...record, start: null } ) ),
		coast: draw.around ? 'around' : draw.bare ? 'bare' : 'stretch', lagoon: g.lagoon.some( ( v ) => v > 0.5 ),
		outer: cells[ 1 ].length * size * size, inner: cells[ 2 ].length * size * size, outerRoom: room[ 1 ].length * size * size, innerRoom: room[ 2 ].length * size * size,
		// the palm nearest a place to lie on the outer beach, and on any
		palmOuter: metres( Math.min( ...palms.map( ( p ) => from( p, room[ 1 ] ) ) ) ), palmAny: metres( Math.min( ...palms.map( ( p ) => from( p, [ ...room[ 1 ], ...room[ 2 ] ] ) ) ) ),
		// the first islanders: how far the start lies from the sand, how many of them are on it, how
		// far apart the farthest two are, and how far the start is from the nearest palm
		startSand: metres( from( grid.start, [ ...cells[ 1 ], ...cells[ 2 ] ] ) ), startOuter: metres( from( grid.start, cells[ 1 ] ) ),
		onSand: people.filter( ( p ) => sand[ grid.indexAt( p.x, p.z ) ] > 0 ).length, people: people.length, apart: metres( apart ),
		startPalm: metres( Math.min( ...palms.map( ( p ) => Math.hypot( p.x - grid.start.x, p.z - grid.start.z ) ) ) ),
	};

}

// What a world's holdings lack (an empty list when nothing).
function short( held ) {

	const wrong = [], stones = held.stones.filter( ( s ) => s.pieces >= PIECES );
	if ( held.palm < PALMS.assured ) wrong.push( `palms ${ held.palm }, under ${ PALMS.assured }` );
	if ( held.pine < PLANTS.pines.assured ) wrong.push( `pines ${ held.pine }, under ${ PLANTS.pines.assured }` );
	if ( held.shrub < PLANTS.islands.assured ) wrong.push( `shrubs ${ held.shrub }, under ${ PLANTS.islands.assured }` );
	if ( stones.length < OUTCROPS.least ) wrong.push( `outcrops of ${ PIECES } pieces or more ${ stones.length }, under ${ OUTCROPS.least }` );
	const nearest = Math.min( ...stones.map( ( s ) => s.from ) );
	if ( stones.length > 0 && nearest > OUTCROPS.near ) wrong.push( `the nearest outcrop ${ nearest.toFixed( 1 ) } m from the land's middle, over ${ OUTCROPS.near }` );
	if ( held.grove < GROVE ) wrong.push( `the largest grove ${ held.grove } culms, under ${ GROVE }` );
	if ( held.unreached.length ) wrong.push( `out of reach: ${ held.unreached.join( ', ' ) }` );
	const b = held.beach;
	if ( b.outerRoom <= 0 ) wrong.push( `no sand on the open sea's coast with room to lie on (${ b.outer } m^2 of sand there)` );
	else if ( b.palmOuter === null || b.palmOuter > WAKE.palm ) wrong.push( `the nearest palm ${ b.palmOuter ?? 'none' } m from a place to lie on the open sea's beach, over ${ WAKE.palm }` );
	if ( b.onSand < b.people ) wrong.push( `${ b.people - b.onSand } of the ${ b.people } first islanders wake off the sand` );
	if ( b.apart > NEAR ) wrong.push( `the first islanders wake ${ b.apart } m apart, over the ${ NEAR } m they hear one another within` );
	if ( b.outerRoom > 0 && ( b.startOuter === null || b.startOuter > ON ) ) wrong.push( `the start ${ b.startOuter ?? 'nowhere near' } m from the open sea's sand, over ${ ON }: it lies on a lagoon's beach or off the sand` );
	if ( b.startPalm === null || b.startPalm > WAKE.palm ) wrong.push( `the start ${ b.startPalm ?? 'no palm' } m from the nearest palm, over ${ WAKE.palm }` );
	return wrong;

}

// The land of a world, its grid with the roster's blocks standing, and its holdings.
function world( seed, size ) {

	const land = worldLand( seed, size ), roster = land.placed.resources;
	const grid = new Grid( { land: land.land, grids: land.grids, resources: roster } );
	grid.obstructAll( roster.flatMap( ( r ) => r.blocks ?? [] ) );
	return { land, grid, held: { ...holdings( roster, land.placed.outcrops, grid, landMiddle( land.grids.terrain ) ), beach: beachOf( land ) } };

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
	fails( short( held( ( h ) => h.palm = PALMS.assured - 1 ) ), 'a palm too few' );
	fails( short( held( ( h ) => h.pine = PLANTS.pines.assured - 1 ) ), 'a pine too few' );
	fails( short( held( ( h ) => h.shrub = PLANTS.islands.assured - 1 ) ), 'a shrub too few' );
	fails( short( held( ( h ) => h.stones.forEach( ( s ) => s.pieces = PIECES - 1 ) ) ), 'the outcrops\' pieces taken' );
	fails( short( held( ( h ) => h.grove = GROVE - 1 ) ), 'a grove a culm short' );
	const outcrops = first.land.placed.outcrops;
	const middle = landMiddle( first.land.grids.terrain ), beach = first.held.beach, on = ( h ) => ( { ...h, beach } );
	fails( short( on( holdings( roster.map( ( r ) => r.kind === 'stone' ? { ...r, x: - 250, blocks: r.blocks.map( ( b ) => ( { ...b, x: - 250 } ) ) } : r ), outcrops, first.grid, middle ) ) ), 'the outcrops out at sea' );
	fails( short( on( holdings( roster.filter( ( r, k ) => r.kind !== 'bamboo' || k % 9 === 0 ), outcrops, first.grid, middle ) ) ), 'the clumps cut to strays' );
	fails( short( on( holdings( roster, outcrops, first.grid, { x: middle.x + 400, z: middle.z } ) ) ), 'the middle far from every outcrop' );
	fails( short( held( ( h ) => h.beach.outerRoom = 0 ) ), 'a beach without room to lie on' );
	fails( short( held( ( h ) => h.beach.palmOuter = WAKE.palm + 1 ) ), 'the palms far from the beach' );
	fails( short( held( ( h ) => h.beach.onSand -- ) ), 'an islander off the sand' );
	fails( short( held( ( h ) => h.beach.apart = NEAR + 1 ) ), 'the islanders out of hearing' );
	fails( short( held( ( h ) => h.beach.startPalm = WAKE.palm + 1 ) ), 'the start far from the palms' );
	fails( short( held( ( h ) => h.beach.startOuter = 20 ) ), 'the start on a lagoon\'s beach' );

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

// The beaches' table (`--beaches`): a row per world and the counts over them.
function beachTable( jobs, results ) {

	const columns = [ 'island', 'coast', 'lagoon', 'outer', 'outerRoom', 'inner', 'innerRoom', 'palmOuter', 'palmAny', 'startSand', 'startOuter', 'startPalm', 'onSand', 'apart' ];
	console.log( [ 'seed', 'size', ...columns ].join( '\t' ) );
	jobs.forEach( ( { seed, size }, k ) => {

		const b = results[ k ].beach;
		console.log( [ seed, size, ...columns.map( ( c ) => c === 'lagoon' ? ( b.lagoon ? 'yes' : 'no' ) : c === 'onSand' ? `${ b.onSand }/${ b.people }` : b[ c ] ?? '-' ) ].join( '\t' ) );

	} );
	const all = results.map( ( r ) => r.beach ), count = ( test ) => all.filter( test ).length;
	const span = ( key, list = all ) => {

		const v = list.map( ( b ) => b[ key ] ).filter( ( x ) => x !== null ).sort( ( a, b ) => a - b );
		return v.length ? `${ v[ 0 ] } .. ${ v[ v.length >> 1 ] } .. ${ v[ v.length - 1 ] }` : '-';

	};
	const withOuter = all.filter( ( b ) => b.outerRoom > 0 );
	console.log( `beaches: of ${ all.length } worlds, ${ count( ( b ) => b.outer === 0 ) } have no sand on the outer coast (${ count( ( b ) => b.outer === 0 && b.inner > 0 ) } of them a lagoon's alone, ${ count( ( b ) => b.outer === 0 && b.inner === 0 ) } none at all) and ${ count( ( b ) => b.outerRoom === 0 ) } no room to lie on it` );
	console.log( `beaches: coasts ${ [ 'around', 'stretch', 'bare' ].map( ( c ) => `${ c } ${ count( ( b ) => b.coast === c ) }` ).join( ', ' ) }; with a lagoon ${ count( ( b ) => b.lagoon ) }` );
	console.log( `beaches: where the outer coast has sand, least .. median .. most: its area ${ span( 'outer', withOuter ) } m^2, the nearest palm to a place to lie on it ${ span( 'palmOuter', withOuter ) } m` );
	console.log( `beaches: the start to the nearest sand ${ span( 'startSand' ) } m, to the outer coast's ${ span( 'startOuter', withOuter ) } m, to the nearest palm ${ span( 'startPalm' ) } m; worlds with all the first islanders on the sand ${ count( ( b ) => b.onSand === b.people ) }; the farthest two of them ${ span( 'apart' ) } m apart (they hear one another within ${ NEAR } m)` );

}

async function main() {

	const argument = ( name, fallback ) => {

		const i = process.argv.indexOf( name );
		return i < 0 ? fallback : process.argv[ i + 1 ];

	};
	const seeds = seedList( argument( '--seeds', '1..40' ) ), threads = Number( argument( '--threads', String( defaultThreads() ) ) );
	const known = [ '--seeds', '--threads', '--force', '--beaches' ], beaches = process.argv.includes( '--beaches' );
	if ( ! seeds?.length || ! Number.isInteger( threads ) || threads < 1 || process.argv.slice( 2 ).some( ( a, k, all ) => a.startsWith( '--' ) ? ! known.includes( a ) : ! [ '--seeds', '--threads' ].includes( all[ k - 1 ] ) ) ) {

		console.error( 'usage: node tools/island/verify-world-minimums.mjs [--seeds 1..40] [--threads n] [--force] [--beaches]' );
		process.exit( 2 );

	}
	const cache = verifyCache( import.meta.url );
	// (the beaches' table is what a run with it is for: never skipped)
	if ( ! beaches ) cache.check();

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

	if ( beaches ) beachTable( jobs, results );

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
	if ( ! beaches ) cache.record();

}

if ( isMainThread ) await main();
