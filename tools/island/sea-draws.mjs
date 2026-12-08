// Counts what the sea's life draws at a view: each kind's colonies and triangles, by level.
//
// It answers "what do the sea floor's colonies and the swimmers cost at this view, and which kind
// costs most", from the meshes the frame submits rather than from a timing: for every mesh of the
// floor's fixed life (`P.floorLife.group`, packages/island/life/FloorLife.ts) and of the swimmers
// (`P.seaLife.group`), the instances the frame submits, the triangles of one instance and their
// product, the triangles submitted, which each pass that draws the sea floor (the opaque prepass
// and the opaque scene) submits again. A kind with two levels has two meshes: the far
// level's submits every colony in view and collapses those at the near level in its vertex stage
// (FloorMaterial.ts), so its colonies drawn at the far level are its instances less the near
// level's (within the near list's margin, `FloorLife.update`). The seagrass and the Sargassum are
// drawn as plants (FloorLife.ts `floorPlants`), their counts in the GPU's cull, not here. It prints
// a table, largest first, and the totals, and writes them as JSON with `--json`. It judges nothing.
//
// Usage:
//   node tools/island/sea-draws.mjs [url] [--q query] [--eval js|@file]... [--frames 30] [--json file]
//
// Options:
//   url          the server (default http://127.0.0.1:5190/, the dev server); a production preview
//                needs `debug` in the query
//   --q query    the page's query (default `debug&paused&t=12&dpr=2`, the default view at 4K output)
//   --eval js    runs in the page before the count, after the load: a camera placed by hand, say
//                (needs `camera=free` in the query); repeatable
//   --frames n   frames rendered after the evals before the count (30), so the floor's cells in
//                view and its near lists follow the camera
//   --json file  writes the rows and totals there too
//
// It loads the page through tools/kit/probe.mjs (a shared slot of the GPU lock), at 1920x1080 CSS
// px, DPR from the query (the near levels' switch depends on the render's height).
// Exit codes: 0 counted, 1 the page or the count failed, 2 a usage error.

import '../kit/help.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'Usage: node tools/island/sea-draws.mjs [url] [--q query] [--eval js|@file]... [--frames 30] [--json file] (--help: the manual)';
const args = process.argv.slice( 2 );
const opt = { url: 'http://127.0.0.1:5190/', q: 'debug&paused&t=12&dpr=2', evals: [], frames: 30, json: '' };
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( a === '--q' ) opt.q = args[ ++ i ];
	else if ( a === '--eval' ) opt.evals.push( args[ ++ i ] );
	else if ( a === '--frames' ) opt.frames = Number( args[ ++ i ] );
	else if ( a === '--json' ) opt.json = args[ ++ i ];
	else if ( ! a.startsWith( '--' ) ) opt.url = a;
	else {

		console.error( `unknown option ${ a }\n${ USAGE }` );
		process.exit( 2 );

	}

}
if ( ! ( opt.q !== undefined && opt.frames >= 1 && opt.evals.every( ( e ) => typeof e === 'string' ) ) ) {

	console.error( USAGE );
	process.exit( 2 );

}
const dpr = Number( new URLSearchParams( opt.q ).get( 'dpr' ) ?? 1 );

// The count, in the page: a row per mesh drawn.
const count = `(() => {
	const rows = [];
	const add = ( root, group ) => root.traverse( ( o ) => {
		if ( ! o.isMesh || ! o.visible ) return;
		const g = o.geometry;
		const tris = ( g.index ? g.index.count : g.attributes.position.count ) / 3;
		const n = g.isInstancedBufferGeometry ? g.instanceCount : ( o.isInstancedMesh ? o.count : 1 );
		const lod = g.getAttribute( 'aLod' );
		const level = lod ? ( lod.array[ 0 ] > 0.5 ? 'far' : 'near' ) : '';
		rows.push( { group, name: o.name || o.type, level, instances: n, tris, total: n * tris } );
	} );
	add( P.floorLife.group, 'floor' );
	add( P.seaLife.group, 'swimmers' );
	return rows;
})()`;

const probeArgs = [ 'tools/kit/probe.mjs', opt.url, '--q', opt.q, '--w', '1920', '--h', '1080', '--scale', String( dpr ), '--timeout', '240000', '--frames', '3' ];
for ( const e of opt.evals ) probeArgs.push( '--eval', e );
probeArgs.push( '--frames', String( opt.frames ), '--eval', count );
const probe = spawnSync( process.execPath, probeArgs, { encoding: 'utf8', maxBuffer: 1 << 26 } );
let report;
try {

	report = JSON.parse( probe.stdout );

} catch {

	console.error( probe.stdout?.slice( 0, 2000 ), probe.stderr?.slice( 0, 2000 ) );
	process.exit( 1 );

}
const steps = report.queries?.[ 0 ]?.steps ?? [];
const rows = steps.filter( ( s ) => 'eval' in s ).at( - 1 )?.value;
if ( ! Array.isArray( rows ) ) {

	console.error( JSON.stringify( report.queries?.[ 0 ]?.errors ?? report, null, 1 ).slice( 0, 2000 ) );
	process.exit( 1 );

}
// the far level's colonies drawn at it: its instances less the near level's
const near = new Map( rows.filter( ( r ) => r.level === 'near' ).map( ( r ) => [ r.name, r.instances ] ) );
for ( const r of rows ) r.drawn = r.level === 'far' ? Math.max( r.instances - ( near.get( r.name ) ?? 0 ), 0 ) : r.instances;
rows.sort( ( a, b ) => b.total - a.total );
const sum = ( group ) => rows.filter( ( r ) => ! group || r.group === group ).reduce( ( s, r ) => s + r.total, 0 );
const totals = { floor: sum( 'floor' ), swimmers: sum( 'swimmers' ), all: sum() };
const pad = ( v, n ) => String( v ).padStart( n );
console.log( `${ 'group'.padEnd( 9 ) } ${ 'mesh'.padEnd( 22 ) } ${ 'level'.padEnd( 5 ) } ${ pad( 'instances', 9 ) } ${ pad( 'drawn', 7 ) } ${ pad( 'tris', 6 ) } ${ pad( 'submitted', 10 ) }` );
for ( const r of rows ) {

	if ( r.instances === 0 ) continue;
	console.log( `${ r.group.padEnd( 9 ) } ${ r.name.padEnd( 22 ) } ${ r.level.padEnd( 5 ) } ${ pad( r.instances, 9 ) } ${ pad( r.drawn, 7 ) } ${ pad( r.tris, 6 ) } ${ pad( r.total, 10 ) }` );

}
console.log( `submitted triangles: floor ${ totals.floor }, swimmers ${ totals.swimmers }, all ${ totals.all }` );
if ( opt.json ) {

	mkdirSync( path.dirname( opt.json ), { recursive: true } );
	writeFileSync( opt.json, JSON.stringify( { url: opt.url, q: opt.q, evals: opt.evals, rows, totals }, null, 1 ) );

}
