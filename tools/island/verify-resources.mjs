// Checks the land's roster of resources: unique ids, the same on every run and path, on the land, each clump and outcrop whole, the placed plants, every outcrop reachable.
//
// It answers "is the roster the game's rules read (packages/island/world/Resources.ts) a sound
// function of the land": the rules find a resource by its id, block the ground under it and count it
// down, and the page and the headless game must hold the same one. Run it after a change to the
// land's placement or the roster (packages/island/world/LandPlacement.ts, Resources.ts,
// IslandPlants.ts, BambooGroves.ts, Outcrops.ts); `npm run check -- --slow` runs it.
//
// Usage:
//   node tools/island/verify-resources.mjs [--worlds 1:small,2:small] [--force]
//
// Options:
//   --worlds list   the worlds, seed:size, comma-separated (default 1:small,2:small: a round island
//                   and a ring island with its lagoon)
//   --force         runs even when these inputs passed before
//
// On each world it builds the land three ways: the worker's land job (chunkWorker.ts `buildLand`,
// its record cloned as the page's cache stores it), `worldLand` (WorldLand.ts, the headless game's
// path) and the placement again on that land (LandPlacement.ts `placeOnLand`), and asserts:
//   ids      every id is unique, and is its kind and its cell (Resources.ts `resourceId`,
//            `culmClump`; an outcrop's its cell of the outcrops' lattice, Outcrops.ts OUTCROPS)
//   same     the three rosters are equal, field for field and in order (two runs, two paths)
//   land     every resource's place and every block lies on the land (its lattice's cells)
//   clumps   a clump's `full` is its count of blocks, its blocks' `over` run 0, 1, ... in order,
//            and each block is a culm of that clump
//   plants   the roster's plants are the placement's: every culm a block of its clump, every
//            pine, palm and shrub (the understory's `shrub`) one resource at its foot, nothing else
//   stones   the roster's stones are the placement's outcrops, one each and in their order: its id,
//            its middle, `full` the sum of its stones' units, `size` its largest block's width, a
//            block per block of it (half its width) whose `over` is the units of the stones after
//            it in the order they go (Resources.ts)
//   reach    every outcrop can be walked to on the game's grid with every block of the roster
//            standing on it (the game's sim/grid.ts: an open cell of the island's main walkable
//            region within a metre of its largest block)
//   apart    no two outcrops stand nearer than their gap (Outcrops.ts OUTCROPS `gap`)
//   cells    a pine's, a palm's or a shrub's id names its foot's cell of the game's ground grid
// and, with `plants=off`, that the land's job places nothing. Before the worlds it plants a fault
// for each assertion in a copy of a roster (an id twice, a field moved by a hair, a block off the
// land, a clump's count off by one, a plant left out, an outcrop's units off by one, its blocks out
// of order, an outcrop left out, one moved into the sea, one walled in, two side by side, a tree
// named by another cell) and sees it fail, so a check that cannot
// fail is seen.
//
// A pass is recorded (tools/island/verify-cache.mjs, whose header has the key): a later run with the
// same arguments, node version and source files prints `skipped, these inputs passed at <commit> on
// <time>` and exits 0. Failures and interrupted runs record nothing.
//
// Output: stdout, a line per world (its resources by kind and the time) and a summary line with
// the assertions' count; a failure's message on stderr.
//
// GPU lock and browser: neither; plain node, CPU only, node strips the imported TypeScript itself.
//
// Cost: a few seconds a world (the land built twice and placed three times); a recorded pass only
// hashes the sources.
//
// Exit codes: 0 every check passed, or the run was skipped; 1 a check failed; 2 bad usage.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { assert, assertions } from '../kit/assert-count.mjs';
import { verifyCache } from './verify-cache.mjs';
import { standing } from '../../packages/island/things/Placed.ts';
import { buildLand } from '../../packages/island/world/chunkWorker.ts';
import { worldLand } from '../../packages/island/world/WorldLand.ts';
import { placeOnLand } from '../../packages/island/world/LandPlacement.ts';
import { culmClump, outcropId, resourceId } from '../../packages/island/world/Resources.ts';
import { OUTCROPS } from '../../packages/island/world/Outcrops.ts';
import { Grid } from '../../packages/game/sim/grid.ts';

const argument = ( name, fallback ) => {

	const i = process.argv.indexOf( name );
	return i < 0 ? fallback : process.argv[ i + 1 ];

};
const worlds = argument( '--worlds', '1:small,2:small' ).split( ',' ).map( ( w ) => w.split( ':' ) );
if ( worlds.some( ( [ seed, size ] ) => ! Number.isInteger( Number( seed ) ) || ! [ 'small', 'medium', 'large' ].includes( size ) ) || process.argv.slice( 2 ).some( ( a, k, all ) => a.startsWith( '--' ) && ! [ '--worlds', '--force' ].includes( a ) || ! a.startsWith( '--' ) && all[ k - 1 ] !== '--worlds' ) ) {

	console.error( 'usage: node tools/island/verify-resources.mjs [--worlds seed:size,...] [--force]' );
	process.exit( 2 );

}

const cache = verifyCache( import.meta.url );
cache.check();

// ------------------------------------------------------------------ the assertions
// Each returns what is wrong (an empty list when nothing is), so a planted fault can be seen to fail.

// the game's grid's cell (m: the game's sim/grid.ts)
const GRID_CELL = 0.5;

function ids( roster ) {

	const wrong = [], seen = new Set();
	for ( const r of roster ) {

		if ( seen.has( r.id ) ) wrong.push( `the id ${ r.id } is held twice` );
		seen.add( r.id );
		const own = r.kind === 'bamboo' ? culmClump( r.blocks[ 0 ].x, r.blocks[ 0 ].z )
			: r.kind === 'stone' ? `stone:${ Math.floor( r.x / OUTCROPS.lattice ) },${ Math.floor( r.z / OUTCROPS.lattice ) }` : resourceId( r.kind, r.x, r.z );
		if ( r.id !== own ) wrong.push( `${ r.id } is not its kind and its cell (${ own })` );

	}
	return wrong;

}

function same( a, b, what ) {

	try {

		assert.deepStrictEqual( b, a );
		return [];

	} catch {

		const k = a.findIndex( ( r, i ) => JSON.stringify( r ) !== JSON.stringify( b[ i ] ) );
		return [ `${ what }: the rosters differ (${ a.length } and ${ b.length } resources, first at #${ k < 0 ? a.length : k }: ${ JSON.stringify( a[ k ] )?.slice( 0, 120 ) } against ${ JSON.stringify( b[ k ] )?.slice( 0, 120 ) })` ];

	}

}

function onLand( roster, land ) {

	const wrong = [];
	for ( const r of roster ) {

		if ( ! land.inside( r.x, r.z ) ) wrong.push( `${ r.id } stands off the land at ( ${ r.x }, ${ r.z } )` );
		for ( const b of r.blocks ?? [] ) if ( ! land.inside( b.x, b.z ) ) wrong.push( `${ r.id } blocks the ground off the land at ( ${ b.x }, ${ b.z } )` );

	}
	return wrong;

}

function clumps( roster ) {

	const wrong = [];
	for ( const r of roster.filter( ( q ) => q.kind === 'bamboo' ) ) {

		if ( r.full !== r.blocks.length ) wrong.push( `${ r.id } holds ${ r.full } culms and ${ r.blocks.length } blocks` );
		r.blocks.forEach( ( b, k ) => {

			if ( b.over !== k ) wrong.push( `${ r.id }'s block ${ k } stands while more than ${ b.over } are left` );
			if ( culmClump( b.x, b.z ) !== r.id ) wrong.push( `${ r.id }'s block ${ k } is a culm of ${ culmClump( b.x, b.z ) }` );

		} );

	}
	return wrong;

}

function plants( roster, placed ) {

	const wrong = [], key = ( kind, p ) => `${ kind } ${ p.x } ${ p.z }`;
	const listed = new Map();
	const list = ( k ) => listed.set( k, ( listed.get( k ) ?? 0 ) + 1 );
	for ( const r of roster ) {

		if ( r.kind === 'bamboo' ) r.blocks.forEach( ( b ) => list( key( 'bamboo', b ) ) );
		else if ( r.kind !== 'stone' ) list( key( r.kind, r ) );

	}
	const sites = [ ...placed.culms.map( ( p ) => key( 'bamboo', p ) ), ...placed.plants.pines.map( ( p ) => key( 'pine', p ) ), ...standing( placed.plants.things ).filter( ( [ thing ] ) => thing.resource ).map( ( [ thing, p ] ) => key( thing.name, p ) ), ...placed.plants.understory.shrub.map( ( p ) => key( 'shrub', p ) ) ];
	for ( const s of sites ) {

		if ( ! listed.get( s ) ) wrong.push( `the placement's ${ s } is not in the roster` );
		else listed.set( s, listed.get( s ) - 1 );

	}
	for ( const [ s, n ] of listed ) if ( n > 0 ) wrong.push( `the roster's ${ s } is no plant the placement placed` );
	return wrong;

}

function stones( roster, placed ) {

	const wrong = [], listed = roster.filter( ( r ) => r.kind === 'stone' );
	if ( listed.length !== placed.outcrops.length ) wrong.push( `the roster lists ${ listed.length } outcrops and the placement placed ${ placed.outcrops.length }` );
	placed.outcrops.forEach( ( o, n ) => {

		const r = listed[ n ];
		if ( ! r ) return;
		const full = o.stones.reduce( ( u, st ) => u + st.units, 0 ), blocks = o.stones.filter( ( st ) => st.block );
		if ( r.id !== outcropId( o ) || r.x !== o.x || r.z !== o.z ) wrong.push( `${ r.id } is not the outcrop ${ outcropId( o ) } placed at ( ${ o.x }, ${ o.z } )` );
		if ( r.full !== full ) wrong.push( `${ r.id } holds ${ r.full } units and its stones ${ full }` );
		if ( r.size !== Math.max( ...blocks.map( ( st ) => st.size ) ) ) wrong.push( `${ r.id }'s size ${ r.size } is not its largest block's` );
		if ( r.blocks.length !== blocks.length ) wrong.push( `${ r.id } blocks ${ r.blocks.length } discs for ${ blocks.length } blocks` );
		let after = full, b = 0;
		for ( const st of o.stones ) {

			after -= st.units;
			if ( ! st.block ) continue;
			const d = r.blocks[ b ++ ];
			if ( d && ( d.x !== st.x || d.z !== st.z || d.r !== st.size / 2 || d.over !== after ) ) wrong.push( `${ r.id }'s block ${ b - 1 } is not its stone's (over ${ d.over }, the units after it ${ after })` );

		}

	} );
	return wrong;

}

function reach( roster, grid ) {

	const wrong = [];
	for ( const r of roster.filter( ( q ) => q.kind === 'stone' ) ) {

		const steps = Math.ceil( ( r.size / 2 + 1 ) / GRID_CELL );
		if ( grid.nearestOpen( grid.indexAt( r.x, r.z ), steps, grid.main ) < 0 ) wrong.push( `${ r.id } at ( ${ r.x.toFixed( 1 ) }, ${ r.z.toFixed( 1 ) } ) cannot be walked to` );

	}
	return wrong;

}

// the outcrops stand apart (Outcrops.ts OUTCROPS `gap`)
function apart( roster ) {

	const wrong = [], stones = roster.filter( ( q ) => q.kind === 'stone' );
	stones.forEach( ( a, n ) => stones.slice( n + 1 ).forEach( ( b ) => {

		const d = Math.hypot( a.x - b.x, a.z - b.z );
		if ( d < OUTCROPS.gap ) wrong.push( `${ a.id } and ${ b.id } stand ${ d.toFixed( 1 ) } m apart, under ${ OUTCROPS.gap }` );

	} ) );
	return wrong;

}

// a tree's or a shrub's id names its foot's cell of the game's ground grid
function cells( roster, grid ) {

	const wrong = [];
	for ( const r of roster.filter( ( q ) => q.kind !== 'bamboo' && q.kind !== 'stone' ) ) {

		const c = grid.cellAt( r );
		if ( r.id !== `${ r.kind }:${ c.i },${ c.j }` ) wrong.push( `${ r.id } stands in the ground grid's cell ${ c.i },${ c.j }` );

	}
	return wrong;

}

const passes = ( wrong, what ) => assert.deepEqual( wrong, [], `${ what }:\n  ${ wrong.slice( 0, 8 ).join( '\n  ' ) }` );
const fails = ( wrong, fault ) => assert.ok( wrong.length > 0, `a planted fault passed the check: ${ fault }` );

// ------------------------------------------------------------------ the worlds
let planted = false;
for ( const [ s, size ] of worlds ) {

	const seed = Number( s ), t0 = performance.now();
	// the worker's land job, its record as the page's cache stores it (a structured clone)
	const record = structuredClone( buildLand( seed, size ) );
	const own = worldLand( seed, size );
	const again = placeOnLand( own.land, own.grids );
	const roster = own.placed.resources;
	assert.ok( roster.length > 0, `${ seed } ${ size }: the land holds no resource` );
	// the game's ground with every block of the roster standing on it, as a new game has it
	const land = own.land, grid = new Grid( { land, grids: own.grids, resources: roster } );
	grid.obstructAll( roster.flatMap( ( r ) => r.blocks ?? [] ) );

	// the planted faults, once, on the first world's roster
	if ( ! planted ) {

		planted = true;
		assert.ok( roster.some( ( r ) => r.kind === 'bamboo' && r.blocks.length > 1 ) && roster.some( ( r ) => r.kind !== 'bamboo' && r.kind !== 'stone' ) && roster.some( ( r ) => r.kind === 'stone' && r.blocks.length > 1 ), `${ seed } ${ size }: the land holds no clump of two culms, no tree or no outcrop of two blocks: the planted faults need all three` );
		const copy = () => structuredClone( roster );
		const clump = roster.findIndex( ( r ) => r.kind === 'bamboo' && r.blocks.length > 1 ), tree = roster.findIndex( ( r ) => r.kind !== 'bamboo' && r.kind !== 'stone' );
		const outcrop = roster.findIndex( ( r ) => r.kind === 'stone' && r.blocks.length > 1 );
		let c = copy();
		c.push( c[ tree ] );
		fails( ids( c ), 'an id twice' );
		c = copy();
		c[ tree ].id = resourceId( c[ tree ].kind, c[ tree ].x + 1, c[ tree ].z );
		fails( ids( c ), 'an id of another cell' );
		c = copy();
		c[ clump ].x += 1e-9;
		fails( same( roster, c, 'planted' ), 'a clump moved by a hair' );
		c = copy();
		c.splice( clump, 2, c[ clump + 1 ], c[ clump ] );
		fails( same( roster, c, 'planted' ), 'two resources swapped' );
		c = copy();
		c[ tree ].x = - 250;
		fails( onLand( c, land ), 'a tree off the land' );
		c = copy();
		c[ clump ].blocks[ 0 ].z = - 250;
		fails( onLand( c, land ), 'a block off the land' );
		c = copy();
		c[ clump ].full ++;
		fails( clumps( c ), 'a clump\'s count off by one' );
		c = copy();
		c[ clump ].blocks.reverse();
		fails( clumps( c ), 'a clump\'s blocks out of order' );
		c = copy();
		c[ clump ].blocks.push( { ...c[ clump + 1 ].blocks[ 0 ], over: c[ clump ].blocks.length } );
		c[ clump ].full ++;
		fails( clumps( c ), 'a culm of another clump in a clump' );
		c = copy();
		c.splice( tree, 1 );
		fails( plants( c, own.placed ), 'a tree left out' );
		c = copy();
		c[ clump ].blocks.pop();
		fails( plants( c, own.placed ), 'a culm left out' );
		c = copy();
		c.push( { ...c[ tree ], id: 'shrub:0,0', kind: c[ tree ].kind === 'shrub' ? 'pine' : 'shrub' } );
		fails( plants( c, own.placed ), 'a shrub the placement never placed' );
		c = copy();
		c[ outcrop ].full --;
		fails( stones( c, own.placed ), 'an outcrop\'s units off by one' );
		c = copy();
		c[ outcrop ].blocks.reverse();
		fails( stones( c, own.placed ), 'an outcrop\'s blocks out of order' );
		c = copy();
		c.splice( outcrop, 1 );
		fails( stones( c, own.placed ), 'an outcrop left out' );
		c = copy();
		c[ outcrop ].x = - 250;
		fails( reach( c, grid ), 'an outcrop in the sea' );
		const walled = new Grid( { land, grids: own.grids, resources: roster } );
		walled.obstructAll( [ ...roster.flatMap( ( r ) => r.blocks ?? [] ), { x: roster[ outcrop ].x, z: roster[ outcrop ].z, r: roster[ outcrop ].size / 2 + 4 } ] );
		fails( reach( roster, walled ), 'an outcrop walled in' );
		c = copy();
		c[ outcrop ].x = c.findLast( ( r ) => r.kind === 'stone' && r !== c[ outcrop ] ).x;
		c[ outcrop ].z = c.findLast( ( r ) => r.kind === 'stone' && r !== c[ outcrop ] ).z + 1;
		fails( apart( c ), 'two outcrops side by side' );
		c = copy();
		c[ tree ].id = `${ c[ tree ].kind }:0,0`;
		fails( cells( c, grid ), 'a tree named by another cell' );
		c = copy();
		c[ outcrop ].id = `stone:${ Math.floor( c[ outcrop ].x / OUTCROPS.lattice ) + 1 },0`;
		fails( ids( c ), 'an outcrop\'s id of another cell' );

	}

	passes( ids( roster ), `${ seed } ${ size }: ids` );
	passes( same( roster, record.placed.resources, 'the worker\'s land job and worldLand' ), `${ seed } ${ size }: same` );
	passes( same( roster, again.resources, 'two placements on one land' ), `${ seed } ${ size }: same` );
	passes( onLand( roster, land ), `${ seed } ${ size }: land` );
	passes( clumps( roster ), `${ seed } ${ size }: clumps` );
	passes( plants( roster, own.placed ), `${ seed } ${ size }: plants` );
	passes( stones( roster, own.placed ), `${ seed } ${ size }: stones` );
	passes( apart( roster ), `${ seed } ${ size }: apart` );
	passes( cells( roster, grid ), `${ seed } ${ size }: cells` );
	passes( reach( roster, grid ), `${ seed } ${ size }: reach` );
	const kinds = Object.entries( roster.reduce( ( n, r ) => ( { ...n, [ r.kind ]: ( n[ r.kind ] ?? 0 ) + 1 } ), {} ) ).map( ( [ k, n ] ) => `${ k } ${ n }` ).join( ', ' );
	console.log( `ok   ${ seed } ${ size }: ${ roster.length } resources (${ kinds }) in ${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

}

// a land without its plants holds no resource (no footprint is built for it)
const [ s, size ] = worlds[ 0 ];
assert.equal( buildLand( Number( s ), size, { plants: false } ).placed.resources.length, 0, 'plants=off: the land\'s job still lists resources' );

console.log( `ok   the roster is unique, the same on every run and path, on the land, whole, the placement's and every outcrop reachable (${ worlds.length } worlds, ${ assertions() } assertions)` );
cache.record();
