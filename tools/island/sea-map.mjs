// Draws the sea's life on a map from above: where each kind of the floor's life and the swimmers lies, over how the coast faces the swell.
//
// It answers "where does the sea's life lie, how far out does it reach, and does it follow the
// sea's conditions", from the layout itself rather than from a frame, where the water hides the
// deeper floor: a top-down map of the square the life is laid out in, out past the reef's bodies
// (packages/island/life/SeaHabitat.ts `reefBox`), north up, with
//   - the background: how much the coast near by faces the swell (`SeaHabitat.reefFacing`, dark
//     sheltered, pale facing it), the reef's bodies in brown and the land in grey
//   - a dot for every colony of the floor's life by kind (`FloorLife.places`), and a white point
//     for every swimmer at the scene time (`SeaLife.places`)
//   - the camera
// and prints the counts of each kind. It judges nothing. With `--half` it draws a window of the
// floor instead, to see how the colonies lie together (in stands, along the depths); `--kinds`
// keeps only some kinds on it.
//
// With `--swimmers` it answers "where may each kind of swimmer go, and where do its groups swim"
// instead: a panel per kind of swimmer (half `--size` on a side) over the same background, with
// the water its course is made in tinted (SeaLife.ts `course.water`: the kinds without a course,
// the whale shark and the jellies, have none), each of its groups' routes as a line (where it
// starts after a load or a jump), its home as a ring (a reef kind's home, where it shelters by
// night, as a square) with the reach it roams in dashed round it, and the panel's title
// giving the groups, the members, the clearance its routes keep from the water's edge and their
// least bend.
//
// Usage:
//   node tools/island/sea-map.mjs [url] [--q query] [--out file.png] [--size 1400] [--every 1]
//     [--half m --centre x,z] [--kinds a,b | --swimmers all|a,b]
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
//   --swimmers all|a,b  a panel per kind of swimmer, all or those whose names start so (above)
//
// It loads the page through tools/kit/probe.mjs (a shared slot of the GPU lock) and draws the map
// in the page, on a canvas of its own, from the page's debug handle (`P.floorLife`, `P.seaLife`).
// Exit codes: 0 drawn, 1 the page or the drawing failed, 2 a usage error.

import '../kit/help.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const USAGE = 'Usage: node tools/island/sea-map.mjs [url] [--q query] [--out file.png] [--size 1400] [--every 1] [--half m --centre x,z] [--kinds a,b | --swimmers all|a,b] (--help: the manual)';
const args = process.argv.slice( 2 );
const opt = { url: 'http://127.0.0.1:5190/', q: 'paused&t=12&dpr=1', out: '', size: 1400, every: 1, half: 0, centre: [ 0, 0 ], kinds: null, swimmers: null };
for ( let i = 0; i < args.length; i ++ ) {

	const a = args[ i ];
	if ( a === '--q' ) opt.q = args[ ++ i ];
	else if ( a === '--out' ) opt.out = args[ ++ i ];
	else if ( a === '--size' ) opt.size = Number( args[ ++ i ] );
	else if ( a === '--every' ) opt.every = Number( args[ ++ i ] );
	else if ( a === '--half' ) opt.half = Number( args[ ++ i ] );
	else if ( a === '--centre' ) opt.centre = String( args[ ++ i ] ).split( ',' ).map( Number );
	else if ( a === '--kinds' ) opt.kinds = String( args[ ++ i ] ).split( ',' );
	else if ( a === '--swimmers' ) opt.swimmers = String( args[ ++ i ] ).split( ',' );
	else if ( ! a.startsWith( '--' ) ) opt.url = a;
	else {

		console.error( `unknown option ${ a }\n${ USAGE }` );
		process.exit( 2 );

	}

}
if ( ! ( opt.size > 0 && opt.every >= 1 && opt.q !== undefined && opt.half >= 0 && opt.centre.length === 2 && opt.centre.every( Number.isFinite ) && ! ( opt.kinds && opt.swimmers ) ) ) {

	console.error( USAGE );
	process.exit( 2 );

}
const time = Number( new URLSearchParams( opt.q ).get( 't' ) ?? 12 );
const out = opt.out || path.join( 'artifacts', 'captures', `sea-map-${ Date.now() }.png` );

// The drawing, in the page: returns the PNG as a data URL and the counts.
const draw = `(async () => {
	const swimmers = ${ JSON.stringify( opt.swimmers ) };
	const S = swimmers ? Math.round( ${ opt.size } / 2 ) : ${ opt.size }, every = ${ opt.every }, time = ${ time }, half = ${ opt.half }, cx = ${ opt.centre[ 0 ] }, cz = ${ opt.centre[ 1 ] }, only = ${ JSON.stringify( opt.kinds ) };
	const E = P.seaLife.habitat;
	const range = half > 0 ? half : Math.max( ...Object.values( E.reefBox ).map( Math.abs ), 120 ) + 10;
	const sc = S / ( 2 * range ), X = ( x ) => S / 2 + ( x - cx ) * sc, Y = ( z ) => S / 2 - ( z - cz ) * sc;
	const cell = half > 0 ? 2 * range / 280 : Math.max( 2, Math.round( 2 * range / 200 ) );
	const background = ( g ) => {
		for ( let z = cz - range; z < cz + range; z += cell ) for ( let x = cx - range; x < cx + range; x += cell ) {
			if ( E.coast( x, z ) < 0 ) g.fillStyle = '#5a5a5a';
			else if ( E.reefInside( x, z ) > 0 ) g.fillStyle = '#4a3a2a';
			else { const w = E.reefFacing( x, z ); g.fillStyle = 'rgb(' + Math.round( 12 + 40 * w ) + ',' + Math.round( 28 + 70 * w ) + ',' + Math.round( 48 + 110 * w ) + ')'; }
			g.fillRect( X( x ), Y( z + cell ), cell * sc + 1, cell * sc + 1 );
		}
	};
	const png = async ( c ) => {
		const blob = await c.convertToBlob( { type: 'image/png' } );
		const bytes = new Uint8Array( await blob.arrayBuffer() );
		let s = ''; for ( let k = 0; k < bytes.length; k += 32768 ) s += String.fromCharCode( ...bytes.subarray( k, k + 32768 ) );
		return btoa( s );
	};
	if ( swimmers ) {
		// a panel per kind of swimmer: its course's water, its groups' routes and homes
		const L = P.seaLife, kinds = L.kinds.filter( ( K ) => swimmers[ 0 ] === 'all' || swimmers.some( ( o ) => K.name.startsWith( o ) ) );
		const base = new OffscreenCanvas( S, S ); background( base.getContext( '2d' ) );
		const hues = [ '#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#f72585', '#b8f2e6', '#ff9f1c', '#c77dff', '#90be6d', '#f8f9fa', '#ffafcc', '#a0c4ff' ];
		const cols = Math.min( 3, kinds.length ), rows = Math.ceil( kinds.length / cols ), T = 44;
		const c = new OffscreenCanvas( cols * S, rows * ( S + T ) ), g = c.getContext( '2d' );
		g.fillStyle = '#0b1a2c'; g.fillRect( 0, 0, c.width, c.height );
		const q = { x: 0, z: 0, y: 0, hx: 0, hz: 1, curve: 0 }, counts = {};
		kinds.forEach( ( K, k ) => {
			const ox = ( k % cols ) * S, oy = Math.floor( k / cols ) * ( S + T ) + T, hue = hues[ k % hues.length ];
			const mine = L.groups.filter( ( h ) => h.kind === K );
			g.save(); g.translate( ox, oy ); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
			g.drawImage( base, 0, 0 );
			if ( K.course ) {
				// faint: the kind's water in the sea; strong: what is left of it clear of its edge by the
				// clearance (probed on a ring of 8), where a route may run
				const course = K.course.water( E ), water = ( x, z ) => E.coast( x, z ) >= 0 && course( x, z ), w = cell / 2, need = mine[ 0 ]?.need ?? 0;
				g.fillStyle = hue;
				for ( let z = cz - range; z < cz + range; z += w ) for ( let x = cx - range; x < cx + range; x += w ) {
					if ( ! water( x, z ) ) continue;
					let clear = true;
					for ( let k = 0; k < 8 && clear; k ++ ) clear = water( x + need * Math.cos( k * Math.PI / 4 ), z + need * Math.sin( k * Math.PI / 4 ) );
					g.globalAlpha = clear ? 0.6 : 0.22;
					g.fillRect( X( x ), Y( z + w ), w * sc + 1, w * sc + 1 );
				}
				g.globalAlpha = 1;
			}
			g.strokeStyle = '#ffffff'; g.lineWidth = 1.6;
			for ( const h of mine ) {
				g.beginPath();
				for ( let s = 0; s <= h.path.length; s += 0.5 ) { h.path.at( s, q ); if ( s === 0 ) g.moveTo( X( q.x ), Y( q.z ) ); else g.lineTo( X( q.x ), Y( q.z ) ); }
				g.stroke();
				if ( h.home ) {
					g.strokeStyle = hue; g.lineWidth = 2;
					if ( h.home.reef && K.night === 'shelter' ) g.strokeRect( X( h.home.x ) - 5, Y( h.home.z ) - 5, 10, 10 );
					else { g.beginPath(); g.arc( X( h.home.x ), Y( h.home.z ), 5, 0, Math.PI * 2 ); g.stroke(); }
					if ( K.ways ) {
						// dashed: the reach it roams in round its home
						g.lineWidth = 1; g.setLineDash( [ 4, 4 ] ); g.beginPath();
						g.arc( X( h.home.x ), Y( h.home.z ), Math.max( K.ways.range, K.ways.roam ?? 0 ) * sc, 0, Math.PI * 2 ); g.stroke();
						g.setLineDash( [] );
					}
					g.strokeStyle = '#ffffff'; g.lineWidth = 1.6;
				}
			}
			g.restore();
			const members = mine.reduce( ( n, h ) => n + h.members.length, 0 );
			counts[ K.name ] = { groups: mine.length, members };
			g.font = '17px sans-serif'; g.fillStyle = hue;
			g.fillText( K.name + ': ' + mine.length + ( mine.length === 1 ? ' group, ' : ' groups, ' ) + members + ( members === 1 ? ' member' : ' members' ), ox + 10, oy - 24 );
			g.fillStyle = '#a0b0c8';
			g.fillText( mine[ 0 ]?.need !== undefined ? 'clear of the edge ' + mine[ 0 ].need.toFixed( 2 ) + ' m, least bend ' + mine[ 0 ].least.toFixed( 2 ) + ' m' + ( K.night ? ', by night: ' + K.night : '' ) : 'no course: its own route' + ( K.night ? ', by night: ' + K.night : '' ), ox + 10, oy - 6 );
		} );
		return { png: await png( c ), counts };
	}
	const floor = P.floorLife.places( every ), swim = P.seaLife.places( time );
	const c = new OffscreenCanvas( S + 360, S ), g = c.getContext( '2d' );
	g.fillStyle = '#0b1a2c'; g.fillRect( 0, 0, S + 360, S );
	background( g );
	const colours = { enhalus: '#3cc85a', 'table coral': '#4fd1c5', 'branching coral': '#c878aa', sargassum: '#e0b030' };
	g.save(); g.beginPath(); g.rect( 0, 0, S, S ); g.clip();
	const dot = Math.max( 2.4, 0.25 * sc );
	for ( const [ kind, list ] of Object.entries( floor ) ) {
		if ( only && ! only.includes( kind ) ) continue;
		g.fillStyle = colours[ kind ] ?? '#ffffff';
		for ( let k = 0; k < list.length; k += 2 ) g.fillRect( X( list[ k ] ) - dot / 2, Y( list[ k + 1 ] ) - dot / 2, dot, dot );
	}
	g.fillStyle = '#ffffff';
	if ( ! only ) for ( const list of Object.values( swim ) ) for ( let k = 0; k < list.length; k += 2 ) g.fillRect( X( list[ k ] ), Y( list[ k + 1 ] ), 1, 1 );
	const cam = P.camera.position;
	g.fillStyle = '#ffe000'; g.beginPath(); g.arc( X( cam.x ), Y( cam.z ), 6, 0, Math.PI * 2 ); g.fill();
	g.restore();
	g.font = '18px sans-serif'; let y = 30;
	const counts = { ...P.floorLife.counts(), 'reef homes': E.heads.length, swimmers: Object.values( P.seaLife.counts() ).reduce( ( a, b ) => a + b, 0 ) };
	for ( const [ kind, n ] of Object.entries( counts ) ) {
		g.fillStyle = colours[ kind ] ?? '#ffffff'; g.fillRect( S + 20, y - 12, 14, 14 );
		g.fillStyle = '#e0e0e0'; g.fillText( kind + '  ' + n, S + 44, y ); y += 28;
	}
	g.fillStyle = '#a0b0c8';
	for ( const line of [ '', 'background: the coast facing the swell', '(dark sheltered, pale facing), reef brown, land grey', 'yellow: the camera', 'half width ' + Math.round( range ) + ' m' ] ) { g.fillText( line, S + 20, y ); y += 24; }
	return { png: await png( c ), counts };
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
