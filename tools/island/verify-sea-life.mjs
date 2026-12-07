// Checks that every kind of the sea's swimmers gets its groups on worlds of every size.
//
// It answers "does every kind of swimming animal get the groups its habitat asks for, on every
// size of world": a kind whose habitat test is too narrow for the terrain finds no route and
// silently gets no group, which nothing on screen points to until someone looks for the animal.
// Run it after a change to the sea's life (packages/island/life/SeaLifeMotion.ts, SeaHabitat.ts) or to
// the sea floor's generator (packages/island/world/Terrain.ts, Reef.ts); `npm run check -- --full`
// runs it.
//
// With `--schools` it also answers "does every stepped run (each fish school, packages/island/life/
// Schools.ts; each group of large swimmers, Pack.ts) run the same each way and stay in its water;
// does every school hold together; does every course keep its bends and its clearance".
//
// With `--birds` it also answers "does every flight of the seabirds fly on every world, the same
// however the frames fall, clear of the land, the sea and the bamboo, and do their birds perch,
// plunge, float and flee as they should" (below).
//
// Usage:
//   node tools/island/verify-sea-life.mjs [--sizes small,medium,large] [--seeds 1,2,3] [--schools] [--birds] [--span s] [--threads n] [--json] [--force]
//
// Options:
//   --sizes a,b     the world sizes built (small,medium,large)
//   --seeds a,b     the seeds built at every size (1,2,3)
//   --schools       also runs the schools' simulation on each world (below)
//   --birds         also runs the birds' simulation on each world (below)
//   --span s        the scene seconds each run of the schools or the birds lasts (60)
//   --threads n     the worker threads (the cores less a quarter of them, at most 4 left: 14 of 18, 3 of 4)
//   --json          prints the census as JSON (one entry per world) instead of the table; always runs
//   --force         runs even when these inputs passed before
//
// The stepped runs (`--schools`): the sea's life laid out on each world's habitat without anything
// drawn (SeaLifeMotion.ts `SeaLifeMotion`), its schools and its large swimmers run from scene time FROM
// for `--span` seconds, their states compared together:
//   - twice at 60 frames a second, which must end bit for bit the same (no wall clock, no order
//     taken from anything unordered)
//   - once at uneven frames (ODD_FRAMES), which must end the same as at 60 (the steps lie on the
//     scene clock's grid, whatever the frames)
//   - a scene jump to the end's time from a page that ran elsewhere, against a fresh load at that
//     time: the same (ARCHITECTURE.md rule 4)
// and two runs sampled every second, the first one by day and one through the dusk (the night's
// share rising over the span's first half, then night): a fish under its kind's floor gap's half or
// over its ceiling, over land (the coast's distance), or farther from its school's target than
// LEASH times the target's reach (its radius, drawn out by the kind's stretch) plus LEASH_ADD
// metres fails; a school fails when its largest group of fish linked by gaps under LINK times their
// attraction zone holds less than CLUSTER of them in more than APART of the samples, or less than
// END at the end. In the same samples a large swimmer under its kind's floor gap's half or over its
// ceiling, over land, or with its centre out of its kind's water (but for a kind that shelters in
// its reef by night, once the night has begun) fails. Each course (a large swimmers' group's
// route, a school's target's, SeaLifeMotion.ts `courseRoute`) fails where it bends tighter than the least
// radius it was made to (less ROUTE_TOLERANCE, the samples read as chords) or where its water ends
// nearer one of its samples than its clearance less
// ROOM_CELL (looked for in ROUTE_RAYS directions: a check apart from the lattice the route was made
// on; the water's end counts where it is out of the water a cell farther out too, since the lattice
// does not see a speck of the floor narrower than its cell). The table gives each world's state hash, the three comparisons and the simulation's cost a
// scene second (the sampling left in), for each kind of school by day and by dusk its schools'
// least and last share together and the nearest a threat's centre came to a target, and each kind
// of large swimmers' groups.
//
// The birds' runs (`--birds`): the seabirds on each world without anything drawn (packages/island/
// life/birds/Birds.ts `BirdsMotion`, over the bamboo's culms, in a steady breeze, BIRD_WIND), run
// as the schools are, for `--span` seconds but at least BIRD_SPAN: twice at 60 frames a second, once
// at uneven frames and a scene jump against a fresh load, each the same bit for bit. Every flight of
// the roster (BIRD_FLIGHTS) has birds on every world, the pelicans' line its loop, and the land
// gives perches (BirdPerches.ts). In the first run, sampled every second, a bird in flight under
// CLEAR metres over what stands under it (the ground, the sea or the bamboo's crowns: BirdAir.ts
// `top`) or farther than STRAY metres off the coast fails, and a tern or a line's pelican over land
// (a forager circles over the water but may cut across a point of land moving on to its next
// circle); a standing bird fails off its ground by more than FOOT or under a crown, a floating one
// off the water or over land. The sanderlings find their beaches by the terrain's beach share
// (Terrain.ts `beachShare`, as the page does); a feeding one fails off its sand by more than FOOT,
// the flock fails feeding in the water (its sand under the still sea) in more than SOAKED of its
// samples, and one in flight fails under LOW metres over the ground or the sea; a world whose coast
// has no beach long enough for a flock has none. Every step of that run, every behaviour of
// BIRD_DOINGS must show at least once (a sanderling's only with a beach). Then a walker stands
// SCARE metres from a perched bird, which must be off its perch within a second, and SCARE_FLOCK
// metres from a feeding sanderling, whose flock must be up within a second and down, feeding, within
// FLOCK_BACK seconds. The table gives each world's state hash, the comparisons, the cost a scene
// second, its perches, the scares' outcomes, the sanderlings' share in the water, the behaviours not
// seen and each flight's birds, least clearance and farthest distance off the coast.
//
// Each world (a size and a seed) is built as the page builds it, on one pool of worker threads for
// every world: its land, then each of its chunks on whichever worker is free, then the chunks merged
// (packages/island/world/WorldChunks.ts; the contact shade off, which changes only the shading the
// habitat does not read). Its habitat (SeaHabitat.ts) is then laid out by the sea's life without
// drawing anything (SeaLifeMotion.ts `seaLifeCensus`) on one worker. SeaLifeMotion.ts and SeaHabitat.ts import
// modules plain node cannot strip, so they load through Vite's SSR loader, in a worker the first
// time it lays out a world (the birds' modules too, with `--birds`).
//
// The table has a row per kind and a column per world, each cell `groups/wanted (members)`: the
// groups the kind asks for on that world, the groups its routes gave it and their members. A kind
// is short on a world when it asked for at least one group and got fewer than half of them
// (rounded down, at least 1); a kind that asks for none (no seagrass meadow, no reef) passes.
// Each short kind is named with its world; the fault lies in its `home` and `route` habitat tests
// in SeaLifeMotion.ts, read against the world's terrain (tools/island/top-view.mjs, tools/island/sea-map.mjs).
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
// Cost: each world's build, its chunks spread over the pool, then its layout and (`--schools`) its
// stepped runs on one worker; a recorded pass only hashes the sources. Building each world's chunks
// on the pool, where one thread built them before, took one world's run with `--schools` to about
// a quarter of its time, and the nine worlds' to about two thirds (measured on a busy machine).
//
// Exit codes: 0 every kind got its groups on every world (and with `--schools`, every stepped run
// and route passed); 1 a kind is short, or a run or a route failed; 2 bad usage.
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
import { verifyCache } from './verify-cache.mjs';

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
// out and censused, its schools run. SeaLifeMotion.ts and SeaHabitat.ts load on a worker's first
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
		const { seaLifeCensus, SeaLifeMotion } = await server.ssrLoadModule( '/packages/island/life/SeaLifeMotion.ts' );
		const { BirdsMotion } = await server.ssrLoadModule( '/packages/island/life/birds/Birds.ts' );
		const { CANOPY: canopy } = await server.ssrLoadModule( '/packages/island/life/birds/BirdPerches.ts' );
		const { plantSites } = await server.ssrLoadModule( '/packages/island/world/Bamboo.ts' );
		await server.close();
		CANOPY = canopy;
		return { SeaHabitat, seaLifeCensus, SeaLifeMotion, BirdsMotion, plantSites };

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
			const habitat = new life.SeaHabitat( world );
			const census = life.seaLifeCensus( habitat );
			const t3 = performance.now();
			const motion = job.schools ? schoolRuns( habitat, life.SeaLifeMotion, job.span ) : null;
			const culms = job.birds ? life.plantSites( world ).culms : null;
			const flight = job.birds ? birdRuns( () => {

				const b = new life.BirdsMotion( surfaceHeights( world ), habitat, ( x, z ) => beachShare( world.grids.terrain, x, z ) );
				b.standOver( culms );
				b.air.wind.x = BIRD_WIND.x; b.air.wind.z = BIRD_WIND.z;
				return b;

			}, job.span ) : null;
			parentPort.postMessage( { census, motion, flight, merge: t2 - t1, layout: t3 - t2 } );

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
// a fish strays when it lies farther from its target than LEASH times the target's radius plus
// LEASH_ADD metres; a school holds together while CLUSTER of its fish are linked by gaps under
// LINK times their attraction zone's radius, and fails when it is apart in more than APART of the
// samples or at the end
const LEASH = 4, LEASH_ADD = 8, LINK = 1.5, CLUSTER = 0.8, APART = 0.2, END = 0.9;

// a large swimmer's route bends no tighter than its kind's least radius, less ROUTE_TOLERANCE of it
// (the route's samples read as chords); the water reached across from each of its samples, in
// ROUTE_RAYS directions, out to its clearance less ROOM_CELL (the lattice the route was made on), and
// a cell beyond
const ROUTE_TOLERANCE = 0.02, ROUTE_RAYS = 16, ROOM_CELL = 0.5;

// Every stepped run's last step as bytes (the schools', then the large swimmers'), for a bitwise
// comparison.
const stateBytes = ( m ) => Buffer.concat( [ ...m.schoolStates(), ...m.packStates() ].map( ( s ) => Buffer.from( s.state.buffer, s.state.byteOffset, s.state.byteLength ) ) );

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
function schoolRuns( H, Motion, span ) {

	const to = FROM + span;
	const run = ( frames, sample, night = () => 0 ) => {

		const m = new Motion( H );
		let t = FROM, k = 0, next = FROM;
		m.advance( t, night( t ) );
		while ( t < to ) {

			t = Math.min( to, t + frames( k ++ ) );
			m.advance( t, night( t ) );
			if ( sample && t >= next ) { sample( m, night( t ) ); next += 1; }

		}
		return m;

	};
	const records = ( when ) => new Motion( H ).schoolStates().map( ( s ) => ( { name: s.name, when, fish: s.scales.length, inFloor: 0, above: 0, onLand: 0, strayed: 0, apart: 0, samples: 0, least: 1, end: 1, closest: Infinity } ) );
	const packRecords = ( when ) => new Motion( H ).packStates().map( ( p ) => ( { name: p.name, when, members: p.scales.length, inFloor: 0, above: 0, onLand: 0, outside: 0, samples: 0 } ) );
	// each large swimmer over its floor's gap's half and under its ceiling, off land, in its water
	// (but for one sheltering in its reef by night)
	const packSampler = ( into ) => ( m, night ) => m.packStates().forEach( ( p, k ) => {

		const r = into[ k ], st = p.state, w = p.stride;
		r.samples ++;
		for ( let i = 0; i < p.scales.length; i ++ ) {

			const x = st[ i * w ], y = st[ i * w + 1 ], z = st[ i * w + 2 ];
			if ( y < H.floor( x, z ) + 0.5 * p.clear - 1e-6 ) r.inFloor ++;
			if ( y > p.ceiling + 1e-6 ) r.above ++;
			if ( H.coast( x, z ) <= 0 ) r.onLand ++;
			if ( ! p.water( x, z ) && ! ( p.shelters && night > 0 ) ) r.outside ++;

		}

	} );
	const sampler = ( into, packs ) => ( m, night ) => { packSampler( packs )( m, night ); m.schoolStates().forEach( ( s, k ) => {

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
	const day = records( 'day' ), dusk = records( 'dusk' ), packDay = packRecords( 'day' ), packDusk = packRecords( 'dusk' );
	const t0 = performance.now();
	const a = run( () => 1 / 60, sampler( day, packDay ) );
	const ms = performance.now() - t0;
	// the dusk: the night's share rising over the first half of the span, the second half night
	run( () => 1 / 60, sampler( dusk, packDusk ), ( t ) => Math.min( 1, Math.max( 0, ( t - FROM ) / ( 0.5 * span ) ) ) );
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
	const bytes = stateBytes( a );
	return {
		schools: [ ...day, ...dusk ],
		packs: [ ...packDay, ...packDusk ],
		routes: [ ...a.packStates(), ...a.schoolStates().filter( ( s ) => s.course ).map( ( s ) => ( { name: s.name, ...s.course } ) ) ].map( ( p ) => ( { name: p.name, faults: routeFailures( p ) } ) ),
		repeat: bytes.equals( stateBytes( again ) ),
		frameRate: bytes.equals( stateBytes( odd ) ),
		jump: stateBytes( jumped ).equals( stateBytes( fresh ) ),
		hash: createHash( 'sha1' ).update( bytes ).digest( 'hex' ).slice( 0, 12 ),
		// the first run's cost per scene second (its steps and its sampling's share left in)
		msPerSecond: ms / span,
	};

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
// the places every world's roster has (Birds.ts `ROSTER`; the sanderlings' flocks, Sanderlings.ts)
const BIRD_FLIGHTS = [ 'gull', 'perch', 'sand', 'tern', 'line', 'forage', 'rest', 'frigate', 'sanderling' ];
// what every world's birds do in a run (species: state), Birds.ts and its flights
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
// how far a perch keeps from every culm (BirdPerches.ts `CANOPY`, loaded in each worker)
let CANOPY = 0;

// Every bird's samples as bytes, for a bitwise comparison.
const birdBytes = ( b ) => Buffer.concat( b.state.flatMap( ( a ) => a.samples.map( ( s ) => Buffer.from( s.buffer, s.byteOffset, s.byteLength ) ) ) );

// The birds' runs over `span` seconds from FROM (`make` makes them on the world): twice at 60
// frames a second, once at uneven frames and a scene jump against a fresh load, the first sampled
// every second, each bird's clearance and distance off the coast recorded by its flight.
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
			if ( sample && t >= next ) { sample( b ); next += 1; }

		}
		return b;

	};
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
		repeat: bytes.equals( birdBytes( again ) ),
		frameRate: bytes.equals( birdBytes( odd ) ),
		jump: birdBytes( jumped ).equals( birdBytes( fresh ) ),
		hash: createHash( 'sha1' ).update( bytes ).digest( 'hex' ).slice( 0, 12 ),
		msPerSecond: ms / span,
	};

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

	const o = { sizes: SIZES, seeds: [ 1, 2, 3 ], threads: null, json: false, force: false, schools: false, birds: false, span: 60 };
	for ( let i = 0; i < argv.length; i ++ ) {

		const a = argv[ i ], v = () => { if ( i + 1 >= argv.length ) usage( `${ a } needs a value` ); return argv[ ++ i ]; };
		if ( a === '--schools' ) o.schools = true;
		else if ( a === '--birds' ) o.birds = true;
		else if ( a === '--span' ) o.span = Number( v() );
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
					queue.unshift( { make: () => ( { kind: 'life', land, chunks, schools: w.schools, birds: w.birds, span: w.span } ), answer: ( r ) => {

						out[ index ] = { size: w.size, seed: w.seed, census: r.census, motion: r.motion, flight: r.flight, build: build + r.merge, layout: r.layout };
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
	const cache = verifyCache( import.meta.url );
	if ( ! o.json ) cache.check();
	const worlds = o.sizes.flatMap( ( size ) => o.seeds.map( ( seed ) => ( { size, seed, schools: o.schools, birds: o.birds, span: o.span } ) ) );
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
		m.schools.forEach( ( s, k ) => { for ( const f of schoolFailures( s ) ) faults.push( `${ at } ${ s.name } #${ k % ( m.schools.length / 2 ) } by ${ s.when }: ${ f }` ); } );
		m.packs.forEach( ( p, k ) => { for ( const f of packFailures( p ) ) faults.push( `${ at } ${ p.name } #${ k % ( m.packs.length / 2 ) } by ${ p.when }: ${ f }` ); } );
		m.routes.forEach( ( p, k ) => { for ( const f of p.faults ) faults.push( `${ at } ${ p.name } #${ k } route: ${ f }` ); } );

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

	}
	const seconds = ( ( performance.now() - start ) / 1000 ).toFixed( 1 );
	if ( o.json ) {

		console.log( JSON.stringify( results.map( ( { size, seed, census, motion } ) => ( { size, seed, census, motion } ) ), null, '\t' ) );

	} else {

		console.log( `${ worlds.length } worlds, ${ threads } threads; each cell groups/wanted (members), ! short\n` );
		table( results );
		console.log( '' );
		for ( const s of short ) console.log( `FAIL ${ s.name } on ${ s.size } ${ s.seed }: ${ s.groups } of the ${ s.wanted } groups it wanted (at least ${ least( s.wanted ) })` );
		if ( short.length ) console.log( `     look at each short kind's \`home\` and \`route\` habitat tests in packages/island/life/SeaLifeMotion.ts against that world's terrain` );
		else console.log( 'ok   every kind got at least half the groups it wanted on every world' );
		if ( o.schools ) {

			console.log( `\nschools over ${ o.span } s from ${ FROM } s, by day and through the dusk into night; each kind's schools: together, the least share of a school in its largest linked group and the least at the end; apart, the samples under ${ CLUSTER * 100 } %` );
			for ( const r of results ) {

				const m = r.motion;
				console.log( `${ r.size } ${ r.seed }: state ${ m.hash }, repeat ${ m.repeat ? 'same' : 'DIFFERS' }, frame rate ${ m.frameRate ? 'same' : 'DIFFERS' }, jump ${ m.jump ? 'same' : 'DIFFERS' }; ${ m.msPerSecond.toFixed( 1 ) } ms a scene second by day` );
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
			for ( const f of faults ) console.log( `FAIL ${ f }` );
			if ( faults.length ) console.log( '     the schools\' simulation: packages/island/life/Schools.ts; the large swimmers\': Pack.ts; their routes: SwimPath.ts; the kinds\' tunings, targets and waters in SeaLifeMotion.ts' );
			else console.log( 'ok   every stepped run ran the same each way and stayed in its water; every school held together; every route kept its bends and its clearance' );

		}
		if ( o.birds ) {

			console.log( `\nbirds over ${ o.span } s from ${ FROM } s; each flight: its birds, the least clearance over what stands under them and the farthest off the coast` );
			for ( const r of results ) {

				const m = r.flight;
				console.log( `${ r.size } ${ r.seed }: state ${ m.hash }, repeat ${ m.repeat ? 'same' : 'DIFFERS' }, frame rate ${ m.frameRate ? 'same' : 'DIFFERS' }, jump ${ m.jump ? 'same' : 'DIFFERS' }; ${ m.msPerSecond.toFixed( 1 ) } ms a scene second; ${ m.perches } perches, a walker ${ m.flushed ? 'flushes' : 'does NOT flush' } a perched bird; beaches ${ m.beaches.length ? m.beaches.map( ( l ) => l.toFixed( 0 ) ).join( ', ' ) + ' m' : 'none' }, sanderlings' flock: ${ m.flock }, in the water ${ ( m.soaked * 100 ).toFixed( 1 ) } %; ${ m.missing.length ? `not seen: ${ m.missing.join( ', ' ) }` : 'every behaviour seen' }` );
				for ( const f of m.flights ) console.log( `  ${ f.name }: ${ f.birds } birds; clearance at least ${ f.least.toFixed( 2 ) } m, at most ${ f.farthest.toFixed( 0 ) } m off the coast` );

			}
			for ( const f of birdFaults ) console.log( `FAIL ${ f }` );
			if ( birdFaults.length ) console.log( '     the birds\' simulation: packages/island/life/birds/Birds.ts and its flights (Gulls.ts, Terns.ts, Pelicans.ts, Frigates.ts); their air: BirdAir.ts' );
			else console.log( 'ok   every flight flew on every world, the same each way, clear of the land, the sea and the bamboo; every world had perches, every behaviour, a perched bird that flushed and, with a beach, a sanderlings\' flock that flushed and landed' );

		}
		const s = ( ms ) => `${ ( ms / 1000 ).toFixed( 1 ) } s`;
		console.log( `     done in ${ seconds } s; per world, the build ${ results.map( ( r ) => s( r.build ) ).join( ', ' ) }; the layout ${ results.map( ( r ) => s( r.layout ) ).join( ', ' ) }` );

	}
	const ok = ! short.length && ! faults.length && ! birdFaults.length;
	if ( ok && ! o.json ) cache.record();
	process.exit( ok ? 0 : 1 );

}

if ( isMainThread ) await main();
