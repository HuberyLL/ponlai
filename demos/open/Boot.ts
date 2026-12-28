// The page of the open world: `world.html?world=<name>` loads a cooked world and lets one walk and fly through it.
//
// It stands apart from the island's page: its own device, its own frame. A tool asks `window.__WORLD__` for pictures.
import { Kit, RASTER, TEXTURE, type Device, type GpuTexture } from '../../packages/render/detail/index.ts';
import { type Cooked, ENTRY, MAP, ONE, readTiles } from '../../packages/world/data.ts';
import { bookAt, type BookFile } from '../../packages/render/clouds/index.ts';
import { type Asked, type Baked, type Built, Happens, surfacesOf, Things, OpenWorld, type Sight, Sky, type Surfaced, Swell } from '../../packages/world/index.ts';
import type { SkyName } from '../../packages/render/heavens/index.ts';
import show from '../../packages/world/picture/show.wgsl?raw';
import { Clock } from '../scenes/Clock.ts';
import { Beat } from './Beat.ts';
import { Ruler } from './Ruler.ts';
import { Tries, flameFile } from './Tries.ts';
import { Walker } from './Walker.ts';

/** One picture asked for by a tool. Without `y` the eye stands `over` metres above the ground at x, z. */
export interface Job extends Partial<Sight> { name?: string; x: number; z: number; y?: number; over?: number; width: number; height: number; frames?: number; /** how large it is drawn, as a part of that */ scale?: number; /** metres a second straight on, for what moves */ speed?: number; /** what the eye goes over to, evenly, in `frames` pictures, for a film */ to?: Partial<Sight> & { x?: number; z?: number; y?: number; over?: number }; /** which of its pictures are kept: one in so many */ keep?: number; /** at how many places on the way it stops to be measured ( Ruler.ts ), after how many pictures there, how many of them are gathered, and whether wind, waves and clouds stand meanwhile */ stops?: number; warm?: number; gather?: number; stands?: boolean; /** the ways to gather the pictures that are filmed one after the other ( packages/world/picture/Gathers.ts ), and of how many pictures the truth is the mean; none before `from` is kept */ by?: ( 'upscaler' | 'truth' )[]; means?: number; from?: number; /** for `time`: passes that are left out in turns, to tell what each adds to a picture ( Clock.ts ) */ without?: string[] }

declare global {

	interface Window { /** a tool takes a picture of a film as soon as it is there */ __TAKE__?( name: string, png: string ): Promise<void>; __WORLD__?: { ready: boolean; errors: string[]; shoot( job: Job ): Promise<{ png: string; quads: number; ms: number; things: object; blades: number[]; exposed: number[] }>; film( job: Job ): Promise<object>; beside( job: Job ): Promise<number>; measure( job: Job ): Promise<Measured>; world: OpenWorld; time( job: Job ): Promise<Record<string, number>>; peek( name: string, layer?: number, level?: number ): Promise<{ png: string; low?: number; high?: number }> } }

}

/** What the ruler found: for each stop but the first the share that has leapt, by STEPS; where the most of it was; the worst two stops one after the other. */
interface Measured { shares: number[][]; where: string; worst: string[]; at: number; missing: number }

interface Gpu { requestAdapter( o?: object ): Promise<{ limits: Record<string, number>; features: Set<string>; requestDevice( o: object ): Promise<Device> } | null>; getPreferredCanvasFormat(): string }
interface Canvas { configure( o: object ): void; getCurrentTexture(): GpuTexture }

const says = document.getElementById( 'says' )!, canvas = document.getElementById( 'view' ) as HTMLCanvasElement, query = new URLSearchParams( location.search );
/** so many pictures may be on their way before the page waits for the graphics card */
const BEHIND = 8;
const DEFAULTS = { turn: 0, lift: 0, angle: 50, hour: 9.2, hours: 0, weather: 'fair' as SkyName, time: 0, mist: 0.00012 };

async function start(): Promise<void> {

	const gpu = ( navigator as unknown as { gpu?: Gpu } ).gpu, adapter = await gpu?.requestAdapter( { powerPreference: 'high-performance' } );
	if ( ! gpu || ! adapter ) throw new Error( 'This page needs WebGPU.' );
	const want = ( name: string, most: number ): number => Math.min( adapter.limits[ name ], most );
	const device = await adapter.requestDevice( {
		requiredFeatures: [ 'float32-filterable', 'timestamp-query', 'indirect-first-instance', 'texture-formats-tier1', RASTER ].filter( ( f ) => adapter.features.has( f ) ),
		requiredLimits: { maxBufferSize: want( 'maxBufferSize', 2 ** 32 ), maxStorageBufferBindingSize: want( 'maxStorageBufferBindingSize', 2 ** 32 - 4 ), maxStorageBuffersPerShaderStage: want( 'maxStorageBuffersPerShaderStage', 16 ), maxColorAttachmentBytesPerSample: want( 'maxColorAttachmentBytesPerSample', 64 ), maxTextureArrayLayers: want( 'maxTextureArrayLayers', 2048 ), maxSampledTexturesPerShaderStage: want( 'maxSampledTexturesPerShaderStage', 32 ) },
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
	// ( asked for first, for it comes while the world does )
	const upscaler = Promise.all( [ import( 'three/webgpu' ), import( '../../packages/render/upscale/Upscaler.ts' ) ] );
	const place = `artifacts/world/${ query.get( 'world' ) ?? 'coast' }/`, file = async ( name: string, headers: Record<string, string> = {}, at = place, cache: RequestCache = 'default' ): Promise<ArrayBuffer> => {

		const r = await fetch( at + name, { headers, cache } );
		if ( ! r.ok ) throw new Error( `world: no ${ name } (${ r.status })` );
		return r.arrayBuffer();

	};
	// ( a part of a file; one that comes back short is asked for once more, past what the browser has kept )
	const some = async ( name: string, from: number, bytes: number ): Promise<ArrayBuffer> => {

		for ( let k = 0; k < 3; k ++ ) {

			const got = await file( name, { Range: `bytes=${ from }-${ from + bytes - 1 }` }, place, k === 0 ? 'default' : 'reload' );
			if ( got.byteLength === bytes ) return got;

		}
		throw new Error( `world: ${ name } does not hold ${ bytes } bytes from ${ from } on` );

	};
	const [ told, list, heights, above, crowd, rivers ] = await Promise.all( [ file( 'world.json' ), file( 'tiles.list' ), some( 'maps.bin', 0, MAP * MAP * 4 ), file( 'above.bin' ), file( 'things.list' ), file( 'rivers.bin' ) ] );
	const ground = 'artifacts/world/surfaces/', baked = JSON.parse( new TextDecoder().decode( await file( 'surfaces.json', {}, ground ) ) ) as Baked, surfaces = await surfacesOf( kit, baked, ( name ) => file( name, {}, ground ) );
	const cooked = JSON.parse( new TextDecoder().decode( told ) ) as Cooked, stands = new Uint32Array( crowd );
	const kept = 'artifacts/world/things/', built = JSON.parse( new TextDecoder().decode( await file( 'things.json', {}, kept ) ) ) as Built, [ nodes, blocks, parts, corners, triangles, pictures ] = await Promise.all( [ 'nodes', 'blocks', 'parts', 'corners', 'triangles', 'sheets' ].map( ( n ) => file( `${ n }.bin`, {}, kept ) ) );
	// ( the first crowd lies in front )
	let large = 0;
	for ( let k = 0; k < stands.length; k += ENTRY ) if ( stands[ k + 2 ] === 0 ) large += stands[ k + 4 ];
	const things = new Things( kit, cooked.size, built, { nodes, blocks, parts, corners: new Uint32Array( corners ), triangles: new Uint32Array( triangles ) }, pictures, stands, await some( 'things.bin', 0, large * ONE * 4 ), ( from, bytes ) => some( 'things.bin', from, bytes ) );
	// ( the grown clouds of the sky lie beside the worlds: 0.7 GB that no release holds yet )
	const book = 'artifacts/world/sky/packed/', sky = await Sky.over( kit, JSON.parse( new TextDecoder().decode( await file( 'index.json', {}, book ) ) ) as BookFile, bookAt( new URL( book, location.href ).href ), await file( 'stars.bin', {}, `${ import.meta.env.BASE_URL }sky/` ) );
	// ( the upscaler, FSR 3, makes its shaders with three.js on the same device. The clouds behind the picture are shifted with it and have no past of their own: the sky is gathered like all else )
	const [ { WebGPURenderer }, { Upscaler } ] = await upscaler, renderer = new WebGPURenderer( { device, canvas: document.createElement( 'canvas' ), antialias: false } as object );
	await renderer.init();
	// ( what the light round the eye knows of the things; without it, `far`, all is lit as what lies far off )
	const near = 'artifacts/world/light/', surfaced = query.has( 'far' ) ? null : { ...JSON.parse( new TextDecoder().decode( await file( 'points.json', {}, near ) ) ) as Omit<Surfaced, 'points' | 'soil'>, points: await file( 'points.bin', {}, near ), soil: { ...JSON.parse( new TextDecoder().decode( await file( 'soil.json', {}, near ) ) ) as Omit<Surfaced[ 'soil' ], 'colours'>, colours: await file( 'soil.bin', {}, near ) } };
	const world = new OpenWorld( kit, cooked, readTiles( new Float64Array( list ) ), ( from, bytes ) => some( 'tiles.bin', from, bytes ), { height: new Float32Array( heights ), above: new Uint8Array( above ), tides: cooked.sea === null ? null : new Float32Array( await file( `${ cooked.name }.bin`, {}, 'artifacts/world/tides/' ) ), rivers: new Float32Array( rivers ) }, surfaces, things, baked.layers.find( ( l ) => l.name === 'turf' )!.mean, sky, await Swell.draw( kit ), ( drawn, shown ) => new Upscaler( renderer, drawn, shown, { sky: true, bounded: true } ), surfaced );
	// ( `happens=campfire`, or as packages/world/guests/Happens.ts `Asked` has it, one or a list of them )
	const asked = query.get( 'happens' );
	if ( asked !== null && world.around ) {

		const happens = new Happens( kit, world, await flameFile() );
		happens.happen( /^[[{]/.test( asked ) ? [ JSON.parse( asked ) as Asked | Asked[] ].flat() : [ { kind: asked } ] );
		world.guests.push( happens );

	}
	if ( query.has( 'balls' ) ) world.guests.push( new ( await import( './Balls.ts' ) ).Balls( kit, world ) );

	const context = canvas.getContext( 'webgpu' ) as unknown as Canvas, format = gpu.getPreferredCanvasFormat(), smoothly = kit.sampler( 'show', true );
	context.configure( { device, format, alphaMode: 'opaque' } );
	const present = (): void => kit.submit( 'show', ( encoder ) => {

		const pass = encoder.beginRenderPass( { colorAttachments: [ { view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 1 ] } ] } );
		kit.render( 'show', show, { targets: [ { format } ] } ).set( pass, { smoothly, shown: world.shown } );
		pass.draw( 3 );
		pass.end();

	} );
	const tick = (): Promise<number> => new Promise( ( done ) => requestAnimationFrame( done ) );
	/** Waits for the sky of a job. */
	const skied = async ( look: Sight, width: number, height: number, scale: number ): Promise<void> => { while ( ! world.ready( look, width, height, scale ) ) await tick(); };
	/** begins anew at a place, with its sky and its light all there */
	const anew = async ( look: Sight, width: number, height: number, scale: number ): Promise<void> => {

		await skied( look, width, height, scale );
		world.jump();
		for ( let k = 0; ! world.lit; k ++ ) {

			if ( k > 400 ) throw new Error( 'The light round the eye does not come.' );
			world.draw( look, width, height, scale );
			await device.queue.onSubmittedWorkDone();

		}
		world.jump( false );

	};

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
	/** One layer of a texture that the world has made, by its name: of four bytes a texel as a picture, of one number a texel shown from its least to its most. */
	async function peek( name: string, layer = 0, level = 0 ): Promise<{ png: string; low?: number; high?: number }> {

		const texture = made.get( name )!;
		if ( texture.format.startsWith( 'rgba8' ) ) return { png: await printed( texture, layer, level, true ) };
		if ( ! /32float$/.test( texture.format ) ) throw new Error( `world: '${ name }' is ${ texture.format }, which this does not show` );
		const width = texture.width >> level, height = texture.height >> level, row = Math.ceil( width * 4 / 256 ) * 256, buffer = kit.buffer( 'peek', row * height ), shown = kit.texture( 'peeked', 'rgba8unorm', [ width, height ], TEXTURE.COPY_DST );
		kit.submit( 'copy', ( encoder ) => encoder.copyTextureToBuffer( { texture, origin: [ 0, 0, layer ], mipLevel: level }, { buffer, bytesPerRow: row }, [ width, height, 1 ] ) );
		const all = new Float32Array( await kit.read( buffer ) ), of = Float32Array.from( { length: width * height }, ( _, k ) => all[ Math.floor( k / width ) * row / 4 + k % width ] ), low = of.reduce( ( a, b ) => Math.min( a, b ) ), high = of.reduce( ( a, b ) => Math.max( a, b ) );
		kit.device.queue.writeTexture( { texture: shown }, Uint8Array.from( { length: width * height * 4 }, ( _, k ) => k % 4 === 3 ? 255 : 255 * ( of[ k >> 2 ] - low ) / ( high - low || 1 ) ), { bytesPerRow: width * 4 }, [ width, height, 1 ] );
		buffer.destroy();
		return { png: await printed( shown ), low, high };

	}

	async function shoot( job: Job ): Promise<{ png: string; quads: number; ms: number; things: object; blades: number[]; exposed: number[] }> {

		const { width, height, scale = 1, frames = 48, x, z, over = 1.7 } = job, look: Sight = { ...DEFAULTS, ...job, eye: [ x, job.y ?? 0, z ] }, ground = (): number => ( world.tiles.highAt( x, z ) ?? 0 ) + over;
		world.jump();
		// (first all of the ground there, then the pictures that make one)
		for ( let quiet = 0; quiet < 3; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, ground() - over ) + over;
			const focal = height * scale / 2 / Math.tan( look.angle * Math.PI / 360 );
			world.tiles.choose( look.eye );
			world.things.gather( look.eye, focal );
			quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0;
			await tick();

		}
		await anew( look, width, height, scale );
		// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
		const now = (): number => performance.now();
		let quads = 0, ms = 0, waits = 0;
		const took: number[] = [];
		for ( let k = 0; k < frames; k ++ ) {

			look.time += 1 / 60;
			if ( job.speed ) {

				onward( look, job, over );
				await tick();

			}
			const t = now();
			quads = world.draw( look, width, height, scale ).quads;
			took.push( now() - t );
			waits = Math.max( waits, world.tiles.missing + world.things.missing );
			if ( k % 8 === 7 ) await device.queue.onSubmittedWorkDone();

		}
		took.sort( ( a, b ) => a - b );
		const png = await printed( world.shown ), t0 = now();
		for ( let k = 0; k < 16; k ++ ) { look.time += 1 / 60; world.draw( look, width, height, scale ); }
		await device.queue.onSubmittedWorkDone();
		ms = ( now() - t0 ) / 16;
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return { png, quads, ms, ...( job.speed ? { script: [ 0.5, 0.95, 1 ].map( ( q ) => + took[ Math.ceil( q * took.length ) - 1 ].toFixed( 2 ) ), waits } : {} ), things: await world.things.tell(), blades: await world.lawn.tell(), exposed: world.sky.exposed };

	}
	/** What is seen on the way of a job, from 0 to 1 of it. */
	const wayOf = ( job: Job ): ( t: number ) => Sight => ( t ) => {

		const { to = {} } = job, mid = ( a: number, b: number | undefined ): number => a + ( ( b ?? a ) - a ) * t, x = mid( job.x, to.x ), z = mid( job.z, to.z ), over = mid( job.over ?? 1.7, to.over );
		const y = job.y === undefined ? Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( x, z ) ?? 0 ) + over : mid( job.y, to.y );
		return { ...DEFAULTS, ...job, eye: [ x, y, z ], turn: mid( job.turn ?? 0, to.turn ), lift: mid( job.lift ?? 0, to.lift ) };

	};
	/** Pictures taken on the way from one view to another, each handed over at once, and, but for `stands: false`, each of them once more after the eye has stood there: what differs is what comes, goes or trembles. */
	async function film( job: Job ): Promise<object> {

		const { width, height, scale = 1, frames = 60, keep = 6, stands = true } = job;
		let missing = 0;
		const take = async ( name: string ): Promise<void> => window.__TAKE__?.( name, await printed( world.shown ) );
		const at = wayOf( job );
		const settle = async ( t: number, clock: number ): Promise<void> => {

			for ( let quiet = 0; quiet < 40; ) { world.draw( { ...at( t ), time: clock }, width, height, scale ); quiet = world.lit && world.tiles.settled && ! world.things.missing ? quiet + 1 : 0; await tick(); }

		};
		await anew( at( 0 ), width, height, scale );
		await settle( 0, 0 );
		for ( let k = 1; k <= frames; k ++ ) {

			world.draw( { ...at( k / frames ), time: k / 60 }, width, height, scale );
			await tick();
			if ( k % keep ) continue;
			await take( `m${ k / keep - 1 }` );
			missing = Math.max( missing, world.tiles.missing + world.things.missing );

		}
		const told = { ...await world.things.tell(), missing };
		if ( stands ) for ( let k = keep; k <= frames; k += keep ) { world.jump(); await settle( k / frames, k / 60 ); await take( `s${ k / keep - 1 }` ); }
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return told;

	}
	/** The same way gone once with the upscaler and once with the truth it is measured against ( Gathers.ts ), second for second alike, the clouds too. The truth stops at each picture that is kept until it is the mean of enough. */
	async function beside( job: Job ): Promise<number> {

		const { width, height, scale = 1, frames = 60, keep = 1, by = [ 'upscaler', 'truth' ], means = 128, from = 1, warm = 40, stands = false } = job, at = wayOf( job );
		let kept = 0;
		for ( const way of by ) {

			const picture = ( k: number ): void => { world.draw( { ...at( Math.max( 0, k ) / frames ), time: ( stands ? 0 : k ) / 60, still: stands }, width, height, scale ); };
			world.plain = way === 'truth';
			world.sky.again();
			await anew( at( 0 ), width, height, scale );
			for ( let quiet = 0; quiet < 20; ) { picture( - warm ); quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0; await tick(); }
			// ( the eye gets used to the light first: else each way would be brighter than the one before it )
			for ( let calm = 0, was = '', n = 0; calm < 30 && n < 900; n ++ ) { picture( - warm ); await tick(); const now = String( world.sky.exposed ); calm = now === was ? calm + 1 : 0; was = now; }
			for ( let k = 1 - warm; k <= frames; k ++ ) {

				picture( k );
				await tick();
				if ( k < from || k % keep ) continue;
				if ( way === 'truth' ) {

					world.mean.jump();
					for ( let n = 0; n < means; n ++ ) { picture( k ); if ( n % 4 === 3 ) await device.queue.onSubmittedWorkDone(); }

				}
				await window.__TAKE__?.( `${ way }/${ String( k ).padStart( 4, '0' ) }`, await printed( world.shown ) );
				kept ++;

			}

		}
		world.plain = false;
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return kept;

	}
	/** How steady the picture is on the way from one view to another ( Ruler.ts ). */
	async function measure( job: Job ): Promise<Measured> {

		const { width, height, scale = 1, stops = 24, warm = 24, gather = 16, stands = true } = job, ruler = new Ruler( kit, width, height ), shares: number[][] = [], at = wayOf( job );
		let clock = job.time ?? 20, missing = 0, where = 0;
		// ( the last picture, this one, and the two of the worst stop: they stay on the card until all is done, for writing one down takes longer than drawing ten )
		// eslint-disable-next-line ponlai/history-on-graph -- not a pass of a picture: a tool keeps finished ones
		const [ last, now, ...worst ] = [ 0, 1, 2, 3 ].map( ( k ) => kit.texture( `measured ${ k }`, 'rgba8unorm', [ width, height ], TEXTURE.COPY_SRC | TEXTURE.COPY_DST ) ), copy = ( from: GpuTexture, to: GpuTexture ): void => kit.submit( 'copy', ( encoder ) => encoder.copyTextureToTexture( { texture: from }, { texture: to }, [ width, height, 1 ] ) );
		const picture = ( t: number ): Sight => {

			const look = { ...at( t ), time: clock, still: stands };
			if ( ! stands ) clock += 1 / 60;
			world.draw( look, width, height, scale );
			missing = Math.max( missing, world.tiles.missing + world.things.missing );
			return look;

		};
		await anew( at( 0 ), width, height, scale );
		for ( let quiet = 0; quiet < 60; ) { picture( 0 ); quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0; await tick(); }
		missing = 0;
		for ( let k = 0; k < stops; k ++ ) {

			let look = at( 0 );
			for ( let n = 0; n < warm; n ++ ) { picture( k / Math.max( 1, stops - 1 ) ); if ( n % 8 === 7 ) await tick(); }
			for ( let n = 0; n < gather; n ++ ) { look = picture( k / Math.max( 1, stops - 1 ) ); ruler.gather( made.get( 'gathered' )!, world.sky.gain, gather ); }
			const got = await ruler.compare( look, made.get( 'front' )! );
			if ( job.keep ) {

				copy( world.shown, now );
				if ( got && got[ 2 ] >= Math.max( ...shares.map( ( s ) => s[ 2 ] ), 0 ) ) { copy( last, worst[ 0 ] ); copy( now, worst[ 1 ] ); where = k; }
				copy( now, last );

			}
			if ( got ) shares.push( got );

		}
		if ( errors.length ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		const map = await printed( ruler.draw() ), pictures = where ? await Promise.all( worst.map( ( t ) => printed( t ) ) ) : [];
		for ( const one of [ ruler, last, now, ...worst ] ) one.destroy();
		return { shares, where: map, worst: pictures, at: where, missing };

	}
	/** One picture's way on for an eye that goes where it looks. */
	const onward = ( { eye, turn }: Sight, { speed = 0, y }: Job, over: number ): void => {

		eye[ 0 ] += Math.sin( turn ) * speed / 60;
		eye[ 2 ] -= Math.cos( turn ) * speed / 60;
		if ( y === undefined ) eye[ 1 ] += ( Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( eye[ 0 ], eye[ 2 ] ) ?? 0 ) + over - eye[ 1 ] ) * 0.2;

	};
	/** How long the graphics card works on each pass of a picture, milliseconds: the middle one of many. */
	async function time( job: Job ): Promise<Record<string, number>> {

		const clock = new Clock( kit ), look: Sight = { ...DEFAULTS, ...job, eye: [ job.x, 0, job.z ] }, { width, height, scale = 1, frames = 64, over = 1.7 } = job, all: Record<string, number>[] = [];
		await anew( look, width, height, scale );
		for ( let quiet = 0; quiet < 40; ) {

			look.eye[ 1 ] = job.y ?? Math.max( cooked.sea ?? - 1e4, world.tiles.highAt( job.x, job.z ) ?? 0 ) + over;
			look.time += 1 / 60;
			world.draw( look, width, height, scale );
			quiet = world.tiles.settled && ! world.things.missing ? quiet + 1 : 0;
			await tick();

		}
		// ( every other picture is whole, so that what the card does besides falls on those with and those without a pass alike. A round has an odd number of
		// pictures: some work is done in every second one, and would else always fall on the same ones )
		const less = ( job.without ?? [] ).map( ( w ) => ( { w, all: [] as number[] } ) ), least = ( of: number[] ): number => of.sort( ( a, b ) => a - b )[ Math.floor( of.length / 4 ) ];
		for ( let k = 0; k < frames; k ++ ) {

			const next = async ( without: string[] = [] ) => { look.time += 1 / 60; if ( job.speed ) onward( look, job, over ); return clock.time( () => { world.draw( look, width, height, scale ); }, without ); };
			all.push( await next() );
			for ( const one of less ) { one.all.push( ( await next( one.w.split( '|' ) ) ).whole ); all.push( await next() ); }

		}
		const names = [ ...new Set( all.flatMap( ( a ) => Object.keys( a ) ) ) ], out: Record<string, number> = {};
		// ( what is not in every picture counts as nothing in the others: of each the middle one )
		// ( what goes only now and then on the way of an eye that walks is told by its mean )
		for ( const name of names ) out[ name ] = + ( job.speed && name !== 'whole' ? all.reduce( ( sum, a ) => sum + ( a[ name ] ?? 0 ), 0 ) / all.length : all.map( ( a ) => a[ name ] ?? 0 ).sort( ( a, b ) => a - b )[ Math.floor( all.length / 2 ) ] ).toFixed( 3 );
		out.together = names.filter( ( n ) => n !== 'whole' ).reduce( ( a, n ) => a + out[ n ], 0 );
		// ( others on the card only ever add to it: how long one of the quickest tenth took )
		out.quick = all.map( ( a ) => a.whole ).sort( ( a, b ) => a - b )[ Math.floor( all.length / 10 ) ];
		// ( and one of the slowest tenth: what a picture may cost where more of the work falls on it )
		out.slow = all.map( ( a ) => a.whole ).sort( ( a, b ) => a - b )[ Math.floor( all.length * 0.9 ) ];
		const whole = least( all.map( ( a ) => a.whole ) );
		for ( const { w, all: of } of less ) out[ `adds, ${ w }` ] = + ( whole - least( of ) ).toFixed( 3 );
		return out;

	}
	window.__WORLD__ = { ready: true, errors, shoot, film, beside, measure, time, peek, world };
	if ( query.has( 'tool' ) ) return;

	const walker = new Walker( canvas, world, query ), look: Sight = { ...DEFAULTS, eye: walker.eye };
	const tries = new Tries( kit, world );
	addEventListener( 'keydown', ( e ) => { if ( e.code === 'KeyF' && ! e.repeat ) void tries.on( look.time ); } );
	// ( the game's interface over it )
	const over = query.has( 'ui' ) ? await ( await import( '../ui/OverWorld.ts' ) ).overWorld( { canvas, device, format, world, name: query.get( 'world' ) ?? 'coast', look, held: walker.held } ) : null;
	let before = 0;
	// ( the browser tells of finished pictures in batches, so a page that waited for each would stand still between them: the screen's
	// beat alone keeps the script from running ahead, and only a card that has fallen far behind is waited for )
	let ahead = 0, ready = false, most = 1, begun = 0;
	const beat = new Beat( Number( query.get( 'fps' ) ?? 60 ) );
	const loop = ( ms: number ): void => {

		requestAnimationFrame( loop );
		if ( ! beat.due( ms ) || ahead >= BEHIND ) return;
		beat.hear( world.told.time );
		// ( the finished picture has the screen's own pixels, or `out` to each of the page's; `scale` of those are drawn )
		const out = Number( query.get( 'out' ) ?? devicePixelRatio ), width = Math.round( innerWidth * out ), height = Math.round( innerHeight * out ), scale = Math.min( 1, Number( query.get( 'scale' ) ?? 1.25 ) / out );
		walker.step( ms / 1000, look );
		// ( another hour or weather is another sky, which takes a moment: the last picture stands until then )
		if ( ! world.ready( look, width, height, scale ) ) { says.textContent = 'The sky comes'; return; }
		if ( canvas.width !== width || canvas.height !== height ) { canvas.width = width; canvas.height = height; }
		world.draw( look, width, height, scale );
		if ( over ) over( context.getCurrentTexture(), before ? ( ms - before ) / 1000 : 0 ); else present();
		before = ms;
		ahead ++;
		void device.queue.onSubmittedWorkDone().then( () => ahead -- );
		const missing = world.tiles.missing + world.things.missing;
		if ( ! ready ) {

			// ( nobody watches the world being put together )
			most = Math.max( most, missing );
			// ( but not for ever: what comes late comes in sight )
			begun ||= ms;
			ready = world.tiles.shown.length > 0 && ( missing === 0 && world.lit || ms - begun > 20000 );
			canvas.style.opacity = ready ? '1' : '0';
			says.textContent = `Loading ${ Math.round( 100 * ( 1 - missing / most ) ) } %`;
			return;

		}
		says.textContent = over ? '' : walker.says( look, missing, tries.name );

	};
	requestAnimationFrame( loop );

}
start().catch( ( error: Error ) => {

	says.textContent = error.message;
	console.error( error );

} );
