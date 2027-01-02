// The colour of a world's ground by place, seen from above, for the light between things.
//
// Usage:
//   node tools/world/soil.mjs [world] [--side=4096]     the world is a folder of artifacts/world, else packages/world/land/format.ts `WORLD`; one as wide as a country does with 1024
//
// The ground and the lawn on it are drawn from right above by the shaders that draw them for the eye, square by square and
// each from close by, and gathered into soil.bin in the world's folder: `side` by `side` places, four bytes each, row by row along
// x and then z, and behind them each half of that down to one place. The colour is kept as sRGB, so that a card that takes it as
// rgba8unorm-srgb hands out the colour itself, also between places and between sizes. soil.json tells `side`, `half`, half the
// side of the square in metres round the world's middle, and `levels`.
// The beds of the sea and of rivers are there as they lie, without the water over them. Takes the GPU lock and some minutes.
import '../kit/help.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
import { WORLD } from '../../packages/world/data.ts';
import { launchCapture, reservePage } from '../kit/capture-browser.mjs';
import { acquireGpuLock, releaseGpuLock } from '../kit/gpu-lock.mjs';

const args = process.argv.slice( 2 ), root = path.resolve( new URL( '../../', import.meta.url ).pathname ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => a.slice( 2 ).split( '=' ) ) ), name = args.find( ( a ) => ! a.startsWith( '--' ) ) ?? WORLD, TO = path.join( root, 'artifacts/world', name );

/** Runs in the page: draws all of it and hands over one size of the map after the other. */
async function drawn( side ) {

	const { world } = window.__WORLD__, { kit, tiles, cooked } = world, [ { BUFFER, TEXTURE }, { SQUARES }, { LEVELS }, { SOAKED } ] = await Promise.all( [ 'render/detail/index', 'world/light/Squares', 'world/land/Tiles', 'world/water/damp' ].map( ( f ) => import( /* @vite-ignore */ `/packages/${ f }.ts` ) ) );
	const code = [ SOAKED, ...( await Promise.all( [ 'packages/world/picture/frame', 'packages/world/land/corner', 'packages/world/land/shares', 'packages/world/land/ways', 'packages/world/rain/rained', 'packages/world/land/ground', 'packages/world/land/worked', 'tools/world/soil' ].map( ( f ) => import( /* @vite-ignore */ `/${ f }.wgsl?raw` ) ) ) ).map( ( m ) => m.default ) ];
	// ( from the middle of a square so wide all its ground is of the finest level; a pixel is a quarter of a metre. A world as wide as a country is
	// nowhere so fine but at a few places: there a square is a mile wide, or it would take hours )
	const many = cooked.size > 16384 ? 32 : cooked.size / 256, WIDE = cooked.size / many, PIXELS = 1024, HIGH = Math.max( 4000, 2.1 * Math.max( cooked.high, - cooked.low ) ), own = side / many, fine = PIXELS / own;
	// ( where the numbers lie that a picture's frame has behind the sun's squares, and how many there are in all: frame.wgsl )
	const REACHES = 96 + 20 * SQUARES + 8, NUMBERS = REACHES + LEVELS + 8;
	const whole = kit.texture( 'soil', 'rgba16float', [ side, side ], TEXTURE.STORAGE | TEXTURE.COPY_SRC ), square = kit.texture( 'soil, a square', 'rgba16float', [ PIXELS, PIXELS ], TEXTURE.SAMPLED | TEXTURE.TARGET ), depth = kit.texture( 'soil depth', 'depth32float', [ PIXELS, PIXELS ], TEXTURE.TARGET );
	const frame = kit.buffer( 'soil frame', 4 * NUMBERS, BUFFER.UNIFORM | BUFFER.COPY_DST ), lay = kit.buffer( 'soil lay', 16, BUFFER.UNIFORM | BUFFER.COPY_DST ), at = kit.buffer( 'soil at', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
	const gather = `struct At { corner: vec2u, fine: u32 }
@group( 0 ) @binding( 0 ) var<uniform> at: At;
@group( 0 ) @binding( 1 ) var square: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var whole: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {
	var sum = vec4f( 0 );
	for ( var k = 0u; k < at.fine * at.fine; k ++ ) { sum += textureLoad( square, id.xy * at.fine + vec2u( k % at.fine, k / at.fine ), 0 ); }
	textureStore( whole, at.corner + id.xy, vec4f( sum.rgb / max( sum.a, 1 ), sum.a / f32( at.fine * at.fine ) ) );
}`;
	for ( let k = 0; k < many * many; k ++ ) {

		// ( there and back, so that most tiles are there already )
		const j = Math.floor( k / many ), i = j % 2 ? many - 1 - k % many : k % many, [ x, z ] = [ i, j ].map( ( v ) => ( v + 0.5 ) * WIDE - cooked.size / 2 ), eye = [ x, 0, z ];
		tiles.jump();
		do {

			tiles.choose( eye );
			eye[ 1 ] = tiles.highAt( x, z ) ?? 0;
			await new Promise( ( done ) => setTimeout( done, 0 ) );

		} while ( ! tiles.settled );
		tiles.choose( eye );
		// ( of a picture's numbers those that the ground asks: frame.wgsl )
		const numbers = new Float32Array( NUMBERS );
		numbers.set( eye, 64 );
		numbers.set( [ 1, 1, 0, cooked.sea ?? - 1e4, cooked.size / 2, cooked.snow ?? 1e6 ], 84 );
		numbers.set( [ 0.86, 0.51, 1, 0 ], 92 );
		numbers.set( tiles.reaches, REACHES );
		kit.device.queue.writeBuffer( frame, 0, numbers );
		kit.device.queue.writeBuffer( lay, 0, Float32Array.of( x, z, WIDE / 2, HIGH ) );
		kit.device.queue.writeBuffer( at, 0, Uint32Array.of( i * own, j * own, fine ) );
		kit.submit( 'soil', ( encoder ) => {

			const pass = encoder.beginRenderPass( { colorAttachments: [ { view: square.createView(), clearValue: [ 0, 0, 0, 0 ], loadOp: 'clear', storeOp: 'store' } ], depthStencilAttachment: { view: depth.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'discard' } } );
			kit.render( 'soil', code, { targets: [ { format: 'rgba16float' } ], depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' }, constants: { CROWNED: cooked.crowned ? 1 : 0 } } ).set( pass, { frame, lay, vertices: tiles.vertices, slots: tiles.slots, ...world.surfaces, ...world.bare, repeating: world.repeating, roofs: world.rain.roofs.heights } );
			tiles.draw( pass, Float32Array.of( 1, 0, 0, WIDE / 2 - x, - 1, 0, 0, WIDE / 2 + x, 0, 0, 1, WIDE / 2 - z, 0, 0, - 1, WIDE / 2 + z ) );
			pass.end();
			const sums = encoder.beginComputePass( { label: 'soil' } );
			kit.compute( 'soil', gather ).run( sums, { at, square, whole }, own / 8, own / 8 );
			sums.end();

		} );
		await kit.device.queue.onSubmittedWorkDone();

	}
	const buffer = kit.buffer( 'soil read', side * side * 8 );
	kit.submit( 'soil', ( encoder ) => encoder.copyTextureToBuffer( { texture: whole }, { buffer, bytesPerRow: side * 8 }, [ side, side, 1 ] ) );
	let now = Float32Array.from( new Float16Array( await kit.read( buffer ) ) ), bare = 0;
	// ( the ground ends within the last places of the square: there it goes on as beside them )
	for ( let k = 0; k < side * side; k ++ ) if ( now[ k * 4 + 3 ] === 0 ) { now.copyWithin( k * 4, ( k - ( k % side === side - 1 ? 1 : side ) ) * 4, ( k - ( k % side === side - 1 ? 1 : side ) ) * 4 + 4 ); bare ++; }
	const kept = ( v ) => Math.round( 255 * ( v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min( 1, v ) ** ( 1 / 2.4 ) - 0.055 ) );
	for ( let s = side; ; s /= 2 ) {

		const bytes = Uint8Array.from( now, ( v, k ) => k % 4 === 3 ? 255 : kept( v ) );
		for ( let from = 0; from < bytes.length; from += 3 << 20 ) {

			let text = '';
			for ( let k = from; k < Math.min( bytes.length, from + ( 3 << 20 ) ); k += 32768 ) text += String.fromCharCode( ...bytes.subarray( k, Math.min( k + 32768, from + ( 3 << 20 ) ) ) );
			await window.__KEEP__( btoa( text ) );

		}
		if ( s === 1 ) return { bare, mean: [ ...now.subarray( 0, 3 ) ], errors: window.__WORLD__.errors };
		const next = new Float32Array( s * s );
		for ( let j = 0; j < s / 2; j ++ ) for ( let i = 0; i < s / 2; i ++ ) for ( let c = 0; c < 4; c ++ ) { const o = ( 2 * j * s + 2 * i ) * 4 + c; next[ ( j * s / 2 + i ) * 4 + c ] = ( now[ o ] + now[ o + 4 ] + now[ o + s * 4 ] + now[ o + s * 4 + 4 ] ) / 4; }
		now = next;

	}

}

const side = Number( given.side ?? 4096 ), server = await createServer( { root, logLevel: 'error', server: { port: 6470, hmr: false, watch: null } } );
let code = 0, browser = null;
try {

	await server.listen();
	const url = `${ server.resolvedUrls.local[ 0 ] }world.html?tool&world=${ name }`, t0 = Date.now(), parts = [];
	await reservePage( { url } );
	await acquireGpuLock( 'soil', { shared: true, timeout: 7200 } );
	browser = await launchCapture( { viewport: { width: 640, height: 360 }, url } );
	const { page } = browser;
	page.on( 'console', ( m ) => { if ( m.type() === 'error' ) console.log( `[${ m.type() }]`, m.text().slice( 0, 1500 ) ); } );
	page.on( 'pageerror', ( e ) => console.log( '[page]', e.stack ?? e.message ) );
	await page.goto( url, { waitUntil: 'domcontentloaded' } );
	await page.waitForFunction( () => window.__WORLD__?.ready, null, { timeout: 240000 } );
	await page.exposeFunction( '__KEEP__', ( text ) => { parts.push( Buffer.from( text, 'base64' ) ); } );
	const { bare, mean, errors } = await page.evaluate( drawn, side ), bytes = Buffer.concat( parts ), told = JSON.parse( readFileSync( path.join( TO, 'world.json' ), 'utf8' ) ), { size } = told;
	if ( errors.length ) throw new Error( errors[ 0 ] );
	writeFileSync( path.join( TO, 'soil.bin' ), bytes );
	writeFileSync( path.join( TO, 'soil.json' ), JSON.stringify( { world: told.name, side, half: size / 2, levels: Math.log2( side ) + 1, format: 'rgba8unorm-srgb' } ) );
	writeFileSync( path.join( TO, 'world.json' ), JSON.stringify( { ...told, soil: true }, null, '\t' ) );
	console.log( `${ side } x ${ side } places, ${ size / side } m each, ${ ( bytes.length / 1e6 ).toFixed( 0 ) } MB, ${ bare } of them with no ground of their own; ${ mean.map( ( v ) => v.toFixed( 3 ) ).join( ' ' ) } on the whole, ${ ( ( Date.now() - t0 ) / 1000 ).toFixed( 0 ) } s` );

} catch ( error ) {

	console.log( String( error.stack ?? error ).slice( 0, 4000 ) );
	code = 1;

} finally {

	await browser?.close().catch( () => {} );
	releaseGpuLock();
	await server.close();
	process.exit( code );

}
