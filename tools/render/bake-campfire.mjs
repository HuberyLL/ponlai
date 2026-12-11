// Bakes the campfire's flame and smoke into a looping volume sequence the render pipeline plays back.
//
// The campfire (packages/render/fire/Campfires.ts) plays back a fluid simulation baked once:
// threejs-fire-pro's campfire preset (Dan Greenheck, MIT), run here in its own editor, read back as
// dense fields and packed into public/effects/campfire.bin. fire-pro and its WGSL stay outside the
// shipped code: this tool loads it from a clone given on the command line, in a page of its own.
//
// Usage:
//   node tools/render/bake-campfire.mjs record [--fire-pro <dir>] [--out <dir>] [--warm <steps>]
//     [--frames <n>] [--every <steps>] [--wind] [--shots] [--port <n>]
//   node tools/render/bake-campfire.mjs pack [--out <dir>] [--asset <file>] [options of pack below]
//
// Options:
//   record             runs the simulation and writes its frames to <out>/raw/
//   pack               packs <out>/raw/ into the asset (no browser, no GPU)
//   --fire-pro <dir>   a clone of https://github.com/dgreenheck/threejs-fire-pro (default
//                      artifacts/ext/threejs-fire-pro of the main checkout); read only
//   --out <dir>        the bake's working folder (default artifacts/campfire-bake)
//   --warm <steps>     simulation steps (1/60 s) before the first frame (default 480)
//   --frames <n>       frames recorded (default 240)
//   --every <steps>    steps between frames (default 2: 30 frames a second)
//   --wind             keep the preset's wind force (default off: the flame stands upright, and
//                      the playback leans it by the scene's wind)
//   --shots            also screenshots fire-pro's own rendering (night and day, near and far) into
//                      <out>/fire-pro/, for comparison with the playback
//   --port <n>         the port of its own Vite server (default 5631)
//   --asset <file>     the packed file (default public/effects/campfire.bin)
//   --loop <frames>    the loop's length in frames (default 120: 4 s)
//   --fade <frames>    the crossfade that closes the loop (default 30)
//   --width <m>        the kept box's width in x and z, centred on the fire (default 2.4)
//   --height <m>       the kept box's height from the ground (default 4.8)
//   --edge <m>         the smoke's fade inside the box's sides and top (default 0.6)
//
// What it does. record builds fire-pro's editor runtime on the campfire preset in headless Chrome
// (tools/render/bake-campfire/page.mjs, whose header gives the read-back), steps it `--warm` steps
// to a steady fire, then reads its fields every `--every` steps: the heat and the flame lifetime of
// fire-pro's fine cells (5 cm) and its smoke on the coarse lattice (10 cm), as half floats over a
// fixed box (3.2 x 6.4 x 3.2 m, the fire's foot at its bottom centre). pack turns them into the
// asset; the format is Campfires.ts's header (The asset).
//
// Output: record prints its progress and each tenth frame's flame and smoke bounds, and writes
// <out>/raw/frame-NNNN.bin, <out>/raw/meta.json and, with --shots, <out>/fire-pro/*.png. pack
// prints the box it keeps, the loop and the asset's size, and writes the asset and
// <out>/pack.json (the per-frame light).
//
// GPU lock and browser: record takes the GPU lock shared (docs/reference/gpu-lock.md) and opens
// headless Chrome (CHROME_PATH, else Playwright's Chromium), served from its own Vite server over the
// repository and the clone on 127.0.0.1. pack takes neither.
//
// Cost: record about a minute per hundred frames; pack seconds.
//
// Exit codes: 0 done; 1 an error (the page's, a missing clone or recording).
import '../kit/help.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from '../kit/root.mjs';

const args = process.argv.slice( 2 );
const command = args[ 0 ];
const option = ( name, fallback ) => {

	const i = args.indexOf( name );
	return i < 0 ? fallback : args[ i + 1 ];

};
const flag = ( name ) => args.includes( name );
// the main checkout's root (a worktree's git common directory's parent), where artifacts/ext lives
function mainRoot() {

	const git = path.join( ROOT, '.git' );
	if ( existsSync( git ) && readFileSync( git, 'utf8' ).startsWith( 'gitdir:' ) ) {

		const dir = readFileSync( git, 'utf8' ).slice( 7 ).trim();
		return path.resolve( dir, '..', '..', '..' );

	}
	return ROOT;

}
const OUT = path.resolve( option( '--out', path.join( ROOT, 'artifacts', 'campfire-bake' ) ) );
const RAW = path.join( OUT, 'raw' );

// fire-pro's fine voxels kept (5 cm): x and z centred on the fire, y from the ground up
const BOX = { origin: [ - 32, 0, - 32 ], size: [ 64, 128, 64 ] };
// fire-pro's views for the comparison shots: near (the preset's own camera's distance) and far (a
// game camera's), the fire's foot at the origin
const SHOTS = [
	{ name: 'near', eye: [ - 3.4, 1.7, 4.4 ], target: [ 0, 0.9, 0 ], fov: 44 },
	{ name: 'far', eye: [ - 22, 24, 28 ], target: [ 0, 0.6, 0 ], fov: 27 },
];

async function record() {

	const clone = path.resolve( option( '--fire-pro', path.join( mainRoot(), 'artifacts', 'ext', 'threejs-fire-pro' ) ) );
	if ( ! existsSync( path.join( clone, 'editor', 'runtime.ts' ) ) ) throw new Error( `no fire-pro clone at ${ clone }` );
	const warm = Number( option( '--warm', 480 ) ), count = Number( option( '--frames', 240 ) ), every = Number( option( '--every', 2 ) );
	mkdirSync( RAW, { recursive: true } );
	const { createServer } = await import( 'vite' );
	const { chromium } = await import( 'playwright' );
	const { acquireGpuLock } = await import( '../kit/gpu-lock.mjs' );
	const PAGE = '<!doctype html><html><head><link rel="icon" href="data:,"></head><body>'
		+ '<script type="module">import \'/tools/render/bake-campfire/page.mjs\';</script></body></html>';
	const server = await createServer( {
		root: ROOT, configFile: false, logLevel: 'error',
		resolve: { alias: { '@fire-pro': clone }, dedupe: [ 'three' ] },
		optimizeDeps: { noDiscovery: true, include: [ 'three', 'three/webgpu', 'three/tsl' ] },
		server: { host: '127.0.0.1', port: Number( option( '--port', 5631 ) ), strictPort: true, fs: { allow: [ ROOT, clone ] } },
		plugins: [ { name: 'bake-campfire', configureServer( vite ) {

			vite.middlewares.use( '/__bake-campfire/page', async ( _req, res ) => {

				res.setHeader( 'Content-Type', 'text/html' );
				res.end( await vite.transformIndexHtml( '/__bake-campfire/page', PAGE ) );

			} );
			vite.middlewares.use( '/__bake-campfire/frame', ( req, res ) => {

				const index = Number( new URL( req.url, 'http://x' ).searchParams.get( 'index' ) );
				const parts = [];
				req.on( 'data', ( part ) => parts.push( part ) );
				req.on( 'end', () => {

					writeFileSync( path.join( RAW, `frame-${ String( index ).padStart( 4, '0' ) }.bin` ), Buffer.concat( parts ) );
					res.end( 'ok' );

				} );

			} );

		} } ],
	} );
	await server.listen();
	await acquireGpuLock( 'bake-campfire', { shared: true } );
	const browser = await chromium.launch( {
		headless: true,
		...( process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chromium' } ),
		args: [ '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu' ],
	} );
	try {

		const page = await browser.newPage( { viewport: { width: 960, height: 540 } } );
		const errors = [];
		page.on( 'pageerror', ( e ) => errors.push( e.message ) );
		page.on( 'console', ( m ) => { if ( m.type() === 'error' ) errors.push( m.text() ); } );
		await page.goto( `${ server.resolvedUrls.local[ 0 ] }__bake-campfire/page` );
		await page.waitForFunction( () => window.bake !== undefined, null, { timeout: 120000 } );
		const facts = await page.evaluate( ( o ) => window.bake.start( o ), { wind: flag( '--wind' ), box: BOX } );
		console.log( `fire-pro: voxel ${ facts.voxel } m, bricks ${ facts.brickCells } cells, smoke ${ facts.smokeBrickCells }, forces ${ facts.forces.join( ', ' ) }` );
		for ( let done = 0; done < warm; done += 60 ) {

			await page.evaluate( ( n ) => window.bake.step( n ), Math.min( 60, warm - done ) );
			console.log( `warm-up ${ Math.min( done + 60, warm ) } / ${ warm } steps` );

		}
		if ( flag( '--shots' ) ) {

			const dir = path.join( OUT, 'fire-pro' );
			mkdirSync( dir, { recursive: true } );
			for ( const sky of [ false, true ] ) for ( const shot of SHOTS ) {

				await page.evaluate( ( o ) => window.bake.view( o ), { ...shot, sky, width: 960, height: 540 } );
				const file = path.join( dir, `${ shot.name }-${ sky ? 'day' : 'night' }.png` );
				await page.screenshot( { path: file, clip: { x: 0, y: 0, width: 960, height: 540 } } );
				console.log( `shot ${ path.relative( ROOT, file ) }` );

			}
			await page.evaluate( ( o ) => window.bake.view( o ), { ...SHOTS[ 0 ], sky: false, width: 320, height: 180 } );

		}
		const frames = [];
		for ( let i = 0; i < count; i ++ ) {

			if ( i > 0 ) await page.evaluate( ( n ) => window.bake.step( n ), every );
			const read = await page.evaluate( ( k ) => window.bake.read( k ), i );
			frames.push( read );
			if ( i % 10 === 0 ) console.log( `frame ${ i } / ${ count }: ${ read.slots } bricks, flame ${ JSON.stringify( read.flame ) }, smoke ${ JSON.stringify( read.smoke ) }` );

		}
		writeFileSync( path.join( RAW, 'meta.json' ), JSON.stringify( { ...facts, box: BOX, warm, every, count, frames }, null, '\t' ) );
		if ( errors.length ) console.log( `page errors:\n${ errors.join( '\n' ) }` );

	} finally {

		await browser.close();
		await server.close();

	}

}

if ( command === 'record' ) await record();
else if ( command === 'pack' ) await ( await import( './bake-campfire/pack.mjs' ) ).pack( { raw: RAW, out: OUT, asset: path.resolve( ROOT, option( '--asset', 'public/effects/campfire.bin' ) ), loop: option( '--loop', 120 ), fade: Number( option( '--fade', 30 ) ),
	width: Number( option( '--width', 2.4 ) ), height: Number( option( '--height', 4.8 ) ), edgeFade: Number( option( '--edge', 0.6 ) ) } );
else {

	console.error( 'bake-campfire: record or pack (--help)' );
	process.exit( 1 );

}
process.exit( 0 );
