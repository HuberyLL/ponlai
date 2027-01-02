// Checks that every shader and pipeline of the open world's frame can be made, on the pages themselves and without drawing.
//
// tools/render/verify-shaders.mjs reads the shaders from the source; those whose parts only the running page knows it
// leaves out, and it is no compiler. This opens the pages in a browser whose graphics card is handed nothing: what a page asks
// for is compiled, made into a pipeline and written into passes, all of which the browser looks at, and `submit` then
// lets it fall. So it takes no turn on the card and can run beside whatever draws. What is read back is 0, so the sky is
// told to have some light: without it there is no sun, and what the sun's shade is made by would never be asked for.
//
// It opens the small land (world.html?world=plain) with a person and all that can happen in it, the cooked world with
// people, a fire, water and ice where there is one, each by day, in rain and at night, and the pages that stand on the small land.
// It then plants a name declared twice in one shader and fails unless the browser finds it.
//
// Usage:
//   node tools/world/verify-compiles.mjs [--only <name,name>]
//
// Options:
//   --only a,b    these pages alone, by the names it prints
//
// Output: a line for each page: how many pipelines it made, how long that took, and what the browser found.
//
// GPU lock and browser: a headless browser, three pages at a time. It holds no lock, for nothing is drawn.
//
// Cost: about two minutes; more while the machine is busy.
//
// Exit codes: 0 nothing found; 1 a fault found, a page that did not come up, or the planted fault missed; 2 bad usage.
import '../kit/help.mjs';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { WORLD } from '../../packages/world/data.ts';
import { ROOT } from '../kit/root.mjs';
import PROJECT from '../project.mjs';

const has = ( file ) => existsSync( path.join( ROOT, file ) ), all = ( ...kinds ) => `&happens=${ encodeURIComponent( JSON.stringify( kinds.map( ( kind ) => ( { kind } ) ) ) ) }`;
const SOME = has( 'public/people/p05.bin' ) ? '&people=p05' : '';
const SPOTS = { land: { x: 0, z: 6 }, great: { x: - 4008, z: 4392 }, planted: { x: 0, z: 6 } };
const PAGES = {
	planted: `world.html?tool&world=plain${ all( 'stoneFalls' ) }`,
	land: `world.html?tool&world=plain${ SOME }${ all( 'metal@blade', 'wood@ring', 'earth@wave', 'wind@stream', 'thunder@ball', 'poison@ring', 'blaze@ball', 'fire@phoenix', 'stoneFalls', 'swords', 'aura', 'gate', 'wyrm', 'phoenix' ) }`,
	...( has( `artifacts/world/${ WORLD }/world.json` ) ? { great: `world.html?tool&world=${ WORLD }${ SOME }${ all( 'campfire', 'water@stream', 'ice@wave' ) }` } : {} ),
	cameras: 'cameras.html',
	adept: 'adept.html',
	motions: 'motions.html',
	...( has( 'public/people/create/shared.bin' ) ? { create: 'create.html' } : {} ),
	// ( straight on, only the one that is followed is there: hair, then scales and fins, then feathers and what burns on them )
	...( has( 'public/beasts/baihu.coat' ) ? { beasts: 'beasts.html?beastGoes=walk', scales: 'beasts.html?beast=loong&beastGoes=walk', feathers: 'beasts.html?beast=phoenix&beastGoes=walk' } : {} ),
};
/** the sun casts no shade in rain, and the moon only at night: each is a frame of its own */
const SKIES = [ [ 10, 'fair' ], [ 10, 'rain' ], [ 22, 'fair' ] ];
/** where the planted fault goes: a shader that only the running page puts together */
const PLANTED = { file: 'packages/world/guests/cast.wgsl', line: 'let deep = min( at.z, 1.0 );', says: /redeclaration/ };
const TOGETHER = 3;
/** a page has asked for all it draws with after so many pictures, once it has asked for nothing new for so long, ms; and it has so long to come up, on a busy machine too */
const PICTURES = 24, QUIET = 8000, PATIENCE = 180000;

const args = process.argv.slice( 2 ), only = args[ 0 ] === '--only' ? args[ 1 ]?.split( ',' ) : null;
const wrong_ = args.length && ! only ? args[ 0 ] : only?.find( ( n ) => ! PAGES[ n ] );
if ( wrong_ ) { console.error( `verify-compiles: unknown ${ wrong_ } (${ Object.keys( PAGES ).join( ', ' ) }; --help)` ); process.exit( 2 ); }

const server = await createServer( { root: ROOT, logLevel: 'error', server: { port: 6700, hmr: false, watch: { ignored: [ '**' ] } } } );
await server.listen();
const browser = await chromium.launch( { channel: 'chromium', headless: true, args: [ '--enable-unsafe-webgpu' ] } );

/** What the browser says of one page's shaders and passes. */
async function looked( name ) {

	const page = await browser.newPage( { viewport: { width: 320, height: 180 } } ), said = new Set(), from = performance.now();
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) said.add( m.text() ); } );
	page.on( 'pageerror', ( e ) => said.add( e.message ) );
	if ( name === 'planted' ) await page.route( ( url ) => url.pathname === `/${ PLANTED.file }`, async ( route ) => {

		const answer = await route.fetch(), text = await answer.text();
		await route.fulfill( { response: answer, body: text.replace( PLANTED.line, `${ PLANTED.line } ${ PLANTED.line }` ) } );

	} );
	await page.addInitScript( () => {

		GPUQueue.prototype.submit = () => {};
		window.__made = 0;
		for ( const kind of [ 'createComputePipeline', 'createComputePipelineAsync', 'createRenderPipeline', 'createRenderPipelineAsync' ] ) {

			const make = GPUDevice.prototype[ kind ];
			GPUDevice.prototype[ kind ] = function ( what ) { window.__made ++; return make.call( this, what ); };

		}
		const ask = GPUAdapter.prototype.requestDevice;
		GPUAdapter.prototype.requestDevice = async function ( what ) {

			const device = await ask.call( this, what );
			device.addEventListener( 'uncapturederror', ( e ) => console.error( e.error.message ) );
			return device;

		};

	} );
	/** Has what is read back of the sky say that there is light in it. */
	const shine = () => page.evaluate( () => {

		const kit = ( window.__WORLD__ ?? window.__PONLAI__ )?.world?.kit;
		if ( ! kit || kit.shines ) return;
		const read = kit.read.bind( kit );
		kit.shines = true;
		kit.read = async ( buffer, ...part ) => {

			const got = await read( buffer, ...part );
			if ( /panorama|heavens|grade|moon/.test( buffer.label ) ) new Float32Array( got ).fill( 0.2 );
			return got;

		};

	} );
	try {

		await page.goto( server.resolvedUrls.local[ 0 ] + PAGES[ name ], { waitUntil: 'domcontentloaded' } );
		if ( SPOTS[ name ] ) {

			await page.waitForFunction( () => window.__WORLD__?.ready, null, { timeout: PATIENCE } );
			await shine();
			for ( const [ hour, weather ] of name === 'planted' ? SKIES.slice( 0, 1 ) : SKIES ) {

				const job = { ...SPOTS[ name ], hour, weather, turn: - 0.7, angle: 55, width: 320, height: 180, scale: 0.6, frames: 24 };
				await page.evaluate( ( j ) => window.__WORLD__.shoot( j ).then( () => {}, () => {} ), job );

			}

		} else {

			let had = 0, since = performance.now();
			for ( ;; ) {

				await page.waitForTimeout( 250 );
				await shine();
				const [ pictures, made ] = await page.evaluate( ( d ) => [ window[ d ]?.frame ?? 0, window.__made ], PROJECT.page.diagnostics ), now = performance.now();
				if ( made !== had ) { had = made; since = now; }
				if ( pictures >= PICTURES && now - since > QUIET ) break;
				if ( now - from > PATIENCE ) throw new Error( `it drew ${ pictures } pictures in ${ PATIENCE / 1000 } s` );

			}

		}

	} catch ( error ) { said.add( error.message ); }
	const made = await page.evaluate( () => window.__made ).catch( () => 0 );
	if ( ! made ) said.add( 'it made no pipeline' );
	await page.close();
	return { name, made, said: [ ...said ], took: ( performance.now() - from ) / 1000 };

}

let wrong = 0;
const left = only ?? Object.keys( PAGES );
await Promise.all( Array.from( { length: TOGETHER }, async () => {

	for ( let name = left.shift(); name; name = left.shift() ) {

		const { made, said, took } = await looked( name ), found = said.some( ( s ) => PLANTED.says.test( s ) ), right = name === 'planted' ? found : said.length === 0;
		if ( ! right ) wrong ++;
		console.log( `${ name }: ${ made } pipelines, ${ took.toFixed( 0 ) } s, ${ right ? name === 'planted' ? 'the planted fault is found' : 'right' : name === 'planted' ? 'THE PLANTED FAULT IS MISSED' : 'WRONG' }` );
		if ( name !== 'planted' ) for ( const s of said.slice( 0, 6 ) ) console.log( `  ${ s.slice( 0, 600 ).trim().replaceAll( '\n', '\n    ' ) }` );

	}

} ) );
await browser.close();
await server.close();
process.exit( wrong ? 1 : 0 );
