#!/usr/bin/env node
// Pictures of the open world: node tools/world/look.mjs [--out=dir] '<job>' ['<job>' …] or @jobs.json
//
// A job is demos/open/Boot.ts's `Job` as JSON, with a name: { "name": "bay", "x": 0, "z": 1500, "over": 1.7, "turn": 0,
// "lift": 0, "hour": 9, "width": 1920, "height": 1080 }. The pictures go to artifacts/world/out/<name>.png, and what each
// answered is printed. { "name": "trees", "peek": "far colours", "layer": 0, "level": 0 } prints a texture of the world's instead.
// With "keep": n it is a film: the eye goes on to the job's "to" in "frames" pictures, every n-th is kept as <name>/m<k>.png, and as
// s<k>.png once more after standing there, but for "stands": false. "js" is run in the page before a job, to turn a part off.
// With "stops": n it is measured how steady the picture is on that way ( demos/open/Ruler.ts ): the share, in hundredths, that leaps by more
// than 2, 4, 8, 16 and 32 of 255 from one stop to the next; <name>/where.png shows where, and with "keep" also the two worst.
// With "by": [ "upscaler", "truth" ] the way to "to" is gone once as it is shown and once with what that is measured against ( packages/world/picture/Gathers.ts ), every
// "keep"-th kept as <name>/<way>/<number>.png; the truth is the plain mean of "means" pictures that stand still, and none before "from" is kept.
// "clock": true tells how long the graphics card takes for each pass, by its own clock. Where every job is one, the card is taken alone.
// With "without": [ "shade: ", "march: |light: fog" ] what each of these adds to a picture too: the passes whose labels begin so are left out of every other picture.
// --with=<part of the page's address>, such as balls, puts there what the page can put there ( demos/open/Boot.ts ).
// --far leaves out the light round the eye ( packages/world/light/Around.ts ): all is lit as what lies far off.
// It starts its own server and takes the GPU lock. --browser=<path> runs another browser than the kit's, in a profile of its own.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { LAUNCH_ARGS, launchCapture, reservePage } from '../kit/capture-browser.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';

const args = process.argv.slice( 2 ), root = path.resolve( new URL( '../../', import.meta.url ).pathname ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => a.slice( 2 ).split( /=(.*)/s ) ) );
if ( given.help !== undefined || ! args.length ) {

	console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 19 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) );
	process.exit( 0 );

}
const jobs = args.filter( ( a ) => ! a.startsWith( '--' ) ).flatMap( ( a ) => a[ 0 ] === '@' ? JSON.parse( readFileSync( a.slice( 1 ), 'utf8' ) ) : [ JSON.parse( a ) ] ), out = path.resolve( root, given.out ?? 'artifacts/world/out' );
// ( nothing is watched: `watch: null` would leave what the project's own settings say, and a long run then fills its memory with what lies in artifacts/ )
const server = await createServer( { root, logLevel: 'error', server: { port: Number( given.port ?? 6460 ), hmr: false, watch: { ignored: [ '**' ] } } } );
let code = 0, browser = null;
try {

	await server.listen();
	const url = `${ server.resolvedUrls.local[ 0 ] }world.html?tool&world=${ given.world ?? 'coast' }${ given.far === undefined ? '' : '&far' }${ given.with ? `&${ given.with }` : '' }`;
	await reservePage( { url } );
	await acquireGpuLock( 'open world', { shared: ! jobs.every( ( j ) => j.clock ), timeout: 7200 } );
	// ( the place among the open pages is held all the same )
	browser = given.browser ? await chromium.launchPersistentContext( path.join( root, 'artifacts/world/browser' ), { headless: true, executablePath: given.browser, args: LAUNCH_ARGS, viewport: { width: 640, height: 360 } } ) : await launchCapture( { viewport: { width: 640, height: 360 }, url } );
	const page = browser.page ?? browser.pages()[ 0 ];
	console.log( await page.evaluate( () => navigator.userAgent.replace( /.*(Chrome\S+).*/, '$1' ) ) );
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) console.log( `[${ m.type() }]`, m.text().slice( 0, 1500 ) ); } );
	page.on( 'pageerror', ( e ) => console.log( '[page]', e.stack ?? e.message ) );
	await page.goto( url, { waitUntil: 'domcontentloaded' } );
	await page.waitForFunction( () => window.__WORLD__?.ready, null, { timeout: 90000 } );
	let into = out;
	await page.exposeFunction( '__TAKE__', ( name, png ) => { const file = path.join( into, `${ name }.png` ); mkdirSync( path.dirname( file ), { recursive: true } ); writeFileSync( file, Buffer.from( png, 'base64' ) ); } );
	for ( const job of jobs ) {

		if ( job.js ) await page.evaluate( job.js );
		if ( job.clock ) {

			const told = Object.entries( await page.evaluate( ( j ) => window.__WORLD__.time( j ), job ) ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] );
			console.log( job.name, told.map( ( [ k, v ] ) => `${ k } ${ v.toFixed( 2 ) }` ).join( '; ' ) );
			continue;

		}
		if ( job.by ) {

			const t0 = Date.now();
			into = path.join( out, job.name );
			console.log( job.name, await page.evaluate( ( j ) => window.__WORLD__.beside( j ), job ), `pictures, ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
			continue;

		}
		if ( job.stops ) {

			const t0 = Date.now(), { shares, where, worst, at, missing } = await page.evaluate( ( j ) => window.__WORLD__.measure( j ), job ), to = path.join( out, job.name ), of = ( k, pick ) => pick( shares.map( ( s ) => s[ k ] ) ).toFixed( 3 );
			mkdirSync( to, { recursive: true } );
			writeFileSync( path.join( to, 'where.png' ), Buffer.from( where, 'base64' ) );
			worst.forEach( ( p, k ) => writeFileSync( path.join( to, `worst${ k }.png` ), Buffer.from( p, 'base64' ) ) );
			writeFileSync( path.join( to, 'shares.json' ), JSON.stringify( shares ) );
			console.log( job.name.padEnd( 16 ), 'mean', [ 0, 1, 2, 3, 4 ].map( ( k ) => of( k, ( v ) => v.reduce( ( a, b ) => a + b, 0 ) / v.length ) ).join( ' ' ), '| most', [ 0, 1, 2, 3, 4 ].map( ( k ) => of( k, ( v ) => Math.max( ...v ) ) ).join( ' ' ), `${ worst.length ? `| worst stop ${ at }` : '' }${ missing ? `, ${ missing } on their way` : '' } ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
			continue;

		}
		if ( job.keep ) {

			const t0 = Date.now();
			into = path.join( out, job.name );
			console.log( job.name, JSON.stringify( await page.evaluate( ( j ) => window.__WORLD__.film( j ), job ) ), `${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );
			continue;

		}
		const t0 = Date.now(), { png, ...told } = await page.evaluate( ( j ) => j.peek ? window.__WORLD__.peek( j.peek, j.layer, j.level ) : window.__WORLD__.shoot( j ), job ), file = path.join( out, `${ job.name }.png` );
		mkdirSync( path.dirname( file ), { recursive: true } );
		writeFileSync( file, Buffer.from( png, 'base64' ) );
		console.log( job.name, JSON.stringify( told ), `${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 1 ) } s` );

	}

} catch ( error ) {

	console.log( String( error.stack ?? error ).slice( 0, 4000 ) );
	code = 1;

} finally {

	await browser?.close().catch( () => {} );
	releaseGpuLock();
	await server.close();
	process.exit( code );

}
