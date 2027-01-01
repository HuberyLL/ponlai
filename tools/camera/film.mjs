// Films a page: each scene is a few seconds of it, stepped frame by frame, as a clip and a sheet.
//
// It answers how a view, a change of views, a film's move or a body's motion looks: on one page load, with the page's
// own stepper (`loop.step`: a fixed step, no wall clock), so a slow or busy machine films the same as a
// fast one. The numbers of the same motion are tools/camera/verify-camera.mjs's.
//
// Usage:
//   node tools/camera/film.mjs <the page's url> <outDir> --scene "name|seconds|js" [--scene ...] [options]
//   node tools/camera/film.mjs http://127.0.0.1:6400/cameras.html artifacts/film \
//       --scene "house|8|p.still( 'tactical', [ 20, 14, 200 ], 0 ); return ( t ) => p.hand.turn( 1, 0 )"
//
// Options:
//   --scene "name|s|js"  a scene, repeatable. The code runs once before it, with `p` the page's handle
//                        (docs/reference/url-options.md: `cameraPage` of the camera page), and may return
//                        a function of the scene's time (s), called before every frame. The page goes on
//                        from where the scene before left it
//   --scenes <file>      scenes from a file, one a line, the same way (lines that begin with # are left out)
//   --handle <name>      the page's handle; default cameraPage; `adeptPage` for adept.html
//   --only <a,b>         the scenes of these names alone
//   --fps <n>            the clip's frames a second; default 30
//   --step <n>           the page's frames a second, a multiple of the clip's; default 60, or the clip's own
//                        where 60 is no multiple of it (24, a film's)
//   --tiles <n>          pictures on a scene's sheet, spread over its time, its last frame among them; default 12
//   --size <W>x<H>       default 960x540
//   --q "<a&b>"          added to the page's query
//
// Output: `<outDir>/<scene>.mp4` and `<outDir>/<scene>.jpg` (the sheet, read by rows), and with one
// tile only the picture. Stdout: a line per scene, and the page's errors.
//
// It opens one headless page in a profile slot and holds a shared slot of the GPU lock while it films
// (docs/reference/gpu-lock.md). It needs ffmpeg. A page load, then a stepped frame each: a few times
// the scenes' own length.
//
// Exit codes: 0 filmed; 1 a page error or another failure; 2 usage.
import '../kit/help.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';
import { launchCapture, orLost, pngCapturer, reservePage, waitForScene } from '../kit/capture-browser.mjs';
import { pageUrl } from '../kit/page-query.mjs';
import PROJECT from '../project.mjs';

const args = process.argv.slice( 2 ), places = [], scenes = [];
const options = { fps: 30, step: '', tiles: 12, size: '960x540', q: '', only: '', handle: 'cameraPage' };
const usage = ( why ) => { console.error( `film: ${ why } (--help)` ); process.exit( 2 ); };
const scene = ( text ) => {

	const m = text.match( /^([\w-]+)\|([\d.]+)\|(.*)$/s );
	if ( ! m ) usage( `a scene is "name|seconds|js", not '${ text }'` );
	scenes.push( { name: m[ 1 ], seconds: Number( m[ 2 ] ), code: m[ 3 ] } );

};
for ( let i = 0; i < args.length; i ++ ) {

	const key = args[ i ].startsWith( '--' ) ? args[ i ].slice( 2 ) : null;
	if ( key === null ) places.push( args[ i ] );
	else if ( key === 'scene' ) scene( args[ ++ i ] ?? '' );
	else if ( key === 'scenes' ) for ( const line of readFileSync( args[ ++ i ], 'utf8' ).split( '\n' ) ) { if ( line.trim() && ! line.startsWith( '#' ) ) scene( line ); }
	else if ( key in options ) options[ key ] = args[ ++ i ];
	else usage( `unknown option --${ key }` );

}
const [ base, outDir ] = places, [ width, height ] = options.size.split( 'x' ).map( Number ), fps = Number( options.fps ), rate = Number( options.step || ( 60 % fps === 0 ? 60 : fps ) ), tiles = Number( options.tiles );
const wanted = options.only ? scenes.filter( ( s ) => options.only.split( ',' ).includes( s.name ) ) : scenes;
if ( places.length !== 2 || ! wanted.length ) usage( 'an address, a folder and at least one scene' );
if ( ! ( width > 0 && height > 0 ) || ! ( fps > 0 && rate % fps === 0 ) || ! ( tiles > 0 ) ) usage( 'a bad --size, --fps, --step or --tiles' );

const url = `${ base }?paused&t=0${ options.q ? `&${ options.q }` : '' }`;
const errors = [];
let session = null, code = 0;
mkdirSync( outDir, { recursive: true } );
await reservePage( { url } );
await acquireGpuLock( 'page film', { shared: true } );
try {

	session = await launchCapture( { viewport: { width, height }, deviceScaleFactor: 1, url } );
	const page = await orLost( session.page, errors, open( session.page ) );
	const capturer = await pngCapturer( page, { timeout: 60000 } );
	let folder = '';
	await page.exposeFunction( '__film', async ( i ) => writeFileSync( path.join( folder, `${ String( i ).padStart( 5, '0' ) }.png` ), await capturer.capture( null ) ) );
	for ( const { name, seconds, code } of wanted ) {

		const every = rate / fps, frames = Math.max( Math.round( seconds * fps ), 1 ), begun = Date.now();
		folder = mkdtempSync( path.join( outDir, `.${ name }-` ) );
		await page.evaluate( async ( { code, frames, every, rate, handle, own } ) => {

			const s = window[ handle ], each = new Function( 'p', code )( s[ own ] );
			await s.loop.step( {
				frames: frames * every, dt: 1 / rate, clock: 'running', camera: ( k ) => each?.( k / rate ), pace: window.__frameRoom,
				onFrame: async ( k ) => { if ( k % every === 0 ) await window.__film( k / every ); },
			} );

		}, { code, frames, every, rate, handle: PROJECT.page.handle, own: options.handle } );
		const out = path.join( outDir, name ), from = [ '-y', '-loglevel', 'error', '-framerate', String( fps ), '-i', path.join( folder, '%05d.png' ) ];
		if ( frames > 1 ) execFileSync( 'ffmpeg', [ ...from, '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${ out }.mp4` ] );
		const n = Math.min( tiles, frames ), across = n > 9 ? 4 : n > 4 ? 3 : n > 1 ? 2 : 1, step = Math.max( Math.floor( frames / n ), 1 );
		execFileSync( 'ffmpeg', [ ...from, '-vf', `select='not(mod(n+1\\,${ step }))',scale=${ across > 1 ? 480 : width }:-2,tile=${ across }x${ Math.ceil( n / across ) }:padding=4`, '-frames:v', '1', '-q:v', '3', '-update', '1', `${ out }.jpg` ] );
		rmSync( folder, { recursive: true } );
		console.log( `${ name }: ${ seconds } s, filmed in ${ ( ( Date.now() - begun ) / 1000 ).toFixed( 0 ) } s` );

	}

} catch ( error ) {

	console.error( `film: ${ error.message }` );
	code = 1;

} finally {

	await session?.close();
	releaseGpuLock();

}
for ( const e of [ ...new Set( errors ) ].slice( 0, 12 ) ) console.log( e );
process.exit( code || ( errors.some( ( e ) => e.startsWith( 'pageerror' ) ) ? 1 : 0 ) );

async function open( p ) {

	p.on( 'console', ( m ) => { if ( m.type() === 'error' || m.type() === 'warning' ) errors.push( `${ m.type() }: ${ m.text() }` ); } );
	p.on( 'pageerror', ( e ) => errors.push( `pageerror: ${ e.message }` ) );
	await p.goto( pageUrl( url ) );
	await p.waitForFunction( ( g ) => window[ g.handle ]?.[ g.own ] && window[ g.diagnostics ], { ...PROJECT.page, own: options.handle }, { timeout: 240000 } );
	await waitForScene( p, { frames: 4, wait: 0, settle: 0, timeout: 240000 } );
	return p;

}
