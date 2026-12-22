// Checks that every kind of the sea's swimmers gets its groups on worlds of every size.
//
// It answers "does every kind of swimming animal get the groups its habitat asks for, on every
// size of world": a kind whose habitat test is too narrow for the terrain finds no route and
// silently gets no group, which nothing on screen points to until someone looks for the animal.
// Run it after a change to the sea's life (packages/island/life/) or to the sea floor's generator
// (packages/island/world/Terrain.ts, Reef.ts); `npm run check -- --slow` runs it.
//
// With `--schools` it also answers "does every stepped run (each fish school, packages/island/life/
// Schools.ts; each group of large swimmers, Pack.ts) run the same each way and stay in its water;
// does every school hold together; does every course keep its bends and its clearance; does any
// kind's body shiver as the frames draw it".
//
// With `--birds` it also answers "does every flight of the seabirds fly on every world, the same
// however the frames fall, clear of the land, the sea and the plants' crowns, drawn without a
// stutter, and do their birds perch, plunge, float and flee as they should" (below).
//
// With `--crabs` it also answers "do the shore's crabs live on every world with a beach or a wooded
// coast, the same however the frames fall, out of the water, by day and by night as their species
// do, drawn without a stutter, and do they hide or stand guard from someone walking up" (below).
//
// With `--ecology` it answers "how dense is the sea's life, and what does the game's view of it
// show": a census over a day, below.
//
// Usage:
//   node tools/island/verify-sea-life.mjs [--sizes small,medium,large] [--seeds 1,2,3] [--schools] [--birds] [--crabs] [--span s] [--ecology [--day s] [--days n]] [--threads n] [--json] [--force]
//
// Options:
//   --sizes a,b     the world sizes built (small,medium,large)
//   --seeds a,b     the seeds built at every size (1,2,3)
//   --schools       also runs the schools' simulation on each world (below)
//   --birds         also runs the birds' simulation on each world (below)
//   --crabs         also runs the shore's crabs' simulation on each world (below)
//   --span s        the scene seconds each run of the schools, the birds or the crabs lasts (60)
//   --ecology       also takes the ecology's census on each world (below); never recorded as a pass
//   --day s         the scene seconds of the census's day (1440, the scene clock's default day)
//   --days n        the days the census runs (1): the minds' longest stretches starving and awake need several
//   --threads n     the worker threads (the cores less a quarter of them, at most 4 left: 14 of 18, 3 of 4)
//   --json          prints the census as JSON (one entry per world) instead of the table; always runs
//   --force         runs even when these inputs passed before
//
// The stepped runs (`--schools`) run each world's schools and large swimmers several ways for
// `--span` seconds (twice at 60 frames a second, at uneven frames, a scene jump, a sighted view),
// which must end bit for bit the same, and sample them for strays, broken schools, stuck groups and
// courses that bend too tight or run out of water; the first run's every frame is read as it is
// drawn, for the bodies' shivers, the headings' swings and the members held while they swim. The
// ecology's census (`--ecology`) runs the sea's life over a day and reads its density, spread,
// views and minds against the design's standards.
// The birds' runs (`--birds`) run the seabirds as the schools are run and sample their clearance,
// perches, beaches, scares and drawn motion. The crabs' runs (`--crabs`) run the shore's crabs and
// lobsters (packages/island/life/crabs/CrabsMotion.ts) as the birds are run, at noon and at midnight,
// and sample where they stand, what they do, how they take a scare and their drawn motion. What
// each holds, constant by constant:
// docs/reference/sea-life-check.md.
//
// Each world (a size and a seed) is built as the page builds it, on one pool of worker threads for
// every world: its land, then each of its chunks on whichever worker is free, then the chunks merged
// (packages/island/world/WorldChunks.ts; the contact shade off, which changes only the shading the
// habitat does not read). Its habitat (SeaHabitat.ts) is then laid out by the sea's life without
// drawing anything (SeaLayout.ts `seaLifeCensus`), its modules (the birds' and the crabs' too,
// with `--birds` and `--crabs`) loaded through Vite's SSR loader.
//
// The table has a row per kind and a column per world, each cell `groups/wanted (members)`: the
// groups the kind asks for on that world, the groups its routes gave it and their members. A kind
// is short on a world when it asked for at least one group and got fewer than half of them
// (rounded down, at least 1); a kind that asks for none (no seagrass meadow, no reef) passes.
// Each short kind is named with its world; the fault lies in its `home` and `route` habitat tests
// in packages/island/life/SeaKinds.ts, read against the world's terrain (tools/island/top-view.mjs, tools/island/sea-map.mjs).
//
// Output: stdout, the table (or the JSON), then a line per short kind and the run's time. GPU lock
// and browser: neither (docs/reference/gpu-lock.md): plain node, CPU only (three's WebGPU build is
// imported, never run on a GPU).
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files prints one line and exits 0 without building a world.
// It fails before anything else when a source it loads imports shader code (`refuseShaders` there).
//
// Cost: each world's chunks spread over the pool, then its layout, runs and census on one worker
// (the chunks on the pool took the nine worlds' run to about two thirds of one thread's a world).
//
// Exit codes: 0 every kind got its groups on every world (and with `--schools`, every stepped run
// and route passed, and with `--ecology` every group's needs); 1 a kind is short, a run, a route or
// a need failed, or a source it loads imports shader code; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs'; // first: the worlds are built here, CPU-heavy
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { ROOT } from '../kit/root.mjs';
import { buildLand } from '../../packages/island/world/chunkWorker.ts';
import { mergeChunks, surfaceHeights } from '../../packages/island/world/ChunkMerge.ts';
import { buildChunk, landField, landWindow } from '../../packages/island/world/Chunks.ts';
import { SEA_LEVEL } from '../../packages/island/world/ChunkDerived.ts';
import { LandLattice } from '../../packages/island/world/LandLattice.ts';
import { beachShare } from '../../packages/island/world/Terrain.ts';
import { simplifierReady } from '../../packages/island/world/IslandSimplify.ts';
import { PALMS } from '../../packages/island/things/palm/Place.ts';
import { refuseShaders, verifyCache } from './verify-cache.mjs';

const SIZES = [ 'small', 'medium', 'large' ];

// Every buffer under a value, once each, to transfer it (a chunk's and a land's replies hold no view
// of a module-level array: packages/island/world/chunkWorker.ts, which posts them the same way).
function buffersOf( value, out = new Set() ) {

	if ( ArrayBuffer.isView( value ) ) out.add( value.buffer );
	else if ( value && typeof value === 'object' ) for ( const v of Object.values( value ) ) buffersOf( v, out );
	return [ ...out ];

}

// ------------------------------------------------------------------ the worker

// A job, one at a time in the order they came: a world's land (`land`, chunkWorker.ts `buildLand`),
// one of its chunks from its window (`chunk`, Chunks.ts `buildChunk`), or a world whose chunks are all
// built (`life`): merged as the page merges them (ChunkMerge.ts `mergeChunks`), its habitat laid
// out and censused, its schools run and (`--ecology`) its day's census taken. The sea's life's
// modules (SeaHabitat.ts, SeaLayout.ts, SeaMotion.ts: none of them draws) load on a worker's first
// `life` job, through Vite's SSR loader (they import modules with constructor parameter properties,
// which node's type stripping cannot erase).
if ( ! isMainThread ) {

	// the island's simplifier (wasm) is ready before any chunk is built
	await simplifierReady;
	let life = null;
	const load = async () => {

		const { createServer } = await import( 'vite' );
		const server = await createServer( {
			root: `${ ROOT }/`, configFile: false, logLevel: 'error', appType: 'custom',
			server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
		} );
		const { SeaHabitat } = await server.ssrLoadModule( '/packages/island/life/SeaHabitat.ts' );
		const { seaLifeCensus, reefPatches, coastStations, PERCEIVE } = await server.ssrLoadModule( '/packages/island/life/SeaLayout.ts' );
		const { SeaLifeMotion, nightShare, DRAWN } = await server.ssrLoadModule( '/packages/island/life/SeaMotion.ts' );
		const { sunElevationAt } = await server.ssrLoadModule( '/packages/render/sky/SunPath.ts' );
		const { ISLAND_TOP } = await server.ssrLoadModule( '/packages/island/world/WorldShapes.ts' );
		const { BirdsMotion, plantStands } = await server.ssrLoadModule( '/packages/island/life/birds/BirdsMotion.ts' );
		const { plantIsland } = await server.ssrLoadModule( '/packages/island/world/IslandPlants.ts' );
		const { setGroveLand } = await server.ssrLoadModule( '/packages/island/world/BambooGroves.ts' );
		const { CANOPY: canopy } = await server.ssrLoadModule( '/packages/island/life/birds/BirdPerches.ts' );
		const { SAMPLE: sample, MODE: mode } = await server.ssrLoadModule( '/packages/island/life/birds/Flight.ts' );
		const { plantSites } = await server.ssrLoadModule( '/packages/island/world/BambooSites.ts' );
		const { CrabsMotion } = await server.ssrLoadModule( '/packages/island/life/crabs/CrabsMotion.ts' );
		const { shoreLandOf, DRY, WET } = await server.ssrLoadModule( '/packages/island/life/crabs/ShoreHomes.ts' );
		const { LOBSTER_DEEP, SAMPLE: crabSample } = await server.ssrLoadModule( '/packages/island/life/crabs/ShoreCrabs.ts' );
		await server.close();
		CANOPY = canopy;
		SAMPLE = sample;
		UNDER = mode.UNDER;
		return { SeaHabitat, seaLifeCensus, SeaLifeMotion, DRAWN, BirdsMotion, plantSites, plantIsland, plantStands, setGroveLand, CrabsMotion, shoreLandOf, shoreLevels: { DRY, WET, DEEP: LOBSTER_DEEP, YAW: crabSample.YAW }, elevation: sunElevationAt, eco: { elevation: sunElevationAt, nightShare, pivotY: ISLAND_TOP, reefPatches, coastStations, perceive: PERCEIVE } };

	};
	const run = async ( job ) => {

		const t0 = performance.now();
		if ( job.kind === 'land' ) {

			const land = buildLand( job.seed, job.size );
			const reply = { land, ms: performance.now() - t0 };
			parentPort.postMessage( reply, buffersOf( reply ) );

		} else if ( job.kind === 'chunk' ) {

			// (as tools/island/world-node.mjs `generateWorld` builds it: the contact shade off, which
			// changes only the shading the habitat does not read)
			const chunk = buildChunk( job.window, job.ci, job.cj, { contactOcclusion: false } );
			const reply = { chunk, ms: performance.now() - t0 };
			parentPort.postMessage( reply, buffersOf( reply ) );

		} else {

			life ??= await load();
			const t1 = performance.now();
			const world = mergeChunks( job.land, job.chunks );
			const t2 = performance.now();
			const habitat = new life.SeaHabitat( world, job.size );
			const census = life.seaLifeCensus( habitat );
			const t3 = performance.now();
			const motion = job.schools ? schoolRuns( habitat, life.SeaLifeMotion, job.span, life.DRAWN ) : null;
			const eco = job.ecology ? ecologyRun( habitat, life.SeaLifeMotion, { ...life.eco, day: job.day, days: job.days } ) : null;
			// (what stands over the land as the page gives it: the bamboo, the pines, the palms, and
			// the coconut crabs' trees; the groves follow the land, which the page sets before it
			// plants: IslandStages.ts)
			if ( job.birds || job.crabs ) life.setGroveLand( world.grids.terrain );
			const plants = job.birds || job.crabs ? life.plantIsland( world ) : null;
			const stands = job.birds ? life.plantStands( life.plantSites( world ).culms, plants.pines, plants.things ) : null;
			const flight = job.birds ? birdRuns( () => {

				const b = new life.BirdsMotion( surfaceHeights( world ), habitat, ( x, z ) => beachShare( world.grids.terrain, x, z ) );
				b.standOver( stands );
				b.air.wind.x = BIRD_WIND.x; b.air.wind.z = BIRD_WIND.z;
				return b;

			}, job.span ) : null;
			let crabs = null;
			if ( job.crabs ) {

				const land = life.shoreLandOf( world, plants );
				crabs = crabRuns( () => {

					const c = new life.CrabsMotion( land, habitat );
					c.elevationAt = ( t ) => life.elevation( CRAB_HOUR + t * 24 / CRAB_DAY );
					return c;

				}, job.span, life.shoreLevels, habitat.reefBox.x1 >= habitat.reefBox.x0 );

			}
			parentPort.postMessage( { census, motion, eco, flight, crabs, merge: t2 - t1, layout: t3 - t2 } );

		}

	};
	let queue = Promise.resolve();
	parentPort.on( 'message', ( job ) => {

		// (an error reaches the main thread's 'error' handler)
		queue = queue.then( () => run( job ) ).catch( ( error ) => setTimeout( () => { throw error; } ) );

	} );

}

// ------------------------------------------------------------------ the schools

// the scene time the runs start at (s) and the frames' lengths of the run at another frame rate
const FROM = 600;
const ODD_FRAMES = [ 1 / 37, 1 / 91, 1 / 23, 1 / 60 ];
// the sighted run's view: the half of the sea on one side of a line through the habitat's centre,
// the line turning once every SIGHT_TURN seconds, so each school leaves the view and comes back
const SIGHT_TURN = 20;
// a fish strays when it lies farther from its target than LEASH times the target's radius plus
// LEASH_ADD metres; a school holds together while CLUSTER of its fish are linked by gaps under
// LINK times their attraction zone's radius, and fails when it is apart in more than APART of the
// samples or at the end
const LEASH = 4, LEASH_ADD = 8, LINK = 1.5, CLUSTER = 0.8, APART = 0.2, END = 0.9;
// a group on a way is stuck when its centre swims less than STUCK_MOVE metres over STUCK_SECONDS
// samples (a second apart; the distance along them, so a trip out and back is no stuck one), or
// for a slow kind less than STUCK_SHARE of what its own speed covers then: a chromis' target creeps
// along its way at a tenth of a metre a second, and its school, turning from its last heading,
// lags it by a metre or more at a way's start
const STUCK_MOVE = 1, STUCK_SECONDS = 20, STUCK_SHARE = 0.25;
// the census's needs: the longest a group that finds its food may go starving, and one about by day
// without rest (s: a day of 1440 s has some 800 s of light and twilight)
const STARVING_MOST = 900, AWAKE_MOST = 1100;

// a large swimmer's route bends no tighter than its kind's least radius, less ROUTE_TOLERANCE of it
// (the route's samples read as chords); the water reached across from each of its samples, in
// ROUTE_RAYS directions, out to its clearance less ROOM_CELL (the lattice the route was made on), and
// a cell beyond
const ROUTE_TOLERANCE = 0.02, ROUTE_RAYS = 16, ROOM_CELL = 0.5;

// Every stepped run's last step as bytes (the schools', then the large swimmers'), for a bitwise
// comparison.
const stateBytes = ( m ) => Buffer.concat( [ ...[ ...m.schoolStates(), ...m.packStates() ].map( ( s ) => s.state ), m.mindState() ].map( ( a ) => Buffer.from( a.buffer, a.byteOffset, a.byteLength ) ) );

// A large swimmer's route's faults, as lines: a bend tighter than the least, a sample nearer its
// water's edge than its clearance.
function routeFailures( p ) {

	const out = [], r = p.path.leastRadius();
	if ( r < p.least * ( 1 - ROUTE_TOLERANCE ) ) out.push( `a bend ${ r.toFixed( 2 ) } m round, under the least ${ p.least.toFixed( 2 ) } m` );
	const q = { x: 0, z: 0, y: 0, hx: 0, hz: 0, curve: 0 }, reach = p.need - ROOM_CELL;
	let close = 0;
	for ( let s = 0; s < p.path.length; s += 0.5 ) {

		p.path.at( s, q );
		for ( let k = 0; k < ROUTE_RAYS; k ++ ) {

			// (out of the water there and a cell farther out: an edge, not a speck between the nodes)
			const c = Math.cos( k / ROUTE_RAYS * 2 * Math.PI ), s = Math.sin( k / ROUTE_RAYS * 2 * Math.PI );
			if ( ! p.water( q.x + reach * c, q.z + reach * s ) && ! p.water( q.x + ( reach + ROOM_CELL ) * c, q.z + ( reach + ROOM_CELL ) * s ) ) { close ++; break; }

		}

	}
	if ( close ) out.push( `${ close } route samples nearer the water's edge than ${ reach.toFixed( 2 ) } m` );
	return out;

}

// The share of a school's fish in its largest group of fish linked by gaps under `link` metres
// (`stride` numbers a fish in `state`, its place first).
function cohesion( state, stride, n, link ) {

	const parent = Int32Array.from( { length: n }, ( _, i ) => i );
	const find = ( i ) => { while ( parent[ i ] !== i ) i = parent[ i ] = parent[ parent[ i ] ]; return i; };
	const l2 = link * link;
	for ( let i = 0; i < n; i ++ ) for ( let j = i + 1; j < n; j ++ ) {

		const a = i * stride, b = j * stride;
		const dx = state[ a ] - state[ b ], dy = state[ a + 1 ] - state[ b + 1 ], dz = state[ a + 2 ] - state[ b + 2 ];
		if ( dx * dx + dy * dy + dz * dz < l2 ) parent[ find( i ) ] = find( j );

	}
	const size = new Int32Array( n );
	let most = 0;
	for ( let i = 0; i < n; i ++ ) most = Math.max( most, ++ size[ find( i ) ] );
	return most / n;

}

// The schools' runs on one habitat over `span` seconds from FROM: twice at 60 frames a second, once
// at uneven frames, and a scene jump against a fresh load; the first run sampled every second.
function schoolRuns( H, Motion, span, DRAWN ) {

	const to = FROM + span;
	const b0 = H.bounds, cx = 0.5 * ( b0.x0 + b0.x1 ), cz = 0.5 * ( b0.z0 + b0.z1 );
	const sight = ( t ) => {

		const a = 2 * Math.PI * ( t - FROM ) / SIGHT_TURN, ca = Math.cos( a ), sa = Math.sin( a );
		return ( x, y, z, r ) => ( x - cx ) * ca + ( z - cz ) * sa > - r;

	};
	const run = ( frames, sample, night = () => 0, watch = null, each = null ) => {

		const m = new Motion( H );
		let t = FROM, k = 0, next = FROM;
		if ( watch ) m.sees = watch( t );
		m.advance( t, night( t ) );
		while ( t < to ) {

			t = Math.min( to, t + frames( k ++ ) );
			if ( watch ) m.sees = watch( t );
			m.advance( t, night( t ) );
			// (not the last frame, cut short to end the run at its span)
			if ( each && t < to ) each( m, t );
			if ( sample && t >= next ) { sample( m, night( t ) ); next += 1; }

		}
		return m;

	};
	const records = ( when ) => new Motion( H ).schoolStates().map( ( s ) => ( { name: s.name, when, fish: s.scales.length, inFloor: 0, above: 0, onLand: 0, strayed: 0, apart: 0, samples: 0, least: 1, end: 1, closest: Infinity } ) );
	const packRecords = ( when ) => new Motion( H ).packStates().map( ( p ) => ( { name: p.name, when, members: p.scales.length, inFloor: 0, above: 0, onLand: 0, outside: 0, samples: 0 } ) );
	// each large swimmer over its floor's gap's half and under its ceiling, off land, in its water
	// (but for one sheltering in its reef by night, or hiding there from a predator)
	const packSampler = ( into ) => ( m, night ) => m.packStates().forEach( ( p, k ) => {

		const r = into[ k ], st = p.state, w = p.stride;
		r.samples ++;
		for ( let i = 0; i < p.scales.length; i ++ ) {

			const x = st[ i * w ], y = st[ i * w + 1 ], z = st[ i * w + 2 ];
			if ( y < H.floor( x, z ) + 0.5 * p.clear - 1e-6 ) r.inFloor ++;
			if ( y > p.ceiling + 1e-6 ) r.above ++;
			if ( H.coast( x, z ) <= 0 ) r.onLand ++;
			if ( outside( p.water, x, z ) && ! ( p.shelters && night > 0 ) && ! p.hiding ) r.outside ++;

		}

	} );
	// (a school out of the sighted run's view is carried, not simulated: only those in it are judged)
	let active = 0, all = 0;
	const sampler = ( into, packs ) => ( m, night ) => { packSampler( packs )( m, night ); m.schoolStates().forEach( ( s, k ) => {

		all ++;
		if ( ! s.active ) return;
		active ++;
		const r = into[ k ], st = s.state, w = s.stride, n = s.scales.length, T = s.target;
		const mean = s.scales.reduce( ( a, b ) => a + b, 0 ) / n;
		for ( let i = 0; i < n; i ++ ) {

			const x = st[ i * w ], y = st[ i * w + 1 ], z = st[ i * w + 2 ];
			if ( y < H.floor( x, z ) + 0.5 * s.clear - 1e-6 ) r.inFloor ++;
			if ( y > s.ceiling + 1e-6 ) r.above ++;
			const c = H.coast( x, z );
			if ( c <= 0 ) {

				r.onLand ++;
				r.landWorst = Math.min( r.landWorst ?? 0, c );
				r.landFloor = Math.max( r.landFloor ?? - Infinity, H.floor( x, z ) );

			}
			if ( Math.hypot( x - T.x, z - T.z ) > LEASH * T.radius * T.spread * s.stretch + LEASH_ADD ) r.strayed ++;

		}
		const share = cohesion( st, w, n, LINK * s.zones[ 2 ] * mean * T.spread );
		r.samples ++;
		if ( share < CLUSTER ) r.apart ++;
		r.least = Math.min( r.least, share );
		r.end = share;
		r.closest = Math.min( r.closest, s.closest );

	} ); };
	const day = records( 'day' ), dusk = records( 'dusk' ), seen = records( 'sight' ), packSeen = packRecords( 'sight' ), packDay = packRecords( 'day' ), packDusk = packRecords( 'dusk' );
	// a group stuck: on a way its mind sent it along (SeaMotion.ts `mode`), its centre swam less than
	// STUCK_MOVE metres over the last STUCK_SECONDS samples
	// (each run its own trails: a group's last seconds of one run and its first of the next are no
	// stretch of either)
	const stuck = [];
	let trail = [], stuckRun = 'day';
	const stuckSampler = ( m ) => m.groupStates().forEach( ( g, k ) => {

		const T = trail[ k ] ??= [];
		T.push( g.mode === 'way' ? { x: g.x, z: g.z } : null );
		if ( T.length > STUCK_SECONDS ) T.shift();
		if ( T.length < STUCK_SECONDS || ! T.every( Boolean ) || stuck.some( ( s ) => s.name === g.name ) ) return;
		let swum = 0;
		for ( let i = 1; i < T.length; i ++ ) swum += Math.hypot( T[ i ].x - T[ i - 1 ].x, T[ i ].z - T[ i - 1 ].z );
		if ( swum < Math.min( STUCK_MOVE, STUCK_SHARE * g.speed * STUCK_SECONDS ) ) stuck.push( { name: g.name, group: k, x: g.x, z: g.z, activity: g.activity, run: stuckRun } );

	} );
	const counts = ( m ) => JSON.stringify( m.counts() );
	const t0 = performance.now();
	const drawn = drawnMeter( DRAWN );
	const a = run( () => 1 / 60, ( m, night ) => { sampler( day, packDay )( m, night ); stuckSampler( m ); }, () => 0, null, ( m, t ) => drawn.frame( m, t ) );
	const ms = performance.now() - t0;
	// the dusk: the night's share rising over the first half of the span, the second half night
	trail = []; stuckRun = 'dusk';
	const b = run( () => 1 / 60, ( m, night ) => { sampler( dusk, packDusk )( m, night ); stuckSampler( m ); }, ( t ) => Math.min( 1, Math.max( 0, ( t - FROM ) / ( 0.5 * span ) ) ) );
	// the sighted run: a view that turns, a school in it simulated, one out of it carried
	active = 0; all = 0;
	const t1 = performance.now();
	const c = run( () => 1 / 60, sampler( seen, packSeen ), () => 0, sight );
	const sightMs = performance.now() - t1, activeShare = active / Math.max( 1, all );
	const sightBytes = stateBytes( c );
	const again = run( () => 1 / 60 );
	const odd = run( ( k ) => ODD_FRAMES[ k % ODD_FRAMES.length ] );
	// a scene jump to `to` from a page that ran until a second before it (within the steps a frame
	// catches up on, so only the jump's own start can make the two agree), against a fresh load at
	// `to`
	const jumped = new Motion( H );
	for ( let t = to - 31; t < to - 1; t += 1 / 60 ) jumped.advance( t );
	jumped.reset();
	jumped.advance( to );
	const fresh = new Motion( H );
	fresh.advance( to );
	// and with a still view at `to`: the jump against a fresh load with the same view
	const jumpedSeen = new Motion( H ), freshSeen = new Motion( H );
	jumpedSeen.sees = sight( to ); freshSeen.sees = sight( to );
	for ( let t = to - 31; t < to - 1; t += 1 / 60 ) { jumpedSeen.sees = sight( t ); jumpedSeen.advance( t ); }
	jumpedSeen.sees = sight( to );
	jumpedSeen.reset();
	jumpedSeen.advance( to );
	freshSeen.advance( to );
	const bytes = stateBytes( a );
	return {
		schools: [ ...day, ...dusk, ...seen ],
		packs: [ ...packDay, ...packDusk ],
		routes: [ ...a.packStates(), ...a.schoolStates().filter( ( s ) => s.course ).map( ( s ) => ( { name: s.name, ...s.course } ) ) ].map( ( p ) => ( { name: p.name, faults: routeFailures( p ) } ) ),
		stuck,
		drawn: drawn.result(),
		counts: counts( a ) === counts( new Motion( H ) ) && counts( b ) === counts( new Motion( H ) ),
		repeat: bytes.equals( stateBytes( again ) ),
		frameRate: bytes.equals( stateBytes( odd ) ),
		jump: stateBytes( jumped ).equals( stateBytes( fresh ) ),
		sightRepeat: sightBytes.equals( stateBytes( run( () => 1 / 60, null, () => 0, sight ) ) ),
		sightJump: stateBytes( jumpedSeen ).equals( stateBytes( freshSeen ) ),
		sightMsPerSecond: sightMs / span,
		activeShare,
		hash: createHash( 'sha1' ).update( bytes ).digest( 'hex' ).slice( 0, 12 ),
		// the first run's cost per scene second (its steps and its sampling's share left in)
		msPerSecond: ms / span,
	};

}

// ------------------------------------------------------------------ the drawn motion

// A stutter in the drawn motion, read every frame of a run for the swimmers and the birds alike:
// each animal's last three drawn samples (`frame( id, kind, t, mode, v )`, v its place x, y, z (m)
// then its angles in `angles`' order (rad)). Within one mode (`mode` null: not drawn, as a bird
// under the water), a frame's step may be at most HITCH times the last frame's and HITCH_SLACK
// metres more, and the other way round: one that stops dead for a frame and jumps on, or stops dead,
// fails. Its angles may change their rate by at most TURN rad a frame (wrapped to a half turn).
// `hitches` counts them by kind and what jumped, each with its first case, and all of them.
function hitchMeter( angles ) {

	const n = 3 + angles.length, past = [], hitches = { count: 0, first: '', by: {} };
	const hitch = ( key, what ) => {

		if ( hitches.count ++ === 0 ) hitches.first = what;
		const k = hitches.by[ key ] ??= { n: 0, first: what };
		k.n ++;

	};
	const wrap = ( a ) => a - 2 * Math.PI * Math.round( a / ( 2 * Math.PI ) );
	const frame = ( id, kind, t, mode, v ) => {

		const h = past[ id ] ??= { v: new Float64Array( 3 * n ), mode: [ null, null, null ], seen: 0 };
		h.v.copyWithin( 0, n ); h.v.set( v.subarray ? v.subarray( 0, n ) : v.slice( 0, n ), 2 * n );
		h.mode.shift(); h.mode.push( mode );
		if ( ++ h.seen < 3 || mode === null || h.mode[ 0 ] !== mode || h.mode[ 1 ] !== mode ) return;
		const p = h.v, at = () => `${ kind } at ${ t.toFixed( 2 ) } s`;
		const s1 = Math.hypot( p[ n ] - p[ 0 ], p[ n + 1 ] - p[ 1 ], p[ n + 2 ] - p[ 2 ] );
		const s2 = Math.hypot( p[ 2 * n ] - p[ n ], p[ 2 * n + 1 ] - p[ n + 1 ], p[ 2 * n + 2 ] - p[ n + 2 ] );
		if ( s2 > HITCH * s1 + HITCH_SLACK || s1 > HITCH * s2 + HITCH_SLACK ) hitch( `${ kind } step`, `${ at() }: a step of ${ ( s1 * 1000 ).toFixed( 0 ) } mm, then ${ ( s2 * 1000 ).toFixed( 0 ) } mm` );
		for ( let k = 3; k < n; k ++ ) {

			const d = Math.abs( wrap( p[ 2 * n + k ] - p[ n + k ] ) - wrap( p[ n + k ] - p[ k ] ) );
			if ( d > TURN ) hitch( `${ kind } ${ angles[ k - 3 ] }`, `${ at() }: its ${ angles[ k - 3 ] } changed its rate by ${ d.toFixed( 2 ) } rad in a frame` );

		}

	};
	return { frame, hitches };

}
// A world's stutters (`hitchMeter`'s `hitches`) as fault lines: how many, then each kind and what
// jumped (`by` names what the kind is), with its count and its first case.
const hitchFaults = ( at, hitches, by ) => hitches.count ? [ `${ at }: ${ hitches.count } hitches in the drawn motion, by ${ by } and what jumped:`, ...Object.entries( hitches.by ).map( ( [ key, k ] ) => `     ${ key }: ${ k.n } (the first: ${ k.first })` ) ] : [];
// what a stutter is (above): a step HITCH times the last and HITCH_SLACK more; an angle's rate changed
// by TURN in a frame, about twice a sanderling's jabbing bill's (Sanderlings.ts JAB), so a quick and
// smooth motion passes and a turn that starts at its fastest fails
const HITCH = 4, HITCH_SLACK = 0.01, TURN = 0.4;

// The swimmers as the frames draw them (SeaMotion.ts `drawnStates`), member by member, read each
// frame of a run (`frame( m, t )`, at scene time t): the stutters (`hitchMeter`, its place, its
// heading and its pitch, the kind's name for its kind), then the swimmers' own. Its body shivers when
// its bend's change from one frame to the next reverses within SHIVER_BACK seconds of the last time it
// reversed, each change over SHIVER (the bend spans -0.3 .. 0.3, SeaLife.ts): bent one way and back
// again quicker than a turn reverses; its heading swings back when its turn rate reverses, both over
// SWING_TURN rad/s; it is held when its drawn velocity says it swims, over HELD_SPEED body lengths a
// second, while its place moves less than HELD_SHARE of that. `result` gives the stutters, each
// kind's members, its stutters and its own events a member a minute, and its busiest member with its
// last event's place.
function drawnMeter( DRAWN ) {

	let last = null, tally = null, frames = 0, then = 0, seconds = 0;
	const stutter = hitchMeter( [ 'heading', 'pitch' ] ), v = new Float64Array( 5 );
	const frame = ( m, t ) => {

		const now = m.drawnStates();
		if ( ! last ) {

			tally = now.map( ( r ) => ( { name: r.name, n: r.scales.length, shiver: new Int32Array( r.scales.length ), swing: new Int32Array( r.scales.length ), held: new Int32Array( r.scales.length ), db: new Float64Array( r.scales.length ), w: new Float64Array( r.scales.length ), turned: new Int32Array( r.scales.length ).fill( - 1e9 ), where: r.scales.map( () => null ) } ) );
			last = now; then = t;
			return;

		}
		const dt = t - then;
		if ( dt < 1e-6 ) return;
		then = t; seconds += dt; frames ++;
		let id = 0;
		now.forEach( ( r, j ) => {

			const a = last[ j ].drawn, b = r.drawn, T = tally[ j ];
			for ( let i = 0; i < r.scales.length; i ++, id ++ ) {

				const o = i * DRAWN, L = r.scales[ i ];
				v[ 0 ] = b[ o ]; v[ 1 ] = b[ o + 1 ]; v[ 2 ] = b[ o + 2 ];
				v[ 3 ] = Math.atan2( b[ o + 3 ], b[ o + 5 ] ); v[ 4 ] = b[ o + 8 ];
				stutter.frame( id, r.name, t, 0, v );
				let dyaw = Math.atan2( b[ o + 3 ], b[ o + 5 ] ) - Math.atan2( a[ o + 3 ], a[ o + 5 ] );
				dyaw -= 2 * Math.PI * Math.round( dyaw / ( 2 * Math.PI ) );
				const w = dyaw / dt;
				const db = b[ o + 9 ] - a[ o + 9 ];
				const speed = Math.hypot( b[ o + 3 ], b[ o + 5 ] ) / L, move = Math.hypot( b[ o ] - a[ o ], b[ o + 2 ] - a[ o + 2 ] ) / dt / L;
				let hit = '';
				if ( frames >= 2 && Math.sign( db ) !== Math.sign( T.db[ i ] ) && Math.abs( db ) > SHIVER && Math.abs( T.db[ i ] ) > SHIVER ) {

					if ( frames - T.turned[ i ] <= SHIVER_BACK * 60 ) { T.shiver[ i ] ++; hit = 'shiver'; }
					T.turned[ i ] = frames;

				}
				if ( frames >= 2 && Math.sign( w ) !== Math.sign( T.w[ i ] ) && Math.abs( w ) > SWING_TURN && Math.abs( T.w[ i ] ) > SWING_TURN ) { T.swing[ i ] ++; hit = 'swing'; }
				if ( speed > HELD_SPEED && move < HELD_SHARE * speed ) { T.held[ i ] ++; hit = 'held'; }
				if ( hit ) T.where[ i ] = { hit, x: +b[ o ].toFixed( 1 ), z: +b[ o + 2 ].toFixed( 1 ) };
				T.db[ i ] = db; T.w[ i ] = w;

			}

		} );
		last = now;

	};
	const result = () => {

		const minutes = seconds / 60, kinds = new Map(), busiest = [];
		for ( const T of tally ) {

			const K = kinds.get( T.name ) ?? { name: T.name, members: 0, shiver: 0, swing: 0, held: 0 };
			kinds.set( T.name, K );
			for ( let i = 0; i < T.n; i ++ ) {

				K.members ++; K.shiver += T.shiver[ i ]; K.swing += T.swing[ i ]; K.held += T.held[ i ];
				const e = T.shiver[ i ] + T.swing[ i ] + T.held[ i ];
				if ( e > 0 ) busiest.push( { name: T.name, i, perMinute: e / minutes, shiver: T.shiver[ i ], swing: T.swing[ i ], held: T.held[ i ], last: T.where[ i ] } );

			}

		}
		busiest.sort( ( x, y ) => y.perMinute - x.perMinute );
		return { kinds: [ ...kinds.values() ].map( ( K ) => ( { ...K, shiver: K.shiver / K.members / minutes, swing: K.swing / K.members / minutes, held: K.held / K.members / minutes, stutter: Object.entries( stutter.hitches.by ).reduce( ( n, [ key, h ] ) => n + ( key.startsWith( `${ K.name } ` ) ? h.n : 0 ), 0 ) / K.members / minutes, busiest: busiest.find( ( b ) => b.name === K.name ) ?? null } ) ), hitches: stutter.hitches };

	};
	return { frame, result };

}
// what counts as a hitch (above); the most a kind's members may shiver, on average a member a minute
// (a body whose bend followed each step's change of its turn reversed it several times a second), and
// the most frames a member a minute they may swim on the spot (a school's fish held by too shallow a
// step stops for one; a large swimmer pressed into its water's edge at its speed stroked on the spot
// for seconds, its speed now what its slide lets through, Pack.ts)
const SHIVER = 0.005, SHIVER_BACK = 0.3, SWING_TURN = 0.5, HELD_SPEED = 0.2, HELD_SHARE = 0.25, SHIVER_MOST = 2, HELD_MOST = 2;

// ------------------------------------------------------------------ the ecology's census

// the census's lattice (m); the reef's water is the sea within ECO_MARGIN metres of the reef's box,
// its floor under ECO_FLOOR (m: the shallowest water a fish swims, the chromis' ceiling less their
// clearance, SeaKinds.ts)
const ECO_CELL = 2, ECO_MARGIN = 20, ECO_FLOOR = - 0.65;
// the game's island views (packages/island/camera/IslandFraming.ts): at PLAY_DISTANCE and at the
// nearest zoom, tilted 45 degrees, the vertical fov 27 degrees at 16:9, turned to VIEW_HEADINGS
// headings about the land's centre
const VIEWS = [ { name: 'far', distance: 70 }, { name: 'near', distance: 35 } ], VIEW_HEADINGS = 8, VIEW_TILT = Math.PI / 4, VIEW_FOV = 27, VIEW_ASPECT = 16 / 9;
// a group's centroid is taken at this depth (m) for the views; a reef has fish when a ground group's
// centroid lies within REEF_FISH metres of it; a predator's range reaches as far past the water it
// swam as it perceives prey (SeaLayout.ts `PERCEIVE`, the hunt's own)
const VIEW_DEPTH = - 1.5, REEF_FISH = 4;
// the coast's views stand COAST_SPACING metres apart along the shore; the flow's schools a view sees
// are tallied up to SPREAD_HIST; the standards (docs/design/life-and-islanders.md, How many): a far
// view never empty and SPREAD_TWO or more schools in 90 % of them, a near view empty in at most 20 %;
// the jellies by their kind's name
// each predator's range comes within the distance it perceives prey of PREY_LEAST prey groups' or more
const PREY_LEAST = 4;
const COAST_SPACING = 20, SPREAD_HIST = 20, SPREAD_TWO = 2, SPREAD_STANDARD = { far: { empty: 0, two: 0.9 }, near: { empty: 0.2, two: 0 } }, JELLIES = 'moon jellies';
// the shallows: a drawn member more than CREST_SLACK metres past the reef's crest (SeaHabitat.ts
// `crest`: a school's fish scatter past its target, which keeps behind it) is off them; the
// standard: at most CREST_MOST of each kind's drawn member-samples off them, but the kinds whose
// route runs past the crest by design (OFF_SHALLOWS)
const CREST_SLACK = 2, CREST_MOST = 0.01, OFF_SHALLOWS = [ 'whale shark' ];
// the fish's spread over the shallows (the reef's water behind the crest: deeper than ECO_FLOOR, as
// the reef's crest itself is not), the whole of them alike: the shallows cut into squares EVEN_CELL
// metres a side (those at least half shallows), each square's share of the
// day's samples with a drawn fish in it (the jellies left out: by day they hardly show); the
// standard: at least EVEN_SHARE of the squares have fish in at least EVEN_LEAST of the day. Over the
// day, not at each moment: the groups roam, so a square empty now has fish an hour later
const EVEN_CELL = 16, EVEN_LEAST = 0.25, EVEN_SHARE = 0.9;
// and at each moment by day (what one frame shows): the share of those squares with a drawn fish in
// them (the mean over the day's samples and the emptiest tenth of the samples), and the squares
// crowded at that moment, CROWD or more groups' fish in one; and per layer how evenly its groups'
// centres lie at a moment, the Clark-Evans ratio (Clark and Evans, "Distance to nearest neighbor as
// a measure of spatial relationships in populations", Ecology, 1954): their mean distance to the
// nearest other over what as many scattered at random over the layer's water (its kinds' waters
// together) would have, under 1
// clumped, 1 random, over 1 evenly spaced (the jellies, one bloom, left out); reported, judged by no
// standard
const CROWD = 3;
// the census samples every ECO_SAMPLE scene seconds, the frames ECO_FRAME long
const ECO_SAMPLE = 10, ECO_FRAME = 0.25;
// the sun's elevation (degrees) under which the census counts the twilight
const TWILIGHT = 12;
// the census's activities are tallied per ACT_HOURS hours of the day
const ACT_HOURS = 2;

// The views' cameras: each a position and its basis, as a point's test. A coast view's pivot is
// the shore at its heading from the land's centre (at sea level), the camera inland of it looking
// out to sea; the island view's is the land's centre (the game's orbit), at the play distance.
// A camera of the game's view with its pivot at ( px, py, pz ), standing back from it along the level
// direction ( bx, bz ) (unit), as a point's test.
function viewCamera( distance, px, py, pz, bx, bz ) {

	const t = Math.tan( VIEW_FOV / 2 * Math.PI / 180 ), s = Math.sin( VIEW_TILT );
	const cx = px + distance * s * bx, cy = py + distance * Math.cos( VIEW_TILT ), cz = pz + distance * s * bz;
	let fx = px - cx, fy = py - cy, fz = pz - cz;
	const fl = Math.hypot( fx, fy, fz ); fx /= fl; fy /= fl; fz /= fl;
	let rx = - fz, rz = fx; const rl = Math.hypot( rx, rz ); rx /= rl; rz /= rl;
	const ux = - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
	return ( x, y, z ) => {

		const dx = x - cx, dy = y - cy, dz = z - cz, d = dx * fx + dy * fy + dz * fz;
		return d > 0 && Math.abs( dx * rx + dz * rz ) < d * t * VIEW_ASPECT && Math.abs( dx * ux + dy * uy + dz * uz ) < d * t;

	};

}

// The coast's views: at each of the coast's stations (SeaLayout.ts `coastStations`, COAST_SPACING
// apart), a far and a near view with their pivot on the shore, the camera inland looking out along
// the coast's normal.
function coastCameras( H, coastStations ) {

	return coastStations( H, COAST_SPACING ).map( ( st, k ) => ( {
		station: k, angle: st.angle,
		views: VIEWS.map( ( v ) => ( { view: v.name, sees: viewCamera( v.distance, st.x, 0, st.z, - st.nx, - st.nz ) } ) ),
	} ) );

}

function viewCameras( H, pivotY ) {

	const t = Math.tan( VIEW_FOV / 2 * Math.PI / 180 ), cams = [];
	const shore = ( a ) => {

		let r = 0;
		while ( r < 2000 && H.coast( H.centre.x + r * Math.sin( a ), H.centre.z + r * Math.cos( a ) ) <= 0 ) r += 0.5;
		return { x: H.centre.x + r * Math.sin( a ), z: H.centre.z + r * Math.cos( a ) };

	};
	for ( const v of [ ...VIEWS.map( ( v ) => ( { ...v, coast: true } ) ), { name: 'island', distance: VIEWS[ 0 ].distance, coast: false } ] ) for ( let k = 0; k < VIEW_HEADINGS; k ++ ) {

		// (a coast view looks out along its heading: its camera stands back toward the centre)
		const a = k / VIEW_HEADINGS * 2 * Math.PI + ( v.coast ? Math.PI : 0 ), s = Math.sin( VIEW_TILT );
		const pivot = v.coast ? shore( a - Math.PI ) : H.centre, py = v.coast ? 0 : pivotY;
		const px = pivot.x, pz = pivot.z;
		const cx = px + v.distance * s * Math.sin( a ), cy = py + v.distance * Math.cos( VIEW_TILT ), cz = pz + v.distance * s * Math.cos( a );
		let fx = px - cx, fy = py - cy, fz = pz - cz;
		const fl = Math.hypot( fx, fy, fz ); fx /= fl; fy /= fl; fz /= fl;
		// right = forward x up(0,1,0); up' = right x forward
		let rx = - fz, rz = fx; const rl = Math.hypot( rx, rz ); rx /= rl; rz /= rl;
		const ux = - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
		cams.push( { view: v.name, sees: ( x, y, z ) => {

			const dx = x - cx, dy = y - cy, dz = z - cz, d = dx * fx + dy * fy + dz * fz;
			return d > 0 && Math.abs( dx * rx + dz * rz ) < d * t * VIEW_ASPECT && Math.abs( dx * ux + dy * uy + dz * uz ) < d * t;

		} } );

	}
	return cams;

}

// A day of the sea's life on one habitat from FROM at hour 0, the day `day` scene seconds long: what
// each view sees every ECO_SAMPLE seconds, by the time of day, and the water each group swam.
function ecologyRun( H, Motion, { elevation, nightShare, pivotY, day, days, reefPatches, coastStations, perceive } ) {

	const m = new Motion( H ), kinds = m.kindWaters(), patches = reefPatches( H );
	const box = H.reefBox, x0 = box.x0 - ECO_MARGIN, z0 = box.z0 - ECO_MARGIN;
	const nx = Math.ceil( ( box.x1 - box.x0 + 2 * ECO_MARGIN ) / ECO_CELL ), nz = Math.ceil( ( box.z1 - box.z0 + 2 * ECO_MARGIN ) / ECO_CELL );
	const cellOf = ( x, z ) => {

		const i = Math.floor( ( x - x0 ) / ECO_CELL ), j = Math.floor( ( z - z0 ) / ECO_CELL );
		return i < 0 || j < 0 || i >= nx || j >= nz ? - 1 : j * nx + i;

	};
	// the reef's water, and each kind's water in it
	const swim = new Uint8Array( nx * nz ), water = kinds.map( () => 0 ), layerArea = {};
	let swimArea = 0;
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const x = x0 + ( i + 0.5 ) * ECO_CELL, z = z0 + ( j + 0.5 ) * ECO_CELL;
		if ( H.coast( x, z ) <= 0 ) continue;
		if ( H.floor( x, z ) < ECO_FLOOR ) { swim[ j * nx + i ] = 1; swimArea += ECO_CELL * ECO_CELL; }
		const layers = new Set();
		kinds.forEach( ( K, k ) => { if ( K.water && K.water( x, z ) ) { water[ k ] += ECO_CELL * ECO_CELL; layers.add( K.layer ); } } );
		for ( const l of layers ) layerArea[ l ] = ( layerArea[ l ] ?? 0 ) + ECO_CELL * ECO_CELL;

	}
	// the shallows' squares (EVEN_CELL), each its shallows' cells counted, then kept if half or more
	const per = EVEN_CELL / ECO_CELL, ex = Math.ceil( nx / per ), ez = Math.ceil( nz / per );
	const evenCells = new Int32Array( ex * ez ), evenHits = new Int32Array( ex * ez );
	for ( let j = 0; j < nz; j ++ ) for ( let i = 0; i < nx; i ++ ) {

		const x = x0 + ( i + 0.5 ) * ECO_CELL, z = z0 + ( j + 0.5 ) * ECO_CELL;
		if ( swim[ j * nx + i ] && H.crest( x, z ) <= 0 ) evenCells[ Math.floor( j / per ) * ex + Math.floor( i / per ) ] ++;

	}
	const evenKept = evenCells.map( ( c ) => c >= per * per / 2 ? 1 : 0 );
	let evenSamples = 0;
	const momentShares = [], crowdShares = [], evenness = {}, evenTotal = evenKept.reduce( ( a, k ) => a + k, 0 );
	const cams = viewCameras( H, pivotY ), reefs = patches.patches, coast = coastCameras( H, coastStations ), spread = {};
	const hourAt = ( t ) => 24 * ( t - FROM ) / day;
	// by night (its share whole), in the twilight (the sun under TWILIGHT degrees) or by day
	const period = ( e, n ) => n >= 1 ? 'night' : e < TWILIGHT ? 'twilight' : 'day';
	// per view and period: samples, groups seen (sum, least), leads seen (sum, samples with one),
	// reefs seen and those with fish
	const seen = {};
	// per kind, the groups' activities sampled per period and per ACT_HOURS hours of the day
	const acts = {};
	// per kind, its drawn member-samples and those off the shallows (CREST_SLACK)
	const off = {};
	let occupied = null, footprint = 0, moments = 0;
	const t1 = FROM + day * days;
	let next = FROM;
	for ( let t = FROM; t <= t1; t += ECO_FRAME ) {

		const e = elevation( hourAt( t ) % 24 ), n = nightShare( e );
		m.advance( t, n, e );
		if ( t < next ) continue;
		next += ECO_SAMPLE;
		const block = Math.floor( ( hourAt( t ) % 24 ) / ACT_HOURS ), when = period( e, n );
		for ( const g of m.minds() ) {

			const a = acts[ g.name ] ??= { byPeriod: {}, byBlock: {} };
			const p = a.byPeriod[ when ] ??= {}, b = a.byBlock[ block ] ??= {};
			p[ g.activity ] = ( p[ g.activity ] ?? 0 ) + 1;
			b[ g.activity ] = ( b[ g.activity ] ?? 0 ) + 1;

		}
		const groups = m.groupPlaces( t );
		occupied ??= groups.map( () => new Set() );
		// the drawn members off the shallows, per kind
		for ( const g of groups ) {

			if ( ! g.drawn ) continue;
			const o = off[ g.name ] ??= { samples: 0, off: 0 };
			for ( let i = 0; i < g.xz.length; i += 2 ) { o.samples ++; if ( H.crest( g.xz[ i ], g.xz[ i + 1 ] ) > CREST_SLACK ) o.off ++; }

		}
		// the water under some group at this moment
		const under = new Set();
		for ( const g of groups ) for ( let i = 0; i < g.xz.length; i += 2 ) {

			const cell = cellOf( g.xz[ i ], g.xz[ i + 1 ] );
			if ( cell >= 0 ) under.add( cell );

		}
		footprint += under.size * ECO_CELL * ECO_CELL; moments ++;
		// by day, the shallows' squares with a drawn fish in them
		if ( period( e, n ) === 'day' ) {

			const hit = new Map();
			groups.forEach( ( g, k ) => {

				if ( ! g.drawn || g.name === JELLIES ) return;
				for ( let i = 0; i < g.xz.length; i += 2 ) {

					const ci = Math.floor( ( g.xz[ i ] - x0 ) / EVEN_CELL ), cj = Math.floor( ( g.xz[ i + 1 ] - z0 ) / EVEN_CELL );
					if ( ci >= 0 && cj >= 0 && ci < ex && cj < ez ) ( hit.get( cj * ex + ci ) ?? hit.set( cj * ex + ci, new Set() ).get( cj * ex + ci ) ).add( k );

				}

			} );
			let kept = 0, crowded = 0;
			for ( const [ c, by ] of hit ) {

				evenHits[ c ] ++;
				if ( evenKept[ c ] ) { kept ++; if ( by.size >= CROWD ) crowded ++; }

			}
			momentShares.push( kept / Math.max( 1, evenTotal ) ); crowdShares.push( crowded / Math.max( 1, evenTotal ) );
			const byLayer = {};
			for ( const g of groups ) {

				if ( ! g.drawn || g.name === JELLIES ) continue;
				let sx = 0, sz = 0;
				for ( let i = 0; i < g.xz.length; i += 2 ) { sx += g.xz[ i ]; sz += g.xz[ i + 1 ]; }
				( byLayer[ g.layer ] ??= [] ).push( { x: 2 * sx / g.xz.length, z: 2 * sz / g.xz.length } );

			}
			for ( const [ layer, P ] of Object.entries( byLayer ) ) {

				if ( P.length < 2 ) continue;
				const nn = P.map( ( p, k ) => Math.min( ...P.map( ( q, j ) => j === k ? Infinity : Math.hypot( q.x - p.x, q.z - p.z ) ) ) );
				const r = ( nn.reduce( ( a, b ) => a + b, 0 ) / P.length ) / ( 0.5 / Math.sqrt( P.length / ( layerArea[ layer ] ?? swimArea ) ) );
				( evenness[ layer ] ??= [] ).push( r );

			}
			evenSamples ++;

		}
		const centres = groups.map( ( g, k ) => {

			let sx = 0, sz = 0;
			const c = g.xz.length / 2;
			for ( let i = 0; i < c; i ++ ) {

				sx += g.xz[ 2 * i ]; sz += g.xz[ 2 * i + 1 ];
				const cell = cellOf( g.xz[ 2 * i ], g.xz[ 2 * i + 1 ] );
				if ( cell >= 0 ) occupied[ k ].add( cell );

			}
			return { x: sx / c, z: sz / c };

		} );
		const p = period( e, n );
		for ( const cam of cams ) {

			const key = `${ cam.view } ${ p }`, s = seen[ key ] ??= { samples: 0, groups: 0, least: Infinity, flow: 0, flowLeast: Infinity, leads: 0, withLead: 0, reefs: 0, fished: 0 };
			let groupsIn = 0, leadsIn = 0, flowIn = 0;
			groups.forEach( ( g, k ) => {

				if ( ! g.drawn || ! cam.sees( centres[ k ].x, VIEW_DEPTH, centres[ k ].z ) ) return;
				groupsIn ++;
				if ( g.layer === 'lead' ) leadsIn ++;
				if ( g.layer === 'flow' ) flowIn ++;

			} );
			for ( const r of reefs ) {

				if ( ! cam.sees( r.x, VIEW_DEPTH, r.z ) ) continue;
				s.reefs ++;
				if ( groups.some( ( g, k ) => g.drawn && g.layer === 'ground' && Math.hypot( centres[ k ].x - r.x, centres[ k ].z - r.z ) < r.reach + REEF_FISH ) ) s.fished ++;

			}
			s.samples ++; s.groups += groupsIn; s.least = Math.min( s.least, groupsIn ); s.leads += leadsIn; s.flow += flowIn; s.flowLeast = Math.min( s.flowLeast, flowIn );
			if ( leadsIn > 0 ) s.withLead ++;

		}
		// the coast's views: per view and period, how many of the flow's schools each sees (the jellies
		// counted by night alone: by day and in the twilight they hardly show), whether a lead passes
		// and whether it sees nothing at all; per station too
		for ( const st of coast ) for ( const cam of st.views ) {

			const key = `${ cam.view } ${ p }`, s = spread[ key ] ??= { samples: 0, hist: new Array( SPREAD_HIST + 1 ).fill( 0 ), empty: 0, lead: 0, stations: [] };
			const at = s.stations[ st.station ] ??= { angle: st.angle, samples: 0, flow: 0, empty: 0 };
			let flowIn = 0, any = 0, lead = 0;
			groups.forEach( ( g, k ) => {

				if ( ! g.drawn || ! cam.sees( centres[ k ].x, VIEW_DEPTH, centres[ k ].z ) ) return;
				any ++;
				if ( g.layer === 'lead' ) lead = 1;
				if ( g.layer === 'flow' && ( p === 'night' || g.name !== JELLIES ) ) flowIn ++;

			} );
			s.samples ++; s.hist[ Math.min( SPREAD_HIST, flowIn ) ] ++; s.lead += lead;
			at.samples ++; at.flow += flowIn;
			if ( ! any ) { s.empty ++; at.empty ++; }

		}

	}
	// each group's range: the cells it swam; a predator's grown by `perceive`, and the prey groups
	// whose range meets it
	const groups = m.groupPlaces( t1 );
	const grow = Math.ceil( perceive / ECO_CELL );
	const ranges = groups.map( ( g, k ) => ( { name: g.name, layer: g.layer, members: g.xz.length / 2, area: occupied[ k ].size * ECO_CELL * ECO_CELL } ) );
	const hunters = [];
	groups.forEach( ( g, k ) => {

		if ( ! g.prey.length ) return;
		const reach = new Uint8Array( nx * nz );
		for ( const c of occupied[ k ] ) {

			const i = c % nx, j = ( c - i ) / nx;
			for ( let dj = - grow; dj <= grow; dj ++ ) for ( let di = - grow; di <= grow; di ++ ) {

				const ii = i + di, jj = j + dj;
				if ( ii >= 0 && jj >= 0 && ii < nx && jj < nz && di * di + dj * dj <= grow * grow ) reach[ jj * nx + ii ] = 1;

			}

		}
		let prey = 0;
		groups.forEach( ( o, q ) => { if ( g.prey.includes( o.name ) && [ ...occupied[ q ] ].some( ( c ) => reach[ c ] ) ) prey ++; } );
		hunters.push( { name: g.name, prey } );

	} );
	// the minds over the whole run: per kind its hunts by period, its longest stretches starving and
	// awake
	const minds = {};
	for ( const g of m.minds() ) {

		const k = minds[ g.name ] ??= { groups: 0, strikes: { day: 0, twilight: 0, night: 0 }, catches: { day: 0, twilight: 0, night: 0 }, starving: 0, awake: 0 };
		k.groups ++;
		for ( const p of [ 'day', 'twilight', 'night' ] ) { k.strikes[ p ] += g.strikes[ p ]; k.catches[ p ] += g.catches[ p ]; }
		k.starving = Math.max( k.starving, g.mostStarving ); k.awake = Math.max( k.awake, g.mostAwake );

	}
	// the seconds each period lasted
	const periodSeconds = { day: 0, twilight: 0, night: 0 };
	for ( let t = FROM; t < t1; t += 1 ) { const e = elevation( hourAt( t ) % 24 ); periodSeconds[ period( e, nightShare( e ) ) ] ++; }
	// each kept square's share of the day's samples with fish, the emptiest first
	const even = [];
	evenKept.forEach( ( k, c ) => { if ( k ) even.push( evenHits[ c ] / Math.max( 1, evenSamples ) ); } );
	even.sort( ( a, b ) => a - b );
	const sorted = [ ...momentShares ].sort( ( a, b ) => a - b ), mean = ( a ) => a.reduce( ( x, y ) => x + y, 0 ) / Math.max( 1, a.length );
	const moment = { mean: mean( momentShares ), tenth: sorted[ Math.floor( 0.1 * sorted.length ) ] ?? 0, crowded: mean( crowdShares ), clarkEvans: Object.fromEntries( Object.entries( evenness ).map( ( [ l, r ] ) => [ l, mean( r ) ] ) ) };
	return { even, moment, acts, minds, periodSeconds, days, day, swimArea, footprint: footprint / moments, coast: H.coastLength, stations: coast.length, reefs: H.reefs.length, heads: H.heads.length, patches: patches.patches.length, kinds: kinds.map( ( K, k ) => ( { name: K.name, layer: K.layer, water: K.water ? water[ k ] : null } ) ), ranges, hunters, perceive, seen, spread, off };

}

// The ecology's census of one world, as lines.
function ecologyLines( r ) {

	const e = r.eco, out = [ `${ r.size } ${ r.seed }: the reef's water ${ ( e.swimArea / 1000 ).toFixed( 1 ) }k m², the coast ${ e.coast.toFixed( 0 ) } m, ${ e.reefs } stones that hold life and ${ e.heads } reef tops in ${ e.patches } reefs; under some group at a moment ${ ( e.footprint / e.swimArea * 100 ).toFixed( 1 ) } % of the water` ];
	let total = 0;
	for ( const K of e.kinds ) {

		const own = e.ranges.filter( ( g ) => g.name === K.name ), area = own.reduce( ( a, g ) => a + g.area, 0 );
		// (the jellies drift over the water rather than keep a range: not counted)
		if ( K.name !== JELLIES ) total += area;
		const members = own.reduce( ( a, g ) => a + g.members, 0 );
		const per = K.water ? `${ ( own.length / K.water * 1000 ).toFixed( 2 ) } groups/1000 m² of its ${ ( K.water / 1000 ).toFixed( 1 ) }k m², ranges ${ ( area / K.water * 100 ).toFixed( 0 ) } % of it` : 'no water of its own';
		out.push( `  ${ K.layer.padEnd( 6 ) } ${ K.name.padEnd( 16 ) } ${ String( own.length ).padStart( 3 ) } groups ${ String( members ).padStart( 5 ) } members; ${ per }; ranges ${ ( area / 1000 ).toFixed( 2 ) }k m²` );

	}
	// the members off the shallows
	const offs = Object.entries( e.off ).map( ( [ name, o ] ) => ( { name, share: o.off / Math.max( 1, o.samples ) } ) );
	const offOk = offs.every( ( o ) => OFF_SHALLOWS.includes( o.name ) || o.share <= CREST_MOST );
	out.push( `  drawn members more than ${ CREST_SLACK } m past the reef's crest: ${ offs.map( ( o ) => `${ o.name } ${ ( o.share * 100 ).toFixed( 1 ) } %` ).join( ', ' ) }; standard: at most ${ CREST_MOST * 100 } % each (${ OFF_SHALLOWS.join( ', ' ) } left out) ${ offOk ? 'met' : 'NOT met' }` );
	// the fish's spread over the shallows by day: the squares with fish in EVEN_LEAST of the day or
	// more, those never with fish, and the share of the day the emptiest tenth's and the middle's had
	const ev = e.even, q = ( f ) => ev.length ? ev[ Math.min( ev.length - 1, Math.floor( f * ev.length ) ) ] : 0;
	const evenShare = ev.filter( ( s ) => s >= EVEN_LEAST ).length / Math.max( 1, ev.length );
	out.push( `  the shallows by day in ${ ev.length } squares ${ EVEN_CELL } m a side: ${ ( evenShare * 100 ).toFixed( 0 ) } % with fish ${ EVEN_LEAST * 100 } % of the day or more, ${ ( ev.filter( ( s ) => s === 0 ).length / Math.max( 1, ev.length ) * 100 ).toFixed( 0 ) } % never; the emptiest tenth ${ ( q( 0.1 ) * 100 ).toFixed( 0 ) } %, the middle ${ ( q( 0.5 ) * 100 ).toFixed( 0 ) } % of the day; standard: at least ${ EVEN_SHARE * 100 } % ${ evenShare >= EVEN_SHARE ? 'met' : 'NOT met' }` );
	out.push( `  the shallows by day at a moment: ${ ( e.moment.mean * 100 ).toFixed( 0 ) } % of the squares with fish (the emptiest tenth of the moments ${ ( e.moment.tenth * 100 ).toFixed( 0 ) } %), ${ ( e.moment.crowded * 100 ).toFixed( 1 ) } % with ${ CROWD } or more groups in one; Clark-Evans by layer ${ Object.entries( e.moment.clarkEvans ).map( ( [ l, r ] ) => `${ l } ${ r.toFixed( 2 ) }` ).join( ', ' ) } (1 random, over 1 even)` );
	const rangeShare = total / e.swimArea;
	out.push( `  every group's range together (the jellies' left out): ${ ( rangeShare * 100 ).toFixed( 1 ) } % of the reef's water` );
	for ( const name of [ ...new Set( e.hunters.map( ( h ) => h.name ) ) ] ) {

		const prey = e.hunters.filter( ( h ) => h.name === name ).map( ( h ) => h.prey );
		out.push( `  ${ name }: prey groups within ${ e.perceive } m of each one's range: ${ prey.join( ', ' ) }; standard: ${ PREY_LEAST } or more each ${ prey.every( ( p ) => p >= PREY_LEAST ) ? 'met' : 'NOT met' }` );

	}
	// the coast's views: the flow's schools each sees (the mean; the emptiest tenth's: the value under
	// which a tenth of the views lie), the share seeing SPREAD_TWO or more, nothing at all and a lead;
	// the standards' verdicts; the emptiest stretches (stations by their heading about the centre)
	out.push( `  the coast's views: ${ e.stations } stations ${ COAST_SPACING } m apart, a far and a near view at each; the flow's schools seen (the jellies by night alone)` );
	for ( const [ key, s ] of Object.entries( e.spread ).sort() ) {

		const mean = s.hist.reduce( ( a, c, k ) => a + c * k, 0 ) / s.samples;
		let tenth = 0;
		for ( let k = 0, below = 0; k <= SPREAD_HIST; k ++ ) { below += s.hist[ k ]; if ( below >= 0.1 * s.samples ) { tenth = k; break; } }
		const two = s.hist.slice( SPREAD_TWO ).reduce( ( a, c ) => a + c, 0 ) / s.samples, empty = s.empty / s.samples;
		const [ view, when ] = key.split( ' ' ), std = SPREAD_STANDARD[ view ];
		const verdict = when === 'twilight' ? '' : view === 'far' ? `; standard: none empty ${ empty <= std.empty ? 'met' : 'NOT met' }, ${ std.two * 100 } % with ${ SPREAD_TWO }+ ${ two >= std.two ? 'met' : 'NOT met' }` : `; standard: at most ${ std.empty * 100 } % empty ${ empty <= std.empty ? 'met' : 'NOT met' }`;
		const worst = s.stations.map( ( a, k ) => ( { k, ...a, mean: a.flow / a.samples } ) ).sort( ( a, b ) => a.mean - b.mean || b.empty - a.empty ).slice( 0, 5 );
		out.push( `  coast ${ key.padEnd( 13 ) } flow ${ mean.toFixed( 1 ) } (emptiest tenth ${ tenth }), ${ SPREAD_TWO }+ ${ ( two * 100 ).toFixed( 0 ) } %, empty ${ ( empty * 100 ).toFixed( 1 ) } %, a lead ${ ( s.lead / s.samples * 100 ).toFixed( 0 ) } %${ verdict }` );
		out.push( `    emptiest stations: ${ worst.map( ( w ) => `#${ w.k } (${ ( w.angle * 180 / Math.PI ).toFixed( 0 ) }°) flow ${ w.mean.toFixed( 1 ) }, empty ${ ( w.empty / w.samples * 100 ).toFixed( 0 ) } %` ).join( '; ' ) }` );

	}
	for ( const [ key, s ] of Object.entries( e.seen ).sort() ) out.push( `  view ${ key.padEnd( 13 ) } groups ${ ( s.groups / s.samples ).toFixed( 1 ) } (least ${ s.least }), of the flow ${ ( s.flow / s.samples ).toFixed( 1 ) } (least ${ s.flowLeast }), leads ${ ( s.leads / s.samples ).toFixed( 2 ) }, a lead in view ${ ( s.withLead / s.samples * 100 ).toFixed( 0 ) } %, reefs with fish ${ s.reefs ? ( s.fished / s.reefs * 100 ).toFixed( 0 ) : '-' } % (${ s.samples } samples)` );
	// the activities: per kind and period, each activity's share of its groups' samples
	const share = ( h ) => {

		const n = Object.values( h ).reduce( ( a, b ) => a + b, 0 );
		return Object.entries( h ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ a, c ] ) => `${ a } ${ Math.round( c / n * 100 ) }` ).join( ', ' );

	};
	out.push( `  activities (% of each kind's groups' samples) by night, twilight and day; then by ${ ACT_HOURS } hours from midnight, the most common:` );
	for ( const [ name, a ] of Object.entries( e.acts ) ) {

		out.push( `    ${ name.padEnd( 16 ) } ${ [ 'night', 'twilight', 'day' ].map( ( p ) => `${ p }: ${ a.byPeriod[ p ] ? share( a.byPeriod[ p ] ) : '-' }` ).join( ' | ' ) }` );
		const top = ( h ) => Object.entries( h ).sort( ( x, y ) => y[ 1 ] - x[ 1 ] )[ 0 ][ 0 ];
		out.push( `    ${ ''.padEnd( 16 ) } ${ Object.keys( a.byBlock ).sort( ( x, y ) => x - y ).map( ( b ) => `${ String( b * ACT_HOURS ).padStart( 2, '0' ) }h ${ top( a.byBlock[ b ] ) }` ).join( '  ' ) }` );

	}
	// the hunts: strikes and catches by period, and the strikes an hour of each period per group
	const hours = ( p ) => e.periodSeconds[ p ] / ( e.day / 24 );
	for ( const [ name, k ] of Object.entries( e.minds ) ) {

		const S = k.strikes, C = k.catches, all = S.day + S.twilight + S.night;
		if ( all ) out.push( `  hunts ${ name }: ${ all } strikes, ${ C.day + C.twilight + C.night } caught (${ Math.round( ( C.day + C.twilight + C.night ) / all * 100 ) } %); by night ${ S.night }/${ C.night }, twilight ${ S.twilight }/${ C.twilight }, day ${ S.day }/${ C.day } (strikes/caught); a group's strikes a game hour: night ${ ( S.night / k.groups / hours( 'night' ) ).toFixed( 2 ) }, twilight ${ ( S.twilight / k.groups / hours( 'twilight' ) ).toFixed( 2 ) }, day ${ ( S.day / k.groups / hours( 'day' ) ).toFixed( 2 ) }` );

	}
	out.push( `  the longest a group went starving: ${ Object.entries( e.minds ).map( ( [ n, k ] ) => `${ n } ${ k.starving.toFixed( 0 ) } s` ).join( ', ' ) }` );
	out.push( `  the longest a group about by day went without rest: ${ Object.entries( e.minds ).filter( ( [ , k ] ) => k.awake > 0 ).map( ( [ n, k ] ) => `${ n } ${ k.awake.toFixed( 0 ) } s` ).join( ', ' ) }` );
	return out;

}

// The ecology's failures, as lines: a group of a kind that finds its food (not a predator, whose
// hunger is its hunts' luck) starving longer than STARVING_MOST, or one about by day awake longer
// than AWAKE_MOST.
function needFailures( e ) {

	const out = [], hunters = new Set( e.hunters.map( ( h ) => h.name ) );
	for ( const [ name, k ] of Object.entries( e.minds ) ) {

		if ( ! hunters.has( name ) && k.starving > STARVING_MOST ) out.push( `a group of ${ name } went starving ${ k.starving.toFixed( 0 ) } s (at most ${ STARVING_MOST })` );
		if ( k.awake > AWAKE_MOST ) out.push( `a group of ${ name } went without rest ${ k.awake.toFixed( 0 ) } s (at most ${ AWAKE_MOST })` );

	}
	return out;

}

// Whether ( x, z ) lies out of `water` by more than ROOM_CELL: the lattice every course and way is
// made on sees the water's edge no finer, nor a speck of the floor inside it.
function outside( water, x, z ) {

	if ( water( x, z ) ) return false;
	for ( let k = 0; k < 8; k ++ ) if ( water( x + ROOM_CELL * Math.cos( k * Math.PI / 4 ), z + ROOM_CELL * Math.sin( k * Math.PI / 4 ) ) ) return false;
	return true;

}

// ------------------------------------------------------------------ the birds

// the wind the birds' runs fly in (m/s, a fair day's breeze)
const BIRD_WIND = { x: 3, z: - 2 };
// the least the birds' runs last (s: their behaviours come every minute or two)
const BIRD_SPAN = 240;
// a bird in flight fails under CLEAR metres over what stands under it (the ground, the sea, the
// bamboo's crowns: BirdAir.ts `top`), or farther than STRAY metres off the coast; a bird of a
// flight held to the sea (AT_SEA) fails over land; a standing bird fails off its ground by more
// than FOOT metres or under a crown, a floating one more than FOOT metres under its level on the
// water or over the height it settles from (FLOAT_SETTLE), or over land
const CLEAR = 0.5, STRAY = 200, AT_SEA = [ 'tern', 'line' ], FOOT = 0.05;
// the states of a flight held near the ground or the water, which the clearance leaves out
const DOWN = [ 'land', 'takeoff', 'dive', 'under', 'rise', 'float', 'waterTakeoff', 'perched' ];
// (a takeoff's and a landing's way is checked where the perch is found: BirdPerches.ts)
// the places every world's roster has (BirdsMotion.ts `ROSTER`; the sanderlings' flocks, Sanderlings.ts)
const BIRD_FLIGHTS = [ 'gull', 'perch', 'sand', 'tern', 'line', 'forage', 'rest', 'frigate', 'sanderling' ];
// what every world's birds do in a run (species: state), BirdsMotion.ts and its flights
const BIRD_DOINGS = [ 'gull:perched', 'gull:land', 'gull:takeoff', 'gull:circle', 'tern:hover', 'tern:dive', 'tern:under', 'pelican:dive', 'pelican:float', 'pelican:waterTakeoff', 'pelican:perched', 'sanderling:feed' ];
// how far off a perched bird the scare test's walker stands (m): it must be off its perch in a second
const SCARE = 2;
// a feeding sanderling fails standing more than FOOT off its sand, the flock with its sand under the
// still sea in more than SOAKED of its samples; one in flight fails under LOW metres over the ground
// or the sea
const SOAKED = 0.05, LOW = 0.2;
// how far off a feeding sanderling the scare test's walker stands (m): its flock must be up within a
// second and every bird down again, feeding, within FLOCK_BACK seconds
const SCARE_FLOCK = 4, FLOCK_BACK = 40;
const SPECIES_NAMES = [ 'gull', 'tern', 'pelican', 'frigate', 'sanderling' ];

// a footing fault of a flight's record: counted, the first one kept to show
const foot = ( r, what ) => {

	if ( ! r.footing ++ ) r.foot = what;

};
// how high over the sea a pelican's plunge leaves it floating, settling from there (Pelicans.ts)
const FLOAT_SETTLE = 0.3;
// how far a perch keeps from every crown (BirdPerches.ts `CANOPY`), a drawn sample's fields
// (Flight.ts `SAMPLE`) and the mode under the water (Flight.ts `MODE`), loaded in each worker
let CANOPY = 0, SAMPLE = null, UNDER = - 1;

// Every bird's samples as bytes, for a bitwise comparison.
const birdBytes = ( b ) => Buffer.concat( b.state.flatMap( ( a ) => a.samples.map( ( s ) => Buffer.from( s.buffer, s.byteOffset, s.byteLength ) ) ) );

// The birds' runs over `span` seconds from FROM (`make` makes them on the world): twice at 60
// frames a second, once at uneven frames and a scene jump against a fresh load, the first sampled
// every second, each bird's clearance and distance off the coast recorded by its flight, and its
// drawn motion every frame for hitches.
function birdRuns( make, span ) {

	span = Math.max( span, BIRD_SPAN );
	const to = FROM + span;
	const seen = new Set();
	const run = ( frames, sample ) => {

		const b = make();
		let t = FROM, k = 0, next = FROM;
		b.advance( t );
		while ( t < to ) {

			t = Math.min( to, t + frames( k ++ ) );
			b.advance( t );
			if ( sample ) for ( const a of b.state ) seen.add( `${ SPECIES_NAMES[ a.kind ] }:${ a.state }` );
			// (not the last frame, cut short to end the run at its span)
			if ( sample && t < to ) drawnMotion( b, t );
			if ( sample && t >= next ) { sample( b ); next += 1; }

		}
		return b;

	};
	// the stutters in the birds' drawn motion (none under the water, where a bird is not drawn), by
	// species and state
	const stutter = hitchMeter( [ 'yaw', 'pitch', 'roll', 'head yaw', 'head pitch' ] ), hitches = stutter.hitches;
	const FIELDS = [ SAMPLE.X, SAMPLE.Y, SAMPLE.Z, SAMPLE.YAW, SAMPLE.PITCH, SAMPLE.ROLL, SAMPLE.HEAD_YAW, SAMPLE.HEAD_PITCH ], v = new Float64Array( FIELDS.length );
	const drawnMotion = ( b, t ) => b.state.forEach( ( a, i ) => {

		const d = b.drawn( a );
		FIELDS.forEach( ( f, k ) => { v[ k ] = d[ f ]; } );
		stutter.frame( i, `${ SPECIES_NAMES[ a.kind ] }:${ a.state }`, t, d[ SAMPLE.MODE ] === UNDER ? null : d[ SAMPLE.MODE ], v );

	} );
	const flights = new Map();
	const sample = ( b ) => b.state.forEach( ( a, i ) => {

		const name = b.flights[ i ], f = a.f, air = b.air;
		const r = flights.get( name ) ?? { birds: new Set(), samples: 0, low: 0, least: Infinity, landed: 0, strayed: 0, farthest: 0, footing: 0, foot: '', lowest: '', feeding: 0, soaked: 0 };
		flights.set( name, r );
		r.birds.add( i );
		r.samples ++;
		const off = air.coast( f.x, f.z );
		if ( off > STRAY ) r.strayed ++;
		if ( off < 0 && AT_SEA.includes( name ) ) r.landed ++;
		r.farthest = Math.max( r.farthest, off );
		if ( name === 'sanderling' ) {

			if ( a.state === 'feed' ) {

				// (on its sand, out of the still sea)
				const g = air.height( f.x, f.z );
				r.feeding ++;
				if ( Math.abs( f.y - g ) > FOOT ) foot( r, `feeding ${ ( f.y - g ).toFixed( 2 ) } m off its sand` );
				if ( g < SEA_LEVEL ) r.soaked ++;

			} else {

				const clear = f.y - air.ground( f.x, f.z );
				if ( clear < r.least ) { r.least = clear; r.lowest = a.state; }
				if ( clear < LOW ) r.low ++;

			}

		} else if ( a.state === 'perched' ) {

			const g = air.ground( f.x, f.z );
			if ( Math.abs( f.y - g ) > FOOT ) foot( r, `standing ${ ( f.y - g ).toFixed( 2 ) } m off its ground` );
			else if ( ! air.open( f.x, f.z, CANOPY ) ) foot( r, 'standing under a crown' );

		} else if ( a.state === 'float' ) {

			// (a pelican comes up from its plunge FLOAT_SETTLE metres up and settles onto the water)
			if ( f.y < 0.02 - FOOT || f.y > FLOAT_SETTLE + FOOT ) foot( r, `floating ${ f.y.toFixed( 2 ) } m over the sea` );
			else if ( off < 0 ) foot( r, `floating ${ ( - off ).toFixed( 1 ) } m inland` );

		} else if ( ! DOWN.includes( a.state ) ) {

			const clear = f.y - air.top( f.x, f.z );
			if ( clear < r.least ) { r.least = clear; r.lowest = a.state; }
			if ( clear < CLEAR ) r.low ++;

		}

	} );
	const t0 = performance.now();
	const a = run( () => 1 / 60, sample );
	const ms = performance.now() - t0;
	const again = run( () => 1 / 60 );
	const odd = run( ( k ) => ODD_FRAMES[ k % ODD_FRAMES.length ] );
	const jumped = make();
	for ( let t = to - 31; t < to - 1; t += 1 / 60 ) jumped.advance( t );
	jumped.reset();
	jumped.advance( to );
	const fresh = make();
	fresh.advance( to );
	// someone walks up to a standing bird: it must be off its perch within a second
	const scared = make();
	scared.advance( FROM );
	const still = scared.state.find( ( s ) => s.state === 'perched' );
	let flushed = false;
	if ( still ) {

		const p = still.perch;
		scared.near.push( { x: p.x + SCARE, y: p.y + 1, z: p.z, speed: 1 } );
		for ( let t = FROM; t < FROM + 1; t += 1 / 60 ) scared.advance( t );
		flushed = still.state !== 'perched';

	}
	// someone walks up to a feeding sanderling: its flock must be up within a second, and down again
	// further along the beach, feeding, within FLOCK_BACK seconds
	const shy = make();
	shy.advance( FROM );
	const feeder = shy.state.find( ( s ) => s.state === 'feed' );
	let flock = 'none';
	if ( feeder ) {

		const flockOf = shy.state.filter( ( s ) => s.run && s.run.flock === feeder.run.flock );
		shy.near.push( { x: feeder.f.x + SCARE_FLOCK, y: feeder.f.y + 1, z: feeder.f.z, speed: 1 } );
		let t = FROM;
		for ( ; t < FROM + 1; t += 1 / 60 ) shy.advance( t );
		const up = flockOf.every( ( s ) => s.state === 'fly' );
		for ( ; t < FROM + 1 + FLOCK_BACK && flockOf.some( ( s ) => s.state === 'fly' ); t += 1 / 60 ) shy.advance( t );
		const down = flockOf.every( ( s ) => s.state === 'feed' );
		const moved = Math.hypot( feeder.f.x - shy.near[ 0 ].x, feeder.f.z - shy.near[ 0 ].z );
		flock = ! up ? 'stayed' : ! down ? 'still flying' : `down after ${ ( t - FROM ).toFixed( 1 ) } s, ${ moved.toFixed( 0 ) } m off`;

	}
	const sanderlings = flights.get( 'sanderling' );
	const soaked = sanderlings && sanderlings.feeding ? sanderlings.soaked / sanderlings.feeding : 0;
	const bytes = birdBytes( a );
	return {
		line: !! a.line,
		perches: a.perches.length,
		flushed,
		beaches: a.beaches,
		flock,
		soaked,
		// (a pelican rests only where the land gives a low perch)
		// (and the sanderlings feed only where the coast has a beach)
		missing: BIRD_DOINGS.filter( ( d ) => ! seen.has( d ) && ( d !== 'pelican:perched' || a.perches.some( ( p ) => p.pelican ) ) && ( d !== 'sanderling:feed' || a.beaches.length ) ),
		span,
		flights: [ ...flights ].map( ( [ name, r ] ) => ( { name, ...r, birds: r.birds.size } ) ),
		hitches,
		repeat: bytes.equals( birdBytes( again ) ),
		frameRate: bytes.equals( birdBytes( odd ) ),
		jump: birdBytes( jumped ).equals( birdBytes( fresh ) ),
		hash: createHash( 'sha1' ).update( bytes ).digest( 'hex' ).slice( 0, 12 ),
		msPerSecond: ms / span,
	};

}

// ------------------------------------------------------------------ the crabs

// the crabs' day: its length (s) and the hour at scene time 0, so that FROM falls at noon and
// FROM + CRAB_DAY / 2 at midnight
const CRAB_DAY = 1440, CRAB_HOUR = 12 - FROM * 24 / CRAB_DAY;
// how far under the wet band's top a ghost crab may stand, under the dry ground's edge a hermit
// crab or a coconut crab, and over its least depth a lobster (m: they stand on a slope), and the
// share of their samples that may lie past it
const WADE = 0.05, WADED = 0.02;
// the scare tests: how far off a ghost crab out of its burrow and a hermit crab the walker stands
// (m), how fast it comes (m/s), and the seconds each has to be running or in its burrow, or in its
// shell
const SCARE_GHOST = 3, SCARE_HERMIT = 1.5, SCARE_PACE = 1.2, GHOST_GONE = 2, HERMIT_IN = 1;
// a coconut crab: how far off the walker stands and the seconds it has to be on guard or backing
// off; the least share out at midnight and the most out at noon after a night
const SCARE_COCONUT = 4, COCONUT_GUARD = 1, COCONUT_NIGHT = 0.5, COCONUT_DAY = 0;
// a lobster: how far off the walker stands and the seconds it has to be darting away or going home;
// the shares out at midnight and at noon after a night, as a coconut crab's
const SCARE_LOBSTER = 2, LOBSTER_FLICK = 1;
// the seconds the share out of the burrows is left to settle after a start, and read over
const OUT_SETTLE = 120, OUT_SPAN = 300;
// what every world's crabs do in a run (species: state), ShoreCrabs.ts
const CRAB_DOINGS = [ 'ghost:hidden', 'ghost:peek', 'ghost:idle', 'ghost:walk', 'ghost:dash', 'hermit:idle', 'hermit:walk', 'coconut:den', 'coconut:walk', 'coconut:forage', 'coconut:home', 'lobster:den', 'lobster:walk', 'lobster:forage', 'lobster:home' ];
// the species' names by their index (CritterShapes.ts CRITTER)
const CRAB_NAMES = [ 'ghost', 'hermit', 'burrow', 'coconut', 'lobster' ];
const COCONUT = 3, LOBSTER = 4;

// Every crab's samples as bytes, for a bitwise comparison.
const crabBytes = ( c ) => Buffer.concat( c.crabs.flatMap( ( a ) => a.samples.map( ( s ) => Buffer.from( s.buffer, s.byteOffset, s.byteLength ) ) ) );

// The crabs' runs over `span` seconds from FROM (`make` makes them on the world), as the birds':
// twice at 60 frames a second, once at uneven frames and a scene jump against a fresh load, the
// first and the runs over the share out sampled every second for where each crab stands; the share
// of the ghost crabs out of their burrows at noon and at midnight, of the coconut crabs and the
// lobsters out of their dens at midnight and at the next noon; and the scare tests. `levels`:
// ShoreHomes.ts's DRY and WET, ShoreCrabs.ts's LOBSTER_DEEP and its sample's YAW; `reef`, whether
// the world has a reef.
function crabRuns( make, span, levels, reef ) {

	span = Math.max( span, BIRD_SPAN );
	const to = FROM + span;
	const seen = new Set();
	// (the stutters in what the first run and the scare tests draw: each crab's place, backed into
	// its den as drawn, and its heading, by species and state; a hidden crab is not drawn)
	const stutter = hitchMeter( [ 'heading' ] ), v = new Float64Array( 4 );
	const drawn = ( m, t, run = 0 ) => m.crabs.forEach( ( c, i ) => {

		const s = m.drawn( c );
		if ( s ) { v.set( m.placeOf( c, s ) ); v[ 3 ] = s[ levels.YAW ]; }
		stutter.frame( run * m.crabs.length + i, `${ CRAB_NAMES[ c.kind ] } ${ c.state }`, t, s ? 0 : null, v );

	} );
	let scares = 0;
	let samples = 0, waded = 0, lowest = Infinity;
	const sample = ( m ) => {

		for ( const c of m.crabs ) {

			if ( ! c.shown ) continue;
			samples ++;
			const h = m.land.heightAt( c.x, c.z ), under = c.kind === LOBSTER ? h - levels.DEEP : ( c.kind === 0 ? levels.WET : levels.DRY ) - h;
			lowest = Math.min( lowest, - under );
			if ( under > WADE ) waded ++;

		}

	};
	const run = ( frames, sampled ) => {

		const m = make();
		let t = FROM, k = 0, next = FROM;
		m.advance( t );
		while ( t < to ) {

			const f = frames( k ++ ), full = t + f <= to;
			t = Math.min( to, t + f );
			m.advance( t );
			if ( sampled ) for ( const c of m.crabs ) seen.add( `${ CRAB_NAMES[ c.kind ] }:${ c.state }` );
			// (not the last frame when the span cuts it short)
			if ( sampled && full ) drawn( m, t );
			if ( sampled && t >= next ) { sample( m ); next += 1; }

		}
		return m;

	};
	const t0 = performance.now();
	const a = run( () => 1 / 60, true );
	const ms = performance.now() - t0;
	const again = run( () => 1 / 60 );
	const odd = run( ( k ) => ODD_FRAMES[ k % ODD_FRAMES.length ] );
	const jumped = make();
	for ( let t = to - 31; t < to - 1; t += 1 / 60 ) jumped.advance( t );
	jumped.reset();
	jumped.advance( to );
	const fresh = make();
	fresh.advance( to );
	// the ghost crabs out of their burrows at noon and at midnight, over OUT_SPAN seconds after
	// OUT_SETTLE from a start (a start is out of step with the day's share)
	const outShare = ( from ) => {

		const m = make(), ghosts = m.crabs.filter( ( c ) => c.kind === 0 );
		const dwellers = [ COCONUT, LOBSTER ].map( ( kind ) => m.crabs.filter( ( c ) => c.kind === kind ) ), abroad = [ 0, 0 ];
		let shown = 0, n = 0;
		for ( let t = from; t < from + OUT_SETTLE; t += 1 / 4 ) m.advance( t );
		for ( let t = from + OUT_SETTLE; t < from + OUT_SETTLE + OUT_SPAN; t += 1 / 4 ) {

			m.advance( t );
			shown += ghosts.filter( ( c ) => c.shown ).length; n += ghosts.length;
			dwellers.forEach( ( d, i ) => abroad[ i ] += d.filter( ( c ) => c.state !== 'den' ).length );
			// (where they stand by night too: the coconut crabs and the lobsters are in their dens by day)
			if ( Number.isInteger( t ) ) sample( m );
			for ( const c of m.crabs ) seen.add( `${ CRAB_NAMES[ c.kind ] }:${ c.state }` );

		}
		const share = ( i ) => dwellers[ i ].length ? abroad[ i ] / dwellers[ i ].length / ( OUT_SPAN * 4 ) : 0;
		return { ghosts: n ? shown / n : 0, coconuts: share( 0 ), lobsters: share( 1 ) };

	};
	// the coconut crabs and the lobsters from midnight to the next noon: the share of each still out
	// of their dens at noon
	const dawn = () => {

		const m = make(), dwellers = [ COCONUT, LOBSTER ].map( ( kind ) => m.crabs.filter( ( c ) => c.kind === kind ) );
		for ( let t = FROM + CRAB_DAY / 2; t <= FROM + CRAB_DAY; t += 1 ) {

			m.advance( t );
			for ( const d of dwellers ) for ( const c of d ) seen.add( `${ CRAB_NAMES[ c.kind ] }:${ c.state }` );

		}
		return dwellers.map( ( d ) => d.length ? d.filter( ( c ) => c.state !== 'den' ).length / d.length : 0 );

	};
	// someone walks up to a ghost crab out of its burrow, and to a hermit crab out of its shell
	const scare = ( kind, off, seconds, gone, from = FROM, states = [ 'idle', 'walk' ] ) => {

		const m = make();
		m.advance( from );
		const c = m.crabs.find( ( c ) => c.kind === kind && c.shown && c.out >= 0.99 && states.includes( c.state ) );
		if ( ! c ) return 'none';
		m.near.push( { x: c.x + off, y: m.land.heightAt( c.x, c.z ), z: c.z, speed: SCARE_PACE } );
		const run = ++ scares;
		for ( let t = from; t < from + seconds; t += 1 / 60 ) { m.advance( t ); drawn( m, t, run ); }
		return gone( c ) ? 'ok' : c.state;

	};
	const bytes = crabBytes( a );
	const kinds = a.crabs.map( ( c ) => c.kind );
	const noon = outShare( FROM ), midnight = outShare( FROM + CRAB_DAY / 2 ), afterNight = dawn();
	return {
		burrows: a.burrows.length,
		residents: kinds.filter( ( k ) => k === 0 ).length,
		hermits: kinds.filter( ( k ) => k === 1 ).length,
		dens: kinds.filter( ( k ) => k === COCONUT ).length,
		lobsters: kinds.filter( ( k ) => k === LOBSTER ).length,
		reef,
		bankDens: a.dens.filter( ( d ) => d.under === 'bank' ).length,
		trunks: a.land.trunks.length,
		palms: a.land.trunks.filter( ( p ) => p.beach && a.land.beachAt( p.x, p.z ) >= PALMS.beach ).length, // on a beach, not a coast's top
		span,
		samples, waded, lowest,
		hitches: stutter.hitches,
		missing: CRAB_DOINGS.filter( ( d ) => ! seen.has( d ) && kinds.includes( CRAB_NAMES.indexOf( d.split( ':' )[ 0 ] ) ) ),
		noon: noon.ghosts,
		midnight: midnight.ghosts,
		coconutNight: midnight.coconuts,
		coconutDay: afterNight[ 0 ],
		lobsterNight: midnight.lobsters,
		lobsterDay: afterNight[ 1 ],
		ghostScare: scare( 0, SCARE_GHOST, GHOST_GONE, ( c ) => [ 'flee', 'enter', 'hidden' ].includes( c.state ) ),
		hermitScare: scare( 1, SCARE_HERMIT, HERMIT_IN, ( c ) => c.state === 'withdrawn' && c.out < 0.2 ),
		lobsterScare: scare( LOBSTER, SCARE_LOBSTER, LOBSTER_FLICK, ( c ) => [ 'flick', 'home', 'den' ].includes( c.state ), FROM + CRAB_DAY / 2, [ 'walk', 'forage' ] ),
		coconutScare: scare( COCONUT, SCARE_COCONUT, COCONUT_GUARD, ( c ) => [ 'guard', 'back', 'home', 'den' ].includes( c.state ), FROM + CRAB_DAY / 2, [ 'walk', 'forage' ] ),
		repeat: bytes.equals( crabBytes( again ) ),
		frameRate: bytes.equals( crabBytes( odd ) ),
		jump: crabBytes( jumped ).equals( crabBytes( fresh ) ),
		hash: createHash( 'sha1' ).update( bytes ).digest( 'hex' ).slice( 0, 12 ),
		msPerSecond: ms / span,
	};

}

// A world's crabs' failures, as lines.
function crabFailures( m ) {

	const out = [];
	if ( ! m.repeat ) out.push( 'two runs from the same start differ' );
	if ( ! m.frameRate ) out.push( 'a run at uneven frames differs from one at 60 frames a second' );
	if ( ! m.jump ) out.push( 'a scene jump differs from a fresh load at its time' );
	if ( m.palms && ! m.burrows ) out.push( `the land has ${ m.palms } palms on a beach but no burrow` );
	if ( m.samples && m.waded > WADED * m.samples ) out.push( `${ m.waded } of ${ m.samples } crab-samples stand more than ${ WADE } m past their ground's edge, under the land's or over a lobster's depth (the lowest ${ m.lowest.toFixed( 2 ) } m)` );
	for ( const doing of m.missing ) out.push( `no crab was seen ${ doing } in ${ m.span } s` );
	if ( m.ghostScare !== 'ok' && m.ghostScare !== 'none' ) out.push( `a ghost crab ${ SCARE_GHOST } m from someone was still ${ m.ghostScare } after ${ GHOST_GONE } s` );
	if ( m.hermitScare !== 'ok' && m.hermitScare !== 'none' ) out.push( `a hermit crab ${ SCARE_HERMIT } m from someone was still ${ m.hermitScare } after ${ HERMIT_IN } s` );
	if ( m.trunks && ! m.dens ) out.push( `the land has ${ m.trunks } trunks but no coconut crab's den` );
	if ( m.dens && m.coconutNight < COCONUT_NIGHT ) out.push( `${ ( m.coconutNight * 100 ).toFixed( 0 ) } % of the coconut crabs out at midnight (at least ${ COCONUT_NIGHT * 100 } %)` );
	if ( m.dens && m.coconutDay > COCONUT_DAY ) out.push( `${ ( m.coconutDay * 100 ).toFixed( 0 ) } % of the coconut crabs still out of their dens at noon after a night` );
	if ( m.reef && ! m.lobsters ) out.push( 'the sea floor has a reef but no lobster\'s den' );
	if ( m.lobsters && m.lobsterNight < COCONUT_NIGHT ) out.push( `${ ( m.lobsterNight * 100 ).toFixed( 0 ) } % of the lobsters out at midnight (at least ${ COCONUT_NIGHT * 100 } %)` );
	if ( m.lobsters && m.lobsterDay > COCONUT_DAY ) out.push( `${ ( m.lobsterDay * 100 ).toFixed( 0 ) } % of the lobsters still out of their dens at noon after a night` );
	if ( m.lobsterScare !== 'ok' && m.lobsterScare !== 'none' ) out.push( `a lobster ${ SCARE_LOBSTER } m from someone was still ${ m.lobsterScare } after ${ LOBSTER_FLICK } s` );
	if ( m.coconutScare !== 'ok' && m.coconutScare !== 'none' ) out.push( `a coconut crab ${ SCARE_COCONUT } m from someone was still ${ m.coconutScare } after ${ COCONUT_GUARD } s` );
	return out;

}

// A flight's failures, as lines.
function flightFailures( r ) {

	const out = [];
	if ( r.low ) out.push( `${ r.low } bird-samples under ${ CLEAR } m over what stands under them (the least ${ r.least.toFixed( 2 ) } m, ${ r.lowest })` );
	if ( r.strayed ) out.push( `${ r.strayed } bird-samples more than ${ STRAY } m off the coast` );
	if ( r.landed ) out.push( `${ r.landed } bird-samples over land` );
	if ( r.footing ) out.push( `${ r.footing } bird-samples standing off their ground or under a crown, or floating off the sea (the first: ${ r.foot })` );
	return out;

}

// A school's failures, as lines.
function schoolFailures( s ) {

	const out = [];
	if ( s.inFloor ) out.push( `${ s.inFloor } fish-samples under the floor's gap` );
	if ( s.above ) out.push( `${ s.above } fish-samples above the kind's ceiling` );
	if ( s.onLand ) out.push( `${ s.onLand } fish-samples over land (up to ${ ( - s.landWorst ).toFixed( 2 ) } m in, the floor there up to ${ s.landFloor.toFixed( 2 ) } m)` );
	if ( s.strayed ) out.push( `${ s.strayed } fish-samples strayed from the target` );
	if ( s.apart > APART * s.samples ) out.push( `apart in ${ s.apart } of ${ s.samples } samples` );
	if ( s.end < END ) out.push( `apart at the end (${ ( s.end * 100 ).toFixed( 0 ) } % together)` );
	return out;

}

// A large swimmers' group's failures, as lines.
function packFailures( p ) {

	const out = [];
	if ( p.inFloor ) out.push( `${ p.inFloor } member-samples under the floor's gap` );
	if ( p.above ) out.push( `${ p.above } member-samples above the kind's ceiling` );
	if ( p.onLand ) out.push( `${ p.onLand } member-samples over land` );
	if ( p.outside ) out.push( `${ p.outside } member-samples out of the kind's water` );
	return out;

}

// ------------------------------------------------------------------ the run

function usage( message ) {

	console.error( `verify-sea-life: ${ message } (--help for the manual)` );
	process.exit( 2 );

}

function parseArgs( argv ) {

	const o = { sizes: SIZES, seeds: [ 1, 2, 3 ], threads: null, json: false, force: false, schools: false, birds: false, crabs: false, span: 60, ecology: false, day: 1440, days: 1 };
	for ( let i = 0; i < argv.length; i ++ ) {

		const a = argv[ i ], v = () => { if ( i + 1 >= argv.length ) usage( `${ a } needs a value` ); return argv[ ++ i ]; };
		if ( a === '--schools' ) o.schools = true;
		else if ( a === '--birds' ) o.birds = true;
		else if ( a === '--crabs' ) o.crabs = true;
		else if ( a === '--span' ) o.span = Number( v() );
		else if ( a === '--ecology' ) o.ecology = true;
		else if ( a === '--day' ) o.day = Number( v() );
		else if ( a === '--days' ) o.days = Number( v() );
		else if ( a === '--sizes' ) o.sizes = v().split( ',' );
		else if ( a === '--seeds' ) o.seeds = v().split( ',' ).map( Number );
		else if ( a === '--threads' ) o.threads = Number( v() );
		else if ( a === '--json' ) o.json = true;
		else if ( a === '--force' ) o.force = true;
		else usage( `unknown option ${ a }` );

	}
	for ( const s of o.sizes ) if ( ! SIZES.includes( s ) ) usage( `unknown size ${ s } (small, medium, large)` );
	for ( const s of o.seeds ) if ( ! Number.isInteger( s ) ) usage( '--seeds takes whole numbers, a,b,c' );
	if ( o.threads !== null && ! ( Number.isInteger( o.threads ) && o.threads >= 1 ) ) usage( '--threads takes a whole number of at least 1' );
	if ( ! ( o.span > 0 ) ) usage( '--span takes a number of seconds over 0' );
	if ( ! ( o.day >= 30 ) ) usage( '--day takes a number of seconds of at least 30' );
	if ( ! ( Number.isInteger( o.days ) && o.days >= 1 ) ) usage( '--days takes a whole number of days, at least 1' );
	return o;

}

// The worlds on one pool of workers, built as the page builds a world (packages/island/world/
// WorldChunks.ts): each world's land, then its chunks, each cut from the land field's window round it
// on this thread and built on whichever worker is free, then the world's sea life once its last chunk
// is in. A world's sea life goes ahead of every chunk waiting, so finished worlds leave the pool
// first; a worker takes one job at a time. The results in the order asked, each with the time its
// build took on the workers (its land, its chunks and its merge, summed) and its layout's.
function census( worlds, threads ) {

	return new Promise( ( resolve, reject ) => {

		const out = new Array( worlds.length ), queue = [], idle = [];
		let done = 0;
		const give = () => {

			while ( idle.length && queue.length ) {

				const worker = idle.pop(), { make, answer } = queue.shift(), job = make();
				worker.answer = answer;
				worker.postMessage( job, job.kind === 'land' ? [] : job.kind === 'chunk' ? [ job.window.data.buffer ] : buffersOf( job ) );

			}

		};
		const workers = Array.from( { length: Math.max( 1, threads ) }, () => {

			const worker = new Worker( fileURLToPath( import.meta.url ) );
			worker.on( 'message', ( reply ) => {

				const answer = worker.answer;
				idle.push( worker );
				answer( reply );
				give();

			} );
			worker.on( 'error', reject );
			idle.push( worker );
			return worker;

		} );
		worlds.forEach( ( w, index ) => queue.push( { make: () => ( { kind: 'land', size: w.size, seed: w.seed } ), answer: ( { land, ms } ) => {

			// the land field, once a world (a few tenths of a second), and a job a chunk; each window is
			// cut only when a worker takes its job (a window is some 4 MB)
			const field = landField( LandLattice.fromBytes( land.land ), land.grids );
			const chunks = new Array( land.chunks.length / 2 );
			let built = 0, build = ms;
			for ( let k = 0; k < chunks.length; k ++ ) {

				const ci = land.chunks[ 2 * k ], cj = land.chunks[ 2 * k + 1 ];
				queue.push( { make: () => ( { kind: 'chunk', window: landWindow( field, ci, cj ), ci, cj } ), answer: ( reply ) => {

					chunks[ k ] = reply.chunk;
					build += reply.ms;
					if ( ++ built < chunks.length ) return;
					// every chunk in: the world's sea life, ahead of the chunks waiting
					queue.unshift( { make: () => ( { kind: 'life', land, chunks, size: w.size, schools: w.schools, birds: w.birds, crabs: w.crabs, span: w.span, ecology: w.ecology, day: w.day, days: w.days } ), answer: ( r ) => {

						out[ index ] = { size: w.size, seed: w.seed, census: r.census, motion: r.motion, eco: r.eco, flight: r.flight, crabs: r.crabs, build: build + r.merge, layout: r.layout };
						if ( ++ done < worlds.length ) return;
						for ( const worker of workers ) worker.terminate();
						resolve( out );

					} } );

				} } );

			}

		} } ) );
		if ( worlds.length === 0 ) resolve( out );
		give();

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
	const cache = refuseShaders( verifyCache( import.meta.url ) );
	if ( ! o.json && ! o.ecology ) cache.check();
	const worlds = o.sizes.flatMap( ( size ) => o.seeds.map( ( seed ) => ( { size, seed, schools: o.schools, birds: o.birds, crabs: o.crabs, span: o.span, ecology: o.ecology, day: o.day, days: o.days } ) ) );
	const cores = availableParallelism();
	const threads = o.threads ?? Math.max( 1, cores - Math.min( 4, Math.floor( cores / 4 ) ) );
	const results = await census( worlds, threads );

	const short = [];
	for ( const r of results ) for ( const c of r.census ) if ( c.groups < least( c.wanted ) ) short.push( { ...c, size: r.size, seed: r.seed } );
	// the schools' faults: a world's runs that differ, then each school's
	const faults = [];
	for ( const r of results ) {

		const m = r.motion;
		if ( ! m ) continue;
		const at = `${ r.size } ${ r.seed }`;
		if ( ! m.repeat ) faults.push( `${ at }: two runs from the same start differ` );
		if ( ! m.frameRate ) faults.push( `${ at }: a run at uneven frames differs from one at 60 frames a second` );
		if ( ! m.jump ) faults.push( `${ at }: a scene jump differs from a fresh load at its time` );
		if ( ! m.sightRepeat ) faults.push( `${ at }: two sighted runs with the same view differ` );
		if ( ! m.sightJump ) faults.push( `${ at }: a scene jump with a still view differs from a fresh load with it` );
		if ( ! m.counts ) faults.push( `${ at }: a kind's count changed over a run` );
		for ( const s of m.stuck ) faults.push( `${ at }: a group of ${ s.name } stuck on its way (it swam under ${ STUCK_MOVE } m in ${ STUCK_SECONDS } s): group ${ s.group } of all, ${ s.activity } in the ${ s.run }'s run, at ${ s.x.toFixed( 1 ) }, ${ s.z.toFixed( 1 ) }` );
		m.schools.forEach( ( s, k ) => { for ( const f of schoolFailures( s ) ) faults.push( `${ at } ${ s.name } #${ k % ( m.schools.length / 3 ) } by ${ s.when }: ${ f }` ); } );
		m.packs.forEach( ( p, k ) => { for ( const f of packFailures( p ) ) faults.push( `${ at } ${ p.name } #${ k % ( m.packs.length / 2 ) } by ${ p.when }: ${ f }` ); } );
		m.routes.forEach( ( p, k ) => { for ( const f of p.faults ) faults.push( `${ at } ${ p.name } #${ k } route: ${ f }` ); } );
		faults.push( ...hitchFaults( at, m.drawn.hitches, 'kind' ) );
		for ( const k of m.drawn.kinds ) if ( k.held > HELD_MOST ) faults.push( `${ at }: ${ k.name } swim on the spot ${ k.held.toFixed( 1 ) } frames a member a minute (most ${ HELD_MOST }): their drawn speed is not what they swim; the busiest at ${ k.busiest.last.x }, ${ k.busiest.last.z }` );
		for ( const k of m.drawn.kinds ) if ( k.shiver > SHIVER_MOST ) faults.push( `${ at }: ${ k.name }, their bodies shiver ${ k.shiver.toFixed( 1 ) } times a member a minute (most ${ SHIVER_MOST }): their bend follows each step's change of their turn; the busiest ${ k.busiest.perMinute.toFixed( 0 ) } a minute, last at ${ k.busiest.last.x }, ${ k.busiest.last.z }` );

	}
	// the birds' faults: a world's runs that differ, a flight missing, then each flight's
	const birdFaults = [];
	for ( const r of results ) {

		const m = r.flight;
		if ( ! m ) continue;
		const at = `${ r.size } ${ r.seed }`;
		if ( ! m.repeat ) birdFaults.push( `${ at }: two runs from the same start differ` );
		if ( ! m.frameRate ) birdFaults.push( `${ at }: a run at uneven frames differs from one at 60 frames a second` );
		if ( ! m.jump ) birdFaults.push( `${ at }: a scene jump differs from a fresh load at its time` );
		if ( ! m.line ) birdFaults.push( `${ at }: no loop round the island fits the pelicans' line` );
		if ( ! m.perches ) birdFaults.push( `${ at }: the land gave no perch` );
		else if ( ! m.flushed ) birdFaults.push( `${ at }: a perched bird stayed with someone ${ SCARE } m off` );
		if ( m.flock === 'stayed' ) birdFaults.push( `${ at }: a sanderlings' flock stayed with someone ${ SCARE_FLOCK } m off` );
		else if ( m.flock === 'still flying' ) birdFaults.push( `${ at }: a flushed sanderlings' flock was not down, feeding, within ${ FLOCK_BACK } s` );
		if ( m.soaked > SOAKED ) birdFaults.push( `${ at }: the sanderlings fed in the water in ${ ( m.soaked * 100 ).toFixed( 1 ) } % of their samples` );
		for ( const doing of m.missing ) birdFaults.push( `${ at }: no bird was seen ${ doing } in ${ m.span } s` );
		for ( const name of BIRD_FLIGHTS ) if ( ! m.flights.some( ( f ) => f.name === name ) && ( name !== 'sanderling' || m.beaches.length ) ) birdFaults.push( `${ at }: no bird flies as ${ name }` );
		for ( const f of m.flights ) for ( const line of flightFailures( f ) ) birdFaults.push( `${ at } ${ f.name }: ${ line }` );
		birdFaults.push( ...hitchFaults( at, m.hitches, 'bird, state' ) );

	}
	// (the ghost crabs' noon and midnight over every world's together: a world's few crabs, a few
	// trips each down their burrows in OUT_SPAN, swing its share by more than the day's difference)
	const ghostWorlds = results.filter( ( r ) => r.crabs?.residents ), ghosts = ghostWorlds.reduce( ( n, r ) => n + r.crabs.residents, 0 );
	const pooled = ( key ) => ghostWorlds.reduce( ( n, r ) => n + r.crabs[ key ] * r.crabs.residents, 0 ) / ghosts;
	const crabFaults = ghosts && pooled( 'midnight' ) <= pooled( 'noon' ) ? [ `the worlds' ${ ghosts } ghost crabs: no more out at midnight (${ ( pooled( 'midnight' ) * 100 ).toFixed( 0 ) } %) than at noon (${ ( pooled( 'noon' ) * 100 ).toFixed( 0 ) } %)` ] : [];
	crabFaults.push( ...results.flatMap( ( r ) => r.crabs ? [ ...crabFailures( r.crabs ).map( ( f ) => `${ r.size } ${ r.seed }: ${ f }` ), ...hitchFaults( `${ r.size } ${ r.seed }`, r.crabs.hitches, 'species, state' ) ] : [] ) );
	const seconds = ( ( performance.now() - start ) / 1000 ).toFixed( 1 );
	if ( o.json ) {

		console.log( JSON.stringify( results.map( ( { size, seed, census, motion } ) => ( { size, seed, census, motion } ) ), null, '\t' ) );

	} else {

		console.log( `${ worlds.length } worlds, ${ threads } threads; each cell groups/wanted (members), ! short\n` );
		table( results );
		console.log( '' );
		for ( const s of short ) console.log( `FAIL ${ s.name } on ${ s.size } ${ s.seed }: ${ s.groups } of the ${ s.wanted } groups it wanted (at least ${ least( s.wanted ) })` );
		if ( short.length ) console.log( `     look at each short kind's \`home\` and \`route\` habitat tests in packages/island/life/SeaKinds.ts against that world's terrain` );
		else console.log( 'ok   every kind got at least half the groups it wanted on every world' );
		if ( o.schools ) {

			console.log( `\nschools over ${ o.span } s from ${ FROM } s, by day and through the dusk into night; each kind's schools: together, the least share of a school in its largest linked group and the least at the end; apart, the samples under ${ CLUSTER * 100 } %` );
			for ( const r of results ) {

				const m = r.motion;
				console.log( `${ r.size } ${ r.seed }: state ${ m.hash }, repeat ${ m.repeat ? 'same' : 'DIFFERS' }, frame rate ${ m.frameRate ? 'same' : 'DIFFERS' }, jump ${ m.jump ? 'same' : 'DIFFERS' }; ${ m.msPerSecond.toFixed( 1 ) } ms a scene second by day` );
				console.log( `  sighted: repeat ${ m.sightRepeat ? 'same' : 'DIFFERS' }, jump ${ m.sightJump ? 'same' : 'DIFFERS' }; ${ ( m.activeShare * 100 ).toFixed( 0 ) } % of the schools' samples simulated, ${ m.sightMsPerSecond.toFixed( 1 ) } ms a scene second` );
				const kinds = new Map();
				for ( const s of m.schools ) {

					const key = `${ s.name } by ${ s.when }`, k = kinds.get( key ) ?? { schools: 0, fish: 0, least: 1, end: 1, apart: 0, samples: 0, closest: Infinity };
					k.schools ++; k.fish += s.fish; k.least = Math.min( k.least, s.least ); k.end = Math.min( k.end, s.end );
					k.apart += s.apart; k.samples += s.samples; k.closest = Math.min( k.closest, s.closest );
					kinds.set( key, k );

				}
				for ( const [ key, k ] of kinds ) console.log( `  ${ key }: ${ k.schools } schools of ${ k.fish }; together ${ ( k.least * 100 ).toFixed( 0 ) } %, at the end ${ ( k.end * 100 ).toFixed( 0 ) } %; apart ${ k.apart }/${ k.samples }; nearest threat ${ k.closest.toFixed( 1 ) } m` );
				const packs = new Map();
				for ( const p of m.packs.filter( ( p ) => p.when === 'day' ) ) packs.set( p.name, ( packs.get( p.name ) ?? 0 ) + 1 );
				for ( const [ name, n ] of packs ) console.log( `  ${ name }: ${ n } groups stepped, their routes checked` );

			}
			console.log( `\nthe drawn motion by day, each kind's events a member a minute: its body's bend shivering (most ${ SHIVER_MOST }), its heading swinging back, frames swimming on the spot (most ${ HELD_MOST }), stutters (none)` );
			const names = [ ...new Set( results.flatMap( ( r ) => r.motion.drawn.kinds.map( ( k ) => k.name ) ) ) ];
			console.log( `${ 'kind'.padEnd( 18 ) }${ results.map( ( r ) => `${ r.size } ${ r.seed }`.padStart( 22 ) ).join( '' ) }` );
			for ( const name of names ) console.log( `${ name.padEnd( 18 ) }${ results.map( ( r ) => { const k = r.motion.drawn.kinds.find( ( k ) => k.name === name ); return ( k ? `${ k.shiver.toFixed( 1 ) }/${ k.swing.toFixed( 1 ) }/${ k.held.toFixed( 1 ) }/${ k.stutter.toFixed( 1 ) }` : '-' ).padStart( 22 ); } ).join( '' ) }` );
			for ( const f of faults ) console.log( `FAIL ${ f }` );
			if ( faults.length ) console.log( '     the schools\' simulation: packages/island/life/Schools.ts; the large swimmers\': Pack.ts; their routes: SwimPath.ts; the kinds\' tunings, targets and waters in SeaKinds.ts' );
			else console.log( 'ok   every stepped run ran the same each way and stayed in its water; every school held together; every route kept its bends and its clearance; no kind\'s motion stuttered, shivered or swam on the spot' );

		}
		if ( o.birds ) {

			console.log( `\nbirds over ${ o.span } s from ${ FROM } s; each flight: its birds, the least clearance over what stands under them and the farthest off the coast` );
			for ( const r of results ) {

				const m = r.flight;
				console.log( `${ r.size } ${ r.seed }: state ${ m.hash }, repeat ${ m.repeat ? 'same' : 'DIFFERS' }, frame rate ${ m.frameRate ? 'same' : 'DIFFERS' }, jump ${ m.jump ? 'same' : 'DIFFERS' }; ${ m.msPerSecond.toFixed( 1 ) } ms a scene second; ${ m.perches } perches, a walker ${ m.flushed ? 'flushes' : 'does NOT flush' } a perched bird; beaches ${ m.beaches.length ? m.beaches.map( ( l ) => l.toFixed( 0 ) ).join( ', ' ) + ' m' : 'none' }, sanderlings' flock: ${ m.flock }, in the water ${ ( m.soaked * 100 ).toFixed( 1 ) } %; ${ m.missing.length ? `not seen: ${ m.missing.join( ', ' ) }` : 'every behaviour seen' }` );
				for ( const f of m.flights ) console.log( `  ${ f.name }: ${ f.birds } birds; clearance at least ${ f.least.toFixed( 2 ) } m, at most ${ f.farthest.toFixed( 0 ) } m off the coast` );

			}
			for ( const f of birdFaults ) console.log( `FAIL ${ f }` );
			if ( birdFaults.length ) console.log( '     the birds\' simulation: packages/island/life/birds/BirdsMotion.ts and its flights (Gulls.ts, Terns.ts, Pelicans.ts, Frigates.ts); their air: BirdAir.ts' );
			else console.log( 'ok   every flight flew on every world, the same each way, clear of the land, the sea and the plants\' crowns, drawn without a stutter; every world had perches, every behaviour, a perched bird that flushed and, with a beach, a sanderlings\' flock that flushed and landed' );

		}
		if ( o.crabs ) {

			console.log( `\ncrabs over ${ o.span } s from ${ FROM } s (noon); each world: its burrows, ghost crabs, hermit crabs and coconut crabs, the shares out at noon and at midnight, the scare tests` );
			for ( const r of results ) {

				const m = r.crabs;
				console.log( `${ r.size } ${ r.seed }: state ${ m.hash }, repeat ${ m.repeat ? 'same' : 'DIFFERS' }, frame rate ${ m.frameRate ? 'same' : 'DIFFERS' }, jump ${ m.jump ? 'same' : 'DIFFERS' }; ${ m.msPerSecond.toFixed( 2 ) } ms a scene second; ${ m.burrows } burrows, ${ m.residents } ghost crabs, ${ m.hermits } hermit crabs (${ m.palms } palms), ${ m.dens } coconut crabs (${ m.trunks } trunks, ${ m.bankDens } dens under a bank); ghost crabs out ${ ( m.noon * 100 ).toFixed( 0 ) } % at noon, ${ ( m.midnight * 100 ).toFixed( 0 ) } % at midnight; coconut crabs out ${ ( m.coconutNight * 100 ).toFixed( 0 ) } % at midnight, ${ ( m.coconutDay * 100 ).toFixed( 0 ) } % the next noon; ${ m.lobsters } lobsters${ m.reef ? '' : ' (no reef)' }, out ${ ( m.lobsterNight * 100 ).toFixed( 0 ) } % at midnight, ${ ( m.lobsterDay * 100 ).toFixed( 0 ) } % the next noon; scared: ghost ${ m.ghostScare }, hermit ${ m.hermitScare }, coconut ${ m.coconutScare }, lobster ${ m.lobsterScare }; lowest ${ Number.isFinite( m.lowest ) ? m.lowest.toFixed( 2 ) : '-' } m over its edge; ${ m.missing.length ? `not seen: ${ m.missing.join( ', ' ) }` : 'every behaviour seen' }` );

			}
			for ( const f of crabFaults ) console.log( `FAIL ${ f }` );
			if ( crabFaults.length ) console.log( '     the crabs\' homes: packages/island/life/crabs/ShoreHomes.ts; what they do: ShoreCrabs.ts; their steps: CrabsMotion.ts' );
			else console.log( 'ok   the crabs lived on every world with a beach or a wooded coast, the same each way, out of the water; they hid or stood guard from a walker, came out more by night and the coconut crabs were home by day' );

		}
		if ( o.ecology ) {

			console.log( `\nthe ecology over ${ o.days } day(s) of ${ o.day } scene seconds from hour 0: each kind's groups, members, density in its water and ranges (the cells it swam); the views (far ${ VIEWS[ 0 ].distance } m, near ${ VIEWS[ 1 ].distance } m, ${ VIEW_HEADINGS } headings): groups and leads seen by their centres, and the reefs seen with a ground group by them` );
			for ( const r of results ) for ( const line of ecologyLines( r ) ) console.log( line );
			const needs = results.flatMap( ( r ) => needFailures( r.eco ).map( ( f ) => `${ r.size } ${ r.seed }: ${ f }` ) );
			for ( const f of needs ) console.log( `FAIL ${ f }` );
			if ( needs.length ) console.log( '     the minds: packages/island/life/SeaMind.ts; their ways and the kinds\' `ways`: SeaKinds.ts, SeaMotion.ts' );
			else console.log( `ok   no group that finds its food starved over ${ STARVING_MOST } s, none about by day went without rest over ${ AWAKE_MOST } s` );
			faults.push( ...needs );

		}
		const s = ( ms ) => `${ ( ms / 1000 ).toFixed( 1 ) } s`;
		console.log( `     done in ${ seconds } s; per world, the build ${ results.map( ( r ) => s( r.build ) ).join( ', ' ) }; the layout ${ results.map( ( r ) => s( r.layout ) ).join( ', ' ) }` );

	}
	const ok = ! short.length && ! faults.length && ! birdFaults.length && ! crabFaults.length;
	if ( ok && ! o.json && ! o.ecology ) cache.record();
	process.exit( ok ? 0 : 1 );

}

if ( isMainThread ) await main();
