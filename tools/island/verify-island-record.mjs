// Checks the record a save keeps of its island: built back bit for bit today, and older records still standing on the island drawn.
//
// Run it after a change to the world's generator (tools/island/verify-world-seed.mjs asks for it),
// to the record (packages/island/world/IslandRecord.ts) or to how a saved island is built
// (WorldLand.ts `recordedLand`); `npm run check -- --slow` runs it.
//
// Usage:
//   node tools/island/verify-island-record.mjs [--worlds 1:small,2:medium] [--force]
//   node tools/island/verify-island-record.mjs --add seed:size
//
// Options:
//   --worlds list    the worlds of the round trip, seed:size, comma-separated (default 1:small,
//                    1:medium,1:large,2:medium,2:large,3:medium)
//   --force          runs even when these inputs passed before
//   --add seed:size  writes the record today's generator makes of that world into
//                    tools/island/records/ (its README says when) and checks nothing
//
// What it asserts:
//   trip     on each world, the record of the land as generated, read back through JSON, builds the
//            same land, grids and placement, bit for bit, as the seed does, and the same walkable
//            ground and start; on the first world, the land job's data the same from the record as
//            from the seed (the identity that names its chunks included), and the seed's taken for the
//            record from the cache; the record's text is at most SIZE characters (a save in
//            localStorage)
//   shape    `readIsland` refuses a record of another shape: a key missing or out of order, a run
//            past a row's end, a number that is not finite, an id twice; and one with no land or
//            its start off its walkable ground
//   unlike   on the first world, a record that today's generator would not make (pines and their
//            resources moved, the start moved, walkable cells cleared): the island built from it
//            stands its plants and resources, a game on it walks its ground, starts at its start and
//            holds its resources, the land job's data stands its placement, and the cache does not
//            take the seed's land data for it. The page's hand-over of a saved record to the world
//            and the game is tools/game/verify-saved-island.mjs's
//   stands   each record in tools/island/records/ and the island of each sample save in
//            tools/game/saves/ still stands on the island built from it today: no walkable cell of it
//            at sea or in the swash, and at most SOFT of them where the rule now refuses them as steep
//            or at a cliff's rim; the start on its walkable ground and on the land; no resource's foot
//            or block at sea or in the swash; and the culms today's placement makes on its land the
//            record's own, since the chunks' ambient probes and the groves' fields derive them by it:
//            where they differ the island would be lit and grassed for culms it does not draw. It
//            prints how many other plants the record's resources leave out and how far its stones
//            settle.
// It plants a fault for each assertion and sees it fail, so a check that cannot fail is seen.
//
// When `stands` fails after a change to the generator: the change moves what an older save's rules
// stand on away from the island drawn. Before the game's first public release, a change that raises
// WORLD_GENERATOR.version may replace the failing records with its own (`--add`); from that release
// on a record is never replaced: make the change keep the older islands (build their part as before
// where the record's `land` version calls for it), or keep it from what the rules read
// (tools/island/records/README.md).
//
// A pass is recorded (tools/island/verify-cache.mjs): a later run with the same arguments, node
// version and source files (the records included) prints `skipped` and exits 0.
//
// Output: stdout, a line per world and per record and a summary line with the assertions' count; a
// failure's message on stderr.
//
// GPU lock and browser: neither; plain node, CPU only.
//
// Cost: about ten seconds a world (the land built twice); a recorded pass only hashes the sources.
//
// Exit codes: 0 every check passed, the run was skipped or a record was added; 1 a check failed;
// 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { assert, assertions } from '../kit/assert-count.mjs';
import { verifyCache } from './verify-cache.mjs';
import { hashBuffers, unlikeRecord } from './world-node.mjs';
import { recordedLand, worldLand } from '../../packages/island/world/WorldLand.ts';
import { buildLand, freshMatches } from '../../packages/island/world/chunkWorker.ts';
import { WALK_SIDE, readIsland, recordWalk, recordedPlacement, writeBits } from '../../packages/island/world/IslandRecord.ts';
import { placeOnLand } from '../../packages/island/world/LandPlacement.ts';
import { walkRefusal } from '../../packages/island/world/WorldShapes.ts';
import { GROUND_CELL } from '../../packages/island/world/Resources.ts';
import { LAND } from '../../packages/island/world/LandLattice.ts';
import { WORLD_GENERATOR } from '../../packages/island/world/WorldSeed.ts';
import { Grid, islandRecordOf, recordInput } from '../../packages/game/sim/grid.ts';
import { newGame } from '../../packages/game/sim/Sim.ts';

const RECORDS = new URL( './records/', import.meta.url );
const usage = 'usage: node tools/island/verify-island-record.mjs [--worlds seed:size,...] [--force] | --add seed:size';
const argument = ( name, fallback ) => {

	const i = process.argv.indexOf( name );
	return i < 0 ? fallback : process.argv[ i + 1 ];

};
const parseWorld = ( w ) => {

	const [ seed, size ] = w.split( ':' );
	return Number.isInteger( Number( seed ) ) && [ 'small', 'medium', 'large' ].includes( size ) ? [ Number( seed ), size ] : null;

};
const args = process.argv.slice( 2 );
if ( args.some( ( a, k ) => a.startsWith( '--' ) ? ! [ '--worlds', '--force', '--add' ].includes( a ) : ! [ '--worlds', '--add' ].includes( args[ k - 1 ] ) ) ) {

	console.error( usage );
	process.exit( 2 );

}

function made( seed, size ) {

	const own = worldLand( seed, size );
	return { own, record: islandRecordOf( own ) };

}

if ( args.includes( '--add' ) ) {

	const world = parseWorld( argument( '--add', '' ) );
	if ( ! world ) {

		console.error( usage );
		process.exit( 2 );

	}
	const [ seed, size ] = world, file = new URL( `${ seed }-${ size }-v${ WORLD_GENERATOR.version }.json`, RECORDS );
	writeFileSync( file, JSON.stringify( { world: { seed: String( seed ), size }, land: WORLD_GENERATOR.version, island: made( seed, size ).record } ) + '\n' );
	console.log( `wrote ${ file.pathname }` );
	process.exit( 0 );

}

const worlds = argument( '--worlds', '1:small,1:medium,1:large,2:medium,2:large,3:medium' ).split( ',' ).map( parseWorld );
if ( worlds.some( ( w ) => w === null ) ) {

	console.error( usage );
	process.exit( 2 );

}
// the sample saves' islands are kept as theirs: each `{ name, url }`, read as `{ land, island }`
const SAVES = new URL( '../game/saves/', import.meta.url );
const json = ( folder ) => readdirSync( folder ).filter( ( f ) => f.endsWith( '.json' ) ).sort().map( ( f ) => ( { name: f, url: new URL( f, folder ) } ) );
const files = [ ...json( RECORDS ), ...json( SAVES ) ];
const keptOf = ( file ) => {

	const text = JSON.parse( readFileSync( file.url, 'utf8' ) );
	return text.format === undefined ? text : { land: text.world?.land, island: text.world?.island };

};
const cache = verifyCache( import.meta.url, files.map( ( f ) => fileURLToPath( f.url ) ) );
cache.check();

const SIZE = 1_000_000, SOFT = 0.005;

// ------------------------------------------------------------------ the assertions
// Each returns what is wrong (an empty list when nothing is), so a planted fault can be seen to fail.

const passes = ( wrong, what ) => assert.deepEqual( wrong, [], `${ what }:\n  ${ wrong.slice( 0, 8 ).join( '\n  ' ) }` );
const fails = ( wrong, what ) => assert.ok( wrong.length > 0, `a planted fault passed: ${ what }` );
const at = ( x, z ) => `( ${ x.toFixed( 2 ) }, ${ z.toFixed( 2 ) } )`;

function trip( own, record, worker = null ) {

	const wrong = [], text = JSON.stringify( record ), back = readIsland( JSON.parse( text ) );
	if ( ! back ) return [ 'readIsland refuses the record it made' ];
	if ( text.length > SIZE ) wrong.push( `the record takes ${ text.length } characters, more than ${ SIZE }` );
	const built = recordedLand( back );
	for ( const part of [ 'land', 'grids', 'placed', 'area', 'tail', 'candidate' ] ) {

		if ( hashBuffers( built[ part ] ) !== hashBuffers( own[ part ] ) ) wrong.push( `the ${ part } built from the record is not the seed's` );

	}
	const grid = new Grid( { land: built.land, grids: built.grids, resources: built.placed.resources } ), walk = recordWalk( back );
	if ( hashBuffers( grid.top ) !== hashBuffers( walk ) ) wrong.push( 'the walkable ground found on the built land is not the record\'s' );
	if ( grid.start.x !== back.start.x || grid.start.z !== back.start.z ) wrong.push( `the start found on the built land ${ at( grid.start.x, grid.start.z ) } is not the record's ${ at( back.start.x, back.start.z ) }` );
	if ( worker ) {

		const [ seed, size ] = worker, fresh = buildLand( seed, size ), saved = buildLand( seed, size, {}, back );
		if ( hashBuffers( saved ) !== hashBuffers( fresh ) ) wrong.push( 'the land job\'s data built from the record is not the seed\'s' );
		if ( ! freshMatches( fresh, back ) ) wrong.push( 'the seed\'s land data in the cache is not taken for the record' );

	}
	return wrong;

}

// How far a culm's numbers may differ from the record's (relative, or absolute below 1): some
// thousands of a double's last bits, far below anything drawn (a culm a millimetre taller is a
// ten-thousandth off). `culmOff` is the largest seen by the last `stands`, printed.
let culmOff = 0;
const CULM_FIELDS = [ 'grove', 'height', 'radius', 'age', 'outX', 'outZ', 'lean', 'bow' ], CULM_TOLERANCE = 1e-12;

const HARD = [ 'sea', 'swash' ];
const centre = ( k ) => ( { x: - LAND.half + ( k % WALK_SIDE + 0.5 ) * GROUND_CELL, z: - LAND.half + ( Math.floor( k / WALK_SIDE ) + 0.5 ) * GROUND_CELL } );

// `built` is recordedLand( record ) and `today` the culms today's placement makes on its land
function stands( record, built, today ) {

	const wrong = [], fp = built.footprint, walk = recordWalk( record );
	let cells = 0, soft = 0;
	for ( let k = 0; k < walk.length; k ++ ) {

		if ( ! walk[ k ] ) continue;
		cells ++;
		const { x, z } = centre( k ), why = walkRefusal( fp, x, z );
		if ( HARD.includes( why ) ) wrong.push( `the walkable cell at ${ at( x, z ) } lies ${ why === 'sea' ? 'at sea' : 'in the swash' }` );
		else if ( why ) soft ++;

	}
	if ( soft > SOFT * cells ) wrong.push( `${ soft } of the ${ cells } walkable cells (over ${ SOFT * 100 } %) are now refused as steep or at a cliff's rim` );
	const s = record.start, sk = Math.floor( ( s.z + LAND.half ) / GROUND_CELL ) * WALK_SIDE + Math.floor( ( s.x + LAND.half ) / GROUND_CELL );
	if ( fp.dist( s.x, s.z ) >= 0 || ! walk[ sk ] ) wrong.push( `the start at ${ at( s.x, s.z ) } is not on the record's walkable ground on the land` );
	for ( const r of record.resources ) {

		for ( const b of [ { x: r.x, z: r.z }, ...( r.blocks ?? [] ) ] ) {

			const why = walkRefusal( fp, b.x, b.z );
			if ( HARD.includes( why ) ) wrong.push( `${ r.id } stands ${ why === 'sea' ? 'at sea' : 'in the swash' } at ${ at( b.x, b.z ) }` );

		}

	}
	// in the record's order: feet and seeds exactly (integer hashing and plain arithmetic), the
	// rest to CULM_TOLERANCE, being drawn through Math.exp, cos, sin, atan2 and `**`, whose last
	// bit V8's builds do not promise alike on every platform. The feet's heights are left out: the
	// page sets them on its own ground
	const culm = ( c ) => `${ c.x },${ c.z },${ c.seed }`;
	const kept = new Set( record.culms.map( culm ) ), now = new Set( today.map( culm ) );
	const lost = record.culms.filter( ( c ) => ! now.has( culm( c ) ) ), extra = today.filter( ( c ) => ! kept.has( culm( c ) ) );
	if ( lost.length + extra.length > 0 ) wrong.push( `the chunks derive other culms on this land: ${ lost.length } of the record's not, ${ extra.length } others (the first at ${ at( ( lost[ 0 ] ?? extra[ 0 ] ).x, ( lost[ 0 ] ?? extra[ 0 ] ).z ) })` );
	else {

		const by = new Map( today.map( ( c ) => [ culm( c ), c ] ) );
		let worst = { off: 0, field: '', at: null };
		for ( const c of record.culms ) {

			const t = by.get( culm( c ) );
			for ( const field of CULM_FIELDS ) {

				const off = Math.abs( c[ field ] - t[ field ] ) / Math.max( 1, Math.abs( c[ field ] ) );
				if ( ! ( off <= worst.off ) ) worst = { off, field, at: c };

			}

		}
		culmOff = worst.off;
		if ( ! ( worst.off <= CULM_TOLERANCE ) ) wrong.push( `the chunks derive the record's culms otherwise: ${ worst.field } off by ${ worst.off.toExponential( 2 ) } (relative), at ${ at( worst.at.x, worst.at.z ) }` );

	}
	return wrong;

}

const culmsToday = ( built ) => placeOnLand( built.land, built.grids, {}, built.footprint ).culms;

// ------------------------------------------------------------------ the record's shape

{

	const { record } = made( 1, 'small' );
	assert.ok( readIsland( JSON.parse( JSON.stringify( record ) ) ) !== null, 'readIsland reads the record it made' );
	const broken = ( change, what ) => {

		const r = JSON.parse( JSON.stringify( record ) );
		change( r );
		assert.equal( readIsland( r ), null, `readIsland read a record with ${ what }` );

	};
	broken( ( r ) => delete r.walk, 'its walkable ground missing' );
	broken( ( r ) => { const { land, ...rest } = r; Object.assign( r, {} ); for ( const k of Object.keys( r ) ) delete r[ k ]; Object.assign( r, rest, { land } ); }, 'a key out of order' );
	broken( ( r ) => { r.land += ';0,zzzz'; }, 'a run past its row\'s end' );
	broken( ( r ) => { r.walk = 'x'; }, 'a run that is not base 36' );
	broken( ( r ) => { r.pines[ 0 ].x = null; }, 'a number that is not one' );
	broken( ( r ) => { r.resources[ 1 ].id = r.resources[ 0 ].id; }, 'an id twice' );
	broken( ( r ) => { r.land = ''; }, 'no land' );
	broken( ( r ) => { r.start = { x: - 250, z: 0 }; }, 'its start off its walkable ground' );
	console.log( 'ok   shape: readIsland reads its own records and refuses a key missing or out of order, a run past its row, a number that is not one, an id twice, no land, a start off the walkable ground' );

}

// ------------------------------------------------------------------ the round trip

for ( const [ seed, size ] of worlds ) {

	const t0 = performance.now(), { own, record } = made( seed, size );
	if ( seed === worlds[ 0 ][ 0 ] && size === worlds[ 0 ][ 1 ] ) {

		// the terrain's draw a hair off, and a resource of the roster moved
		const draw = structuredClone( record );
		draw.draw.ox += 1e-9;
		fails( trip( own, draw ), 'a record whose draw differs in its last digits' );
		const pine = structuredClone( record );
		pine.resources[ 0 ].x += 0.5;
		fails( trip( own, pine ), 'a record whose roster differs' );
		fails( trip( own, pine, [ seed, size ] ).filter( ( w ) => w.includes( 'land job' ) || w.includes( 'cache' ) ), 'the land job\'s data of a record whose roster differs' );

	}
	// the land job's data on the first world alone: two more builds
	passes( trip( own, record, seed === worlds[ 0 ][ 0 ] && size === worlds[ 0 ][ 1 ] ? [ seed, size ] : null ), `${ seed } ${ size }: trip` );
	console.log( `ok   ${ seed } ${ size }: the record (${ JSON.stringify( record ).length } characters) builds the seed's island bit for bit, its walkable ground and start in ${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

}

// ------------------------------------------------------------------ a record unlike today's

// What reads a record builds and plays the record, not what today's generator makes of its land:
// `built` is the island built from it, `sim` a game on it as the page starts one, `job` the land
// job's data for it and `fresh` the seed's land data, which the cache must not take for it.
function follows( record, { built, sim, job, fresh } ) {

	const wrong = [], own = ( placed ) => JSON.stringify( recordedPlacement( placed ) );
	const { culms, pines, palms, shrubs, outcrops, resources } = record, kept = JSON.stringify( { culms, pines, palms, shrubs, outcrops, resources } );
	if ( built && own( built.placed ) !== kept ) wrong.push( 'the island built from the record stands other plants or resources than the record\'s' );
	if ( sim ) {

		if ( hashBuffers( sim.grid.top ) !== hashBuffers( recordWalk( record ) ) ) wrong.push( 'the game walks other ground than the record\'s' );
		if ( sim.grid.start.x !== record.start.x || sim.grid.start.z !== record.start.z ) wrong.push( `the game starts at ${ at( sim.grid.start.x, sim.grid.start.z ) }, not the record's ${ at( record.start.x, record.start.z ) }` );
		if ( JSON.stringify( sim.resources.list ) !== JSON.stringify( resources ) ) wrong.push( 'the game\'s resources are not the record\'s' );

	}
	if ( job && own( job.placed ) !== kept ) wrong.push( 'the land job\'s data stands other plants or resources than the record\'s' );
	if ( fresh && freshMatches( fresh, record ) ) wrong.push( 'the cache would take the seed\'s land data for the record' );
	return wrong;

}

{

	const t0 = performance.now(), [ seed, size ] = worlds[ 0 ], { own, record } = made( seed, size );
	const { record: other, moved, start, cleared } = unlikeRecord( record );
	assert.ok( moved.every( ( id ) => id !== null ) && cleared > 0 && ( start.x !== record.start.x || start.z !== record.start.z ), 'the unlike record moves pines and their resources, the start and clears walkable cells' );
	const back = readIsland( JSON.parse( JSON.stringify( other ) ) );
	assert.ok( back !== null, 'readIsland reads the unlike record' );
	const built = recordedLand( back ), game = ( input ) => newGame( input, { seed: 1 } );
	const parts = { built, sim: game( recordInput( back, built.land, built.grids ) ), job: buildLand( seed, size, {}, back ), fresh: buildLand( seed, size ) };
	passes( follows( back, parts ), `${ seed } ${ size }: a record unlike today's` );
	// each part as it would be were it today's generator's instead
	fails( follows( back, { built: recordedLand( record ) } ), 'the island built from today\'s record' );
	fails( follows( back, { sim: game( { land: own.land, grids: own.grids, resources: own.placed.resources } ) } ), 'a game on the land as the generator makes it' );
	fails( follows( back, { sim: game( { ...recordInput( back, built.land, built.grids ), start: undefined } ) } ), 'a game starting where the generator would' );
	fails( follows( back, { sim: game( { ...recordInput( back, built.land, built.grids ), top: undefined } ) } ), 'a game walking the ground the generator finds' );
	fails( follows( back, { job: parts.fresh } ), 'the land job dropping the record' );
	fails( follows( record, { fresh: parts.fresh } ), 'the cache taking the seed\'s land for a record that is the seed\'s' );
	console.log( `ok   ${ seed } ${ size }: a record unlike today's (${ moved.length } pines moved, the start moved, ${ cleared } walkable cells cleared) is what the island is built of, the game walks, starts on and gathers, and the land job builds; the cache does not take the seed's land for it (${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s)` );

}

// ------------------------------------------------------------------ the records kept

assert.ok( files.length > 0, 'tools/island/records/ holds no record' );
let planted = false;
for ( const { name: file, url } of files ) {

	const t0 = performance.now(), kept = keptOf( { url } );
	// a sample save from before the island was saved holds none: tools/game/verify-save.mjs plays
	// it on the island its name makes
	if ( kept.island === undefined && url.href.startsWith( SAVES.href ) ) continue;
	const record = readIsland( kept.island );
	assert.ok( record !== null, `${ file }: readIsland refuses it (a kept record is never changed: the record's reading must keep reading it)` );
	const built = recordedLand( record ), today = culmsToday( built );
	if ( ! planted ) {

		planted = true;
		const copy = () => structuredClone( record );
		// near the land lattice's edge, on its middle row, a cell is at sea
		const sea = copy(), walk = recordWalk( sea ), k = Math.floor( LAND.half / GROUND_CELL ) * WALK_SIDE + 4;
		walk[ k ] = 1;
		sea.walk = writeBits( WALK_SIDE, ( i, j ) => walk[ j * WALK_SIDE + i ] === 1 );
		fails( stands( sea, built, today ), 'a walkable cell at sea' );
		const start = copy();
		start.start = { x: - 250, z: 0 };
		fails( stands( start, built, today ), 'the start at sea' );
		const moved = copy();
		moved.resources[ 0 ] = { ...moved.resources[ 0 ], x: - 250, z: 0, blocks: [] };
		fails( stands( moved, built, today ), 'a resource at sea' );
		const culm = copy();
		culm.culms[ 0 ] = { ...culm.culms[ 0 ], x: culm.culms[ 0 ].x + 0.01 };
		fails( stands( culm, built, today ), 'a culm the chunks do not derive' );
		const taller = copy();
		taller.culms[ 0 ] = { ...taller.culms[ 0 ], height: taller.culms[ 0 ].height * ( 1 + 1e-6 ) };
		fails( stands( taller, built, today ), 'a culm the chunks derive a micrometre shorter' );

	}
	passes( stands( record, built, today ), `${ file }: stands` );
	const plants = ( p ) => p.trees.length + p.ferns.length + p.bananas.length + Object.entries( p.understory ).reduce( ( n, [ k, l ] ) => n + ( k === 'shrub' ? 0 : l.length ), 0 );
	const fresh = recordedLand( { ...record, culms: [], pines: [], palms: [], shrubs: [], outcrops: [], resources: [] } );
	const settle = Math.max( 0, ...record.outcrops.flatMap( ( o, n ) => o.stones.map( ( s, m ) => Math.abs( built.placed.outcrops[ n ].stones[ m ].rock.floor - s.rock.floor ) ) ) );
	console.log( `ok   ${ file } (generator ${ kept.land }): stands on today's island; its resources leave out ${ plants( fresh.placed.plants ) - plants( built.placed.plants ) } other plants, its culms within ${ culmOff.toExponential( 1 ) } of the chunks', its stones settle at most ${ settle.toFixed( 3 ) } m, in ${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

}

console.log( `ok   the records build their islands bit for bit, refuse another shape, and the ${ files.length } kept records stand on today's islands (${ worlds.length } worlds, ${ assertions() } assertions)` );
cache.record();
