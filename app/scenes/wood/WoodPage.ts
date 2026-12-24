// The page the light is built on: a small wood, two cameras, and pictures of it for comparing.
//
// `scenes.html?scene=wood&place=<address>` reads the wood from a small file server outside the
// repository and waits; a tool then asks `window.__WOOD__.shoot( job )` for pictures, which go back
// to the same server as raw brightness. Nothing of the old lighting is loaded.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Kit, Maps, Skylight, Sunlight, Volume, glossTable, gpuDevice, sharedOut, skyDirections, sunward, type Device, type GpuBuffer, type Mist, type Panorama, type Vec } from '../../../packages/render/light/index.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import volumeCode from '../../../packages/render/light/volume.wgsl?raw';
import levelsCode from '../../../packages/render/light/levels.wgsl?raw';
import floorCode from '../../../packages/render/light/floor.wgsl?raw';
import walkCode from '../../../packages/render/light/walk.wgsl?raw';
import mistCode from '../../../packages/render/light/mist.wgsl?raw';
import airCode from '../../../packages/render/light/air.wgsl?raw';
import shafts from '../../../packages/render/light/shafts.wgsl?raw';
import sunCode from '../../../packages/render/light/sun.wgsl?raw';
import skyCode from '../../../packages/render/light/sky.wgsl?raw';
import glossCode from '../../../packages/render/light/gloss.wgsl?raw';
import probesCode from '../../../packages/render/light/probes.wgsl?raw';
import shade from '../../../packages/render/light/shade.wgsl?raw';
import { Place, type State } from './Place.ts';
import { shiftsOf } from './Shift.ts';
import { Things } from './Things.ts';
import pack from './pack.wgsl?raw';

export interface Job {
	name: string;
	view: string;
	width: number;
	height: number;
	/** what each pixel shows, or its light */
	what: 'things' | 'light';
	state?: State;
	light?: 'sun' | 'sky' | 'both';
	sun?: string;
	/** frames in the still */
	frames?: number;
	/** how many times light goes on from thing to thing; 0: only what comes straight from the sun and the sky */
	bounces?: number;
	/** the gloss alone */
	glossOnly?: boolean;
	/** the sky is drawn where nothing stands */
	backdrop?: boolean;
	mist?: Mist;
	/** the slow exact ways to judge the quick one by (shade.wgsl): 'sky' alone, or 'all' the light round a place */
	slow?: 'sky' | 'all';
	/** directions the sky past the crowns is asked in, and the slow sky */
	skyRays?: number;
	/** what the high things leave of the sky: asked of maps, or left to the probes' rays */
	mapped?: boolean;
	/** directions over the sun's disc */
	sunRays?: number;
	/** texels across the sun's maps, and the sky's */
	size?: number;
	skySize?: number;
	/** how far the levels of the sun's maps of the high things reach, and of the sky's maps of the low, metres */
	highReaches?: number[];
	skyNear?: number[];
	/** the levels of the slow sky's maps: how far they reach and how high their places stand, metres */
	skyReaches?: number[];
	skyTall?: number[];
	/** how far the dapples are blended, metres */
	blend?: number;
}
interface SkyFile { sunlight: Vec; sun: number; way: number }

declare global {

	interface Window { __WOOD__?: { ready: boolean; shoot( job: Job ): Promise<Record<string, unknown>> } }

}

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();

export async function startWood( address: string ): Promise<void> {

	const status = document.getElementById( 'loading' )!, errors: string[] = [];
	const renderer = new WebGPURenderer( { antialias: false } );
	await renderer.init();
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device );
	device.addEventListener( 'uncapturederror', ( event ) => errors.push( event.error.message ) );
	const place = await Place.load( kit, address ), taps = kit.sampler( 'taps', false ), soft = kit.sampler( 'soft', true );
	const gloss = kit.uniform( 'gloss table', glossTable() );
	const skies = await fetch( `${ address }sky/skies.json` ).then( ( r ) => r.json() as Promise<Record<string, SkyFile>> );
	const panoramas = new Map<string, Promise<Panorama>>();
	const panorama = ( name: string ) => {

		if ( ! panoramas.has( name ) ) panoramas.set( name, fetch( `${ address }sky/${ name }.f32` ).then( ( r ) => r.arrayBuffer() ).then( ( b ) => ( { width: 1024, height: 512, data: new Float32Array( b ) } ) ) );
		return panoramas.get( name )!;

	};
	const send = async ( name: string, data: ArrayBuffer ) => {

		const answer = await fetch( `${ address }out/${ name }`, { method: 'PUT', body: data } );
		if ( ! answer.ok ) throw new Error( `wood: ${ name } was not kept (${ answer.status })` );

	};
	const packer = kit.compute( 'pack', common + pack ), shader = kit.compute( 'shade', common + volumeCode + levelsCode + floorCode + mistCode + walkCode + sunCode + skyCode + glossCode + probesCode + shade ), shafter = kit.compute( 'shafts', common + volumeCode + levelsCode + mistCode + sunCode + skyCode + airCode + probesCode + shafts );
	const waited = async ( work: () => void ) => {

		const t = now();
		work();
		await device.queue.onSubmittedWorkDone();
		return Math.round( now() - t );

	};

	async function shootThings( job: Job, things: Things ): Promise<void> {

		const out = kit.buffer( 'packed', job.width * job.height * 32, BUFFER.STORAGE | BUFFER.COPY_SRC );
		things.draw();
		kit.computing( 'pack', ( pass ) => packer.run( pass, { eye: things.eye, depth: things.depth, facing: things.facing, kind: things.kind, packed: out }, Math.ceil( job.width / 8 ), Math.ceil( job.height / 8 ) ) );
		await send( `${ job.name }.f32`, await kit.read( out ) );
		out.destroy();

	}

	/** Everything that depends on the camera, the lights and the mist but not on what things are made of. */
	interface Stage { key: string; sunlight: Sunlight; skylight: Skylight; volume: Volume; many: Maps; slowly: GpuBuffer; turns: number; someSky( turn: number ): void; brightest: number; pieces: Vec[]; up: Vec[]; took: Record<string, unknown> }
	let stage: Stage | null = null;

	function strike(): void {

		if ( stage ) for ( const b of [ stage.sunlight, stage.skylight, stage.volume, stage.many, stage.slowly ] ) b.destroy();
		stage = null;

	}

	async function staged( job: Job ): Promise<Stage> {

		const { light = 'both', sun = 'noon', bounces = 4, slow, mapped = true, skyRays = 256, sunRays = 16, size = 2048, skySize = 1024 } = job, given = skies[ sun ], took: Record<string, unknown> = {};
		const key = JSON.stringify( [ job.view, light, sun, slow === 'sky', slow === 'sky' ? bounces > 0 : 0, mapped, skyRays, sunRays, size, skySize, job.highReaches, job.skyNear, job.skyReaches, job.skyTall, job.blend, job.mist ] );
		if ( stage?.key === key ) return { ...stage, took };
		strike();
		const view = place.file.views[ job.view ], off = Math.hypot( ...view.eye.map( ( e, i ) => e - view.target[ i ] ) ), ahead = off < 20 ? 0.35 : 1;
		const middle: Vec = [ view.eye[ 0 ] + ( view.target[ 0 ] - view.eye[ 0 ] ) * ahead, 0, view.eye[ 2 ] + ( view.target[ 2 ] - view.eye[ 2 ] ) * ahead ];
		const withSun = light !== 'sky', withSky = light !== 'sun', around = slow !== 'sky', wide = Math.round( 12 + off * 0.35 );
		// (each level about twice as wide as the one within it: a branch's shadow is lost where a texel is as wide as the branch)
		const rings = [ wide ];
		while ( rings.at( - 1 )! * 3 < 64 ) rings.push( Math.round( rings.at( - 1 )! * 2.1 ) );
		rings.push( 64 );
		const sky: Panorama = withSky ? await panorama( sun ) : { width: 4, height: 2, data: new Float32Array( 32 ) };

		const sunlight = new Sunlight( kit, place, { taps, soft }, withSun ? { directions: sunRays, size, low: [ 6, 20, 45 ], lowTall: [ 4, 6, 8 ], high: job.highReaches ?? rings, highTall: ( job.highReaches ?? rings ).map( () => 26 ), blend: job.blend ?? 0.012 } : null );
		sunlight.aim( sunward( given.sun, given.way ), given.sunlight, middle, - 0.5 );
		took.sun = await waited( () => sunlight.draw() );

		const skylight = new Skylight( kit, place, around ? { directions: 64, size: skySize, near: job.skyNear ?? [ 8, 22 ], nearTall: [ 4, 26 ], wide: rings, wideTall: rings.map( () => 26 ) } : null );
		skylight.aim( sky, middle );
		took.sky = await waited( () => skylight.draw() );

		const volume = new Volume( kit, place ), perFrame = 16, turns = skyRays / perFrame;
		const skyward = skyDirections( skyRays ), shares = withSky ? sharedOut( sky, skyward ) : [];
		// (the slow sky is asked in the picture itself, of everything; the other by the probes, of the high things)
		const many = new Maps( kit, place, slow === 'sky' ? { label: 'slow sky', size, count: perFrame, reaches: job.skyReaches ?? [ 8, 22, 70 ], tall: job.skyTall ?? [ 4, 26, 26 ], which: [ 'low', 'high', 'ground' ] } : { label: 'sky past the high things', size: withSky && mapped ? 1024 : 4, count: perFrame, reaches: [ 14, 70 ], tall: [ 12, 26 ], which: [ 'high', 'ground' ] } );
		const slowly = kit.uniform( 'slow skies', new Uint32Array( [ withSky ? perFrame : 0, many.options.reaches.length, 0, 0 ] ) );
		const someSky = ( turn: number ) => {

			const mine = Array.from( { length: perFrame }, ( _, i ) => i * turns + turn );
			many.aim( mine.map( ( i ) => skyward[ i ] ), mine.map( ( i ) => shares[ i ] ), middle );
			many.draw();

		};
		const brightest = Math.max( ...( withSun ? given.sunlight.map( ( c ) => c * Math.PI ) : [ 0 ] ), ...( withSky ? [ 0, 1, 2 ].map( ( c ) => shares.reduce( ( s, one ) => s + one[ c ], 0 ) ) : [ 0 ] ) );
		if ( around ) {

			volume.stand( middle, off < 20 ? 0.1 : 0.2 );
			volume.lay( job.mist ?? null, sunward( given.sun, given.way ), withSun ? given.sunlight : [ 0, 0, 0 ] );
			took.fill = await waited( () => volume.fill() );
			if ( withSky && mapped ) took.past = await waited( () => {

				for ( let turn = 0; turn < turns; turn ++ ) {

					someSky( turn );
					volume.askSky( many, skyRays, turn === 0 );

				}

			} );

		}
		const up = skyDirections( 64 ), pieces = withSky ? sharedOut( sky, up ) : up.map( (): Vec => [ 0, 0, 0 ] );
		return stage = { key, sunlight, skylight, volume, many, slowly, turns, someSky, brightest, pieces, up, took };

	}

	async function shootLight( job: Job, things: Things ): Promise<Record<string, unknown>> {

		const { state = 'gloss', light = 'both', frames = 16, bounces = 4, slow, mapped = true } = job, withSky = light !== 'sun';
		const { sunlight, skylight, volume, many, slowly, turns, someSky, brightest, pieces, up, took } = await staged( job );
		place.paint( state );
		if ( slow !== 'sky' ) {

			// (as many rays down as up, each opposite one that goes up)
			const rays = up.flatMap( ( d, i ): { toward: Vec; sky: Vec }[] => [ { toward: d, sky: pieces[ i ] }, { toward: [ - d[ 0 ], - d[ 1 ], - d[ 2 ] ], sky: [ 0, 0, 0 ] } ] );
			volume.darken();
			if ( bounces > 0 || job.mist ) took.light = await waited( () => volume.light( sunlight.bindings, skylight.bindings, brightest ) );
			took.passes = await waited( () => {

				volume.pass( { rays, mapped: withSky && mapped, still: true } );
				if ( bounces > 0 ) for ( let i = 0; i <= bounces; i ++ ) volume.pass( { rays, mapped: withSky && mapped } );
				// (the mist alone passes its own light on)
				else if ( job.mist ) for ( let i = 0; i < 6; i ++ ) volume.pass( { rays, mapped: withSky && mapped, still: true } );

			} );

		}

		const sum = kit.buffer( 'sum', job.width * job.height * 16, BUFFER.STORAGE | BUFFER.COPY_SRC ), choice = kit.uniform( 'choice', new Uint32Array( 8 ) ), march = kit.uniform( 'march', new Uint32Array( 4 ) );
		const shifts = shiftsOf( frames );
		let skyMs = 0, shadeMs = 0;
		for ( let f = 0; f < frames; f ++ ) {

			if ( slow === 'sky' && ( f === 0 || turns > 1 ) ) skyMs += await waited( () => someSky( f % turns ) );
			const numbers = new Uint32Array( [ f === 0 ? 1 : 0, slow === 'sky' ? 1 : slow === 'all' ? 2 : 0, 0, 2, job.glossOnly ? 1 : 0, job.backdrop ? 1 : 0, 0, 0 ] );
			new Float32Array( numbers.buffer )[ 2 ] = turns;
			device.queue.writeBuffer( choice, 0, numbers );
			device.queue.writeBuffer( march, 0, new Uint32Array( [ f, 0, 0, 0 ] ) );
			const asked = slow === 'sky' ? { ...skylight.bindings, skies: slowly, wideMaps: many.depth, wides: many.numbers } : skylight.bindings;
			shadeMs += await waited( () => {

				things.draw( ...shifts[ f ] );
				kit.computing( 'shade', ( pass ) => shader.run( pass, { ...sunlight.bindings, ...volume.bindings, ...volume.cells, ...asked, eye: things.eye, choice, glossTable: gloss, depth: things.depth, front: things.front, through: things.through, facing: things.facing, kind: things.kind, sum }, Math.ceil( job.width / 8 ), Math.ceil( job.height / 8 ) ) );
				if ( job.mist && ! job.glossOnly ) kit.computing( 'shafts', ( pass ) => shafter.run( pass, { ...sunlight.bindings, ...skylight.bindings, ...volume.bindings, eye: things.eye, how: march, depth: things.depth, sum }, Math.ceil( job.width / 8 ), Math.ceil( job.height / 8 ) ) );

			} );

		}
		await keep( job, sum, frames );
		for ( const b of [ sum, choice, march ] ) b.destroy();
		return { ...took, ...( slow === 'sky' ? { slowSky: skyMs } : {} ), frames: shadeMs };

	}

	/** Sends a sum of frames as their mean: red, green, blue and how much of the pixel things cover. */
	async function keep( job: Job, sum: GpuBuffer, frames: number ): Promise<void> {

		const mean = new Float32Array( await kit.read( sum ) );
		for ( let i = 0; i < mean.length; i ++ ) mean[ i ] /= frames;
		await send( `${ job.name }.f32`, mean.buffer );

	}

	window.__WOOD__ = {
		ready: true,
		async shoot( job ) {

			const t0 = now(), things = new Things( kit, place, job.width, job.height );
			errors.length = 0;
			things.look( place.file.views[ job.view ] );
			const took = job.what === 'things' ? await shootThings( job, things ) : await shootLight( job, things );
			things.destroy();
			if ( errors.length > 0 ) throw new Error( errors[ 0 ] );
			return { ...took, triangles: things.triangles, ms: Math.round( now() - t0 ) };

		},
	};
	status.textContent = 'ready';

}
