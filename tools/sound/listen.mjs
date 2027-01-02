// Tells what is heard in the open world, and how loudly, at one place after another ( demos/open/Heard.ts ): for who cannot listen, or asks why something is not heard.
//
// It opens the page as a player does, one place after another, wakes its sound by a key, and writes down every half second what sounds there: each by how many
// decibels it has at the ear and how loud it is played under the loudest a speaker can give, `>` and `<` for right and left, `^` and `v` for ahead and behind, `o` for all round.
//
// Usage:
//   node tools/sound/listen.mjs [--world=name] [--out=dir] '<job>' ['<job>' …]
//
// Options:
//   <job>         as JSON: { "name": "river", "at": "x=-146&z=390&turn=4.15&hour=10", "seconds": 8, "keys": [ [ 2, "KeyW", 3 ], [ 5, "KeyG" ] ] }. `at`: what
//                 the page's address says ( docs/reference/url-options.md ). `keys`: after so many seconds a key is pressed, and held for so many
//   --world=name  the cooked world ( default packages/world/land/format.ts `WORLD` )
//   --out=dir     where the pictures of the page with its panel go ( default artifacts/sound )
//
// Output: for each job a line for every half second in which something changed, the loudest first, and <name>.png at its end. What goes wrong in the page is
// written out the first time, and counted in the end.
//
// GPU lock and browser: takes a place among the pages and a shared slot of the lock. Cost: about half a minute for each place.
//
// Exit codes: 0 done; 1 the page failed, or some sound has no recording; 2 no job.
import '../kit/help.mjs';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { WORLD } from '../../packages/world/data.ts';
import { LAUNCH_ARGS, launchCapture, reservePage } from '../kit/capture-browser.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';

const args = process.argv.slice( 2 ), option = ( name, or ) => args.find( ( a ) => a.startsWith( `--${ name }=` ) )?.slice( name.length + 3 ) ?? or, jobs = args.filter( ( a ) => ! a.startsWith( '--' ) ).map( ( a ) => JSON.parse( a ) );
if ( ! jobs.length ) { console.error( 'listen: say where, as JSON ( --help )' ); process.exit( 2 ); }
const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), out = path.resolve( root, option( 'out', 'artifacts/sound' ) );
mkdirSync( out, { recursive: true } );
const server = await createServer( { root, logLevel: 'error', server: { port: 6473, hmr: false, watch: { ignored: [ '**' ] } } } );
/** what went wrong, and how often */
const wrongs = new Map(), wrong = ( says ) => { if ( ! wrongs.has( says ) ) console.log( says ); wrongs.set( says, ( wrongs.get( says ) ?? 0 ) + 1 ); };
let browser = null, code = 0;
try {

	await server.listen();
	const url = `${ server.resolvedUrls.local[ 0 ] }world.html?sound&world=${ option( 'world', WORLD ) }`;
	await reservePage( { url } );
	await acquireGpuLock( 'sound in the open world', { shared: true, timeout: 7200 } );
	browser = await launchCapture( { viewport: { width: 1280, height: 720 }, url, args: LAUNCH_ARGS } );
	const { page } = browser;
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) wrong( `[error] ${ m.text().slice( 0, 2000 ) }` ); } );
	page.on( 'pageerror', ( e ) => { wrong( `[page] ${ e.stack ?? e.message }` ); code = 1; } );
	for ( const { name, at, seconds = 6, keys = [] } of jobs ) {

		await page.goto( `${ url }&${ at }`, { waitUntil: 'domcontentloaded', timeout: 240000 } );
		// ( the land is there: the page says what its keys do, or with an interface it shows its picture )
		await page.waitForFunction( () => window.__HEARD__ && ( new URLSearchParams( location.search ).has( 'ui' ) ? [ ...document.querySelectorAll( 'canvas' ) ].some( ( c ) => c.style.opacity === '1' ) : document.getElementById( 'says' ).textContent.includes( 'walk' ) ), null, { timeout: 240000 } );
		await page.keyboard.press( 'KeyX' );
		await page.waitForFunction( () => window.__HEARD__.hearing?.now > 0.1, null, { timeout: 30000 } );
		console.log( `\n${ name }   ${ at }` );
		const from = await page.evaluate( () => window.__HEARD__.hearing.now ), left = [ ...keys ].sort( ( a, b ) => a[ 0 ] - b[ 0 ] ), held = [];
		for ( let s = 0, said = ''; s < seconds; ) {

			while ( left.length && left[ 0 ][ 0 ] <= s ) { const [ , key, long = 0.1 ] = left.shift(); await page.keyboard.down( key ); held.push( [ s + long, key ] ); }
			for ( const one of held.filter( ( [ until ] ) => until <= s ) ) { await page.keyboard.up( one[ 1 ] ); held.splice( held.indexOf( one ), 1 ); }
			const { now, line, missing } = await page.evaluate( tells );
			if ( line !== said ) console.log( `${ ( now - from ).toFixed( 1 ).padStart( 5 ) } s  ${ line }` );
			if ( missing.length ) { console.log( `no recording of ${ missing.join( ', ' ) }` ); code = 1; }
			said = line;
			s = now - from;
			await page.waitForTimeout( 450 );

		}
		for ( const [ , key ] of held ) await page.keyboard.up( key );
		await page.screenshot( { path: path.join( out, `${ name }.png` ) } );

	}

} catch ( error ) {

	console.log( String( error.stack ?? error ).slice( 0, 4000 ) );
	code = 1;

} finally {

	for ( const [ says, many ] of wrongs ) console.log( `${ many } times: ${ says.split( '\n' )[ 0 ] }` );
	await Promise.race( [ browser?.close().catch( () => {} ), new Promise( ( done ) => { setTimeout( done, 45000 ); } ) ] );
	releaseGpuLock();
	void server.close();
	process.exit( code );

}

/** Runs in the page: what is heard just now. */
function tells() {

	const { hearing, speakers, missing } = window.__HEARD__, heard = hearing.soundings.filter( ( one ) => one.heard && one.from <= hearing.now ).sort( ( a, b ) => b.comes - a.comes ), out = speakers.metered( 'all' ), set = Object.entries( hearing.volumes ).filter( ( [ , v ] ) => v !== 100 ).map( ( one ) => one.join( ' ' ) ).join( ', ' );
	const where = ( { at, pointed, way: [ right, , behind ] } ) => ! at || pointed < 0.2 ? 'o' : Math.abs( right ) > Math.abs( behind ) ? right > 0 ? '>' : '<' : behind > 0 ? 'v' : '^';
	return { now: hearing.now, missing: [ ...missing ], line: `world ${ hearing.loudness.toFixed( 0 ) } dB, used to ${ hearing.used.toFixed( 0 ) }, out ${ out.level.toFixed( 0 ) } peak ${ out.peak.toFixed( 0 ) }${ set && `, volumes ${ set }` } | ${ heard.slice( 0, 9 ).map( ( one ) => `${ one.name }${ where( one ) } ${ one.sound.group === 'music' ? '' : `${ one.level.toFixed( 0 ) }→` }${ one.comes.toFixed( 0 ) }` ).join( '  ' ) }${ heard.length > 9 ? `  and ${ heard.length - 9 } more` : '' }` };

}
