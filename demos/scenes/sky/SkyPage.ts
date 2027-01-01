// The page the sky is built on: pictures of it, for comparing with those of a slow and exact renderer, and the frames of clips.
//
// It reads the grown clouds and the scenes from a small file server outside the repository and waits;
// a tool then asks `window.__SKY__.shoot( job )` for pictures, which go back to the same server as raw
// brightness. Nothing of the sky that runs is loaded.
import { DataUtils, WebGPURenderer } from 'three/webgpu';
import { Clock, timesOf } from '../Clock.ts';
import probe from './probe.wgsl?raw';
import screen from './screen.wgsl?raw';
import standIns from './whole.wgsl?raw';
import { Book, bookAt, ClearSky, Clouds, PLAIN_AIR, RIMS, Steady, added, shadersOf, viewOf, type Air, type BookFile, type Cloud, type SkyLamp, type Pace, type Round, type CloudPicture, type SightOptions, type CloudSheet, type Shower } from '../../../packages/render/clouds/index.ts';
import { BUFFER, Kit, TEXTURE, gpuDevice, type Bindings, type Device, type GpuBuffer, type GpuTexture } from '../../../packages/render/detail/index.ts';
import { Beyond, Grading, HALO, LiveSky, RAINBOW, SHADERS, Skies, boltIn, dayAt, flares, nightAt, skiesBy, strokeAt, sunAt, type Day, type Heaven, type LiveSkyOptions, type SkyName, type Stroke, type Told, type Turn } from '../../../packages/render/heavens/index.ts';

type Three = [ number, number, number ];
/** A sky as the other renderer has it. */
interface ClearJob {
	name: string;
	what: 'clear';
	/** sun: degrees to the left of the look, and up; eye: m over the sea */
	scene: { sun: [ number, number ]; eye: number } & Partial<Air>;
}
/** What is up in a scene, and how it is looked at; its angles are degrees but for those of the clouds. */
interface CloudScene {
	view: { eye: Three; way: number; up: number; fov: number; size: [ number, number ] };
	air: Partial<Air>;
	lamp: { way: number; up: number; half: number };
	/** all that light the air; the first is the one that lights the clouds */
	lamps: { way: number; up: number; moon: boolean }[];
	/** what stands beyond the air; `share`: how much of the coloured light lights it */
	heaven: Omit<Day[ 'heaven' ], 'moon'> & Partial<Pick<Day[ 'heaven' ], 'moon'>> | null;
	/** how strong the ring round the moon is, and the sun's; whether the sun's own face shows; and how far what stands before the moon is held back */
	rings: [ number, number, number ];
	held: number;
	light: { ground: Three; thick: number };
	clouds: Cloud[];
	sheets: CloudSheet[];
	showers: Shower[];
	/** a stroke of lightning at its brightest, if one burns */
	stroke?: Omit<Stroke, 'line' | 'id' | 'from' | 'to' | 'beats'> & { line: number[] };
	/** for the colour step: how open the sky is, from 0 to 1, and where the sun stands, whatever lights the clouds */
	tone: { open: number; high: number; way: number; unit: number };
	/** the plain sea and land under it: what the water sends back, its waves' file with the sides of their two squares and the variance of the finest, a low island, a tall stone */
	stand: Stand;
}
interface Stand { water: Three; waves: string; sides: [ number, number ]; fine: number; isle: number[]; stone: number[] }
interface CloudJob {
	name: string;
	what: 'clouds';
	/** a file with a CloudScene */
	list: string;
	/** paths from every grain, looks at every texel */
	paths: number;
	looks: number;
	/** without the air before them */
	bare?: boolean;
	/** the finished picture too, with the sea and the land */
	whole?: boolean;
	/** see Clouds.ts */
	finest?: number;
	soft?: number;
	/** where the nets of cells have their middle, m; round the eye if it is left out */
	round?: [ number, number ];
}
/** A stretch of the sky's life. Its frames go back one by one, as a screen shows them, eight bits to a colour. */
interface ClipJob {
	name: string;
	what: 'clip';
	seed: number;
	frames: number;
	/** the first frame that goes back: a long clip can be shot in parts, each begun a little early for its light and its picture to be where they would have come to */
	starts?: number;
	/** seconds of the scene from frame to frame; seconds of the clouds' own in each of those; and which own second the first frame is */
	step: number;
	pace: number;
	own?: number;
	/** the hour of the first frame, and how many go by in a second: a day has 1440 seconds; and which day of the seed's it is */
	hour: number;
	hours?: number;
	day?: number;
	/** the weathers from which second on; a change takes so many */
	weathers: [ number, SkyName ][];
	takes?: number;
	/** m/s of the clouds' own time: the wind, and how fast a new weather comes over the sea */
	wind?: [ number, number ];
	comes?: number;
	/** degrees; and, if the camera moves, where it goes from there in so many seconds, slowly at both ends */
	view: CloudScene[ 'view' ];
	goes?: { to: Partial<CloudScene[ 'view' ]>; takes: number };
	stand: Stand;
	/** a coloured light, in place of the one that the night has of its own; null for none */
	curtains?: Day[ 'heaven' ][ 'curtains' ] | null;
	/** paths from every grain for the first frame, and for each after it; how much of the light known before counts */
	first?: number;
	paths?: number;
	keep?: number;
	/** looks at every texel in a frame, how long their steps are, and how many frames count */
	looks?: number;
	fine?: number;
	most?: number;
	/** every frame stands alone, as the first does: for pictures far apart in time */
	apart?: boolean;
	/** the breadth and height of the round picture that the sea mirrors */
	mirrors?: [ number, number ];
	/** sends the first frame's light too, before the colour step, and the numbers that step goes by; or that of every frame */
	light?: boolean | 'all';
}
/** The same stretch by the sky that is seen live: it runs at `rate` frames a second, of which every so many go back. */
interface LiveJob extends Pick<ClipJob, 'name' | 'seed' | 'frames' | 'pace' | 'own' | 'hour' | 'hours' | 'day' | 'weathers' | 'takes' | 'wind' | 'comes' | 'view' | 'goes' | 'stand' | 'light'> {
	what: 'live';
	rate?: number;
	every?: number;
	/** frames before the first, in which no time goes by, beside those that the sky takes by itself */
	warm?: number;
	/** how the picture is looked at, and the round one */
	sight?: SightOptions;
	round?: SightOptions;
	speed?: Partial<Pace>;
	/** overrides of the light's shader (trail.wgsl) */
	trying?: Record<string, number>;
	/** takes the time of the card for each part of the last so many frames */
	timed?: number;
	/** other ways to do the same, each timed for a spell of frames in turn with the others: so whatever else the card works at weighs on all alike */
	rivals?: { name: string; sight?: SightOptions; speed?: Partial<Pace>; trying?: Record<string, number> }[];
	/** at the end the same moment by the slow ones: twice so many looks, after so many paths; and what both know, as numbers. `of`: a job that asked for them at that moment already; `then`: after so many frames more the live ones are to tell it again */
	beside?: { paths: number; looks: number; out?: number; fine?: number; of?: string; then?: number[]; columns?: boolean };
}
export type Job = ClearJob | CloudJob | ClipJob | LiveJob;
/** A picture's light, and that of the sky alone as the level camera sees it. */
interface Picture { light: ArrayBuffer; sky: ArrayBuffer }

/** The exposure goes by the sky that a camera sees which looks the same way but nearly level, whatever the real one sees of it. */
const LEVEL = { up: 11, fov: 66, size: [ 96, 40 ] as [ number, number ] };
/** So many frames early a part of a clip begins. */
const EARLY = 16;
/** How often each of `rivals` has its turn, for so many frames, of which the first ones do not count. */
const LAPS = 6, SPELL = 24, SETTLES = 8, AS_USUAL: SightOptions = { fine: undefined, coarse: undefined, lasts: undefined, groups: undefined, every: undefined, constants: undefined };
const levelView = ( { eye, way }: CloudScene[ 'view' ] ) => viewOf( eye, way, LEVEL.up, LEVEL.fov, LEVEL.size );

/** The camera between two views, at first and at last slowly. */
function onTheWay( a: CloudScene[ 'view' ], b: Partial<CloudScene[ 'view' ]>, share: number ): CloudScene[ 'view' ] {

	const f = share * share * ( 3 - 2 * share ), go = ( p: number, q = p ) => p + ( q - p ) * f, [ x, y, z ] = a.eye, eye = b.eye ?? a.eye;
	return { size: a.size, eye: [ go( x, eye[ 0 ] ), go( y, eye[ 1 ] ), go( z, eye[ 2 ] ) ], way: go( a.way, b.way ), up: go( a.up, b.up ), fov: go( a.fov, b.fov ) };

}

declare global {

	interface Window { __SKY__?: { ready: boolean; shoot( job: Job ): Promise<Record<string, unknown>> } }

}

const RAD = Math.PI / 180;
/** What stands before the great moon is held back to this share, up to so many degrees from its middle; from so many on it is not. */
const HELD = [ 0.3, 13, 55 ];
/** The look goes north; a scene tells its sun from there. */
const NORTH = 90;
/** What the sea sends back of the light, and 1/m for a gram of cloud in a cubic metre. */
const LIGHT: CloudScene[ 'light' ] = { ground: [ 0.065, 0.08, 0.095 ], thick: 0.1 };

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();

/** How long the calls that hand work to the card have taken so far: submit, writeBuffer, writeTexture. */
const handing = ( queue: object ): number[] => {

	const calls = queue as Record<string, ( ...all: unknown[] ) => void>, spent = [ 0, 0, 0 ];
	[ 'submit', 'writeBuffer', 'writeTexture' ].forEach( ( what, k ) => {

		const own = calls[ what ].bind( queue );
		calls[ what ] = ( ...all ) => {

			const t0 = now();
			own( ...all );
			spent[ k ] += now() - t0;

		};

	} );
	return spent;

};

/** `live`: the address's own words, to show a sky that runs in place of waiting for a tool. */
export async function startSky( address: string, live: URLSearchParams | null = null ): Promise<void> {

	const status = document.getElementById( 'loading' )!, errors: string[] = [];
	if ( ! address ) {

		status.textContent = 'the sky needs the address of the grown clouds: place=http://…/';
		return;

	}
	// (a texture is wiped through a buffer of its own size before its first use)
	const renderer = new WebGPURenderer( { antialias: false, requiredLimits: { maxStorageBuffersPerShaderStage: 10, maxBufferSize: 1 << 30, maxStorageBufferBindingSize: 1 << 28 } } );
	await renderer.init();
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device );
	const handed = handing( device.queue );
	device.addEventListener( 'uncapturederror', ( event ) => errors.push( event.error.message ) );
	const clear = new ClearSky( kit );
	const pages = `${ address }packed/`, index = await fetch( `${ pages }index.json` ).then( ( r ) => r.json() ) as BookFile, book = new Book( kit, index, bookAt( pages ) );
	let clouds: Clouds | null = null, grading: Grading | null = null, beyond: Beyond | null = null;
	/** What stands beyond the air takes a few seconds to make, and no day needs it. */
	const further = async () => {

		if ( ! beyond ) {

			beyond = new Beyond( kit, clear );
			await beyond.grow( await fetch( `${ import.meta.env.BASE_URL }sky/stars.bin` ).then( ( r ) => r.arrayBuffer() ) );

		}
		return beyond;

	};
	const send = ( name: string, body: ArrayBuffer | string ) => fetch( `${ address }out/${ name }`, { method: 'PUT', body } ).then( ( r ) => r.ok || errors.push( `not kept: ${ name }` ) );

	/** A texture of half floats, four to a place, row by row and layer by layer. */
	const texels = async ( texture: GpuTexture ): Promise<ArrayBuffer> => {

		const { width, height, depthOrArrayLayers: deep } = texture, row = Math.ceil( width * 8 / 256 ) * 256, copy = kit.buffer( 'sky, read', row * height * deep, BUFFER.COPY_SRC | BUFFER.COPY_DST );
		kit.submit( 'sky, read', ( encoder ) => encoder.copyTextureToBuffer( { texture }, { buffer: copy, bytesPerRow: row, rowsPerImage: height }, [ width, height, deep ] ) );
		const all = new Uint8Array( await kit.read( copy ) ), out = new Uint8Array( width * 8 * height * deep );
		for ( let y = 0; y < height * deep; y ++ ) out.set( all.subarray( y * row, y * row + width * 8 ), y * width * 8 );
		copy.destroy();
		return out.buffer;

	};

	const toward = ( way: number, up: number ): Three => [ Math.cos( up * RAD ) * Math.cos( way * RAD ), Math.cos( up * RAD ) * Math.sin( way * RAD ), Math.sin( up * RAD ) ];

	const shootClear = async ( { name, scene: { sun, eye, ...air } }: ClearJob ): Promise<void> => {

		clear.update( [ { way: toward( NORTH + sun[ 0 ], sun[ 1 ] ) } ], { ...PLAIN_AIR, ...air }, eye / 1e3 );
		const kept = { world: await texels( clear.world ), light: await texels( clear.light ), left: await texels( clear.left ), lamps: await kit.read( clear.lamps ) };
		for ( const [ part, data ] of Object.entries( kept ) ) await send( `${ name }.${ part }`, data );

	};

	/** Air that neither shines nor hides. */
	const noAir = () => {

		const usage = TEXTURE.SAMPLED | TEXTURE.COPY_DST, light = kit.texture( 'no air, light', 'rgba16float', [ 1, 1, 1 ], usage, '3d' ), left = kit.texture( 'no air, left', 'rgba16float', [ 1, 1, 1 ], usage, '3d' ), ONE = 0x3c00;
		device.queue.writeTexture( { texture: left }, Uint16Array.of( ONE, ONE, ONE, ONE ), { bytesPerRow: 8 }, [ 1, 1, 1 ] );
		return { light, left };

	};

	const shootClouds = async ( { name, list, paths, looks, bare = false, whole = false, finest = 25, soft = 4, round }: CloudJob ): Promise<Record<string, unknown>> => {

		const scene = await fetch( `${ address }${ list }` ).then( ( r ) => r.json() ) as CloudScene, { view, lamp, light, tone, ...up } = scene, way = toward( lamp.way, lamp.up ), took: Record<string, number> = {};
		let t0 = now();
		const done = async ( what: string ) => {

			await device.queue.onSubmittedWorkDone();
			took[ what ] = Math.round( now() - t0 );
			t0 = now();

		};
		clouds ??= new Clouds( kit, book, clear );
		Object.assign( clouds, { finest, soft } );
		const heaven = await lightAir( scene, clouds );
		await done( 'sky' );
		await clouds.set( up.clouds, up.sheets, up.showers );
		await done( 'book' );
		await clouds.light( { way, half: lamp.half * RAD, eye: view.eye, ...light }, round );
		await done( 'cells' );
		await clouds.follow( Math.ceil( paths / 8 ) );
		await done( 'paths' );
		const film = await clouds.look( viewOf( view.eye, view.way, view.up, view.fov, view.size ), looks, bare ? { air: noAir() } : {} );
		await done( 'look' );
		await send( `${ name }.film`, await kit.read( film ) );
		const open = await clouds.open();
		if ( whole ) {

			const around = await clouds.look( { eye: view.eye, round: true, size: [ 1536, 384 ] }, 2 ), front = clouds.develop( film, view.size ), round = clouds.develop( around, [ 1536, 384 ] );
			let picture = await putTogether( clouds, front, round, scene, heaven, looks * 4 );
			const last: { bright?: number } = {};
			if ( scene.stroke ) {

				// the exposure is that of the calm sky
				await developed( picture, view, tone, last );
				const { stroke } = scene, eye = viewOf( view.eye, view.way, view.up, view.fov, view.size ), all_round: Round = { eye: view.eye, round: true, size: [ 1536, 384 ] };
				await clouds.strike( { bolt: stroke.bolt, light: stroke.light.map( ( v ) => v / tone.unit ) as Three }, 1024, false );
				const lit = async ( v: typeof eye | Round, by: CloudPicture, times: number ): Promise<CloudPicture> => {

					const struck = await clouds!.look( v, times, { struck: true } ), own = clouds!.develop( struck, v.size ), light = clouds!.add( by.light, own.light, 1 );
					for ( const one of [ struck, own.light, own.far ] ) one.destroy();
					return { ...by, light };

				};
				const [ a, b ] = [ await lit( eye, front, looks * 2 ), await lit( all_round, round, 4 ) ], bolt = boltIn( kit, clouds.cloud, { ...stroke, line: Float32Array.from( stroke.line ) }, eye, light.thick, tone.unit );
				picture = await putTogether( clouds, a, b, scene, heaven, looks * 4, { bolt, much: 1 } );
				for ( const one of [ a.light, b.light, bolt ] ) one.destroy();

			}
			for ( const one of [ around, front.light, front.far, round.light, round.far ] ) one.destroy();
			await done( 'whole' );
			await send( `${ name }.whole`, picture.light );
			await send( `${ name }.shown`, await developed( picture, view, tone, last, 0 ) );
			await done( 'colours' );

		}
		film.destroy();
		return { took, open: [ tone.open, open ].map( ( v ) => Math.round( v * 1e3 ) / 1e3 ), up: clouds.up };

	};

	/** Sets the clear sky, and what stands beyond it. */
	const lightAir = async ( { view, air: own, lamps, heaven: told, tone: { unit } }: CloudScene, up: Pick<Clouds, 'aglow'> ): Promise<Heaven | null> => {

		const air = { ...PLAIN_AIR, ...own }, eye = view.eye[ 2 ] / 1e3, heaven = told && { ...told, moon: told.moon && { ...told.moon, way: toward( ...told.moon.at ) } };
		const all: SkyLamp[] = [];
		for ( const { way, up: high, moon } of lamps ) all.push( moon ? await ( await further() ).moon.lamp( heaven!.moon!, air ) : { way: toward( way, high ) } );
		clear.update( all, air, eye, unit );
		up.aglow = null;
		if ( ! heaven ) return null;
		const there = await further();
		there.make( heaven );
		there.all_round( heaven, unit );
		const glow = heaven.curtains ? await there.lamp( heaven.share, unit ) : null;
		if ( glow ) clear.update( [ ...all, glow ], air, eye, unit );
		there.on_ground();
		up.aglow = there.aglow;
		return heaven;

	};

	let sea: { file: string; waves: GpuTexture } | null = null;
	const wavesOf = async ( file: string ): Promise<GpuTexture> => {

		if ( sea?.file === file ) return sea.waves;
		sea?.waves.destroy();
		const waves = kit.texture( 'waves', 'rgba16float', [ 1024, 1024 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST ), slopes: ArrayBuffer = await fetch( `${ address }${ file }` ).then( ( r ) => r.arrayBuffer() );
		device.queue.writeTexture( { texture: waves }, new Uint8Array( slopes ), { bytesPerRow: 8192 }, [ 1024, 1024 ] );
		sea = { file, waves };
		return waves;

	};

	/** The clear sky and what stands beyond it, the clouds before it, and the stand-ins for the sea and the land: the light of every pixel, `times` over, and that of the sky alone as the level camera sees it. The caller lets both go. */
	const put = async ( up: { lamp: Bindings }, front: CloudPicture, round: CloudPicture, { view, stand, tone: { unit }, rings, held }: CloudScene, heaven: Heaven | null, times: number, struck: { bolt: GpuTexture; much: number } | null = null, constants: Record<string, number> = {}, each = 8, waits = true ): Promise<{ whole: GpuBuffer; alone: GpuBuffer }> => {

		const [ wide, high ] = view.size, seenBy = viewOf( view.eye, view.way, view.up, view.fov, view.size );
		const out = kit.buffer( 'whole', wide * high * 16 ), alone = kit.buffer( 'whole, sky alone', LEVEL.size[ 0 ] * LEVEL.size[ 1 ] * 16 ), waves = await wavesOf( stand.waves );
		const around = kit.sampler( 'waves', true, 'repeat', 'repeat' ), code = shadersOf( { ...SHADERS, 'whole.wgsl': standIns } )( 'whole.wgsl' ), step = kit.compute( 'whole', code, 'put_together', constants );
		const dark = kit.texture( 'whole, nothing', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST ), far = heaven ? ( await further() ).picture( heaven, seenBy, unit ) : dark, mirror = heaven ? ( await further() ).mirror : dark, moon = heaven?.moon;
		const halo = kit.filled( 'whole, ring', HALO ), turned_back = kit.filled( 'whole, rainbow', RAINBOW ), seen = kit.buffer( 'whole, how free sun and moon stand', 32 );
		const around_ = { round_: round.light, round_kept: round.kept ?? dark };
		kit.submit( 'whole, empty', ( encoder ) => [ out, alone ].forEach( ( one ) => encoder.clearBuffer( one ) ) );
		const numbersOf = ( { right, up: over, ahead, size }: typeof seenBy, n: number ) => {

			const numbers = new Float32Array( 44 );
			numbers.set( [ ...right, 0, ...over, 0, ...ahead, 0 ] );
			new Uint32Array( numbers.buffer ).set( [ ...size, each, n ], 12 );
			numbers.set( [ ...stand.water, stand.fine, ...stand.sides, 0, 0, ...stand.isle, ...stand.stone, ...moon ? [ ...moon.way, moon.wide / 2 ] : [ 0, 1, 0, 0 ], ...HELD, held, ...rings, struck?.much ?? 0 ], 16 );
			return kit.uniform( 'whole', numbers );

		};
		for ( let n = 0; n < times; n ++ ) {

			const S = numbersOf( seenBy, n );
			if ( n === 0 ) {

				const level = numbersOf( levelView( view ), 0 );
				kit.computing( 'whole, free', ( pass ) => kit.compute( 'whole, free', code, 'stand_free', constants ).run( pass, { ...up.lamp, S, ...around_, seen_out: seen }, 1 ) );
				kit.computing( 'whole, sky alone', ( pass ) => kit.compute( 'whole, sky alone', code, 'sky_alone', constants ).run( pass, { ...up.lamp, S: level, ...around_, mirror, seen, whole: alone }, Math.ceil( LEVEL.size[ 0 ] / 8 ), Math.ceil( LEVEL.size[ 1 ] / 8 ) ) );

			}
			kit.computing( 'whole', ( pass ) => step.run( pass, { ...up.lamp, S, front: front.light, front_far: front.far, front_kept: front.kept ?? dark, ...around_, waves, around, halo, turned_back, heaven: far, mirror, bolt: struck?.bolt ?? dark, seen, whole: out }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) ) );
			if ( waits ) await device.queue.onSubmittedWorkDone();
			S.destroy();

		}
		for ( const one of new Set( [ halo, turned_back, seen, dark, far ] ) ) one.destroy();
		return { whole: out, alone };

	};
	const putTogether = async ( ...what: Parameters<typeof put> ): Promise<Picture> => {

		const times = what[ 5 ], { whole, alone } = await put( ...what ), data = new Float32Array( await kit.read( whole ) ).map( ( v ) => v / times ), sky = await kit.read( alone );
		for ( const one of [ whole, alone ] ) one.destroy();
		return { light: data.buffer, sky };

	};

	/** The finished picture as a screen shows it, half floats. `last`: how bright the sky was in the frame before, which the exposure follows. */
	const developed = async ( picture: Picture, view: CloudScene[ 'view' ], { open, high, way, unit }: CloudScene[ 'tone' ], last: { bright?: number } = {}, follows = 1 ): Promise<ArrayBuffer> => {

		grading ??= new Grading( kit );
		const laid = ( name: string, light: ArrayBuffer, size: [ number, number ] ) => {

			const texture = kit.texture( `whole, ${ name }`, 'rgba16float', size, TEXTURE.SAMPLED | TEXTURE.COPY_DST );
			device.queue.writeTexture( { texture }, Uint16Array.from( new Float32Array( light ), ( v ) => DataUtils.toHalfFloat( Math.min( v, 65000 ) ) ), { bytesPerRow: size[ 0 ] * 8 }, size );
			return texture;

		};
		const light = laid( 'light', picture.light, view.size ), sky = laid( 'sky', picture.sky, LEVEL.size );
		const shot = { light, unit, view: viewOf( view.eye, view.way, view.up, view.fov, view.size ), sun: toward( way, high ), high }, now_ = await grading.bright( { ...shot, light: sky, view: levelView( view ) } );
		last.bright = last.bright === undefined ? now_ : last.bright * ( now_ / last.bright ) ** follows;
		const shown = grading.develop( shot, open, last.bright ), out = await texels( shown );
		for ( const one of [ light, sky, shown ] ) one.destroy();
		return out;

	};

	/** Half floats as eight bits, with a dither of one step, the same in every frame, or an even sky would show its steps. */
	const eightBits = ( shown: ArrayBuffer ): ArrayBuffer => Uint8Array.from( new Uint16Array( shown ), ( v, k ) => Math.min( Math.max( DataUtils.fromHalfFloat( v ) * 255 + ( Math.imul( k + 1, 0x9e3779b1 ) >>> 16 ) / 65536, 0 ), 255 ) ).buffer;

	const shootClip = async ( job: ClipJob ): Promise<Record<string, unknown>> => {

		const { name, seed, frames, starts = 0, step, pace, own = 43200, hour, hours = 1 / 60, weathers, takes = 45, wind = [ 5, - 2 ], comes = 15, day = 0, view: shot, goes, stand, curtains, first = 128, paths = 16, keep = 0.94, looks = 1, fine = 1.5, most = 12, apart = false, mirrors: size = [ 1024, 256 ], light = false } = job;
		const turn = ( t: number ): Turn => {

			const s = ( t - own ) / pace, k = Math.max( weathers.filter( ( [ from ] ) => from <= s ).length - 1, 0 ), [ from, to ] = weathers[ k ], f = Math.min( ( s - from ) / takes, 1 );
			return k === 0 ? { from: to, to, progress: 1 } : { from: weathers[ k - 1 ][ 1 ], to, progress: f * f * ( 3 - 2 * f ) };

		};
		const skies = new Skies( { library: book.library, seed, turn, sun: ( t ) => sunAt( hour + ( t - own ) / pace * hours ).up, wind, comes, ahead: 0.5 } );
		const main = new Steady( kit, apart ? 1 : most ), rest = new Steady( kit, apart ? 1 : most ), took: Record<string, number> = {}, last: { bright?: number } = {}, opens: number[] = [];
		clouds ??= new Clouds( kit, book, clear );
		Object.assign( clouds, { finest: 25, soft: 4 } );
		let before = { moved: [ 0, 0 ], unit: 1 }, t0 = now(), open = 0, burning: { stroke: Stroke; main: Steady; rest: Steady } | null = null;
		const done = async ( what: string ) => {

			await device.queue.onSubmittedWorkDone();
			took[ what ] = ( took[ what ] ?? 0 ) + now() - t0;
			t0 = now();

		};
		const begins = Math.max( starts - EARLY, 0 );
		for ( let n = begins; n < frames; n ++ ) {

			const goesOn = n > begins && ! apart, s = n * step, t = own + s * pace, clock = ( day * 24 + hour ) * 60 + s, up = skies.at( t ), night = nightAt( seed, clock ), { sun, lamp, unit, ...there } = dayAt( hour + s * hours, curtains === undefined ? night : { ...night, curtains: curtains && { ...curtains, time: ( curtains.time ?? 0 ) + s } } ), moved: [ number, number ] = [ wind[ 0 ] * t, wind[ 1 ] * t ];
			const view = goes ? onTheWay( shot, goes.to, Math.min( s / goes.takes, 1 ) ) : shot, scene: CloudScene = { ...there, view, lamp, air: up.air, light: LIGHT, clouds: up.clouds, sheets: up.sheets, showers: up.showers, tone: { open, high: sun.up, way: sun.way, unit }, stand };
			await done( 'who is up' );
			const heaven = await lightAir( scene, clouds );
			await done( 'sky' );
			await clouds.set( scene.clouds, scene.sheets, scene.showers );
			await done( 'book' );
			await clouds.light( { way: toward( lamp.way, lamp.up ), half: lamp.half * RAD, eye: view.eye, ...LIGHT, under: up.under, even: up.even }, undefined, { moved, keep: goesOn ? keep : 0, gain: before.unit / unit } );
			await done( 'cells' );
			await clouds.follow( Math.ceil( ( goesOn ? paths : first ) / 8 ) );
			await done( 'paths' );
			const now_ = await clouds.open();
			scene.tone.open = open = goesOn ? open + ( now_ - open ) * 0.1 : now_;
			opens.push( Math.round( open * 100 ) / 100 );
			const went = [ moved[ 0 ] - before.moved[ 0 ], moved[ 1 ] - before.moved[ 1 ] ] as const, gain = before.unit / unit;
			const seen = async ( steady: Steady, v: ReturnType<typeof viewOf> | Round, times: number, struck = false ) => {

				const film = await clouds!.look( v, times, { fine, struck } ), all = steady.take( clouds!.develop( film, v.size ), v, went, gain );
				film.destroy();
				return all;

			};
			const eye = viewOf( view.eye, view.way, view.up, view.fov, view.size ), all_round: Round = { eye: view.eye, round: true, size };
			let front = await seen( main, eye, goesOn ? looks : 8 );
			await done( 'look' );
			let round = await seen( rest, all_round, goesOn ? 1 : 4 );
			await done( 'look round' );
			// a stroke of lightning is a light of its own on top of all that; it leaves the exposure as it was
			const stroke = strokeAt( seed, clock, Math.min( Math.max( up.kind.drops - 1, 0 ), 1 ) ), added: GpuTexture[] = [];
			let struck: { bolt: GpuTexture; much: number } | null = null;
			if ( burning && burning.stroke.id !== stroke?.id ) {

				burning.main.destroy();
				burning.rest.destroy();
				burning = null;

			}
			if ( stroke ) {

				const fresh: boolean = ! burning, much = flares( stroke, clock );
				await clouds.strike( { bolt: stroke.bolt, light: stroke.light.map( ( v ) => v / unit ) as Three }, fresh ? 192 : 32, ! fresh );
				burning ??= { stroke, main: new Steady( kit, most ), rest: new Steady( kit, most ) };
				const [ a, b ] = [ await seen( burning.main, eye, fresh ? 8 : 4, true ), await seen( burning.rest, all_round, fresh ? 4 : 1, true ) ];
				front = { ...front, light: clouds.add( front.light, a.light, much ) };
				round = { ...round, light: clouds.add( round.light, b.light, much ) };
				struck = { much, bolt: boltIn( kit, clouds.cloud, stroke, eye, LIGHT.thick, unit ) };
				added.push( front.light, round.light, struck.bolt );
				await done( 'lightning' );

			}
			const picture = await putTogether( clouds, front, round, scene, heaven, goesOn ? 4 : 32, struck );
			added.forEach( ( one ) => one.destroy() );
			await done( 'whole' );
			const as = `clips/${ name }/${ String( n ).padStart( 4, '0' ) }`, shown = eightBits( await developed( picture, view, scene.tone, last, apart ? 1 : struck ? 0 : 0.2 ) );
			if ( n >= starts ) await send( `${ as }.rgba`, shown );
			if ( light && ( n === starts || light === 'all' && n > starts ) ) {

				const by = light === 'all' ? as : name;
				await send( `${ by }.whole`, picture.light );
				await send( `${ by }.told`, new TextEncoder().encode( JSON.stringify( { view, tone: scene.tone, flares: struck?.much ?? 0, grade: grading!.gradeOf( scene.tone, open, last.bright! ) } ) ).buffer );

			}
			await done( 'colours' );
			before = { moved, unit };

		}
		[ main, rest, burning?.main, burning?.rest ].forEach( ( one ) => one?.destroy() );
		return { took: Object.fromEntries( Object.entries( took ).map( ( [ k, v ] ) => [ k, Math.round( v / ( frames - begins ) ) ] ) ), open: opens.filter( ( _, k ) => k % 12 === 0 ), up: clouds.up };

	};

	/** What to ask two kinds of clouds about, by a picture of the slow ones: places in the clouds that it shows, then such close over the sea all round ( w: 1 ); and for every eight texels the way to the cloud there: where it goes, how far, and the texel. */
	const asksOf = ( film: Float32Array, { eye, ahead, right, up, size: [ wide, high ] }: ReturnType<typeof viewOf> ): { places: Float32Array<ArrayBuffer>; ways: Float32Array<ArrayBuffer> } => {

		const BEND = 6.7270e-8, places: number[] = [], ways: number[] = [], look = ( x: number, y: number ): { d: number[]; far: number } => {

			const i = 8 * ( y * wide + x ), u = ( x + 0.5 ) / wide * 2 - 1, v = ( y + 0.5 ) / high * 2 - 1, d = ahead.map( ( q, c ) => q + u * right[ c ] - v * up[ c ] ), l = Math.hypot( ...d );
			return { d: d.map( ( q ) => q / l + 1e-6 ), far: film[ i + 5 ] < 0.7 * film[ i + 7 ] ? 0 : film[ i + 4 ] / film[ i + 5 ] };

		};
		for ( let n = 0; n < 20000; n ++ ) {

			const i = n * 7919 % ( wide * high ), { d, far } = look( i % wide, Math.floor( i / wide ) ), [ x, y, z ] = d.map( ( q, c ) => eye[ c ] + q * far );
			if ( far > 0 ) places.push( x, y, z + ( x * x + y * y ) * BEND, 0 );

		}
		for ( let n = 0; n < 36 * 24; n ++ ) places.push( ...[ Math.cos, Math.sin ].map( ( f ) => 300 * 1.3 ** Math.floor( n / 36 ) * f( n * 10 * RAD ) ), 5, 1 );
		for ( let y = 4; y < high; y += 8 ) for ( let x = 4; x < wide; x += 8 ) {

			const { d, far } = look( x, y );
			if ( far > 0 ) ways.push( ...d, far, ( x + 0.5 ) / wide, ( y + 0.5 ) / high, 0, 0 );

		}
		return { places: Float32Array.from( places ), ways: Float32Array.from( ways ) };

	};

	/** Places over each other all round, as high as any cloud is: to compare what two kinds of clouds hold. */
	const columnsOf = ( [ x, y ]: readonly number[] ): ReturnType<typeof asksOf> => {

		const places: number[] = [];
		for ( let n = 0; n < 24 * 16; n ++ ) for ( let h = 0; h < 64; h ++ ) places.push( ...[ Math.cos, Math.sin ].map( ( f, c ) => [ x, y ][ c ] + 400 * 1.3 ** Math.floor( n / 24 ) * f( n * 15 * RAD ) ), 100 + 200 * h, 0 );
		return { places: Float32Array.from( places ), ways: new Float32Array( 0 ) };

	};

	/** What clouds answer ( probe.wgsl ), as numbers for a tool to read. `veil`: the live ones' table of their shade in the air. */
	const answers = async ( name: string, { places, ways }: ReturnType<typeof asksOf>, nets: Bindings, constants: Record<string, number> = {}, veil: GpuTexture | null = null ): Promise<void> => {

		const code = shadersOf( { ...SHADERS, 'probe.wgsl': probe } )( 'probe.wgsl' ), asked = { asked: kit.filled( 'probe, places', places ), ways: kit.filled( 'probe, ways', ways.length > 0 ? ways : new Float32Array( 8 ) ), ...veil ? { veil } : {} };
		for ( const [ entry, many, size ] of [ [ 'places', places.length / 4, 64 ], [ 'air', ways.length / 8, 8 ], [ 'veiled', veil ? ways.length / 8 : 0, 8 ] ] as const ) {

			if ( many === 0 ) continue;
			const told = kit.buffer( 'probe', many * 48 );
			kit.computing( 'probe', ( pass ) => kit.compute( 'probe', code, entry, constants ).run( pass, { ...nets, ...asked, told }, Math.ceil( many / size ) ) );
			await send( `${ name }.${ entry }`, await kit.read( told ) );
			told.destroy();

		}
		[ asked.asked, asked.ways ].forEach( ( one ) => one.destroy() );

	};

	/** A live sky for this page, once its moon is there. */
	const liveSky = async ( told: Told, size: [ number, number ], more: Partial<Pick<LiveSkyOptions, 'sight' | 'round'>> = {} ): Promise<LiveSky> => {

		const there = await further();
		await there.moon.lamp( { ...dayAt( told.hour ).heaven.moon, way: [ 0, 1, 0 ] }, PLAIN_AIR );
		return new LiveSky( { kit, told, file: index, book, beyond: there, size, ...more } );

	};

	/** What its last frame shows, for `put`; a stroke of lightning that burns is in the pictures already. The caller lets `lent` go. */
	const shownLive = ( live: LiveSky, view: CloudScene[ 'view' ], open: number, stand: Stand ): { scene: CloudScene; front: CloudPicture; round_: CloudPicture; struck: { bolt: GpuTexture; much: number } | null; lent: GpuTexture[] } => {

		const { day: { sun, lamp, unit, ...there }, weather: up, stroke } = live.now, cells = live.clouds.lamp, { flash: a } = live.picture, { flash: b } = live.round;
		const scene: CloudScene = { ...there, view, lamp, air: up.air, light: LIGHT, clouds: [], sheets: up.sheets, showers: up.showers, tone: { open, high: sun.up, way: sun.way, unit }, stand }, front: CloudPicture = live.picture.seen, round_: CloudPicture = live.round.seen;
		if ( ! stroke || ! a || ! b ) return { scene, front, round_, struck: null, lent: [] };
		const lit = [ added( kit, front.light, a, stroke.burns ), added( kit, round_.light, b, stroke.burns ) ], bolt = boltIn( kit, { N: cells.N, grams: cells.grams, wraps: cells.wraps }, stroke.of, viewOf( view.eye, view.way, view.up, view.fov, view.size ), LIGHT.thick, unit );
		return { scene, front: { ...front, light: lit[ 0 ] }, round_: { ...round_, light: lit[ 1 ] }, struck: { much: stroke.burns, bolt }, lent: [ ...lit, bolt ] };

	};

	const shootLive = async ( { name, seed, frames, pace, own = 43200, hour, hours = 1 / 60, weathers, takes = 45, wind = [ 5, - 2 ], comes = 15, day = 0, view: shot, goes, stand, light = false, rate = 60, every = 2, warm = 0, sight, round, speed, trying = {}, timed = 0, rivals = [], beside }: LiveJob ): Promise<Record<string, unknown>> => {

		const looks = { ...sight }, sky: Told = { seed, own, pace, hour: day * 24 + hour, hours, weathers, takes, wind, comes }, live = await liveSky( sky, shot.size, { sight: looks, round } );
		Object.assign( live.clouds, { trying, finely: timed > 0 } );
		let does = speed;
		const last: { bright?: number } = {}, js: number[][] = [], card: Record<string, number>[] = [], raced = rivals.map( (): Record<string, number>[] => [] ), clock = ( timed > 0 || rivals.length > 0 ) && device.features.has( 'timestamp-query' ) ? new Clock( kit ) : null;
		let open = - 1, view = shot, s = 0, waited = 0;
		/** Goes on by one frame, to where the scene's clock says; what has to come first is waited for. */
		const goOn = async ( times: Record<string, number>[] | null ): Promise<void> => {

			view = goes ? onTheWay( shot, goes.to, Math.min( s / goes.takes, 1 ) ) : shot;
			const t0 = now();
			while ( ! live.ready( s ) ) await new Promise( ( done ) => { setTimeout( done, 2 ); } );
			waited += now() - t0;
			const frame = (): void => {

				const t1 = now(), before = [ ...handed ];
				live.frame( { s, seconds: 1 / rate, view: viewOf( view.eye, view.way, view.up, view.fov, view.size ), pace: does } );
				js.push( [ now() - t1, ...handed.map( ( v, k ) => v - before[ k ] ) ] );

			};
			if ( times ) times.push( await clock!.time( frame ) ); else frame();
			if ( errors.length > 0 ) throw new Error( `${ name }, second ${ s.toFixed( 2 ) }: ${ errors[ 0 ].slice( 0, 400 ) }` );

		};
		for ( let n = 0; ! live.shown || n < warm; n ++ ) {

			await goOn( null );
			// ( the card is not to fall behind more than a few frames )
			if ( n % 4 === 3 ) await device.queue.onSubmittedWorkDone();

		}
		const total = ( frames - 1 ) * every + 1;
		for ( let n = 0; n < total; n ++ ) {

			s = n / rate;
			await goOn( clock && n >= total - timed ? card : null );
			if ( n % 4 === 3 ) await device.queue.onSubmittedWorkDone();
			if ( n % every > 0 ) continue;

			const now_ = await live.open();
			open = open < 0 ? now_ : open + ( now_ - open ) * 0.1;
			const { scene, front, round_, struck, lent } = shownLive( live, view, open, stand ), picture = await putTogether( live.clouds, front, round_, scene, live.now.heaven, n === 0 ? 16 : 4, struck, { ...RIMS, LIVE: 1 } );
			lent.forEach( ( one ) => one.destroy() );
			const as = `clips/${ name }/${ String( n / every ).padStart( 4, '0' ) }`;
			await send( `${ as }.rgba`, eightBits( await developed( picture, view, scene.tone, last, struck ? 0 : 0.2 ) ) );
			if ( light && ( n === 0 || light === 'all' ) ) await send( `${ light === 'all' ? as : name }.whole`, picture.light );

		}
		// ( so that a time can be taken where a clip has a single frame )
		for ( let n = 0; clock && total < timed && n < timed; n ++ ) await goOn( card );
		for ( let n = 0; clock && n < LAPS * SPELL * rivals.length; n ++ ) {

			const k = Math.floor( n / SPELL ) % rivals.length, one = rivals[ k ];
			s += 1 / rate;
			Object.assign( looks, AS_USUAL, sight, one.sight );
			live.clouds.trying = { ...trying, ...one.trying };
			does = { ...speed, ...one.speed };
			await goOn( n % SPELL < SETTLES ? null : raced[ k ] );

		}
		const told: Record<string, number | string> = await live.clouds.report();
		if ( light ) {

			const { lamp } = live.now.day, lit = new Float32Array( await kit.read( live.lamps, 0, 12 ) );
			told[ 'lamp: way, up, half its breadth; its light on the sea' ] = [ lamp.way, lamp.up, lamp.half, ...lit ].map( ( v ) => v.toPrecision( 6 ) ).join( ' ' );

		}
		if ( beside ) {

			const eye = viewOf( view.eye, view.way, view.up, view.fov, view.size ), [ wide, high ] = eye.size, moment = shownLive( live, view, open, stand ), { scene } = moment, { heaven } = live.now;
			moment.lent.forEach( ( one ) => one.destroy() );
			/** The finished picture, with the exposure that it finds by itself. */
			const finished = async ( as: string, open: number, picture: Picture ): Promise<void> => {

				const last: { bright?: number } = {}, shown = await developed( picture, view, { ...scene.tone, open }, last );
				await send( `${ as }.shown`, shown );
				await send( `${ as }.sky`, picture.sky );
				Object.assign( told, { [ `${ as }: open, bright, stops` ]: [ open, last.bright!, grading!.gradeOf( scene.tone, open, last.bright! ).ev ].map( ( v ) => v.toPrecision( 4 ) ).join( ' ' ) } );

			};
			let asks: ReturnType<typeof asksOf>;
			if ( beside.of ) {

				const kept: ArrayBuffer = await fetch( `${ address }out/${ beside.of }.a.film` ).then( ( r ) => r.arrayBuffer() );
				asks = asksOf( new Float32Array( kept ), eye );

			} else {

				const { weather: up, lamp: { way, half } } = live.now, t = own + s * pace, moved: [ number, number ] = [ wind[ 0 ] * t, wind[ 1 ] * t ], round: [ number, number ] = [ live.round.size[ 0 ], live.round.size[ 1 ] ];
				clouds ??= new Clouds( kit, book, clear );
				Object.assign( clouds, { finest: 25, soft: 4 } );
				if ( beyond ) beyond.clear = clear;
				await lightAir( scene, clouds );
				await clouds.set( skiesBy( sky, book.library ).at( t ).clouds, up.sheets, up.showers );
				await clouds.light( { way, half, eye: view.eye, ...LIGHT, under: up.under, even: up.even }, undefined, { moved } );
				await clouds.follow( Math.ceil( beside.paths / 8 ), 8, beside.out );
				const [ a, b ] = [ await clouds.look( eye, beside.looks, { fine: beside.fine ?? 1 } ), await clouds.look( eye, beside.looks, { fine: beside.fine ?? 1, from: beside.looks } ) ], film = await kit.read( a ), around = await clouds.look( { eye: view.eye, round: true, size: round }, 4 );
				await send( `${ name }.a.film`, film );
				await send( `${ name }.b.film`, await kit.read( b ) );
				asks = asksOf( new Float32Array( film ), eye );
				await answers( `${ name }.slow`, asks, { ...clouds.lamp, ...clouds.cloud } );
				if ( beside.columns ) await answers( `${ name }.slow.up`, columnsOf( view.eye ), { ...clouds.lamp, ...clouds.cloud } );
				const front = clouds.develop( a, eye.size ), rest = clouds.develop( around, round );
				await finished( `${ name }.a`, await clouds.open(), await putTogether( clouds, front, rest, scene, heaven, 32 ) );
				for ( const one of [ a, b, around, front.light, front.far, rest.light, rest.far ] ) one.destroy();

			}
			let gone = 0;
			for ( const more of [ 0, ...beside.then ?? [] ] ) {

				for ( ; gone < more; gone ++ ) {

					await goOn( null );
					if ( gone % 4 === 3 ) await device.queue.onSubmittedWorkDone();

				}
				// what the live ones show, told as the slow ones tell it
				const as = gone > 0 ? `${ name }+${ gone }` : name, S = new Float32Array( 16 ), film = kit.buffer( 'live, as a film', wide * high * 32 ), { light: lit, far, kept } = live.picture.seen, cells = live.clouds.lamp;
				S.set( [ ...eye.right, 0, ...eye.up, 0, ...eye.ahead, 0 ] );
				new Uint32Array( S.buffer ).set( [ wide, high ], 12 );
				const numbers = kit.uniform( 'live, as a film', S );
				kit.computing( 'live, as a film', ( pass ) => kit.compute( 'live, as a film', shadersOf( { ...SHADERS, 'probe.wgsl': probe } )( 'probe.wgsl' ), 'as_film', RIMS ).run( pass, { ...cells, S: numbers, own: lit, far, kept, film }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) ) );
				await send( `${ as }.live.film`, await kit.read( film ) );
				for ( const one of [ film, numbers ] ) one.destroy();
				await answers( `${ as }.live`, asks, cells, RIMS, live.picture.shade );
				if ( beside.columns ) await answers( `${ as }.live.up`, columnsOf( view.eye ), cells, RIMS );
				await finished( `${ as }.live`, await live.open(), await putTogether( live.clouds, live.picture.seen, live.round.seen, scene, heaven, 32, null, { ...RIMS, LIVE: 1 } ) );
				const { luck, drifts } = await live.clouds.report();
				told[ `${ as }: luck, drifts` ] = `${ luck }; ${ drifts }`;

			}

		}
		if ( beyond ) beyond.clear = clear;
		for ( const one of [ live, clock ] ) one?.destroy();
		const round2 = ( v: number ) => Math.round( v * 100 ) / 100, longest = js.map( ( v, n ) => [ n, ...v.map( round2 ) ] ).sort( ( p, q ) => q[ 1 ] - p[ 1 ] ).slice( 0, 12 ), whole = js.map( ( v ) => v[ 0 ] ).sort( ( p, q ) => p - q );
		return { took: { 'a frame': round2( whole.reduce( ( p, q ) => p + q, 0 ) / whole.length ), 'one of a hundred': round2( whole[ Math.floor( whole.length * 0.99 ) ] ), 'the longest: number, all, submit, buffers, textures': longest, 'waited in all': Math.round( waited ) }, ...card.length > 0 ? timesOf( card ) : {}, ...rivals.length > 0 ? { rivals: Object.fromEntries( rivals.map( ( { name }, k ) => [ name, timesOf( raced[ k ] ).free ] ) ) } : {}, told, book: book.used };

	};

	/**
	 * The live sky on the screen, for looking about in it: a drag turns the camera, the wheel brings things nearer, the space bar stops the
	 * time. The address says which sky: `seed`, `hour`, `pace` (the clouds' own seconds in one of ours), `wide` and `high` (px), and
	 * `weathers`, each from which second on: `fair;12:storm`. With `timed` it tells too how long the card works at each pass.
	 */
	const runLive = async ( query: URLSearchParams ): Promise<void> => {

		const number = ( name: string, plain: number ) => Number( query.get( name ) ?? plain ), size: [ number, number ] = [ number( 'wide', 1280 ), number( 'high', 536 ) ];
		const weathers = ( query.get( 'weathers' ) ?? 'fair' ).split( ';' ).map( ( one ): [ number, SkyName ] => one.includes( ':' ) ? [ Number( one.split( ':' )[ 0 ] ), one.split( ':' )[ 1 ] as SkyName ] : [ 0, one as SkyName ] );
		const sky: Told = { seed: number( 'seed', 5 ), own: 43200, pace: number( 'pace', 10 ), hour: number( 'hour', 15 ), hours: number( 'hours', 1 / 60 ), weathers, takes: number( 'takes', 30 ), wind: [ 5, - 2 ], comes: 15 };
		const live = await liveSky( sky, size );
		grading ??= new Grading( kit );
		const canvas = document.body.appendChild( document.createElement( 'canvas' ) ), context = canvas.getContext( 'webgpu' ) as unknown as { configure( d: object ): void; getCurrentTexture(): GpuTexture }, format = ( navigator as unknown as { gpu: { getPreferredCanvasFormat(): string } } ).gpu.getPreferredCanvasFormat();
		[ canvas.width, canvas.height ] = size;
		Object.assign( canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', objectFit: 'contain', background: '#000', touchAction: 'none' } );
		Object.assign( status.style, { position: 'fixed', zIndex: '1', left: '12px', top: '8px', color: '#fff', font: '12px monospace', textShadow: '0 0 3px #000', whiteSpace: 'pre' } );
		context.configure( { device, format } );
		const camera = { way: number( 'way', - 110 ), up: number( 'up', 11 ), fov: number( 'fov', 66 ) };
		canvas.onpointermove = ( event ) => {

			if ( event.buttons === 0 ) return;
			const each = camera.fov / canvas.clientWidth;
			camera.way += event.movementX * each;
			camera.up = Math.min( Math.max( camera.up + event.movementY * each, - 20 ), 85 );

		};
		canvas.onwheel = ( event ) => { camera.fov = Math.min( Math.max( camera.fov * Math.exp( event.deltaY * 0.001 ), 8 ), 100 ); };
		let still = false;
		window.addEventListener( 'keydown', ( event ) => { if ( event.key === ' ' ) still = ! still; } );

		const laid = ( from: GpuBuffer, [ x, y ]: readonly [ number, number ], times: number ): GpuTexture => {

			const D = new Float32Array( 4 ), to = kit.texture( 'live, laid', 'rgba16float', [ x, y ], TEXTURE.SAMPLED | TEXTURE.STORAGE );
			new Uint32Array( D.buffer ).set( [ x, y ] );
			D[ 2 ] = times;
			const numbers = kit.uniform( 'live, laid', D );
			kit.computing( 'live, laid', ( pass ) => kit.compute( 'live, laid', screen, 'lay' ).run( pass, { D: numbers, whole: from, light_out: to }, Math.ceil( x / 8 ), Math.ceil( y / 8 ) ) );
			numbers.destroy();
			return to;

		};
		let s = 0, last = now(), n = 0, open = - 1, bright = 0, asking = false, mean = 16, cpu = 0;
		const stand: Stand = { water: [ 0.004, 0.032, 0.052 ], waves: 'lists/waves-5-0.0125.bin', sides: [ 210, 26 ], fine: 0.00875, isle: [ - 26, - 948, 430, 15 ], stone: [ - 397, - 536, 22, 125 ] }, behind: Promise<void>[] = [], card: Record<string, number>[] = [], clock = query.has( 'timed' ) ? new Clock( kit ) : null;
		if ( clock ) live.clouds.finely = true;
		const frame = async (): Promise<void> => {

			const t0 = now(), gone = Math.min( ( t0 - last ) / 1000, 0.1 ), view: CloudScene[ 'view' ] = { eye: [ 0, 0, 12 ], ...camera, size }, eye = viewOf( view.eye, view.way, view.up, view.fov, view.size );
			last = t0;
			if ( ! live.ready( s ) ) {

				status.textContent = n === 0 ? 'the clouds come' : 'waiting for clouds';
				return;

			}
			if ( live.shown && ! still ) s += gone;
			live.frame( { s, seconds: gone, view: eye } );
			n ++;
			if ( ! live.shown ) {

				status.textContent = `the light comes ${ n }`;
				await device.queue.onSubmittedWorkDone();
				return;

			}
			const { scene, front, round_, struck, lent } = shownLive( live, view, open, stand ), { day: { sun, unit }, heaven } = live.now;
			const { whole, alone } = await put( live.clouds, front, round_, scene, heaven, 1, struck, { ...RIMS, LIVE: 1 }, 2, false ), light = laid( whole, size, 1 ), shot = { light, unit, view: eye, sun: toward( sun.way, sun.up ), high: sun.up };
			// how bright and how open the sky is comes a few frames late
			if ( ! asking ) {

				asking = true;
				const alight = laid( alone, LEVEL.size, 1 ), wasStruck = struck !== null;
				void Promise.all( [ grading!.bright( { ...shot, light: alight, view: levelView( view ) } ), live.open() ] ).then( ( [ b, o ] ) => {

					if ( ! wasStruck ) bright = bright === 0 ? b : bright * ( b / bright ) ** 0.3;
					open = open < 0 ? o : open + ( o - open ) * 0.2;
					alight.destroy();
					asking = false;

				} );

			}
			if ( bright > 0 && ! kit.waits ) {

				const shown = grading!.develop( shot, Math.max( open, 0 ), bright );
				kit.show( 'live, shown', ( encoder ) => {

					const pass = encoder.beginRenderPass( { colorAttachments: [ { view: context.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: [ 0, 0, 0, 1 ] } ] } );
					kit.render( 'live, shown', screen, { targets: [ { format } ] } ).set( pass, { shown } );
					pass.draw( 3 );
					pass.end();

				} );
				shown.destroy();

			}
			for ( const one of [ whole, alone, light, ...lent ] ) one.destroy();
			cpu += ( now() - t0 - cpu ) * 0.05;
			// ( no more than two frames on the card at once )
			behind.push( device.queue.onSubmittedWorkDone() );
			if ( behind.length > 2 ) await behind.shift();
			mean += ( now() - t0 - mean ) * 0.05;
			if ( n % 10 === 0 ) status.textContent = `${ ( 1000 / Math.max( mean, 1 ) ).toFixed( 0 ) } frames a second possible, ${ cpu.toFixed( 1 ) } ms of the processor\nhour ${ ( sky.hour + s * sky.hours ).toFixed( 2 ) }, second ${ s.toFixed( 0 ) }${ still ? ', stopped' : '' }${ errors.length > 0 ? `\n${ errors[ 0 ].slice( 0, 300 ) }` : '' }${ card.length > 0 ? `\n${ Object.entries( timesOf( card.slice( - 100 ) ).free ).map( ( [ part, ms ] ) => `${ ms.toFixed( 2 ) } ${ part }` ).join( '\n' ) }` : '' }`;

		};
		const goOn = async (): Promise<void> => {

			if ( clock && live.shown ) card.push( await clock.time( frame ) ); else await frame();
			requestAnimationFrame( () => void goOn() );

		};
		await goOn();

	};

	const shoot = async ( job: Job ): Promise<Record<string, unknown>> => {

		const t0 = now(), told = job.what === 'clear' ? await shootClear( job ) : job.what === 'clip' ? await shootClip( job ) : job.what === 'live' ? await shootLive( job ) : await shootClouds( job );
		return { ms: Math.round( now() - t0 ), ...told, errors: errors.splice( 0 ) };

	};

	window.__SKY__ = { ready: true, shoot };
	status.textContent = 'the sky waits';
	if ( live ) await runLive( live );

}
