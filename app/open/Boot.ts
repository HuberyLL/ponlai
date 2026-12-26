// The page of the open world: `world.html?world=<name>` loads a cooked world and lets one walk and fly through it.
//
// It stands apart from the island's page: its own device, its own frame. A tool asks `window.__WORLD__` for pictures.
import { Kit, TEXTURE, type Device, type GpuTexture } from '../../packages/render/detail/index.ts';
import { type Cooked, ENTRY, MAP, ONE, readTiles } from '../../packages/world/data.ts';
import { type Baked, type Built, surfacesOf, Things, OpenWorld, type Sight } from '../../packages/world/index.ts';
import show from '../../packages/world/picture/show.wgsl?raw';
import { Walker } from './Walker.ts';

/** One picture asked for by a tool. Without `y` the eye stands `over` metres above the ground at x, z. */
export interface Job extends Partial<Sight> { name?: string; x: number; z: number; y?: number; over?: number; width: number; height: number; frames?: number; /** metres a second straight on, for what moves */ speed?: number }

declare global {

	interface Window { __WORLD__?: { ready: boolean; errors: string[]; shoot( job: Job ): Promise<{ png: string; quads: number; ms: number; things: object; blades: number[] }>; peek( name: string, layer?: number, level?: number ): Promise<{ png: string }> } }

}

interface Gpu { requestAdapter( o?: object ): Promise<{ limits: Record<string, number>; features: Set<string>; requestDevice( o: object ): Promise<Device> } | null>; getPreferredCanvasFormat(): string }
interface Canvas { configure( o: object ): void; getCurrentTexture(): GpuTexture }

const says = document.getElementById( 'says' )!, canvas = document.getElementById( 'view' ) as HTMLCanvasElement, query = new URLSearchParams( location.search );
const DEFAULTS = { turn: 0, lift: 0, angle: 50, hour: 9.2, time: 0, haze: 1.6, mist: 0.00012, cloud: 0.32, exposure: 1 };

async function start(): Promise<void> {

	const gpu = ( navigator as unknown as { gpu?: Gpu } ).gpu, adapter = await gpu?.requestAdapter( { powerPreference: 'high-performance' } );
	if ( ! gpu || ! adapter ) throw new Error( 'This page needs WebGPU.' );
	const want = ( name: string, most: number ): number => Math.min( adapter.limits[ name ], most );
	const device = await adapter.requestDevice( {
		requiredFeatures: [ 'float32-filterable', 'timestamp-query', 'indirect-first-instance' ].filter( ( f ) => adapter.features.has( f ) ),
		requiredLimits: { maxBufferSize: want( 'maxBufferSize', 2 ** 32 ), maxStorageBufferBindingSize: want( 'maxStorageBufferBindingSize', 2 ** 32 - 4 ), maxStorageBuffersPerShaderStage: want( 'maxStorageBuffersPerShaderStage', 16 ), maxColorAttachmentBytesPerSample: want( 'maxColorAttachmentBytesPerSample', 64 ) },
	} ), kit = new Kit( device ), errors: string[] = [];
	// ( a tool may look at what the world has made, by its name )
	const made = new Map<string, GpuTexture>(), texture = kit.texture.bind( kit );
	if ( query.has( 'tool' ) ) kit.texture = ( label, format, size, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE, ...more ) => { const t = texture( label, format, size, usage | TEXTURE.COPY_SRC, ...more ); made.set( label, t ); return t; };
	device.addEventListener( 'uncapturederror', ( event ) => {

		// ( what follows from an error says nothing new )
		if ( errors.length && event.error.message.startsWith( '[Invalid' ) ) return;
		errors.push( event.error.message );
		console.error( event.error.message );

	} );
	const place = `artifacts/world/${ query.get( 'world' ) ?? 'coast' }/`, file = async ( name: string, headers: Record<string, string> = {}, at = place ): Promise<ArrayBuffer> => {

		const r = await fetch( at + name, { headers } );
		if ( ! r.ok ) throw new Error( `world: no ${ name } (${ r.status })` );
		return r.arrayBuffer();

	};
	const some = ( name: string, from: number, bytes: number ): Promise<ArrayBuffer> => file( name, { Range: `bytes=${ from }-${ from + bytes - 1 }` } );
	const [ told, list, heights, above, crowd, rivers ] = await Promise.all( [ file( 'world.json' ), file( 'tiles.list' ), some( 'maps.bin', 0, MAP * MAP * 4 ), file( 'above.bin' ), file( 'things.list' ), file( 'rivers.bin' ) ] );
	const ground = 'artifacts/world/surfaces/', baked = JSON.parse( new TextDecoder().decode( await file( 'surfaces.json', {}, ground ) ) ) as Baked, surfaces = await surfacesOf( kit, baked, ( name ) => file( name, {}, ground ) );
	const cooked = JSON.parse( new TextDecoder().decode( told ) ) as Cooked, stands = new Uint32Array( crowd );
	const kept = 'artifacts/world/things/', built = JSON.parse( new TextDecoder().decode( await file( 'things.json', {}, kept ) ) ) as Built, [ nodes, blocks, parts, corners, triangles, pictures ] = await Promise.all( [ 'nodes', 'blocks', 'parts', 'corners', 'triangles', 'sheets' ].map( ( n ) => file( `${ n }.bin`, {}, kept ) ) );
	// ( the first crowd lies in front )
	let large = 0;
	for ( let k = 0; k < stands.length; k += ENTRY ) if ( stands[ k + 2 ] === 0 ) large += stands[ k + 4 ];
	const things = new Things( kit, cooked.size, built, { nodes, blocks, parts, corners: new Uint32Array( corners ), triangles: new Uint32Array( triangles ) }, pictures, stands, await some( 'things.bin', 0, large * ONE * 4 ), ( from, bytes ) => some( 'things.bin', from, bytes ) );
	const world = new OpenWorld( kit, cooked, readTiles( new Float64Array( list ) ), ( from, bytes ) => some( 'tiles.bin', from, bytes ), { height: new Float32Array( heights ), above: new Uint8Array( above ), tides: cooked.sea === null ? null : new Float32Array( await file( 'tides.bin' ) ), rivers: new Float32Array( rivers ) }, surfaces, things, baked.layers.find( ( l ) => l.name === 'turf' )!.mean );

	const context = canvas.getContext( 'webgpu' ) as unknown as Canvas, format = gpu.getPreferredCanvasFormat(), smoothly = kit.sampler( 'show', true );
	context.configure( { device, format, alphaMode: 'opaque' } );
	const present = (): void => kit.submit( 'show', ( encoder ) => {

		const pass = encoder.beginRenderPass( { colorAttachments: [ { view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 1 ] } ] } );
		kit.render( 'show', show, { targets: [ { format } ] } ).set( pass, { smoothly, shown: world.shown } );
		pass.draw( 3 );
		pass.end();

	} );
	const tick = (): Promise<number> => new Promise( ( done ) => requestAnimationFrame( done ) );

	/** A texture of four bytes a texel as a PNG file, in base 64; `seen`: every texel whole. */
	async function printed( texture: GpuTexture, layer = 0, level = 0, seen = false ): Promise<string> {

		const width = texture.width >> level, height = texture.height >> level, row = Math.ceil( width * 4 / 256 ) * 256, buffer = kit.buffer( 'printed', row * height );
		kit.submit( 'copy', ( encoder ) => encoder.copyTextureToBuffer( { texture, origin: [ 0, 0, layer ], mipLevel: level }, { buffer, bytesPerRow: row }, [ width, height, 1 ] ) );
		const bytes = new Uint8Array( await kit.read( buffer ) ), picture = new ImageData( width, height );
		buffer.destroy();
		for ( let j = 0; j < height; j ++ ) picture.data.set( bytes.subarray( j * row, j * row + width * 4 ), j * width * 4 );
		if ( seen ) for ( let k = 3; k < picture.data.length; k += 4 ) picture.data[ k ] = 255;
		const paper = new OffscreenCanvas( width, height );
		paper.getContext( '2d' )!.putImageData( picture, 0, 0 );
		const u = new Uint8Array( await ( await paper.convertToBlob( { type: 'image/png' } ) ).arrayBuffer() );
		let s = '';
		for ( let k = 0; k < u.length; k += 32768 ) s += String.fromCharCode( ...u.subarray( k, k + 32768 ) );
		return btoa( s );

	}
	/** One layer of a texture that the world has made, by its name. */
	const peek = async ( name: string, layer = 0, level = 0 ): Promise<{ png: string }> => ( { png: await printed( made.get( name )!, layer, level, true ) } );

	async function shoot( job: Job ): Promise<{ png: string; quads: number; ms: number; things: object; blades: number[] }> {

		const { width, height, frames = 48, x, z, over = 1.7 } = job, look: Sight = { ...DEFAULTS, ...job, eye: [ x, job.y ?? 0, z ] }, ground = (): number => ( world.tiles.highAt( x, z ) ?? 0 ) + over;
		world.jump();
		// (first all of the ground there, then the pictures that make one)
		for ( let quiet = 0; quiet < 3; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, ground() - over ) + over;
			const focal = height / 2 / Math.tan( look.angle * Math.PI / 360 );
			world.tiles.choose( look.eye, focal, 1.1 );
			world.things.gather( look.eye, focal );
			quiet = world.tiles.missing || world.things.missing ? 0 : quiet + 1;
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
		const png = await printed( world.shown );
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return { png, quads, ms, things: await world.things.tell(), blades: await world.lawn.tell() };

	}
	window.__WORLD__ = { ready: true, errors, shoot, peek };
	if ( query.has( 'tool' ) ) return;

	const walker = new Walker( canvas, world, query ), look: Sight = { ...DEFAULTS, eye: walker.eye };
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
