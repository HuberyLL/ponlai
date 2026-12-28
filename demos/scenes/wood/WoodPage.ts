// The page the light is built on: a small wood, its cameras, and pictures of it for comparing.
//
// `scenes.html?scene=wood&place=<address>` reads the wood from a small file server outside the
// repository and waits; a tool then asks `window.__WOOD__.shoot( job )` for pictures, which go back
// to the same server as raw brightness. Nothing of the old lighting is loaded.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Kit, gpuDevice, type Device, type GpuBuffer } from '../../../packages/render/detail/index.ts';
import { Clock, Light, middleOf, sunward, type Face, type Mist, type Panorama, type Shining, type Vec } from '../../../packages/render/light/index.ts';
import { campfire, flickers, parseFire } from '../../../packages/render/effects/index.ts';
import common from '../../../packages/render/light/common.wgsl?raw';
import volume from '../../../packages/render/light/volume.wgsl?raw';
import { Airborne, type Drifting, type Open } from './Airborne.ts';
import { Day } from './Day.ts';
import { Happens, type Asked } from './Happens.ts';
import { Larger } from './Larger.ts';
import { Movers, type Moved } from './Movers.ts';
import { Leaffall } from './Leaffall.ts';
import { Place, type Glowing, type PlaceView, type State, type Wind } from './Place.ts';
import { Pools } from './Pools.ts';
import { shiftsOf } from './Shift.ts';
import { Things } from './Things.ts';
import type { Weathered } from './Weather.ts';
import gather from './gather.wgsl?raw';
import pack from './pack.wgsl?raw';
import shrink from './shrink.wgsl?raw';

export interface Job {
	name: string;
	/** the view whose light serves, and which is seen where `look` says no other */
	view: string;
	look?: PlaceView;
	width: number;
	height: number;
	/** what each pixel shows, or its light */
	what: 'things' | 'light';
	state?: State;
	/** the hour and the weather, by the name the place has for it; or a clear day's, by the height of the sun and its way, degrees */
	sun?: string | [ height: number, way: number ];
	/** some of the lights, their names joined by +: sun ( or moon ), sky, fire, torches, plants, water; all that shine by default */
	light?: string;
	mist?: Mist;
	wind?: Wind;
	weather?: Weathered;
	/** what drifts in the air; when that is, the wind says */
	adrift?: Drifting;
	/** what happens there (Happens.ts) */
	effects?: Asked[];
	/** what moves there, and where it is (Movers.ts) */
	moves?: Moved[];
	/** frames in the still */
	frames?: number;
	/** how many times light goes on from thing to thing; 0: only what comes straight from what shines */
	bounces?: number;
	/** how many levels its cells have, each twice as wide as the last: few for a small place, that is lit the sooner */
	levels?: number;
	/** the gloss alone */
	glossOnly?: boolean;
	/** the sky is drawn where nothing stands */
	backdrop?: boolean;
}
/** Pictures one after another, the light of each going on from the last: the sun walks, the wind blows, flames flicker, the camera glides. */
export interface Clip {
	name: string;
	/** the view whose light serves for all of it */
	view: string;
	/** the light goes after the camera instead, from where the first picture has it */
	follow?: boolean;
	width: number;
	height: number;
	state?: State;
	mist?: Mist;
	wind?: Omit<Wind, 'time'>;
	/** the hour by its name, one for all pictures; without it each says how high the sun stands and where */
	sun?: string;
	/** and the hour whose sky it clears to */
	then?: string;
	/** the weather, but for the second and what a picture says itself */
	weather?: Weathered;
	adrift?: Drifting;
	effects?: Asked[];
	/** some of the lights, as in `Job` */
	light?: string;
	/** the second it is, and the height of the sun and its way, degrees; how far the sky has cleared, 0 to 1; how wet things are, and how thick the mist is, by then; `round`: where the light has gone, if not after the camera (what a picture shows must not change with it) */
	pictures: ( PlaceView & { time: number; round?: Vec; sun?: number; way?: number; clears?: number; wet?: number; thick?: number; moves?: Moved[] } )[];
	/** the first and the last to be drawn; `before`: how many before them only bring the light there */
	first?: number;
	last?: number;
	before?: number;
	/** frames in each picture */
	frames?: number;
	/** each picture is drawn so many times smaller, each way, in one frame, and brought to its full size with what those before it have shown (Larger.ts); 1: only smoothed by them */
	larger?: number;
	/** how many times light goes on from thing to thing from one picture to the next, and before the first */
	bounces?: number;
	begins?: number;
	levels?: number;
	/** hands back how long a picture takes too, on the whole: each piece of the light's work in the script, each kind of pass on the GPU, milliseconds */
	timed?: boolean;
}
/** `wide`: how wide its disc is, degrees, if it is no common sun or moon; `face`: the file with its face; `sky_seen`: how much of the sky's light the eye sees */
interface SkyFile { sunlight: Vec; sun: number; way: number; wide?: number; face?: string; sky_seen?: number }

declare global {

	interface Window { __WOOD__?: { ready: boolean; shoot( job: Job ): Promise<Record<string, unknown>>; play( clip: Clip ): Promise<Record<string, unknown>> } }

}

/** How long a clip's picture is open, seconds: half the time until the next. What is quick, flames, is drawn smeared by it. */
const SHUTTER = 1 / 48;

/** When the shutter is open for one of a picture's frames: together they share the picture's own time. */
const openAt = ( time: number, turn: number, frames: number ): Open => ( { from: time + ( turn / frames - 0.5 ) * SHUTTER, long: SHUTTER / frames } );

/** Work groups for so many numbers, 64 to a group: no more to a side than a device allows. */
const rows = ( count: number ): [ x: number, y: number ] => [ Math.min( Math.ceil( count / 64 ), 32768 ), Math.ceil( count / 64 / 32768 ) ];

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();

export async function startWood( address: string ): Promise<void> {

	const status = document.getElementById( 'loading' )!, errors: string[] = [];
	// (the cells of nine levels, the maps of a great moon and all that a part's points are asked with are more than a device gives unasked: Volume.ts, Moonlight.ts, points.wgsl)
	const { maxBufferSize, maxStorageBufferBindingSize, maxStorageBuffersPerShaderStage, maxTextureArrayLayers } = ( await ( navigator as unknown as { gpu: { requestAdapter(): Promise<{ limits: Record<string, number> }> } } ).gpu.requestAdapter() ).limits;
	const renderer = new WebGPURenderer( { antialias: false, requiredLimits: { maxBufferSize, maxStorageBufferBindingSize, maxStorageBuffersPerShaderStage, maxTextureArrayLayers } } );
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
	const faces = new Map<string, Promise<Face>>();
	const faceOf = ( name: string ) => {

		if ( ! faces.has( name ) ) faces.set( name, fetch( `${ address }sky/${ name }.f16` ).then( ( r ) => r.arrayBuffer() ).then( ( b ) => ( { size: Math.sqrt( b.byteLength / 8 ), data: new Uint16Array( b ) } ) ) );
		return faces.get( name )!;

	};

	let days: Promise<Day> | null = null;
	const clearDay = async ( height: number, way: number ) => ( await ( days ??= Day.load( address ) ) ).at( height, way );
	const named = async ( sun: string ): Promise<Pick<Shining, 'sun' | 'sky' | 'seen'>> => {

		const { sunlight, sun: height, way, wide, face, sky_seen: seen } = skies[ sun ];
		return { sun: Math.max( ...sunlight ) > 0 ? { toward: sunward( height, way ), light: sunlight, half: wide && wide / 2 * Math.PI / 180 } : null, sky: await panorama( sun ), seen: { sky: seen, face: face ? await faceOf( face ) : null } };

	};

	/** What shines at an hour, all of it or some lights alone. What stands there then is to be shown first (`lightFor`). */
	async function shining( { sun = 'noon', light, mist }: Pick<Job, 'sun' | 'light' | 'mist'> ): Promise<Shining> {

		const all: Pick<Shining, 'sun' | 'sky' | 'seen'> = typeof sun === 'string' ? await named( sun ) : await clearDay( ...sun ), only = ( one: string | Glowing ) => light === undefined || light.split( '+' ).includes( one );
		return { sun: only( 'sun' ) ? all.sun : null, sky: only( 'sky' ) ? all.sky : dark, seen: only( 'sky' ) ? all.seen : { sky: 0 }, ...place.kindle( only ), mist: mist ?? null };

	}

	/** What shines while the sky clears from one hour's to another's, `k` from 0 to 1: the clouds grow thin, and the sun comes through last. */
	async function clearing( from: string, to: string, k: number, more: Pick<Job, 'light' | 'mist'> ): Promise<Shining> {

		const before = await shining( { sun: from, ...more } );
		if ( k <= 0 ) return before;
		const after = await shining( { sun: to, ...more } ), { width, height, data } = before.sky, bright = after.sky.data;
		return { ...after, sun: after.sun && { ...after.sun, light: after.sun.light.map( ( c ) => c * k * k ) as unknown as Vec }, sky: k >= 1 ? after.sky : { width, height, data: data.map( ( c, i ) => c + ( bright[ i ] - c ) * k ) } };

	}

	/** What happens at the hour that is shown: what is asked for, and the camp fire where one burns, whose flame is fetched. */
	async function lend( effects: readonly Asked[] = [] ): Promise<readonly Asked[]> {

		place.played = null;
		const asked = effects.find( ( { kind } ) => kind === 'campfire' );
		if ( ! asked && ! place.burns ) return effects;
		// (it has burned for a while: its smoke stands)
		const fire = asked ?? { kind: 'campfire', when: - 70, seed: 1 }, file = await ( fires ??= fetch( `${ address }fires/campfire.bin` ).then( ( r ) => r.arrayBuffer() ) ), { header } = parseFire( file );
		const { plays } = campfire( [ 1, 1, 1 ], 1 ), how = { wide: plays!.wide * ( fire.size ?? 1 ), seed: fire.seed ?? 1 };
		place.played = { file, flickers: ( time ) => flickers( header, how, time ) };
		return asked ? effects : [ ...effects, fire ];

	}
	let fires: Promise<ArrayBuffer> | null = null;

	let held: { key: string; light: Light; middle: Vec } | null = null;

	/** The light round a view; what stands there and where it is seen from decide whether the last one still serves. */
	const middleFor = ( { eye, target }: Pick<PlaceView, 'eye' | 'target'> ): Vec => middleOf( eye, target, ( x, z ) => place.groundAt( x, z ) );

	function lightFor( { view, sun = 'noon', levels }: Pick<Job, 'view' | 'sun' | 'levels'> ): Light {

		const { eye, target } = place.file.views[ view ], key = `${ view } ${ levels } ${ place.show( typeof sun === 'string' ? sun : 'day' ) }`;
		if ( held?.key !== key ) {

			held?.light.destroy();
			held = { key, light: new Light( kit, place, { levels } ), middle: middleFor( { eye, target } ) };
			place.stand( held.middle );
			held.light.stand( held.middle );

		}
		return held.light;

	}

	async function shootThings( job: Job, things: Things ): Promise<void> {

		const out = kit.buffer( 'packed', job.width * job.height * 32, BUFFER.STORAGE | BUFFER.COPY_SRC ), packer = kit.compute( 'pack', common + pack );
		things.look( place.file.views[ job.view ] );
		things.draw();
		kit.computing( 'pack', ( pass ) => packer.run( pass, { eye: things.eye, depth: things.depth, facing: things.facing, kind: things.kind, packed: out }, Math.ceil( job.width / 8 ), Math.ceil( job.height / 8 ) ) );
		await send( `${ job.name }.f32`, await kit.read( out ) );
		out.destroy();

	}

	async function shootLight( job: Job, things: Things, light: Light ): Promise<Record<string, unknown>> {

		const { state = 'gloss', frames = 16, bounces, glossOnly = false, backdrop = false } = job, took: Record<string, number> = {};
		place.paint( state );
		const over = overlays( things, job.adrift, await lend( job.effects ), job.moves ), time = job.wind?.time ?? job.weather?.time ?? 0;
		light.shine( over.lit( await shining( job ), time ) );
		for ( const { name, run } of light.work( { bounces } ) ) took[ name ] = ( took[ name ] ?? 0 ) + await waited( run );
		over.look( job.look ?? place.file.views[ job.view ] );
		over.move( job.moves );
		took.frames = 0;
		for ( let f = 0; f < frames; f ++ ) took.frames += await waited( () => over.frame( light, f, shiftsOf( frames )[ f ], openAt( time, f, frames ), { glossOnly, backdrop } ) );
		await keep( job, over.sum, frames );
		over.destroy();
		return Object.fromEntries( Object.entries( took ).map( ( [ name, ms ] ) => [ name, Math.round( ms ) ] ) );

	}

	/** Adds up a picture's frames: its things lit, and what lies over them. */
	function overlays( things: Things, adrift?: Drifting, effects?: readonly Asked[], moves?: readonly Moved[] ) {

		const { width, height } = things, texels = ( label: string ) => kit.buffer( label, width * height * 16, BUFFER.STORAGE | BUFFER.COPY_SRC ), sum = texels( 'sum' ), frame = texels( 'frame' );
		const pools = place.weather.flooded ? new Pools( kit, place, width, height ) : null, airborne = new Airborne( kit, place, adrift ), leaves = adrift?.leaves ? new Leaffall( kit, place, adrift.leaves ) : undefined, happens = effects?.length ? new Happens( kit, place, effects ) : undefined, movers = moves?.length ? new Movers( kit, place, moves.map( ( { what } ) => what ) ) : undefined, how = [ 0, 1 ].map( ( first ) => kit.uniform( 'how', Uint32Array.of( first, 0, 0, 0 ) ) );
		return {
			sum,
			/** what shines by a second, the light of what happens with it */
			lit: ( shining: Shining, time: number ): Shining => happens?.lit( shining, time ) ?? shining,
			look( view: PlaceView ): void {

				things.look( view );
				pools?.look( view );
				airborne.look( view );
				leaves?.look( view );
				happens?.look( view );

			},
			move( moved?: readonly Moved[] ): void { if ( moved ) movers?.move( moved ); },
			frame( light: Light, turn: number, shift: readonly [ x: number, y: number ], open: Open, { glossOnly = false, backdrop = true, first = turn === 0 } = {} ): void {

				place.weather.turned( turn );
				pools?.draw( light, turn, shift );
				const fallen = leaves?.at( open.from + open.long / 2 ), pieces = happens?.find( light, things, open, movers );
				things.draw( ...shift, [ fallen, pieces, movers?.now?.copies ].filter( ( list ) => list !== undefined ), happens && ( ( pass ) => happens.stand( pass, things ) ) );
				airborne.fly( things, light, turn, open );
				light.shade( things, frame, { turn, glossOnly, backdrop, over: () => {

					pools?.lay( things, frame, light );
					airborne.lay( things, frame, light, turn );
					happens?.lay( light, things, frame, turn );

				}, upon: () => happens?.upon( light, things, frame, turn ) } );
				if ( ! glossOnly ) things.addFlames( frame, light.mist );
				kit.computing( 'gather', ( pass ) => kit.compute( 'gather', gather ).run( pass, { how: how[ first ? 1 : 0 ], frame, sum }, ...rows( width * height ) ) );

			},
			destroy(): void {

				for ( const one of [ sum, frame, pools, airborne, leaves, happens, movers, ...how ] ) one?.destroy();

			},
		};

	}

	/** Sends a sum of frames as their mean: red, green, blue and how much of the pixel things cover. */
	async function keep( job: Job, sum: GpuBuffer, frames: number ): Promise<void> {

		const mean = new Float32Array( await kit.read( sum ) );
		for ( let i = 0; i < mean.length; i ++ ) mean[ i ] /= frames;
		await send( `${ job.name }.f32`, mean.buffer );

	}

	async function play( { name, view, follow = false, width, height, state = 'gloss', mist, wind, sun: hour, then = hour, weather = {}, adrift, effects, light: only, pictures, first = 0, last = pictures.length - 1, before = 4, frames = 16, larger: times, bounces = 2, begins, levels, timed = false }: Clip ): Promise<Record<string, unknown>> {

		const t0 = now(), light = lightFor( { view, sun: hour ?? [ 0, 0 ], levels } ), things = new Things( kit, place, Math.round( width / ( times ?? 1 ) ), Math.round( height / ( times ?? 1 ) ) ), larger = times ? await Larger.of( renderer, kit, place, things, width, height ) : null, shifts = shiftsOf( frames ), begin = Math.max( 0, first - before );
		const middleAt = ( i: number ): Vec => follow ? pictures[ i ].round ?? middleFor( pictures[ i ] ) : held!.middle;
		if ( follow ) light.stand( middleAt( begin ) );
		place.weather.set( weather, middleAt( begin ) );
		const over = overlays( things, adrift, await lend( effects ), pictures[ 0 ].moves ), small = kit.buffer( 'small', width * height * 4, BUFFER.STORAGE | BUFFER.COPY_SRC ), count = kit.uniform( 'frames', Float32Array.from( [ larger ? 1 : frames, 0, 0, 0 ] ) );
		const clock = timed ? new Clock( device ) : null, script: Record<string, number> = {}, gpu: Record<string, number> = {}, passes: Record<string, number> = {}, shared = 1 / ( last - first + 1 ), counted = ( all: Record<string, number>, name: string, much: number ) => ( all[ name ] = ( all[ name ] ?? 0 ) + much * shared );
		errors.length = 0;
		place.paint( state );
		for ( let i = begin; i <= last; i ++ ) {

			if ( i === first && clock ) kit.watch = ( encoder ) => clock.watch( encoder );
			const { sun = 0, way = 0, time, clears = 0, wet = weather.wet, thick = mist?.thick, moves, ...seen } = pictures[ i ], air = mist && { ...mist, thick: thick! }, middle = middleAt( i );
			place.weather.set( { ...weather, wet, time }, middle );
			place.blow( wind ? { ...wind, time } : null );
			light.shine( over.lit( await ( hour ? clearing( hour, then!, clears, { light: only, mist: air } ) : shining( { sun: [ sun, way ], light: only, mist: air } ) ), time ) );
			if ( follow ) place.stand( middle );
			if ( follow ) light.follow( middle );
			for ( const { name, run } of light.work( i === begin ? { bounces: begins } : { bounces, afresh: false } ) ) {

				const t = now();
				run();
				if ( i >= first ) counted( script, name, now() - t );

			}
			// (what those before the first have shown is asked for too, where a picture goes by them)
			if ( i >= first || larger ) {

				over.look( seen );
				over.move( moves );
				const step = i > begin ? time - pictures[ i - 1 ].time : 0;
				( larger ? [ larger.begin( seen, time, step ) ] : shifts ).forEach( ( shift, turn ) => {

					const open = openAt( time, turn, larger ? 1 : frames );
					if ( wind ) place.flicker( { ...wind, time: open.from + open.long / 2 } );
					over.frame( light, larger ? i - begin : turn, shift, open, { first: turn === 0 } );

				} );
				await larger?.bring( over.sum );

			}
			if ( i >= first ) {

				kit.computing( 'shrink', ( pass ) => kit.compute( 'shrink', common + volume + shrink ).run( pass, { frames: count, sum: larger?.sum ?? over.sum, small }, Math.ceil( width * height / 64 ) ) );
				await send( `${ name }/${ String( i ).padStart( 4, '0' ) }.e5`, await kit.read( small ) );

			} else await device.queue.onSubmittedWorkDone();
			if ( clock && kit.watch ) {

				const read = await clock.read();
				for ( const [ label, ms ] of Object.entries( read.ms ) ) counted( gpu, label, ms );
				for ( const [ label, n ] of Object.entries( read.passes ) ) counted( passes, label, n );
				if ( read.missed > 0 ) counted( passes, 'untimed', read.missed );

			}
			if ( errors.length > 0 ) throw new Error( errors[ 0 ] );

		}
		kit.watch = null;
		const eye = await things.count();
		for ( const one of [ things, over, small, count, larger ] ) one?.destroy();
		if ( follow ) held!.key = '';     // (it stands elsewhere now)
		const most = await place.fine?.check( timed );
		return { pictures: last - first + 1, ms: Math.round( now() - t0 ), ...( timed ? { script, gpu, passes, most, eye } : {} ) };

	}

	window.__WOOD__ = {
		ready: true,
		play,
		async shoot( job ) {

			const t0 = now(), light = job.what === 'light' ? lightFor( job ) : null, things = new Things( kit, place, job.width, job.height );
			errors.length = 0;
			place.weather.set( job.weather ?? {}, held?.middle ?? [ 0, 0, 0 ] );
			place.blow( job.wind ?? null );
			const took = light ? await shootLight( job, things, light ) : await shootThings( job, things );
			const eye = await things.count();
			things.destroy();
			if ( errors.length > 0 ) throw new Error( errors[ 0 ] );
			await place.fine?.check();
			return { ...took, triangles: things.triangles + ( eye?.triangles ?? 0 ), ms: Math.round( now() - t0 ) };

		},
	};
	status.textContent = 'ready';

}
