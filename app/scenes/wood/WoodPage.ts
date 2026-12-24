// The page the light is built on: a small wood, two cameras, and pictures of it for comparing.
//
// `scenes.html?scene=wood&place=<address>` reads the wood from a small file server outside the
// repository and waits; a tool then asks `window.__WOOD__.shoot( job )` for pictures, which go back
// to the same server as raw brightness. Nothing of the old lighting is loaded.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Kit, Light, gpuDevice, roundView, sunward, type Device, type GpuBuffer, type Lamp, type Mist, type Panorama, type Shining, type Vec } from '../../../packages/render/light/index.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import volume from '../../../packages/render/light/volume.wgsl?raw';
import { Day } from './Day.ts';
import { Place, type PlaceView, type State, type Wind } from './Place.ts';
import { shiftsOf } from './Shift.ts';
import { Things } from './Things.ts';
import pack from './pack.wgsl?raw';
import shrink from './shrink.wgsl?raw';

export interface Job {
	name: string;
	view: string;
	width: number;
	height: number;
	/** what each pixel shows, or its light */
	what: 'things' | 'light';
	state?: State;
	/** the hour and the weather, by the name the place has for it; or a clear day's, by the height of the sun and its way, degrees */
	sun?: string | [ height: number, way: number ];
	/** one light alone; all that shine by default */
	light?: 'sun' | 'sky' | 'fire';
	mist?: Mist;
	wind?: Wind;
	/** frames in the still */
	frames?: number;
	/** how many times light goes on from thing to thing; 0: only what comes straight from what shines */
	bounces?: number;
	/** the gloss alone */
	glossOnly?: boolean;
	/** the sky is drawn where nothing stands */
	backdrop?: boolean;
}
/** Pictures one after another, the light of each going on from the last: the sun walks, the wind blows, the camera glides. */
export interface Clip {
	name: string;
	/** the view whose light serves for all of it */
	view: string;
	width: number;
	height: number;
	state?: State;
	mist?: Mist;
	wind?: Omit<Wind, 'time'>;
	/** the height of the sun and its way, degrees, and the second it is */
	pictures: ( PlaceView & { sun: number; way: number; time: number } )[];
	/** the first and the last to be drawn; `before`: how many before them only bring the light there */
	first?: number;
	last?: number;
	before?: number;
	/** frames in each picture */
	frames?: number;
	/** how many times light goes on from thing to thing from one picture to the next */
	bounces?: number;
}
interface SkyFile { sunlight: Vec; sun: number; way: number }

declare global {

	interface Window { __WOOD__?: { ready: boolean; shoot( job: Job ): Promise<Record<string, unknown>>; play( clip: Clip ): Promise<Record<string, unknown>> } }

}

/** How fast a fresh breeze moves a crown's leaves, on the whole, metres a second (wind.wgsl). */
const LEAVES = 0.1;

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();

export async function startWood( address: string ): Promise<void> {

	const status = document.getElementById( 'loading' )!, errors: string[] = [];
	const renderer = new WebGPURenderer( { antialias: false } );
	await renderer.init();
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device );
	device.addEventListener( 'uncapturederror', ( event ) => errors.push( event.error.message ) );
	const place = await Place.load( kit, address );
	const skies = await fetch( `${ address }sky/skies.json` ).then( ( r ) => r.json() as Promise<Record<string, SkyFile>> );
	const dark: Panorama = { width: 4, height: 2, data: new Float32Array( 32 ) }, panoramas = new Map<string, Promise<Panorama>>();
	const panorama = ( name: string ) => {

		if ( ! panoramas.has( name ) ) panoramas.set( name, fetch( `${ address }sky/${ name }.f32` ).then( ( r ) => r.arrayBuffer() ).then( ( b ) => ( { width: 1024, height: 512, data: new Float32Array( b ) } ) ) );
		return panoramas.get( name )!;

	};
	const send = async ( name: string, data: ArrayBuffer ) => {

		const answer = await fetch( `${ address }out/${ name }`, { method: 'PUT', body: data } );
		if ( ! answer.ok ) throw new Error( `wood: ${ name } was not kept (${ answer.status })` );

	};
	const waited = async ( work: () => void ) => {

		const t = now();
		work();
		await device.queue.onSubmittedWorkDone();
		return now() - t;

	};
	const none: readonly Lamp[] = [];

	let days: Promise<Day> | null = null;
	const clearDay = async ( height: number, way: number ) => ( await ( days ??= Day.load( address ) ) ).at( height, way );
	const named = async ( sun: string ): Promise<Pick<Shining, 'sun' | 'sky'>> => {

		const { sunlight, sun: height, way } = skies[ sun ];
		return { sun: Math.max( ...sunlight ) > 0 ? { toward: sunward( height, way ), light: sunlight } : null, sky: await panorama( sun ) };

	};

	/** What shines at an hour: all of it, or one light alone. */
	async function shining( { sun = 'noon', light, mist }: Job ): Promise<Shining> {

		const all = typeof sun === 'string' ? await named( sun ) : await clearDay( ...sun ), only = ( one: string ) => light === undefined || light === one;
		return { sun: only( 'sun' ) ? all.sun : null, sky: only( 'sky' ) ? all.sky : dark, lamps: only( 'fire' ) && typeof sun === 'string' ? place.fires( sun ) : none, mist: mist ?? null };

	}

	let held: { key: string; light: Light } | null = null;

	/** The light round a view; what stands there and where it is seen from decide whether the last one still serves. */
	function lightFor( { view, sun = 'noon' }: Pick<Job, 'view' | 'sun'> ): Light {

		const { eye, target } = place.file.views[ view ], key = `${ view } ${ place.show( typeof sun === 'string' ? sun : 'day' ) }`;
		if ( held?.key !== key ) {

			held?.light.destroy();
			const round = roundView( eye, target );
			held = { key, light: new Light( kit, place, round ) };
			held.light.stand( round.middle );

		}
		return held.light;

	}

	async function shootThings( job: Job, things: Things ): Promise<void> {

		const out = kit.buffer( 'packed', job.width * job.height * 32, BUFFER.STORAGE | BUFFER.COPY_SRC ), packer = kit.compute( 'pack', common + pack );
		things.draw();
		kit.computing( 'pack', ( pass ) => packer.run( pass, { eye: things.eye, depth: things.depth, facing: things.facing, kind: things.kind, packed: out }, Math.ceil( job.width / 8 ), Math.ceil( job.height / 8 ) ) );
		await send( `${ job.name }.f32`, await kit.read( out ) );
		out.destroy();

	}

	async function shootLight( job: Job, things: Things, light: Light ): Promise<Record<string, unknown>> {

		const { state = 'gloss', frames = 16, bounces, glossOnly = false, backdrop = false } = job, took: Record<string, number> = {};
		place.paint( state );
		light.shine( await shining( job ) );
		for ( const { name, run } of light.work( { bounces } ) ) took[ name ] = ( took[ name ] ?? 0 ) + await waited( run );
		const sum = kit.buffer( 'sum', job.width * job.height * 16, BUFFER.STORAGE | BUFFER.COPY_SRC ), shifts = shiftsOf( frames ), flames = ( job.light ?? 'fire' ) === 'fire' && ! glossOnly;
		took.frames = 0;
		for ( let f = 0; f < frames; f ++ ) took.frames += await waited( () => {

			things.draw( ...shifts[ f ] );
			light.shade( things, sum, { first: f === 0, turn: f, glossOnly, backdrop } );
			if ( flames ) things.addFlames( sum );

		} );
		await keep( job, sum, frames );
		sum.destroy();
		return Object.fromEntries( Object.entries( took ).map( ( [ name, ms ] ) => [ name, Math.round( ms ) ] ) );

	}

	/** Sends a sum of frames as their mean: red, green, blue and how much of the pixel things cover. */
	async function keep( job: Job, sum: GpuBuffer, frames: number ): Promise<void> {

		const mean = new Float32Array( await kit.read( sum ) );
		for ( let i = 0; i < mean.length; i ++ ) mean[ i ] /= frames;
		await send( `${ job.name }.f32`, mean.buffer );

	}

	async function play( { name, view, width, height, state = 'gloss', mist, wind, pictures, first = 0, last = pictures.length - 1, before = 4, frames = 16, bounces = 2 }: Clip ): Promise<Record<string, unknown>> {

		const t0 = now(), light = lightFor( { view } ), things = new Things( kit, place, width, height ), shifts = shiftsOf( frames );
		const sum = kit.buffer( 'sum', width * height * 16, BUFFER.STORAGE | BUFFER.COPY_SRC ), small = kit.buffer( 'small', width * height * 4, BUFFER.STORAGE | BUFFER.COPY_SRC ), count = kit.uniform( 'frames', Float32Array.from( [ frames, 0, 0, 0 ] ) );
		errors.length = 0;
		place.paint( state );
		const begin = Math.max( 0, first - before );
		for ( let i = begin; i <= last; i ++ ) {

			const { sun, way, time, ...seen } = pictures[ i ];
			place.blow( wind ? { ...wind, time } : null );
			light.shine( { ...await clearDay( sun, way ), mist: mist ?? null } );
			for ( const { run } of light.work( i === begin ? {} : { bounces, afresh: false, stirred: wind ? LEAVES * wind.strength * Math.abs( time - pictures[ i - 1 ].time ) : 0 } ) ) run();
			if ( i >= first ) {

				things.look( seen );
				shifts.forEach( ( shift, turn ) => {

					things.draw( ...shift );
					light.shade( things, sum, { first: turn === 0, turn, backdrop: true } );

				} );
				kit.computing( 'shrink', ( pass ) => kit.compute( 'shrink', common + volume + shrink ).run( pass, { frames: count, sum, small }, Math.ceil( width * height / 64 ) ) );
				await send( `${ name }/${ String( i ).padStart( 4, '0' ) }.e5`, await kit.read( small ) );

			} else await device.queue.onSubmittedWorkDone();
			if ( errors.length > 0 ) throw new Error( errors[ 0 ] );

		}
		for ( const one of [ things, sum, small, count ] ) one.destroy();
		return { pictures: last - first + 1, ms: Math.round( now() - t0 ) };

	}

	window.__WOOD__ = {
		ready: true,
		play,
		async shoot( job ) {

			const t0 = now(), light = job.what === 'light' ? lightFor( job ) : null, things = new Things( kit, place, job.width, job.height );
			errors.length = 0;
			place.blow( job.wind ?? null );
			things.look( place.file.views[ job.view ] );
			const took = light ? await shootLight( job, things, light ) : await shootThings( job, things );
			things.destroy();
			if ( errors.length > 0 ) throw new Error( errors[ 0 ] );
			return { ...took, triangles: things.triangles, ms: Math.round( now() - t0 ) };

		},
	};
	status.textContent = 'ready';

}
