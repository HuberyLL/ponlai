// Checks the ground people walk on: the grass and the dry sand walkable, the rule's limits held, the walkable ground one piece, every resource, the game's start and its first islanders on it.
//
// It answers "can the islanders walk the island as it is drawn" on the game's ground grid
// (packages/game/sim/grid.ts, from WorldShapes.ts `walkableAt`): the land's surface against the
// rule, the rule's ground as a whole, and what the game sends people to. Run it after a change to
// the rule, the terrain (Terrain.ts), the placement or the game's start; `npm run check -- --slow` runs it.
//
// Usage:
//   node tools/island/verify-walkable.mjs [--worlds 1:small,2:medium] [--force]
//
// Options:
//   --worlds list   the worlds, seed:size, comma-separated (default 1:small,1:medium,1:large,
//                   2:medium,2:large: a round island of each size with its beach, and two ring
//                   islands with their lagoons and sand all round)
//   --force         runs even when these inputs passed before
//
// On each world it builds the land (WorldLand.ts `worldLand`) and the game's grid on it, and
// asserts:
//   surface  the grass and the dry sand (above the swash) are walkable but within a cliff's margin
//            and on steep banks (WorldShapes.ts `walkRefusal`: too steep), and each
//            stretch of such banks (8-connected) covers at most STEEP_PATCH: the few metres where a
//            beach's bank runs into a cliff, never a bank along a beach (the fault this check was
//            written for: a bank too steep along every beach cut the beach off the island's top)
//   piece    the walkable ground is one piece: every other piece covers under SCRAP (the
//            playability check's `scrap`, Playability.ts CHECKS: a few cells of sand at the swash's
//            edge, which navigation meshes drop as Recast's minimum region area does)
//   reach    every resource of the roster can be walked to with every block of the roster standing
//            (as a new game has them): an open cell of the main walkable ground within REACH of a
//            block's edge (of its place, where it has no block)
//   start    the game's start (grid.ts `start`, IslandRecord.ts `gameStart`) has an open cell of
//            the main ground within REACH, on a beach's sand above the swash (Terrain.ts WAKE
//            `above`)
//   rule     the rule's limits, its numbers written again here: no walkable cell under LEVEL over
//            the sea or within MARGIN of a cliff's rim, and no two neighbouring walkable cells more
//            than CLIMB apart in height (a cliff or a slope past the rule's walked as ground)
//   spawn    a new game's islanders (Sim.ts `newGame`) stand within SPAWN of the start
// Before the worlds it plants a fault for each assertion on the first world (a bank of grass along
// a beach refused, a moat round a patch of ground, a resource in the sea, one walled in, the start
// at sea, a cell of the swash and one at a cliff's rim walkable, a ledge of a metre, an islander
// far from the start, the start on the grass) and sees it fail, so a check that cannot fail is
// seen. It also sees the island playability check refuse an island whose walkable ground is in
// pieces (PIECES: the first island of a seed that is; the worlds are each their seed's island that
// passed).
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files prints `skipped, these inputs passed at <commit> on
// <time>` and exits 0. Failures and interrupted runs record nothing.
//
// Output: stdout, a line per world (its walkable ground, its banks, the most height between
// neighbours, its resources and the time) and a summary line with the assertions' count; a failure's message on stderr.
//
// GPU lock and browser: neither; plain node, CPU only, node strips the imported TypeScript itself.
//
// Cost: a few seconds a world (the land built once); a recorded pass only hashes the sources.
//
// Exit codes: 0 every check passed, or the run was skipped; 1 a check failed; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { performance } from 'node:perf_hooks';
import { assert, assertions } from '../kit/assert-count.mjs';
import { verifyCache } from './verify-cache.mjs';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { cliffAt, landHeight, turfAt, walkRefusal } from '../../packages/island/world/WorldShapes.ts';
import { landMiddle, terrainAt, terrainDistance, terrainSample, WAKE } from '../../packages/island/world/Terrain.ts';
import { Grid } from '../../packages/game/sim/grid.ts';
import { newGame } from '../../packages/game/sim/Sim.ts';
import { CHECKS, candidate, candidateSeed } from '../../packages/island/world/Playability.ts';

const argument = ( name, fallback ) => {

	const i = process.argv.indexOf( name );
	return i < 0 ? fallback : process.argv[ i + 1 ];

};
const worlds = argument( '--worlds', '1:small,1:medium,1:large,2:medium,2:large' ).split( ',' ).map( ( w ) => w.split( ':' ) );
if ( worlds.some( ( [ seed, size ] ) => ! Number.isInteger( Number( seed ) ) || ! [ 'small', 'medium', 'large' ].includes( size ) ) || process.argv.slice( 2 ).some( ( a, k, all ) => a.startsWith( '--' ) && ! [ '--worlds', '--force' ].includes( a ) || ! a.startsWith( '--' ) && all[ k - 1 ] !== '--worlds' ) ) {

	console.error( 'usage: node tools/island/verify-walkable.mjs [--worlds seed:size,...] [--force]' );
	process.exit( 2 );

}

const cache = verifyCache( import.meta.url );
cache.check();

// the largest stretch of steep bank (m^2), the largest piece of walkable ground off the main one
// (m^2), and how near a resource's edge or the start the main ground must come (m)
const STEEP_PATCH = 25, SCRAP = CHECKS.scrap, REACH = 1;

// ------------------------------------------------------------------ the assertions
// Each returns what is wrong (an empty list when nothing is), so a planted fault can be seen to fail.

// The grass and dry sand cells the rule refuses as steep, by cell (a Map of cell to its centre).
function steepCells( grid, fp ) {

	const cells = new Map(), b = fp.bounds;
	for ( let j = Math.max( 0, grid.cellAt( { x: 0, z: b.z0 } ).j ); j <= Math.min( grid.rows - 1, grid.cellAt( { x: 0, z: b.z1 } ).j ); j ++ ) {

		for ( let i = Math.max( 0, grid.cellAt( { x: b.x0, z: 0 } ).i ); i <= Math.min( grid.cols - 1, grid.cellAt( { x: b.x1, z: 0 } ).i ); i ++ ) {

			const k = j * grid.cols + i;
			if ( grid.top[ k ] ) continue;
			const x = grid.centreX( k ), z = grid.centreZ( k );
			// (the swash's sand and the cliffs' rims are refused by design; what is left is grass or dry sand)
			if ( walkRefusal( fp, x, z ) === 'steep' ) cells.set( k, { x, z, turf: turfAt( fp, x, z ) } );

		}

	}
	return cells;

}

// each 8-connected stretch of steep cells covers at most STEEP_PATCH
function surface( cells, grid ) {

	const wrong = [], seen = new Set(), area = grid.size * grid.size;
	for ( const k of cells.keys() ) {

		if ( seen.has( k ) ) continue;
		const part = [ k ];
		seen.add( k );
		for ( let q = 0; q < part.length; q ++ ) for ( let dj = - 1; dj <= 1; dj ++ ) for ( let di = - 1; di <= 1; di ++ ) {

			const m = part[ q ] + di + dj * grid.cols;
			if ( cells.has( m ) && ! seen.has( m ) ) { seen.add( m ); part.push( m ); }

		}
		if ( part.length * area > STEEP_PATCH ) {

			const c = cells.get( k );
			wrong.push( `a steep bank of ${ ( part.length * area ).toFixed( 1 ) } m^2 (over ${ STEEP_PATCH }) people cannot walk, from ( ${ c.x.toFixed( 1 ) }, ${ c.z.toFixed( 1 ) } )` );

		}

	}
	return wrong;

}

// every walkable piece but the main one covers under SCRAP
function piece( grid ) {

	const sizes = new Map();
	for ( const r of grid.region ) if ( r >= 0 ) sizes.set( r, ( sizes.get( r ) ?? 0 ) + 1 );
	const area = grid.size * grid.size;
	return [ ...sizes ].filter( ( [ r, n ] ) => r !== grid.main && n * area >= SCRAP ).map( ( [ r, n ] ) => {

		const k = grid.region.indexOf( r );
		return `a piece of ${ ( n * area ).toFixed( 1 ) } m^2 of walkable ground off the main one, at ( ${ grid.centreX( k ).toFixed( 1 ) }, ${ grid.centreZ( k ).toFixed( 1 ) } )`;

	} );

}

// the main ground within REACH of a resource's blocks' edges (its place, where it has none)
function reach( roster, grid ) {

	const wrong = [];
	for ( const r of roster ) {

		const blocks = r.blocks?.length ? r.blocks : [ { x: r.x, z: r.z, r: 0 } ];
		if ( ! blocks.some( ( b ) => grid.nearestOpen( grid.indexAt( b.x, b.z ), Math.ceil( ( b.r + REACH ) / grid.size ), grid.main ) >= 0 ) ) wrong.push( `${ r.id } at ( ${ r.x.toFixed( 1 ) }, ${ r.z.toFixed( 1 ) } ) cannot be walked to` );

	}
	return wrong;

}

// the main ground within REACH of the start, which lies on a beach's sand above the swash (the
// surface there the sand's, Terrain.ts `sandTop`, at WAKE `above` over the sea or higher)
function start( at, grid, fp ) {

	const wrong = [], d = fp.dist( at.x, at.z ), s = terrainAt( fp.terrain, terrainDistance( fp.terrain, d, at.x, at.z ), at.x, at.z, terrainSample() );
	if ( grid.nearestOpen( grid.indexAt( at.x, at.z ), Math.ceil( REACH / grid.size ), grid.main ) < 0 ) wrong.push( `the start at ( ${ at.x }, ${ at.z } ) is not on the main ground` );
	if ( d >= 0 || s.sandTop <= 0.5 || s.height < WAKE.above ) wrong.push( `the start at ( ${ at.x }, ${ at.z } ) is not on a beach's sand above the swash (${ s.height.toFixed( 2 ) } m over the sea, ${ ( s.sandTop * 100 ).toFixed( 0 ) } % sand)` );
	return wrong;

}

// The rule's outcome on the grid, with the rule's numbers written again here, so a change to its
// constants shows: no walkable cell under LEVEL over the sea (the swash), none within MARGIN of a
// cliff's rim (on the land's distance, where the terrain is a cliff: WorldShapes.ts `cliffAt`), and
// no two neighbouring walkable cells (diagonals included, which the paths take) more than CLIMB
// apart in height (`height`: the land's at a cell's centre). Returns what is wrong and the most
// height between neighbours.
// (CLIMB: the slope's cap across a diagonal, 0.5 over 0.71 m, and a little for the ground's curve
// between the two centres; a metre's ledge, or a slope twice the cap, is well over it)
const LEVEL = 0.3, MARGIN = 0.9, CLIMB = 0.4;
function rule( grid, fp, height ) {

	const swash = [], rim = [], ledges = [], b = fp.bounds, h = new Float64Array( grid.cols * grid.rows ).fill( NaN );
	let highest = 0;
	const j0 = Math.max( 0, grid.cellAt( { x: 0, z: b.z0 } ).j ), j1 = Math.min( grid.rows - 1, grid.cellAt( { x: 0, z: b.z1 } ).j );
	const i0 = Math.max( 0, grid.cellAt( { x: b.x0, z: 0 } ).i ), i1 = Math.min( grid.cols - 1, grid.cellAt( { x: b.x1, z: 0 } ).i );
	for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

		const k = j * grid.cols + i;
		if ( ! grid.top[ k ] ) continue;
		const x = grid.centreX( k ), z = grid.centreZ( k ), d = fp.dist( x, z );
		h[ k ] = height( x, z );
		if ( h[ k ] < LEVEL ) swash.push( `( ${ x }, ${ z } ) ${ h[ k ].toFixed( 2 ) } m over the sea` );
		if ( d > - MARGIN && cliffAt( fp, x, z ) > 0 ) rim.push( `( ${ x }, ${ z } ) ${ ( - d ).toFixed( 2 ) } m in from a cliff's rim` );

	}
	for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) {

		const k = j * grid.cols + i;
		if ( Number.isNaN( h[ k ] ) ) continue;
		for ( const [ di, dj ] of [ [ 1, 0 ], [ - 1, 1 ], [ 0, 1 ], [ 1, 1 ] ] ) {

			const m = k + di + dj * grid.cols;
			if ( i + di < i0 || i + di > i1 || j + dj > j1 || Number.isNaN( h[ m ] ) ) continue;
			const rise = Math.abs( h[ m ] - h[ k ] );
			highest = Math.max( highest, rise );
			if ( rise > CLIMB ) ledges.push( `( ${ grid.centreX( k ) }, ${ grid.centreZ( k ) } ) to ( ${ grid.centreX( m ) }, ${ grid.centreZ( m ) } ) ${ rise.toFixed( 2 ) } m` );

		}

	}
	const wrong = [];
	if ( swash.length ) wrong.push( `${ swash.length } walkable cells under ${ LEVEL } m over the sea: ${ swash.slice( 0, 3 ).join( '; ' ) }` );
	if ( rim.length ) wrong.push( `${ rim.length } walkable cells within ${ MARGIN } m of a cliff's rim: ${ rim.slice( 0, 3 ).join( '; ' ) }` );
	if ( ledges.length ) wrong.push( `${ ledges.length } neighbouring walkable cells over ${ CLIMB } m apart: ${ ledges.slice( 0, 3 ).join( '; ' ) }` );
	return { wrong, highest };

}

// the first islanders of a new game stand within SPAWN of the start (Sim.ts `addIslander`: round the
// main ground's cell nearest it, a step and a half out)
const SPAWN = 4;
function spawn( people, at ) {

	return people.filter( ( p ) => Math.hypot( p.x - at.x, p.z - at.z ) > SPAWN ).map( ( p ) => `an islander starts at ( ${ p.x.toFixed( 1 ) }, ${ p.z.toFixed( 1 ) } ), over ${ SPAWN } m from the start at ( ${ at.x }, ${ at.z } )` );

}

// a seed and size whose first island's walkable ground is in pieces, which the playability check
// must refuse (Playability.ts `judge`, its one walk)
const PIECES = [ 94, 'small' ];

const passes = ( wrong, what ) => assert.deepEqual( wrong, [], `${ what }:\n  ${ wrong.slice( 0, 8 ).join( '\n  ' ) }` );
const fails = ( wrong, fault ) => assert.ok( wrong.length > 0, `a planted fault passed the check: ${ fault }` );

// ------------------------------------------------------------------ the worlds
let planted = false;
for ( const [ s, size ] of worlds ) {

	const seed = Number( s ), t0 = performance.now();
	const own = worldLand( seed, size ), fp = own.footprint, roster = own.placed.resources;
	assert.ok( fp, `${ seed } ${ size }: the land built no footprint` );
	// the ground as it is, and with every block of the roster standing on it, as a new game has it
	const ground = new Grid( { land: own.land, grids: own.grids, resources: roster } );
	const standing = new Grid( { land: own.land, grids: own.grids, resources: roster } );
	standing.obstructAll( roster.flatMap( ( r ) => r.blocks ?? [] ) );
	const cells = steepCells( ground, fp ), height = ( x, z ) => landHeight( fp, x, z );

	if ( ! planted ) {

		planted = true;
		// a bank along a beach: a strip of grass 20 m by 2 m of the main ground refused
		const strip = new Map( cells ), k0 = ground.nearestOpen( ground.indexAt( ground.start.x, ground.start.z ), Infinity, ground.main );
		for ( let j = 0; j < 4; j ++ ) for ( let i = 0; i < 40; i ++ ) strip.set( k0 + i + j * ground.cols, { x: 0, z: 0, turf: true } );
		fails( surface( strip, ground ), 'a bank of grass along a beach refused' );
		// a moat round a patch of the main ground, 3.5 m across
		const top = ground.top.slice();
		for ( let j = - 4; j <= 4; j ++ ) for ( let i = - 4; i <= 4; i ++ ) if ( Math.max( Math.abs( i ), Math.abs( j ) ) === 4 ) top[ k0 + i + j * ground.cols ] = 0;
		fails( piece( new Grid( { land: own.land, grids: own.grids, resources: roster, top } ) ), 'a moat round a patch of ground' );
		const copy = () => structuredClone( roster );
		const c = copy();
		c[ 0 ].x = - 250;
		c[ 0 ].blocks = [];
		fails( reach( c, standing ), 'a resource in the sea' );
		const walled = new Grid( { land: own.land, grids: own.grids, resources: roster } );
		const r = roster.find( ( q ) => q.kind === 'stone' ) ?? roster[ 0 ];
		walled.obstructAll( [ ...roster.flatMap( ( q ) => q.blocks ?? [] ), { x: r.x, z: r.z, r: r.size / 2 + 4 } ] );
		fails( reach( roster, walled ), 'a resource walled in' );
		fails( start( { x: - 250, z: 0 }, ground, fp ), 'the start at sea' );
		fails( start( landMiddle( own.grids.terrain ), ground, fp ), 'the start on the grass' );
		// a cell of the swash, and one at a cliff's rim, made walkable; a ledge of a metre across the land
		const opened = ( test ) => {

			const t = ground.top.slice(), k = t.findIndex( ( v, q ) => ! v && test( ground.centreX( q ), ground.centreZ( q ) ) );
			assert.ok( k >= 0, 'the first world has the ground a planted fault needs' );
			t[ k ] = 1;
			return new Grid( { land: own.land, grids: own.grids, resources: roster, top: t } );

		};
		fails( rule( opened( ( x, z ) => fp.dist( x, z ) < 0 && landHeight( fp, x, z ) > 0.05 && landHeight( fp, x, z ) < LEVEL - 0.05 ), fp, height ).wrong, 'a walkable cell in the swash' );
		fails( rule( opened( ( x, z ) => fp.dist( x, z ) < 0 && fp.dist( x, z ) > - MARGIN / 2 && cliffAt( fp, x, z ) > 0 ), fp, height ).wrong, 'a walkable cell at a cliff\'s rim' );
		fails( rule( ground, fp, ( x, z ) => height( x, z ) + ( x > ground.start.x ? 1 : 0 ) ).wrong, 'a ledge of a metre across the ground' );
		fails( spawn( [ { x: ground.start.x + 20, z: ground.start.z } ], ground.start ), 'an islander 20 m from the start' );
		// the playability check refuses an island whose walkable ground is in pieces, on a seed whose
		// first island is (the worlds above are each their seed's first island, so they never show it)
		const [ seed0, size0 ] = PIECES, first = candidate( candidateSeed( seed0, 0 ), size0 ).checks;
		assert.ok( first.walks > 1, `the first island of ${ seed0 } ${ size0 } walks in one piece now: give PIECES a seed whose first island is in pieces (tools/island/top-view.mjs --stats, its first-candidate failures)` );
		assert.ok( ! first.pass, `the playability check passed the first island of ${ seed0 } ${ size0 }, whose walkable ground is in ${ first.walks } pieces` );

	}

	passes( surface( cells, ground ), `${ seed } ${ size }: surface` );
	passes( piece( ground ), `${ seed } ${ size }: piece` );
	passes( reach( roster, standing ), `${ seed } ${ size }: reach` );
	passes( start( ground.start, ground, fp ), `${ seed } ${ size }: start` );
	const held = rule( ground, fp, height );
	passes( held.wrong, `${ seed } ${ size }: rule` );
	passes( spawn( newGame( { land: own.land, grids: own.grids, resources: roster } ).state.villagers.map( ( v ) => v.pos ), ground.start ), `${ seed } ${ size }: spawn` );
	const area = ground.size * ground.size, walkable = ground.top.reduce( ( n, v ) => n + v, 0 );
	console.log( `ok   ${ seed } ${ size }: ${ ( walkable * area ).toFixed( 0 ) } m^2 walkable in one piece, ${ ( cells.size * area ).toFixed( 1 ) } m^2 of steep banks, the most ${ held.highest.toFixed( 2 ) } m between neighbours, ${ roster.length } resources reached, the start at ( ${ ground.start.x }, ${ ground.start.z } ) in ${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

}

console.log( `ok   the grass and the dry sand walkable but on short steep banks, the rule's limits held, the ground one piece, every resource, the start and its islanders on it (${ worlds.length } worlds, ${ assertions() } assertions)` );
cache.record();
