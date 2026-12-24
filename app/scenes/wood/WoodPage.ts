// The page the light is built on: a small wood, two cameras, and pictures of it for comparing.
//
// `scenes.html?scene=wood&place=<address>` reads the wood from a small file server outside the
// repository and waits; a tool then asks `window.__WOOD__.shoot( job )` for pictures, which go back
// to the same server as raw brightness. Nothing of the old lighting is loaded.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Kit, Light, gpuDevice, roundView, sunward, type Device, type GpuBuffer, type Lamp, type Mist, type Panorama, type Shining, type Vec } from '../../../packages/render/light/index.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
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
	/** the hour and the weather, by the name the place has for it */
	sun?: string;
	/** one light alone; all that shine by default */
	light?: 'sun' | 'sky' | 'fire';
	mist?: Mist;
	/** frames in the still */
	frames?: number;
	/** how many times light goes on from thing to thing; 0: only what comes straight from what shines */
	bounces?: number;
	/** the gloss alone */
	glossOnly?: boolean;
	/** the sky is drawn where nothing stands */
	backdrop?: boolean;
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

	/** What shines at an hour: all of it, or one light alone. */
	async function shining( { sun = 'noon', light, mist }: Job ): Promise<Shining> {

		const { sunlight, sun: height, way } = skies[ sun ], only = ( one: string ) => light === undefined || light === one;
		return { sun: only( 'sun' ) && Math.max( ...sunlight ) > 0 ? { toward: sunward( height, way ), light: sunlight } : null, sky: only( 'sky' ) ? await panorama( sun ) : dark, lamps: only( 'fire' ) ? place.fires( sun ) : none, mist: mist ?? null };

	}

	let held: { key: string; light: Light } | null = null;

	/** The light round a view; what stands there and where it is seen from decide whether the last one still serves. */
	function lightFor( { view, sun = 'noon' }: Job ): Light {

		const { eye, target } = place.file.views[ view ], key = `${ view } ${ place.show( sun ) }`;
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
		for ( const { name, run } of light.work( bounces ) ) took[ name ] = ( took[ name ] ?? 0 ) + await waited( run );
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

	window.__WOOD__ = {
		ready: true,
		async shoot( job ) {

			const t0 = now(), light = job.what === 'light' ? lightFor( job ) : null, things = new Things( kit, place, job.width, job.height );
			errors.length = 0;
			things.look( place.file.views[ job.view ] );
			const took = light ? await shootLight( job, things, light ) : await shootThings( job, things );
			things.destroy();
			if ( errors.length > 0 ) throw new Error( errors[ 0 ] );
			return { ...took, triangles: things.triangles, ms: Math.round( now() - t0 ) };

		},
	};
	status.textContent = 'ready';

}
