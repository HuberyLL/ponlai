// The page of the open world: `world.html?world=<name>` loads a cooked world and lets one walk and fly through it.
//
// It stands apart from the island's page: its own device, its own frame. A tool asks `window.__WORLD__` for pictures.
import { Kit, type Device, type GpuTexture } from '../../packages/render/detail/index.ts';
import { type Cooked, MAP, readTiles, World, type Look } from '../../packages/world/index.ts';
import show from '../../packages/world/picture/show.wgsl?raw';
import { Walker } from './Walker.ts';

/** One picture asked for by a tool. Without `y` the eye stands `over` metres above the ground at x, z. */
export interface Job extends Partial<Look> { name?: string; x: number; z: number; y?: number; over?: number; width: number; height: number; frames?: number; /** metres a second straight on, for what moves */ speed?: number }

declare global {

	interface Window { __WORLD__?: { ready: boolean; errors: string[]; shoot( job: Job ): Promise<{ png: string; quads: number; ms: number }> } }

}

interface Gpu { requestAdapter( o?: object ): Promise<{ limits: Record<string, number>; features: Set<string>; requestDevice( o: object ): Promise<Device> } | null>; getPreferredCanvasFormat(): string }
interface Canvas { configure( o: object ): void; getCurrentTexture(): GpuTexture }

const says = document.getElementById( 'says' )!, canvas = document.getElementById( 'view' ) as HTMLCanvasElement, query = new URLSearchParams( location.search );
const DEFAULTS = { turn: 0, lift: 0, angle: 50, hour: 9.2, time: 0, haze: 1.6, mist: 0.00012, exposure: 1 };

async function start(): Promise<void> {

	const gpu = ( navigator as unknown as { gpu?: Gpu } ).gpu, adapter = await gpu?.requestAdapter( { powerPreference: 'high-performance' } );
	if ( ! gpu || ! adapter ) throw new Error( 'This page needs WebGPU.' );
	const want = ( name: string, most: number ): number => Math.min( adapter.limits[ name ], most );
	const device = await adapter.requestDevice( {
		requiredFeatures: [ 'float32-filterable', 'timestamp-query', 'indirect-first-instance' ].filter( ( f ) => adapter.features.has( f ) ),
		requiredLimits: { maxBufferSize: want( 'maxBufferSize', 2 ** 32 ), maxStorageBufferBindingSize: want( 'maxStorageBufferBindingSize', 2 ** 32 - 4 ), maxStorageBuffersPerShaderStage: want( 'maxStorageBuffersPerShaderStage', 16 ), maxColorAttachmentBytesPerSample: want( 'maxColorAttachmentBytesPerSample', 64 ) },
	} ), kit = new Kit( device ), errors: string[] = [];
	device.addEventListener( 'uncapturederror', ( event ) => {

		// ( what follows from an error says nothing new )
		if ( errors.length && event.error.message.startsWith( '[Invalid' ) ) return;
		errors.push( event.error.message );
		console.error( event.error.message );

	} );
	const at = `artifacts/world/${ query.get( 'world' ) ?? 'coast' }/`, file = async ( name: string, headers: Record<string, string> = {} ): Promise<ArrayBuffer> => {

		const r = await fetch( at + name, { headers } );
		if ( ! r.ok ) throw new Error( `world: no ${ name } (${ r.status })` );
		return r.arrayBuffer();

	};
	const [ told, list, seen ] = await Promise.all( [ 'world.json', 'tiles.list', 'maps.bin' ].map( ( n ) => file( n ) ) ), maps = new Float32Array( seen );
	const cooked = JSON.parse( new TextDecoder().decode( told ) ) as Cooked, world = new World( kit, cooked, readTiles( new Float64Array( list ) ), ( from, bytes ) => file( 'tiles.bin', { Range: `bytes=${ from }-${ from + bytes - 1 }` } ), { height: maps.subarray( 0, MAP * MAP ), flow: maps.subarray( MAP * MAP, 2 * MAP * MAP ) } );

	const context = canvas.getContext( 'webgpu' ) as unknown as Canvas, format = gpu.getPreferredCanvasFormat(), smoothly = kit.sampler( 'show', true );
	context.configure( { device, format, alphaMode: 'opaque' } );
	const present = (): void => kit.submit( 'show', ( encoder ) => {

		const pass = encoder.beginRenderPass( { colorAttachments: [ { view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 1 ] } ] } );
		kit.render( 'show', show, { targets: [ { format } ] } ).set( pass, { smoothly, shown: world.shown } );
		pass.draw( 3 );
		pass.end();

	} );
	const tick = (): Promise<number> => new Promise( ( done ) => requestAnimationFrame( done ) );

	async function shoot( job: Job ): Promise<{ png: string; quads: number; ms: number }> {

		const { width, height, frames = 48, x, z, over = 1.7 } = job, look: Look = { ...DEFAULTS, ...job, eye: [ x, job.y ?? 0, z ] }, ground = (): number => ( world.tiles.highAt( x, z ) ?? 0 ) + over;
		world.jump();
		// (first all of the ground there, then the pictures that make one)
		for ( let quiet = 0; quiet < 3; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, ground() - over ) + over;
			world.tiles.choose( look.eye, height / 2 / Math.tan( look.angle * Math.PI / 360 ), 1.1 );
			quiet = world.tiles.missing ? 0 : quiet + 1;
			await tick();

		}
		let quads = 0, ms = 0;
		for ( let k = 0; k < frames; k ++ ) {

			look.time += 1 / 60;
			quads = world.draw( look, width, height ).quads;
			if ( k % 8 === 7 ) await device.queue.onSubmittedWorkDone();

		}
		// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
		const now = (): number => performance.now();
		await device.queue.onSubmittedWorkDone();
		const t0 = now();
		for ( let k = 0; k < 16; k ++ ) { look.time += 1 / 60; world.draw( look, width, height ); }
		await device.queue.onSubmittedWorkDone();
		ms = ( now() - t0 ) / 16;
		const row = Math.ceil( width * 4 / 256 ) * 256, buffer = kit.buffer( 'shown', row * height );
		kit.submit( 'copy', ( encoder ) => encoder.copyTextureToBuffer( { texture: world.shown }, { buffer, bytesPerRow: row }, [ width, height, 1 ] ) );
		const bytes = new Uint8Array( await kit.read( buffer ) ), picture = new ImageData( width, height );
		buffer.destroy();
		for ( let j = 0; j < height; j ++ ) picture.data.set( bytes.subarray( j * row, j * row + width * 4 ), j * width * 4 );
		const paper = new OffscreenCanvas( width, height );
		paper.getContext( '2d' )!.putImageData( picture, 0, 0 );
		const png = await paper.convertToBlob( { type: 'image/png' } ).then( ( b ) => b.arrayBuffer() ).then( ( b ) => { let s = ''; const u = new Uint8Array( b ); for ( let k = 0; k < u.length; k += 32768 ) s += String.fromCharCode( ...u.subarray( k, k + 32768 ) ); return btoa( s ); } );
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return { png, quads, ms };

	}
	window.__WORLD__ = { ready: true, errors, shoot };
	if ( query.has( 'tool' ) ) return;

	const walker = new Walker( canvas, world, query ), look: Look = { ...DEFAULTS, eye: walker.eye };
	const loop = ( ms: number ): void => {

		requestAnimationFrame( loop );
		const scale = Math.min( devicePixelRatio, Number( query.get( 'scale' ) ?? 1.25 ) ), width = Math.round( innerWidth * scale ), height = Math.round( innerHeight * scale );
		if ( canvas.width !== width || canvas.height !== height ) { canvas.width = width; canvas.height = height; }
		walker.step( ms / 1000, look );
		world.draw( look, width, height );
		present();
		says.textContent = walker.says( look, world.tiles.missing );

	};
	requestAnimationFrame( loop );

}
start().catch( ( error: Error ) => {

	says.textContent = error.message;
	console.error( error );

} );
