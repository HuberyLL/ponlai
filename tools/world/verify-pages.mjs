// Checks that the pages on the small made-up land (packages/world/plain) come up, without an error and with a picture.
//
// It opens the small land by itself (world.html?world=plain), the cameras' yard by day and by night, the motion
// preview, the adepts' arena and, where their files are, the page where a person is made and that of the beasts, paused at a fixed second, waits until the picture is
// gathered, and fails when a page wrote an error or when its picture is one plain colour. It is the quickest look at the whole frame: the land, the light, the sky, guests, their shade and the upscaler,
// with no file but what is in git and the motions.
//
// Usage:
//   node tools/world/verify-pages.mjs [--url http://127.0.0.1:5190/] [--only <name,name>] [--out <folder>]
//
// Options:
//   --url base    a server of this checkout, its root (default http://127.0.0.1:5190/, the dev server)
//   --only a,b    these pages alone, by the names it prints
//   --out folder  keeps the pictures there
//
// Output: a line for each page: how soon it was shown, and what is wrong with it.
//
// GPU lock and browser: one headless page, which holds a shared slot of the GPU lock (docs/reference/gpu-lock.md).
//
// Cost: some ten seconds a page.
//
// Exit codes: 0 every page is right; 1 one is not; 2 bad usage.
import '../kit/help.mjs';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launchCapture, orLost, pngCapturer, reservePage, waitForScene } from '../kit/capture-browser.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';
import { ROOT } from '../kit/root.mjs';
import PROJECT from '../project.mjs';

const PAGES = {
	'land': 'world.html?world=plain&paused&hour=10',
	'yard': 'cameras.html?paused&t=4&shot=tactical&shotAt=0,2,0',
	'yard-night': 'cameras.html?paused&t=4&shot=shoulder&shotAt=0,2,180&hour=22',
	'motion': 'motions.html?paused&motion=free&t=4',
	'adept': 'adept.html?paused&adeptPlays=duel&t=6',
	'create': 'create.html?paused',
	'beasts': 'beasts.html?paused&t=4',
};
/** what no checkout has but one where it was made */
const NEEDS = { create: 'public/people/create/shared.bin', beasts: 'public/beasts/baihu.beast' };
/** a picture of fewer bytes than this for each of its pixels shows nothing */
const PLAIN = 0.02, WIDE = 960, HIGH = 540;

const args = process.argv.slice( 2 ), options = { url: 'http://127.0.0.1:5190/', only: '', out: '' };
const usage = ( why ) => { console.error( `verify-pages: ${ why } (--help)` ); process.exit( 2 ); };
for ( let i = 0; i < args.length; i += 2 ) { const key = args[ i ].replace( /^--/, '' ); if ( ! ( key in options ) || i + 1 >= args.length ) usage( `unknown or empty option ${ args[ i ] }` ); options[ key ] = args[ i + 1 ]; }
const wanted = options.only ? options.only.split( ',' ) : Object.keys( PAGES ).filter( ( name ) => ! NEEDS[ name ] || existsSync( path.join( ROOT, NEEDS[ name ] ) ) );
for ( const name of wanted ) if ( ! PAGES[ name ] ) usage( `no page ${ name } (${ Object.keys( PAGES ).join( ', ' ) })` );
const base = options.url.replace( /\/?$/, '/' );
let session = null, wrong = 0;
await reservePage( { url: base } );
await acquireGpuLock( 'verify-pages', { shared: true } );
try {

	session = await launchCapture( { viewport: { width: WIDE, height: HIGH }, url: base } );
	const { page } = session, errors = [];
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
	page.on( 'pageerror', ( e ) => errors.push( e.message ) );
	const capturer = await pngCapturer( page );
	for ( const name of wanted ) {

		errors.length = 0;
		const from = performance.now();
		let shown = null, bytes = 0;
		try {

			await page.goto( base + PAGES[ name ] );
			await orLost( page, errors, waitForScene( page, { frames: 1, timeout: 240000 } ) );
			shown = ( performance.now() - from ) / 1000;
			await orLost( page, errors, page.waitForFunction( ( g ) => window[ g.diagnostics ].settled, PROJECT.page, { timeout: 60000 } ) );
			const png = await capturer.capture( null );
			bytes = png.length;
			if ( options.out ) { mkdirSync( options.out, { recursive: true } ); writeFileSync( path.join( options.out, `${ name }.png` ), png ); }
			if ( bytes < PLAIN * WIDE * HIGH ) errors.push( 'the picture is empty' );

		} catch ( error ) { errors.push( error.message ); }
		if ( errors.length ) wrong ++;
		console.log( `${ name }: ${ shown === null ? 'never shown' : `shown after ${ shown.toFixed( 1 ) } s` }${ errors.length ? `\n  ${ [ ...new Set( errors ) ].slice( 0, 5 ).map( ( e ) => e.slice( 0, 400 ) ).join( '\n  ' ) }` : ', right' }` );

	}

} finally {

	await session?.close();
	releaseGpuLock();

}
process.exit( wrong ? 1 : 0 );
