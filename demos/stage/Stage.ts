// What every page of the open world's frame begins with: the graphics card, the canvas that the finished picture is laid on, the upscaler,
// the sky, and how a tool gets a picture as a file. A page has no device and no frame of its own.
import { bookAt, type BookFile } from '../../packages/render/clouds/index.ts';
import { Kit, RASTER, TEXTURE, type Device, type GpuTexture } from '../../packages/render/detail/index.ts';
import { Sky } from '../../packages/world/index.ts';
import type { SkyName } from '../../packages/render/heavens/index.ts';
import type { OpenWorld, Sight } from '../../packages/world/index.ts';
import show from '../../packages/world/picture/show.wgsl?raw';

interface Gpu { requestAdapter( o?: object ): Promise<{ limits: Record<string, number>; features: Set<string>; requestDevice( o: object ): Promise<Device> } | null>; getPreferredCanvasFormat(): string }
interface Canvas { configure( o: object ): void; getCurrentTexture(): GpuTexture }
type Upscaler = ConstructorParameters<typeof OpenWorld>[ 10 ];

/** what a look has where nobody says otherwise */
export const DEFAULTS = { turn: 0, lift: 0, angle: 50, hour: 9.2, hours: 0, weather: 'fair' as SkyName, time: 0, mist: 0.00012 };

/** A file, or an error where there is none. */
export async function file( address: string, headers: Record<string, string> = {}, cache: RequestCache = 'default' ): Promise<ArrayBuffer> {

	const r = await fetch( address, { headers, cache } );
	// ( a server of a page answers with the page itself for what it does not have )
	if ( ! r.ok || r.headers.get( 'content-type' )?.startsWith( 'text/html' ) ) throw new Error( `world: no ${ address } (${ r.status })` );
	return r.arrayBuffer();

}
export const told = <T>( bytes: ArrayBuffer ): T => JSON.parse( new TextDecoder().decode( bytes ) ) as T;
/** The next picture of the screen. */
export const tick = (): Promise<number> => new Promise( ( done ) => requestAnimationFrame( done ) );

export class Stage {

	readonly device: Device;
	/** what the card found wrong, each once */
	readonly errors: string[] = [];
	/** for a tool: what has been made, by its name */
	readonly made = new Map<string, GpuTexture>();
	readonly context: Canvas;
	/** makes the picture's upscaler, FSR 3: its shaders are three.js's, on the same device */
	readonly upscaler: Promise<Upscaler>;

	private constructor( readonly kit: Kit, readonly canvas: HTMLCanvasElement, readonly format: string, keeps: boolean ) {

		const { device } = kit, texture = kit.texture.bind( kit );
		this.device = device;
		if ( keeps ) kit.texture = ( label, format, size, usage = TEXTURE.SAMPLED | TEXTURE.STORAGE, ...more ) => { const t = texture( label, format, size, usage | TEXTURE.COPY_SRC, ...more ); this.made.set( label, t ); return t; };
		device.addEventListener( 'uncapturederror', ( event ) => {

			// ( what follows from an error says nothing new )
			if ( this.errors.length && event.error.message.startsWith( '[Invalid' ) ) return;
			this.errors.push( event.error.message );
			console.error( event.error.message );

		} );
		this.context = canvas.getContext( 'webgpu' ) as unknown as Canvas;
		this.context.configure( { device, format, alphaMode: 'opaque' } );
		// ( asked for first, for it comes while the world does )
		this.upscaler = Promise.all( [ import( 'three/webgpu' ), import( '../../packages/render/upscale/Upscaler.ts' ) ] ).then( async ( [ { WebGPURenderer }, { Upscaler: Fsr } ] ) => {

			const renderer = new WebGPURenderer( { device, canvas: document.createElement( 'canvas' ), antialias: false } as object );
			await renderer.init();
			// ( the clouds behind the picture are shifted with it and have no past of their own: the sky is gathered like all else )
			return ( drawn, shown ) => new Fsr( renderer, drawn, shown, { sky: true, bounded: true } );

		} );

	}

	/** `keeps`: a tool may look at what is made. */
	static async open( canvas: HTMLCanvasElement, { keeps = false } = {} ): Promise<Stage> {

		const gpu = ( navigator as unknown as { gpu?: Gpu } ).gpu, adapter = await gpu?.requestAdapter( { powerPreference: 'high-performance' } );
		if ( ! gpu || ! adapter ) throw new Error( 'This page needs WebGPU.' );
		const want = ( name: string, most: number ): number => Math.min( adapter.limits[ name ], most );
		const device = await adapter.requestDevice( {
			requiredFeatures: [ 'float32-filterable', 'timestamp-query', 'indirect-first-instance', 'texture-formats-tier1', RASTER ].filter( ( f ) => adapter.features.has( f ) ),
			requiredLimits: { maxBufferSize: want( 'maxBufferSize', 2 ** 32 ), maxStorageBufferBindingSize: want( 'maxStorageBufferBindingSize', 2 ** 32 - 4 ), maxStorageBuffersPerShaderStage: want( 'maxStorageBuffersPerShaderStage', 16 ), maxColorAttachmentBytesPerSample: want( 'maxColorAttachmentBytesPerSample', 64 ), maxTextureArrayLayers: want( 'maxTextureArrayLayers', 2048 ), maxSampledTexturesPerShaderStage: want( 'maxSampledTexturesPerShaderStage', 32 ) },
		} );
		return new Stage( new Kit( device ), canvas, gpu.getPreferredCanvasFormat(), keeps );

	}

	/** The sky with its grown clouds, or without `clouds` one that is clear in every weather where those are not there: they are some hundred megabytes that no release holds yet. */
	async sky( { clouds = true } = {} ): Promise<Sky> {

		const book = 'artifacts/world/sky/packed/', [ index, stars ] = await Promise.all( [
			file( `${ book }index.json` ).then( told<BookFile>, ( error: Error ) => { if ( clouds ) throw error; return { low: 0, high: 0, runs: {} }; } ),
			// ( without the catalogue only the faint ones stand there, which are dealt )
			file( `${ import.meta.env.BASE_URL }sky/stars.bin` ).catch( ( error: Error ) => { if ( clouds ) throw error; return new ArrayBuffer( 8 ); } ),
		] );
		return Sky.over( this.kit, index, bookAt( new URL( book, location.href ).href ), stars );

	}

	/** Lays a finished picture on the canvas. `writes`: what a tool has the card tell of it. */
	present( shown: GpuTexture, writes: object = {} ): void {

		const { kit, context, format } = this;
		kit.show( 'show', ( encoder ) => {

			const pass = encoder.beginRenderPass( { ...writes, colorAttachments: [ { view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 1 ] } ] } );
			kit.render( 'show', show, { targets: [ { format } ] } ).set( pass, { smoothly: this.smoothly ??= kit.sampler( 'show', true ), shown } );
			pass.draw( 3 );
			pass.end();

		} );

	}

	/** Begins anew at a place, with its sky and its light all there. */
	async anew( world: OpenWorld, look: Sight, width: number, height: number, scale: number ): Promise<void> {

		while ( this.kit.waits || ! world.ready( look, width, height, scale ) ) await tick();
		world.jump();
		// ( the light is worked out once all that stands there has been brought, however long that takes )
		for ( let k = 0; ! world.lit; k += Number( world.tiles.settled && ! world.things.missing ) ) {

			if ( k > 400 ) throw new Error( 'The light round the eye does not come.' );
			world.draw( look, width, height, scale );
			await this.device.queue.onSubmittedWorkDone();

		}
		world.jump( false );
		// ( and then the lens looks all round )
		while ( ! world.sky.looked ) {

			world.draw( look, width, height, scale );
			await this.device.queue.onSubmittedWorkDone();

		}

	}

	private smoothly: ReturnType<Kit[ 'sampler' ]> | null = null;

	/** A texture of four bytes a texel, read back row by row. */
	async bytes( texture: GpuTexture, layer = 0, level = 0 ): Promise<Uint8ClampedArray> {

		const { kit } = this, width = texture.width >> level, height = texture.height >> level, row = Math.ceil( width * 4 / 256 ) * 256, buffer = kit.buffer( 'printed', row * height );
		kit.submit( 'copy', ( encoder ) => encoder.copyTextureToBuffer( { texture, origin: [ 0, 0, layer ], mipLevel: level }, { buffer, bytesPerRow: row }, [ width, height, 1 ] ) );
		const bytes = new Uint8Array( await kit.read( buffer ) ), all = new Uint8ClampedArray( width * height * 4 );
		buffer.destroy();
		for ( let j = 0; j < height; j ++ ) all.set( bytes.subarray( j * row, j * row + width * 4 ), j * width * 4 );
		return all;

	}

	/** Such bytes as a PNG file, in base 64. */
	async packed( bytes: Uint8ClampedArray, width: number ): Promise<string> {

		const paper = new OffscreenCanvas( width, bytes.length / 4 / width );
		paper.getContext( '2d' )!.putImageData( new ImageData( bytes as Uint8ClampedArray<ArrayBuffer>, width ), 0, 0 );
		const u = new Uint8Array( await ( await paper.convertToBlob( { type: 'image/png' } ) ).arrayBuffer() );
		let s = '';
		for ( let k = 0; k < u.length; k += 32768 ) s += String.fromCharCode( ...u.subarray( k, k + 32768 ) );
		return btoa( s );

	}

	/** A texture of four bytes a texel as a PNG file, in base 64; `seen`: every texel whole. */
	async printed( texture: GpuTexture, layer = 0, level = 0, seen = false ): Promise<string> {

		const bytes = await this.bytes( texture, layer, level );
		if ( seen ) for ( let k = 3; k < bytes.length; k += 4 ) bytes[ k ] = 255;
		return this.packed( bytes, texture.width >> level );

	}

}
