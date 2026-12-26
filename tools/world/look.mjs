#!/usr/bin/env node
// Pictures of the open world: node tools/world/look.mjs [--out=dir] '<job>' ['<job>' …] or @jobs.json
//
// A job is app/open/Boot.ts's `Job` as JSON, with a name: { "name": "bay", "x": 0, "z": 1500, "over": 1.7, "turn": 0,
// "lift": 0, "hour": 9, "width": 1920, "height": 1080 }. The pictures go to artifacts/world/out/<name>.png, and what each
// answered is printed. { "name": "trees", "peek": "far colours", "layer": 0, "level": 0 } prints a texture of the world's instead.
// It starts its own server and takes the GPU lock.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { launchCapture, reservePage } from '../kit/capture-browser.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';

const args = process.argv.slice( 2 ), root = path.resolve( new URL( '../../', import.meta.url ).pathname ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => a.slice( 2 ).split( '=' ) ) );
if ( given.help !== undefined || ! args.length ) {

	console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 9 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) );
	process.exit( 0 );

}
const jobs = args.filter( ( a ) => ! a.startsWith( '--' ) ).flatMap( ( a ) => a[ 0 ] === '@' ? JSON.parse( readFileSync( a.slice( 1 ), 'utf8' ) ) : [ JSON.parse( a ) ] ), out = path.resolve( root, given.out ?? 'artifacts/world/out' );
const server = await createServer( { root, logLevel: 'error', server: { port: Number( given.port ?? 6460 ), hmr: false, watch: null } } );
let code = 0, browser = null;
try {

	await server.listen();
	const url = `${ server.resolvedUrls.local[ 0 ] }world.html?tool&world=${ given.world ?? 'coast' }`;
	await reservePage( { url } );
	await acquireGpuLock( 'open world', { shared: true, timeout: 7200 } );
	browser = await launchCapture( { viewport: { width: 640, height: 360 }, url } );
	const { page } = browser;
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) console.log( `[${ m.type() }]`, m.text().slice( 0, 1500 ) ); } );
	page.on( 'pageerror', ( e ) => console.log( '[page]', e.stack ?? e.message ) );
	await page.goto( url, { waitUntil: 'domcontentloaded' } );
	await page.waitForFunction( () => window.__WORLD__?.ready, null, { timeout: 90000 } );
	for ( const job of jobs ) {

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
