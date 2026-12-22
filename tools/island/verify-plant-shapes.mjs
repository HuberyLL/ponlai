// Checks that the island's plants built from tidewater's code have tidewater's shapes, value for value.
//
// The broadleaf tree (packages/island/world/Broadleaf.ts), the fern (Fern.ts), the banana
// (Banana.ts), the palm (Palm.ts), the broad-leaved herbs (Herbs.ts) and the shrub (Shrub.ts) are tidewater's adapted: their form must stay tidewater's while the kind adds its own
// attributes beside it. This tool builds both sides in Node.js from the same seeds and compares
// them. Run it after a change to packages/render/vegetation/CanopyMesh.ts, Frond.ts or to a plant
// adapted from tidewater; it needs a clone of tidewater (https://github.com/dgreenheck/tidewater),
// so it is not part of `npm run check`.
//
// Usage:
//   node tools/island/verify-plant-shapes.mjs --upstream <tidewater clone>
//
// Options:
//   --upstream <dir>   the root of a tidewater clone (the folder holding src/world/vegetation/)
//
// Guarantees, each a failure (exit 1) when broken:
// - The broadleaf tree's near record (`treeRecord( NEAR )`) is tidewater's `buildTreeNear( 21 )`:
//   the same vertex count, and every vertex's position, normal, uv, `aVeg`, `aMat` and `aLobe`
//   equal to tidewater's stored value as single precision (Math.fround of ours === theirs), and the
//   same index list.
// - Each of the fern's prototypes (`fernRecord( seed )`, FERN.seeds) is tidewater's
//   `buildFern( seed )` in the same terms, each of the banana's (`bananaRecord( seed )`,
//   BANANA.seeds) its `buildBanana( seed )`, and each of the palm's (PALM.seeds) its
//   `buildPalmNear( seed )` (`palmRecord( seed )`) and its `buildPalmFar( seed )`
//   (`palmRecord( seed, true )`).
// - Each herb species' first prototype (`herbRecord( species, HERBS[ species ].seeds[ 0 ] )`) is
//   tidewater's build of it from that seed: `buildMonstera`, `buildElephantEar`, `buildHeliconia`,
//   `buildStrelitzia` (the second prototypes are ours, from seeds of our own).
// - The shrub's near record (`shrubRecord( NEAR )`) is tidewater's `buildShrubNear( 31 )`, and its
//   lobe rows (`SHRUB_ROWS`) the shrub rows of tidewater's LOBE_TABLE, bit for bit.
// - The crowns' lobe table (`LOBE_ROWS`) is the first three rows of tidewater's LOBE_TABLE, bit for
//   bit.
// - Each row's variant (CanopyMesh.ts `lobeVariant`) moves the cards as tidewater's
//   `lobeVariantGeometry` does: every position equal in single precision.
//
// What it does not check: the kind's own attributes (wind, colour, exposure), the far levels but
// the palm's (the others are ours), the materials, or anything on screen (the plant bed's captures: tools/island/parity/views.mjs `bed`).
//
// Output: on stdout, `ok` or `FAIL` per check (a failure names the first differing vertex), a count
// of checks and failures, then PASS or FAIL with each failure.
//
// GPU lock and browser: neither. It loads our modules through Vite's SSR loader (a Vite server in
// middleware mode, listening on no port), as tools/render/verify-extensions.mjs does, and
// tidewater's as plain modules.
//
// Cost: a few seconds, CPU only.
//
// Exit codes: 0 everything passes; 1 a check failed, a module did not load, or a missing or unknown
// option.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../kit/root.mjs';

let upstream = null;
const args = process.argv.slice( 2 );
for ( let i = 0; i < args.length; i ++ ) {

	if ( args[ i ] === '--upstream' && i + 1 < args.length ) upstream = path.resolve( args[ ++ i ] );
	else {

		console.error( `verify-plant-shapes: unknown option '${ args[ i ] }'` );
		process.exit( 1 );

	}

}
const geometryFile = upstream && path.join( upstream, 'src/world/vegetation/PlantGeometry.js' );
if ( ! geometryFile || ! existsSync( geometryFile ) ) {

	console.error( 'verify-plant-shapes: --upstream <dir> must name a tidewater clone (src/world/vegetation/PlantGeometry.js)' );
	process.exit( 1 );

}

const failures = [];
let checks = 0;
const check = ( what, ok, detail = '' ) => {

	checks ++;
	console.log( `${ ok ? 'ok  ' : 'FAIL' } ${ what }${ ok || ! detail ? '' : `: ${ detail }` }` );
	if ( ! ok ) failures.push( `${ what }${ detail ? `: ${ detail }` : '' }` );

};

/** The first index where ours (rounded to single precision) and theirs differ, or -1. */
const firstDifference = ( ours, theirs, count ) => {

	for ( let i = 0; i < count; i ++ ) if ( Math.fround( ours[ i ] ) !== theirs[ i ] ) return i;
	return - 1;

};

/** An interleaved attribute's values in vertex order. */
const valuesOf = ( attribute ) => {

	const { array, stride } = attribute.data, out = new Float32Array( attribute.count * attribute.itemSize );
	for ( let v = 0; v < attribute.count; v ++ ) for ( let k = 0; k < attribute.itemSize; k ++ ) out[ v * attribute.itemSize + k ] = array[ v * stride + attribute.offset + k ];
	return out;

};

const { createServer } = await import( 'vite' );
const server = await createServer( {
	root: ROOT, logLevel: 'error', appType: 'custom', clearScreen: false,
	server: { middlewareMode: true, hmr: false, ws: false, watch: null },
	optimizeDeps: { noDiscovery: true, include: [] },
} );
try {

	const { installSettings, parseSettings } = await server.ssrLoadModule( '/packages/render/Settings.ts' );
	installSettings( parseSettings( '' ) );
	const { createShared, installShared } = await server.ssrLoadModule( '/packages/render/shared.ts' );
	const { ISLAND_LOOK } = await server.ssrLoadModule( '/packages/island/look/IslandLook.ts' );
	installShared( createShared( ISLAND_LOOK ) );
	const { treeRecord, NEAR, LOBE_ROWS } = await server.ssrLoadModule( '/packages/island/world/Broadleaf.ts' );
	const { lobeVariant } = await server.ssrLoadModule( '/packages/render/vegetation/CanopyMesh.ts' );
	const { fernRecord, FERN } = await server.ssrLoadModule( '/packages/island/world/Fern.ts' );
	const { bananaRecord, BANANA } = await server.ssrLoadModule( '/packages/island/world/Banana.ts' );
	const { palmRecord } = await server.ssrLoadModule( '/packages/island/world/Palm.ts' );
	const { PALM } = await server.ssrLoadModule( '/packages/island/world/PalmForm.ts' );
	const { herbRecord, HERBS } = await server.ssrLoadModule( '/packages/island/world/Herbs.ts' );
	const shrub = await server.ssrLoadModule( '/packages/island/world/Shrub.ts' );
	const tidewater = await import( pathToFileURL( geometryFile ).href );

	// a record (vegetation/CanopyMesh.ts CanopyBuilder) against tidewater's geometry, value for value
	const compare = ( what, ours, theirs ) => {

		const count = theirs.attributes.position.count;
		check( `${ what } has tidewater's ${ count } vertices`, ours.count === count, `ours ${ ours.count }` );
		for ( const [ name, record ] of [ [ 'position', ours.pos ], [ 'normal', ours.nor ], [ 'uv', ours.uv ], [ 'aVeg', ours.veg ], [ 'aMat', ours.mat ], [ 'aLobe', ours.lobe ] ] ) {

			const attribute = theirs.attributes[ name ];
			const at = firstDifference( record, valuesOf( attribute ), Math.min( ours.count, count ) * attribute.itemSize );
			check( `${ what }'s ${ name } is tidewater's`, at < 0, `vertex ${ Math.floor( at / attribute.itemSize ) }` );

		}
		const index = theirs.index.array;
		const indexAt = ours.idx.length === index.length ? ours.idx.findIndex( ( v, i ) => v !== index[ i ] ) : 0;
		check( `${ what }'s ${ index.length / 3 } triangles are tidewater's`, indexAt < 0, `ours ${ ours.idx.length / 3 }, first difference at index ${ indexAt }` );

	};

	// the broadleaf tree
	const ours = treeRecord( NEAR ).record;
	const theirs = tidewater.buildTreeNear( 21 ).geometry;
	compare( 'the broadleaf tree', ours, theirs );

	// the fern's prototypes
	for ( const seed of FERN.seeds ) compare( `the fern of seed ${ seed }`, fernRecord( seed ), tidewater.buildFern( seed ).geometry );

	// the banana's prototypes
	for ( const seed of BANANA.seeds ) compare( `the banana of seed ${ seed }`, bananaRecord( seed ).record, tidewater.buildBanana( seed ).geometry );

	// the palm's prototypes, near and far
	for ( const seed of PALM.seeds ) {

		compare( `the palm of seed ${ seed }`, palmRecord( seed ), tidewater.buildPalmNear( seed ).geometry );
		compare( `the far palm of seed ${ seed }`, palmRecord( seed, true ), tidewater.buildPalmFar( seed ).geometry );

	}

	// the herbs' first prototypes
	const HERB_BUILDS = { monstera: 'buildMonstera', elephantEar: 'buildElephantEar', heliconia: 'buildHeliconia', strelitzia: 'buildStrelitzia' };
	for ( const [ species, build ] of Object.entries( HERB_BUILDS ) ) {

		const seed = HERBS[ species ].seeds[ 0 ];
		compare( `the ${ species } of seed ${ seed }`, herbRecord( species, seed ).record, tidewater[ build ]( seed ).geometry );

	}

	// the shrub and its lobe rows
	compare( 'the shrub', shrub.shrubRecord( shrub.NEAR ), tidewater.buildShrubNear( 31 ).geometry );
	const shrubRows = tidewater.LOBE_TABLE.slice( 24 );
	check( 'the shrubs\' lobe rows are tidewater\'s', shrub.SHRUB_ROWS.length === shrubRows.length && shrub.SHRUB_ROWS.every( ( v, i ) => Object.is( v, shrubRows[ i ] ) ), Array.from( shrub.SHRUB_ROWS ).join( ',' ) );

	// the lobe table and its variants
	const table = tidewater.LOBE_TABLE;
	check( 'the crowns\' lobe table is tidewater\'s tree rows', LOBE_ROWS.length === 24 && LOBE_ROWS.every( ( v, i ) => Object.is( v, table[ i ] ) ), Array.from( LOBE_ROWS ).join( ',' ) );
	for ( let k = 0; k < 3; k ++ ) {

		const variant = valuesOf( tidewater.lobeVariantGeometry( theirs, table, k * 8 ).attributes.position );
		const at = firstDifference( lobeVariant( ours, LOBE_ROWS, k * 8 ), variant, variant.length );
		check( `the crown's variant ${ k } moves its cards as tidewater's`, at < 0, `vertex ${ Math.floor( at / 3 ) }` );

	}

} catch ( e ) {

	check( 'the modules load and run under node', false, e?.stack ?? String( e ) );

}
await server.close();

console.log( `verify-plant-shapes: ${ checks } checks, ${ failures.length } failed` );
if ( failures.length ) {

	console.log( `FAIL (${ failures.length })` );
	for ( const f of failures ) console.log( `  ${ f }` );
	process.exit( 1 );

}
console.log( 'PASS' );
process.exit( 0 );
