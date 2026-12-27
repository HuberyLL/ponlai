// The page the waters of the island are built on: a pool in the wood, the brook that falls into it and the stream that leaves it, and pictures of them for comparing.
//
// The wood and its light are those of demos/scenes/wood/, with a place of its own; the water is the sea's (packages/render/sea/). `scenes.html?scene=glade&place=<address>` reads the files from
// a small file server outside the repository and waits; a tool then asks `window.__GLADE__.shoot( job )` for pictures, which go back to it as raw light. Nothing of the old water is loaded.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Kit, TEXTURE, gpuDevice, type Device, type GpuBuffer, type GpuTexture } from '../../../packages/render/detail/index.ts';
import { Light, middleOf, sunward, type Mist, type Panorama, type Shining, type Vec } from '../../../packages/render/light/index.ts';
import { WaterDepths, Kernels, lawn, lightOf, places, WaterSheet, Surf, Surface, type Breakers, type SkyOverWater, type WaterParts, type SurfLook, type SeaWeather, type Work } from '../../../packages/render/sea/index.ts';
import { Day } from '../wood/Day.ts';
import { Place, type PlaceView } from '../wood/Place.ts';
import type { Weathered } from '../wood/Weather.ts';
import airing from './airing.wgsl?raw';
import { Airlight } from './Airlight.ts';
import asking from './asking.wgsl?raw';
import { Basin, begin, type BrookKind } from './Basin.ts';
import bathed from './bathed.wgsl?raw';
import { Canopy } from './Canopy.ts';
import canopy from './canopy.wgsl?raw';
import { TO_SCREEN } from './colours.ts';
import lay from './lay.wgsl?raw';
import { Round } from './Round.ts';
import { heavenOf } from './skies.ts';
import { BREEZE, BROOK, CALM, GREAT, inModel, LOOK, merged, RIPPLES, RUFFLED, SPRAY, WATERS, type WaterName } from './waters.ts';
import { Times } from '../timed.ts';

export interface Job {
	/** the picture's file */
	name: string;
	/** a camera of the place, by its name, or one of its own */
	view: string | PlaceView;
	width: number;
	height: number;
	/** an hour of the light lab's by its name, or a clear day's by the height of the sun and its way, degrees */
	sun?: string | [ height: number, way: number ];
	mist?: Mist | null;
	weather?: Weathered;
	passes?: number;
	facets?: number;
	/** how many times light goes on from thing to thing */
	bounces?: number;
	/** how much of each part of the water's light is shown; `surface: false`: the wood alone, dry */
	parts?: WaterParts;
	/** for how many seconds the brook has run when the picture is taken; 0: the pool stands full and still, and nothing runs. (All that is told in seconds and metres here is meant for the place itself; only a camera stands in its model.) */
	runs?: number;
	/** what this place's waters do otherwise than waters.ts says */
	brook?: Partial<BrookKind>;
	/** and what their foam looks like otherwise */
	look?: Partial<SurfLook>;
	/** nothing comes in: a pool of its own, with what drips from the trees */
	still?: boolean;
	/** how the air over a great water moves, otherwise than waters.ts says */
	breeze?: Partial<SeaWeather>;
	/** what the water is like; by default clear, stained by leaves where it is still, and full of chalk in the great falls' lagoon */
	water?: WaterName;
	/** what the waters are in each cell goes along, for looking into: height, depth or less than nothing, velocity ( level.wgsl ); the foam; how wet the ground is; the air round the falls ( breath.wgsl ); and the last frames of what the water mirrors and of what lies in it, and its surface as it is drawn ( skin.wgsl ) */
	fields?: boolean;
	/** the level of the water that mirrors; by default the pool's */
	level?: number;
	/** so many pictures one after the other, name/000 and so on, and how many seconds lie between two */
	frames?: number;
	each?: number;
	/** tells how long each step kept the GPU, of all pictures but the first ( timed.ts ) */
	timed?: boolean;
}
/** A sky of the wood's lab: what the sun or the moon sends, how high it stands and which way; a great moon has a face, that wide, degrees, and the eye sees no more than a share of such a night's sky. */
interface SkyFile { sunlight: Vec; sun: number; way: number; wide?: number; face?: string; sky_seen?: number }

declare global {

	interface Window { __GLADE__?: { ready: boolean; shoot( job: Job ): Promise<Record<string, unknown>> } }

}

/** How long a picture is lit, seconds. */
const SHUTTER = 1 / 48;
/** So far, metres, a pool's water seeps into the ground beside it. */
const SEEPS = 0.8;

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();
const rising = ( x: number, from: number, to: number ) => { const t = Math.min( Math.max( ( x - from ) / ( to - from ), 0 ), 1 ); return t * t * ( 3 - 2 * t ); };

export async function startGlade( address: string ): Promise<void> {

	const status = document.getElementById( 'loading' )!, errors: string[] = [];
	const { gpu } = navigator as unknown as { gpu: { requestAdapter( options: object ): Promise<{ limits: Record<string, number> }> } }, { limits: { maxBufferSize, maxStorageBufferBindingSize, maxStorageBuffersPerShaderStage, maxTextureArrayLayers } } = await gpu.requestAdapter( { powerPreference: 'high-performance' } );
	const renderer = new WebGPURenderer( { antialias: false, requiredLimits: { maxBufferSize, maxStorageBufferBindingSize, maxStorageBuffersPerShaderStage, maxTextureArrayLayers } } );
	await renderer.init();
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device ), kernels = new Kernels( kit, { 'airing.wgsl': airing, 'asking.wgsl': asking, 'bathed.wgsl': bathed, 'canopy.wgsl': canopy, 'lay.wgsl': lay } );
	device.addEventListener( 'uncapturederror', ( event ) => errors.push( event.error.message ) );
	const place = await Place.load( kit, address ), basin = await Basin.load( kernels, address ), skies = await fetch( `${ address }sky/skies.json` ).then( ( r ) => r.json() as Promise<Record<string, SkyFile>> );
	let days: Promise<Day> | null = null;

	/** What shines at an hour. */
	async function shining( sun: NonNullable<Job[ 'sun' ]>, mist: Mist | null ): Promise<Shining> {

		const near = place.kindle( () => true );
		if ( typeof sun !== 'string' ) return { ...await ( await ( days ??= Day.load( address ) ) ).at( ...sun ), mist, ...near };
		const { sunlight, sun: height, way, wide: disc, face, sky_seen: seen } = skies[ sun ], picture = face && await fetch( `${ address }sky/${ face }.f16` ).then( ( r ) => r.arrayBuffer() ), data: ArrayBuffer = await fetch( `${ address }sky/${ sun }.f32` ).then( ( r ) => r.arrayBuffer() ), wide = Math.sqrt( data.byteLength / 8 ), sky: Panorama = { width: wide, height: wide / 2, data: new Float32Array( data ) };
		return {
			sun: Math.max( ...sunlight ) > 0 ? { toward: sunward( height, way ), light: sunlight, half: disc && disc / 2 * Math.PI / 180 } : null, sky, mist,
			seen: { sky: seen, face: picture ? { size: Math.sqrt( picture.byteLength / 8 ), data: new Uint16Array( picture ) } : null }, ...near,
		};

	}

	const brooks = new Map<string, Promise<{ brook: Breakers; level: number }>>(), keyOf = ( ...of: unknown[] ) => JSON.stringify( of );
	/** The waters after so many seconds, each run once. */
	function brookAfter( seconds: number, still: boolean, breeze: Partial<SeaWeather>, as: Partial<BrookKind> ): Promise<{ brook: Breakers; level: number }> {

		const key = keyOf( seconds, still, breeze, as ), { size: model } = basin, open: Partial<BrookKind> = { waves: { ...BREEZE, weather: { ...BREEZE.weather, ...breeze }, model }, breath: SPRAY };
		if ( ! brooks.has( key ) ) brooks.set( key, begin( kernels, basin, merged( { ...BROOK, ...basin.waters, ...( model > 1 ? open : still ? { waves: CALM } : {} ) }, as ), seconds > 0 && ! still ).then( async ( begun ) => {

			if ( seconds > 0 ) await begun.brook.start( Math.max( seconds - 20, 0 ), Math.min( seconds, 20 ) );
			return begun;

		} ) );
		return brooks.get( key )!;

	}

	/** Tells the wood how high the water stands at each place, a little past its shores, and what it wets: what lies in it is seen bent, and what lies by it or is splashed is dark and shines. */
	async function flood( brook: Breakers ): Promise<void> {

		const { corner, gap, across } = place.weather.pools!, water = new Float32Array( await kit.read( brook.water ) ), wet = new Float32Array( await kit.read( brook.wet ) ), heights = new Float32Array( across * across ).fill( - 1000 ), damp = new Float32Array( 3 * across * across ), { corner: own, cell, cells } = brook;
		for ( let j = 0; j < across; j ++ ) for ( let i = 0; i < across; i ++ ) {

			// (the wood's z goes south)
			const p = [ corner[ 0 ] + i * gap - own[ 0 ], - corner[ 1 ] - j * gap - own[ 1 ] ], [ x, y ] = p.map( ( q ) => Math.floor( q / cell ) ), [ u, v ] = p.map( ( q ) => Math.floor( q / basin.cell ) );
			const k = ( y * cells[ 0 ] + x ) * 4, l = v * basin.cells[ 0 ] + u, o = j * across + i;
			damp[ 3 * o + 1 ] = - 1000;
			if ( x < 0 || y < 0 || x >= cells[ 0 ] || y >= cells[ 1 ] || u >= basin.cells[ 0 ] || v >= basin.cells[ 1 ] ) continue;
			if ( water[ k + 1 ] >= 0 ) heights[ o ] = water[ k ];
			damp.set( [ water[ k + 1 ] < 0.03 ? 0.4 * wet[ 2 * l ] + 0.6 * wet[ 2 * l + 1 ] : 0, basin.data[ l ] ], 3 * o );

		}
		// (the ground beside a pool drinks from it, and is the drier the higher it lies over the water: there, weather.wgsl tells it by the water's height, and farther than that height is known, this does)
		const near = heights.slice(), away = near.map( ( level ) => level > - 1000 ? 0 : 1e3 );
		for ( const [ from, by ] of [ [ 0, 1 ], [ across * across - 1, - 1 ] ] ) for ( let k = 0, o = from; k < across * across; k ++, o += by ) for ( const [ u, v ] of [ [ - 1, 0 ], [ - 1, - 1 ], [ 0, - 1 ], [ 1, - 1 ] ] ) {

			const i = o % across + u * by, n = o + ( v * across + u ) * by, to = away[ n ] + gap * Math.hypot( u, v );
			if ( i >= 0 && i < across && n >= 0 && n < across * across && to < away[ o ] ) { away[ o ] = to; near[ o ] = near[ n ]; }

		}
		for ( let o = 0; o < across * across; o ++ ) {

			const ground = damp[ 3 * o + 1 ];
			if ( away[ o ] >= SEEPS || ground <= - 1000 ) continue;
			damp[ 3 * o ] = Math.max( damp[ 3 * o ], 0.5 * ( 1 - rising( ground - near[ o ], 0, 0.06 ) ) * ( 1 - rising( away[ o ], SEEPS / 3, SEEPS ) ) );
			// (the level goes on into the ground that rises out of it: where exactly the two meet, what stands there tells, not these cells. Ground that falls away past a brink is another matter)
			if ( away[ o ] < SEEPS / 3 && ground >= near[ o ] ) heights[ o ] = near[ o ];

		}
		// (a stone's side stands in the water beside the stone, but the hollow under a ledge does not stand in what runs over the ledge, nor does the outer face of a brink in the pool behind it)
		for ( let j = 0; j < across; j ++ ) for ( let i = 0; i < across; i ++ ) {

			const o = j * across + i, level = heights[ o ];
			let low = level > - 1000 ? damp[ 3 * o + 1 ] : 0, least = level;
			if ( level > - 1000 ) for ( let v = Math.max( j - 4, 0 ); v <= Math.min( j + 4, across - 1 ); v += 2 ) for ( let u = Math.max( i - 4, 0 ); u <= Math.min( i + 4, across - 1 ); u += 2 ) {

				const n = v * across + u, ground = damp[ 3 * n + 1 ];
				if ( Math.abs( heights[ n ] - level ) < 0.1 ) low = Math.min( low, ground );
				else if ( heights[ n ] > - 1000 || ( away[ o ] > 0 && ground > - 1000 ) ) least = Math.min( least, Math.max( heights[ n ], ground ) );

			}
			damp[ 3 * o + 2 ] = brook.apart > 0 && least < level - brook.apart ? level - 0.06 : low - 0.02;

		}
		place.weather.stand( heights, damp );

	}

	async function keep( name: string, data: Float32Array<ArrayBuffer> ): Promise<void> {

		const answer = await fetch( `${ address }out/${ name }.f32`, { method: 'PUT', body: data } );
		if ( ! answer.ok ) throw new Error( `glade: ${ name } was not kept (${ answer.status })` );

	}

	/** Numbers of half the length (flows.wgsl) as whole ones. */
	function lengthened( halves: ArrayBuffer ): Float32Array {

		return Float32Array.from( new Uint16Array( halves ), ( h ) => {

			const size = h >> 10 & 31, part = ( h & 1023 ) / 1024;
			return ( h >> 15 ? - 1 : 1 ) * ( size === 0 ? 2 ** - 14 * part : 2 ** ( size - 15 ) * ( 1 + part ) );

		} );

	}

	/** Every second cell of a field each way. */
	function halved( all: Float32Array, [ w, h ]: readonly [ number, number ] ): Float32Array<ArrayBuffer> {

		const each = all.length / ( w * h ), [ across, down ] = [ w >> 1, h >> 1 ], out = new Float32Array( across * down * each );
		for ( let y = 0; y < down; y ++ ) for ( let x = 0; x < across; x ++ ) for ( let c = 0; c < each; c ++ ) out[ ( y * across + x ) * each + c ] = all[ ( 2 * y * w + 2 * x ) * each + c ];
		return out;

	}

	async function send( name: string, sum: GpuBuffer ): Promise<void> {

		const data = new Float32Array( await kit.read( sum ) ), out = new Float32Array( data.length / 4 * 3 );
		for ( let i = 0, o = 0; i < data.length; i += 4 ) for ( let c = 0; c < 3; c ++ ) out[ o ++ ] = data[ i + c ] / Math.max( data[ i + 3 ], 1e-9 );
		await keep( name, out );

	}

	let held: { key: string; light: Light; middle: Vec } | null = null;
	/** The wood's light round a view: what stands there never changes, so it serves until the eye goes elsewhere. */
	function lightFor( { eye, target }: PlaceView, hour: string ): Light {

		const key = JSON.stringify( [ eye, target, place.show( hour ) ] );
		if ( held?.key !== key ) {

			held?.light.destroy();
			held = { key, light: new Light( kit, place ), middle: middleOf( eye, target, ( x, z ) => place.groundAt( x, z ) ) };
			place.stand( held.middle );
			held.light.stand( held.middle );

		}
		return held.light;

	}

	async function shoot( { name, view: which, width, height, sun = 'noon', mist: air = null, weather = {}, passes = 32, facets = 2, bounces = 6, parts = {}, runs: seconds = 0, still = false, water: what = still ? 'tea' : basin.size > 1 ? 'chalk' : 'fresh', brook: as = {}, breeze = {}, look = {}, fields = false, level: asked, frames = 1, each: between = 1 / 12, timed = false }: Job ): Promise<Record<string, unknown>> {

		const { size: model } = basin, sooner = 1 / Math.sqrt( model ), runs = seconds * sooner, each = between * sooner, mist = air && { ...air, thick: air.thick * model, top: air.top / model, far: air.far / model };
		const t0 = now(), took: Record<string, number> = {}, step = ( what: string ) => { took[ what ] = Math.round( now() - t0 ); }, at = typeof which === 'string' ? place.file.views[ which ] : which, own = model > 1 ? GREAT[ what ] : undefined, { brook, level: full } = await brookAfter( runs, still, { ...own?.breeze, ...breeze }, merged( own?.kind ?? {}, as ) ), level = asked ?? full, wet = parts.surface !== false, shares = model > 1 ? RUFFLED : RIPPLES;
		/** The water as it stands so many seconds after the first picture. */
		const stand = async ( after: number ): Promise<void> => {

			const water = kernels.work( 'the water stands' );
			brook.level( water );
			brook.waves.at( runs + after );
			brook.falls?.gather( water );
			water.go();
			await flood( brook );

		};
		step( 'water' );
		await stand( 0 );
		const light = lightFor( at, typeof sun === 'string' && skies[ sun ].face ? 'moon' : 'day' );
		place.weather.set( { wet: 0.12, ...weather, pools: wet }, held!.middle );
		place.paint( 'real' );
		place.blow( null );
		const shines = await shining( sun, mist ), heaven: SkyOverWater = heavenOf( kernels, shines ), moonlit = !! shines.seen?.face, kind = inModel( WATERS[ what ], model ), deep = lightOf( kind, heaven );
		heaven.bake( deep );
		light.shine( shines );
		for ( const { run } of light.work( { bounces } ) ) {

			run();
			await device.queue.onSubmittedWorkDone();

		}
		// (an error where the maps had no room for all that they needed: they would let light through)
		await place.fine?.check();
		step( 'light' );

		const round = new Round( kernels, place, width, height, { breath: wet ? brook.breath : null } ), view = round.look( at, level ), surf = new Surf( kernels, brook, { ...( own?.look ?? LOOK ), ...look } ), { corner, cell, cells } = basin,
			// (the light on the water and the net that it throws are told over cells of the small waves)
			size = Math.max( Math.round( BROOK.small / cell ), 1 ), wide = size * cell, rows = cells.map( ( n ) => Math.floor( n / size ) ) as [ number, number ],
			// (there is no water farther from the eye than the farthest corner of this ground)
			far = Math.hypot( ...[ 0, 1 ].map( ( i ) => Math.max( Math.abs( corner[ i ] - view.camera.at[ i ] ), Math.abs( corner[ i ] + cells[ i ] * cell - view.camera.at[ i ] ) ) ) ), sheet = new WaterSheet( kernels, view.fan( { along: 1.3, across: 0.9, finest: 0.006, far } ) ), over = new WaterSheet( kernels, lawn( [ corner[ 0 ] + wide / 2, corner[ 1 ] + wide / 2 ], rows[ 0 ], rows[ 1 ], wide, true ) );
		const canopied = new Canopy( kernels, corner, rows, wide, level ), depths = new WaterDepths( kernels, heaven, kind, deep, { ground: basin, size, blur: 0.02 } ), { falls, breath } = brook, airy = falls && wet ? new Airlight( kernels, heaven, falls.from, falls.to ) : null;
		const seen = kit.texture( 'the water seen', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED ), flying = kit.texture( 'the water that flies', 'rgba16float', [ width, height ], TEXTURE.TARGET | TEXTURE.SAMPLED ), all = kit.buffer( 'the picture', width * height * 16, BUFFER.STORAGE | BUFFER.COPY_SRC );
		let times: Times | null = null;
		airy?.ask( light, shines, basin );
		for ( let frame = 0; frame < frames; frame ++ ) {

			if ( timed && frame === 1 ) times = new Times( kit, () => round.drawing );
			if ( frame > 0 ) {

				await brook.go( each );
				await stand( frame * each );

			}
			round.air();
			const ready = kernels.work( 'the surface' );
			surf.lay( ready ).raise( ready, sheet, basin, shares ).raise( ready, over, basin );
			sheet.settle( ready, [ view.camera.at[ 0 ], view.camera.at[ 1 ] ], { shore: true } );
			ready.go();
			// (what stands round the water lets the same light through to it in every picture)
			if ( frame === 0 ) canopied.ask( light, shines, over.water, heaven );
			const below = kernels.work( 'the light in the water' ), left = await over.left();
			if ( frame === 0 ) depths.bake( below );
			depths.cast( below, { surface: over.water, foam: over.laid ?? undefined, rows: rows[ 1 ], columns: rows[ 0 ], left } );
			below.go();
			const given = depths.given( level, canopied.shade ), surface = new Surface( kernels, { heaven, water: kind, waves: brook.waves, shares, foam: surf.given( kind, heaven ), facets, parts: moonlit ? { ...parts, glints: 0 } : parts, stands: 1 + 2 + 4 + 8 + 16, low: basin.low } );
			await device.queue.onSubmittedWorkDone();
			if ( frame === 0 ) step( 'surface' );

			let turn = 0;
			for ( const shift of places( passes ) ) {

				const E = view.eye( { shift, pad: round.pad, level, turn } ), fly = ( work: Work, into: GpuTexture, depth: GpuTexture, mirror: boolean ) => {

					work.draw( { colorAttachments: [ { view: into.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 0 ] } ], depthStencilAttachment: { view: depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } }, ( pass, set ) => {

						if ( airy ) falls?.draw( pass, set, { E, ...airy.given( breath ) }, { turn, mirror, look: { shutter: SHUTTER * sooner } } );

					} );

				};
				const F = { first: turn === 0 ? 1 : 0 }, laid = { P: { turned: TO_SCREEN, size: [ width, height ], thick: shines.mist?.thick ?? 0, top: shines.mist?.top ?? 0 }, F, E, frame: round.frame, seen_: seen, flying, all_: all, depth: round.depth };
				const water = () => {

					const work = kernels.work( 'a frame of the water' );
					if ( wet ) surface.spot( work, sheet, { E, ...round.seen }, round.depth );
					work.draw( { colorAttachments: [ { view: seen.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, - 1 ] } ], depthStencilAttachment: { view: round.depth.createView(), depthLoadOp: 'load', depthStoreOp: 'store' } }, ( pass, set ) => {

						if ( wet ) surface.draw( pass, set, turn, { E, ...round.seen, ...given } );

					} );
					fly( work, flying, round.depth, false );
					work.run( kernels.kernel( 'lay.wgsl', 'over' ), laid, width / 8, height / 8 );
					work.go();

				};
				round.draw( light, { turn, shift, heaven, mist: shines.mist ?? null, below: given, level, fly, over: water } );
				kernels.work( 'a frame added' ).run( kernels.kernel( 'lay.wgsl', 'add' ), laid, width / 8, height / 8 ).go();
				if ( ++ turn % 2 === 0 ) await device.queue.onSubmittedWorkDone();

			}
			await device.queue.onSubmittedWorkDone();
			await times?.read();
			if ( fields ) for ( const [ what, from ] of Object.entries( { twin: round.twin.lit, inside: round.inside.lit, skin: over.water } ) ) await keep( `${ name }-${ what }`, new Float32Array( await kit.read( from ) ) );
			await send( frames > 1 ? `${ name }/${ String( frame ).padStart( 3, '0' ) }` : name, all );
			surface.destroy();

		}
		step( 'frames' );
		if ( fields ) {

			await keep( `${ name }-water`, new Float32Array( await kit.read( brook.water ) ) );
			// (the tool cannot take the whole of these in one piece)
			for ( const [ what, from ] of Object.entries( { foam: brook.foam.state, flow: brook.foam.flow, wet: brook.wet } ) ) await keep( `${ name }-${ what }`, halved( what === 'flow' ? lengthened( await kit.read( from ) ) : new Float32Array( await kit.read( from ) ), brook.foam.cells ) );

		}
		if ( fields && breath ) await keep( `${ name }-breath`, new Float32Array( await kit.read( breath.air[ 0 ] ) ) );
		const told = { ...await falls?.told(), air: breath && { corner: breath.corner, cells: breath.cells } };
		if ( frames > 1 ) {

			// (this one has run on)
			for ( const [ key, of ] of brooks ) if ( ( await of ).brook === brook ) brooks.delete( key );
			brook.destroy();

		}
		for ( const thing of [ heaven, round, surf, sheet, over, canopied, airy, depths, seen, flying, all ] ) thing?.destroy();
		return { size: [ width, height ], level: full, points: sheet.points, falls: told, took, times: times?.told(), errors: errors.splice( 0 ) };

	}

	window.__GLADE__ = { ready: true, shoot };
	status.textContent = 'glade';

}
