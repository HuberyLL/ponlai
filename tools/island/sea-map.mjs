// Draws the sea's life on a map from above: where each kind of the floor's life and the swimmers lies, over the swell at the bed.
//
// It answers "where does the sea's life lie, how far out does it reach, and does it follow the
// sea's conditions", from the layout itself rather than from a frame, where the water hides the
// deeper floor: a top-down map of the square the life is laid out in, out to its farthest outcrop
// (packages/island/life/SeaEcology.ts), north up, with
//   - the background: the swell's motion at the bed (`SeaEcology.wave`, dark still, pale stirred),
//     and the land in grey
//   - a dot for every colony of the floor's life by kind (`FloorLife.places`), the rubble's
//     outcrops as rings, and a white point for every swimmer at the scene time
//     (`SeaLife.places`)
//   - the camera
// and prints the counts of each kind. It judges nothing. With `--half` it draws a window of the
// floor instead, to see how the colonies lie together (in stands, along the depths); `--kinds`
// keeps only some kinds on it.
//
// Usage:
//   node tools/island/sea-map.mjs [url] [--q query] [--out file.png] [--size 1400] [--every 1]
//     [--half m --centre x,z] [--kinds a,b]
//
// Options:
//   url          the server (default http://127.0.0.1:5190/, the dev server)
//   --q query    the page's query (default `paused&t=12&dpr=1`); the swimmers are placed at its time
//   --out file   the PNG (artifacts/captures/sea-map-<time>.png)
//   --size n     the map's side in pixels (1400)
//   --every n    draws every n-th colony (1)
//   --half m     draws the square of half width m metres round `--centre` (the whole laid-out
//                square if not given)
//   --centre x,z the window's centre in world metres (0,0)
//   --kinds a,b  draws only these kinds of the floor's life, by name (all); no swimmers then
//
// It loads the page through tools/kit/probe.mjs (a shared slot of the GPU lock) and draws the map
// in the page, on a canvas of its own, from the page's debug handle (`P.floorLife`, `P.seaLife`).
// Exit codes: 0 drawn, 1 the page or the drawing failed, 2 a usage error.

import '../kit/help.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'Usage: node tools/island/sea-map.mjs [url] [--q query] [--out file.png] [--size 1400] [--every 1] [--half m --centre x,z] [--kinds a,b] (--help: the manual)';
const args = process.argv.slice( 2 );
const opt = { url: 'http://127.0.0.1:5190/', q: 'paused&t=12&dpr=1', out: '', size: 1400, every: 1, half: 0, centre: [ 0, 0 ], kinds: null };
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( a === '--q' ) opt.q = args[ ++ i ];
	else if ( a === '--out' ) opt.out = args[ ++ i ];
	else if ( a === '--size' ) opt.size = Number( args[ ++ i ] );
	else if ( a === '--every' ) opt.every = Number( args[ ++ i ] );
	else if ( a === '--half' ) opt.half = Number( args[ ++ i ] );
	else if ( a === '--centre' ) opt.centre = String( args[ ++ i ] ).split( ',' ).map( Number );
	else if ( a === '--kinds' ) opt.kinds = String( args[ ++ i ] ).split( ',' );
	else if ( ! a.startsWith( '--' ) ) opt.url = a;
	else {

		console.error( `unknown option ${ a }\n${ USAGE }` );
		process.exit( 2 );

	}

}
if ( ! ( opt.size > 0 && opt.every >= 1 && opt.q !== undefined && opt.half >= 0 && opt.centre.length === 2 && opt.centre.every( Number.isFinite ) ) ) {

	console.error( USAGE );
	process.exit( 2 );

}
const time = Number( new URLSearchParams( opt.q ).get( 't' ) ?? 12 );
const out = opt.out || path.join( 'artifacts', 'captures', `sea-map-${ Date.now() }.png` );

// The drawing, in the page: returns the PNG as a data URL and the counts.
const draw = `(async () => {
	const S = ${ opt.size }, every = ${ opt.every }, time = ${ time }, half = ${ opt.half }, cx = ${ opt.centre[ 0 ] }, cz = ${ opt.centre[ 1 ] }, only = ${ JSON.stringify( opt.kinds ) };
	const E = P.seaLife.ecology;
	const floor = P.floorLife.places( every ), swim = P.seaLife.places( time );
	const range = half > 0 ? half : Math.max( ...E.outcrops.map( ( o ) => Math.max( Math.abs( o.x ), Math.abs( o.z ) ) ), 120 ) + 10;
	const sc = S / ( 2 * range ), X = ( x ) => S / 2 + ( x - cx ) * sc, Y = ( z ) => S / 2 - ( z - cz ) * sc;
	const c = new OffscreenCanvas( S + 360, S ), g = c.getContext( '2d' );
	g.fillStyle = '#0b1a2c'; g.fillRect( 0, 0, S + 360, S );
	const cell = half > 0 ? 2 * range / 280 : Math.max( 2, Math.round( 2 * range / 200 ) );
	for ( let z = cz - range; z < cz + range; z += cell ) for ( let x = cx - range; x < cx + range; x += cell ) {
		if ( E.coast( x, z ) < 0 ) g.fillStyle = '#5a5a5a';
		else { const w = E.wave( x, z, - E.floor( x, z ) ); g.fillStyle = 'rgb(' + Math.round( 12 + 40 * w ) + ',' + Math.round( 28 + 70 * w ) + ',' + Math.round( 48 + 110 * w ) + ')'; }
		g.fillRect( X( x ), Y( z + cell ), cell * sc + 1, cell * sc + 1 );
	}
	const colours = { thalassia: '#3cc85a', cymodocea: '#9be05a', 'table coral': '#4fd1c5', 'branching coral': '#c878aa', 'massive coral': '#f08c3c', 'soft coral': '#ff5a5a', 'sea fan': '#ff3cc8', 'rock blocks': '#9696aa', urchins: '#6e6e6e', sargassum: '#e0b030', 'sea cucumbers': '#202020', 'giant clams': '#40c8ff' };
	g.save(); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
	const dot = Math.max( 2.4, 0.25 * sc );
	for ( const [ kind, list ] of Object.entries( floor ) ) {
		if ( only && ! only.includes( kind ) ) continue;
		g.fillStyle = colours[ kind ] ?? '#ffffff';
		for ( let k = 0; k < list.length; k += 2 ) g.fillRect( X( list[ k ] ) - dot / 2, Y( list[ k + 1 ] ) - dot / 2, dot, dot );
	}
	g.strokeStyle = '#d0d0e0'; g.lineWidth = 1;
	for ( const o of E.outcrops ) { g.beginPath(); g.arc( X( o.x ), Y( o.z ), Math.max( o.size / 2 * sc, 2 ), 0, Math.PI * 2 ); g.stroke(); }
	g.fillStyle = '#ffffff';
	if ( ! only ) for ( const list of Object.values( swim ) ) for ( let k = 0; k < list.length; k += 2 ) g.fillRect( X( list[ k ] ), Y( list[ k + 1 ] ), 1, 1 );
	const cam = P.camera.position;
	g.fillStyle = '#ffe000'; g.beginPath(); g.arc( X( cam.x ), Y( cam.z ), 6, 0, Math.PI * 2 ); g.fill();
	g.restore();
	g.font = '18px sans-serif'; let y = 30;
	const counts = { ...P.floorLife.counts(), outcrops: E.outcrops.length, swimmers: Object.values( P.seaLife.counts() ).reduce( ( a, b ) => a + b, 0 ) };
	for ( const [ kind, n ] of Object.entries( counts ) ) {
		g.fillStyle = colours[ kind ] ?? ( kind === 'outcrops' ? '#d0d0e0' : '#ffffff' ); g.fillRect( S + 20, y - 12, 14, 14 );
		g.fillStyle = '#e0e0e0'; g.fillText( kind + '  ' + n, S + 44, y ); y += 28;
	}
	g.fillStyle = '#a0b0c8';
	for ( const line of [ '', 'background: the swell at the bed', '(dark still, pale stirred), land grey', 'yellow: the camera', 'half width ' + Math.round( range ) + ' m' ] ) { g.fillText( line, S + 20, y ); y += 24; }
	const blob = await c.convertToBlob( { type: 'image/png' } );
	const bytes = new Uint8Array( await blob.arrayBuffer() );
	let s = ''; for ( let k = 0; k < bytes.length; k += 32768 ) s += String.fromCharCode( ...bytes.subarray( k, k + 32768 ) );
	return { png: btoa( s ), counts };
})()`;

const probe = spawnSync( process.execPath, [ 'tools/kit/probe.mjs', opt.url, '--q', opt.q, '--timeout', '240000', '--frames', '3', '--eval', draw ], { encoding: 'utf8', maxBuffer: 1 << 28 } );
let report;
try {

	report = JSON.parse( probe.stdout );

} catch {

	console.error( probe.stdout?.slice( 0, 2000 ), probe.stderr?.slice( 0, 2000 ) );
	process.exit( 1 );

}
const steps = report.queries?.[ 0 ]?.steps ?? [];
const value = steps.find( ( s ) => s.eval )?.value;
if ( ! value?.png ) {

	console.error( JSON.stringify( report.queries?.[ 0 ]?.errors ?? report, null, 1 ).slice( 0, 2000 ) );
	process.exit( 1 );

}
mkdirSync( path.dirname( out ), { recursive: true } );
writeFileSync( out, Buffer.from( value.png, 'base64' ) );
console.log( out );
console.log( JSON.stringify( value.counts ) );
