// The page the sky is built on: pictures of it, for comparing with those of a slow and exact renderer, and the frames of clips.
//
// It reads the grown clouds and the scenes from a small file server outside the repository and waits;
// a tool then asks `window.__SKY__.shoot( job )` for pictures, which go back to the same server as raw
// brightness. Nothing of the sky that runs is loaded.
import { DataUtils, WebGPURenderer } from 'three/webgpu';
import standIns from './whole.wgsl?raw';
import { Book, ClearSky, Clouds, PLAIN_AIR, Steady, shadersOf, viewOf, type Air, type BookFile, type Cloud, type SkyLamp, type Round, type CloudPicture, type CloudSheet, type Shower } from '../../../packages/render/clouds/index.ts';
import { BUFFER, Kit, TEXTURE, gpuDevice, type Device, type GpuTexture } from '../../../packages/render/detail/index.ts';
import { Beyond, Grading, HALO, RAINBOW, SHADERS, Skies, boltIn, dayAt, flares, nightAt, strokeAt, sunAt, type Day, type Heaven, type SkyName, type Stroke, type Turn } from '../../../packages/render/heavens/index.ts';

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
export type Job = ClearJob | CloudJob | ClipJob;
/** A picture's light, and that of the sky alone as the level camera sees it. */
interface Picture { light: ArrayBuffer; sky: ArrayBuffer }

/** The exposure goes by the sky that a camera sees which looks the same way but nearly level, whatever the real one sees of it. */
const LEVEL = { up: 11, fov: 66, size: [ 96, 40 ] as [ number, number ] };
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

export async function startSky( address: string ): Promise<void> {

	const status = document.getElementById( 'loading' )!, errors: string[] = [];
	if ( ! address ) {

		status.textContent = 'the sky needs the address of the grown clouds: place=http://…/';
		return;

	}
	const renderer = new WebGPURenderer( { antialias: false } );
	await renderer.init();
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device );
	device.addEventListener( 'uncapturederror', ( event ) => errors.push( event.error.message ) );
	const clear = new ClearSky( kit );
	const index = await fetch( `${ address }book/index.json` ).then( ( r ) => r.json() ) as BookFile;
	const book = new Book( kit, index, ( file, from, size ) => fetch( `${ address }book/${ file }`, { headers: { Range: `bytes=${ from }-${ from + size - 1 }` } } ).then( ( r ) => r.arrayBuffer() ) );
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
	const lightAir = async ( { view, air: own, lamps, heaven: told, tone: { unit } }: CloudScene, up: Clouds ): Promise<Heaven | null> => {

		const air = { ...PLAIN_AIR, ...own }, eye = view.eye[ 2 ] / 1e3, heaven = told && { ...told, moon: told.moon && { ...told.moon, way: toward( ...told.moon.at ) } };
		const all: SkyLamp[] = [];
		for ( const { way, up: high, moon } of lamps ) all.push( moon ? await ( await further() ).moon.lamp( heaven!.moon!, air ) : { way: toward( way, high ) } );
		clear.update( all, air, eye, unit );
		up.aglow = null;
		if ( ! heaven ) return null;
		const there = await further();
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

	/** The clear sky and what stands beyond it, the clouds before it, and the stand-ins for the sea and the land. */
	const putTogether = async ( up: Clouds, front: CloudPicture, round: CloudPicture, { view, stand, tone: { unit }, rings, held }: CloudScene, heaven: Heaven | null, times: number, struck: { bolt: GpuTexture; much: number } | null = null ): Promise<Picture> => {

		const [ wide, high ] = view.size, seenBy = viewOf( view.eye, view.way, view.up, view.fov, view.size );
		const out = kit.buffer( 'whole', wide * high * 16 ), alone = kit.buffer( 'whole, sky alone', LEVEL.size[ 0 ] * LEVEL.size[ 1 ] * 16 ), waves = await wavesOf( stand.waves );
		const around = kit.sampler( 'waves', true, 'repeat', 'repeat' ), code = shadersOf( { ...SHADERS, 'whole.wgsl': standIns } )( 'whole.wgsl' ), step = kit.compute( 'whole', code, 'put_together' ), each = 8;
		const dark = kit.texture( 'whole, nothing', 'rgba16float', [ 1, 1 ], TEXTURE.SAMPLED | TEXTURE.COPY_DST ), far = heaven ? ( await further() ).picture( heaven, seenBy, unit ) : dark, mirror = heaven ? ( await further() ).mirror : dark, moon = heaven?.moon;
		const halo = kit.filled( 'whole, ring', HALO ), turned_back = kit.filled( 'whole, rainbow', RAINBOW ), seen = kit.buffer( 'whole, how free sun and moon stand', 32 );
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
				kit.computing( 'whole, free', ( pass ) => kit.compute( 'whole, free', code, 'stand_free' ).run( pass, { ...up.lamp, S, round_: round.light, seen_out: seen }, 1 ) );
				kit.computing( 'whole, sky alone', ( pass ) => kit.compute( 'whole, sky alone', code, 'sky_alone' ).run( pass, { ...up.lamp, S: level, round_: round.light, mirror, seen, whole: alone }, Math.ceil( LEVEL.size[ 0 ] / 8 ), Math.ceil( LEVEL.size[ 1 ] / 8 ) ) );

			}
			kit.computing( 'whole', ( pass ) => step.run( pass, { ...up.lamp, S, front: front.light, front_far: front.far, round_: round.light, waves, around, halo, turned_back, heaven: far, mirror, bolt: struck?.bolt ?? dark, seen, whole: out }, Math.ceil( wide / 8 ), Math.ceil( high / 8 ) ) );
			await device.queue.onSubmittedWorkDone();
			S.destroy();

		}
		const data = new Float32Array( await kit.read( out ) ).map( ( v ) => v / times ), sky = await kit.read( alone );
		for ( const one of new Set( [ out, alone, halo, turned_back, seen, dark, far ] ) ) one.destroy();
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

	const shootClip = async ( job: ClipJob ): Promise<Record<string, unknown>> => {

		const { name, seed, frames, step, pace, own = 43200, hour, hours = 1 / 60, weathers, takes = 45, wind = [ 5, - 2 ], comes = 15, day = 0, view: shot, goes, stand, curtains, first = 128, paths = 16, keep = 0.94, looks = 1, fine = 1.5, most = 12, apart = false, mirrors: size = [ 1024, 256 ], light = false } = job;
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
		for ( let n = 0; n < frames; n ++ ) {

			const goesOn = n > 0 && ! apart, s = n * step, t = own + s * pace, clock = ( day * 24 + hour ) * 60 + s, up = skies.at( t ), night = nightAt( seed, clock ), { sun, lamp, unit, ...there } = dayAt( hour + s * hours, curtains === undefined ? night : { ...night, curtains: curtains && { ...curtains, time: ( curtains.time ?? 0 ) + s } } ), moved: [ number, number ] = [ wind[ 0 ] * t, wind[ 1 ] * t ];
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

				const begins: boolean = ! burning, much = flares( stroke, clock );
				await clouds.strike( { bolt: stroke.bolt, light: stroke.light.map( ( v ) => v / unit ) as Three }, begins ? 192 : 32, ! begins );
				burning ??= { stroke, main: new Steady( kit, most ), rest: new Steady( kit, most ) };
				const [ a, b ] = [ await seen( burning.main, eye, begins ? 8 : 4, true ), await seen( burning.rest, all_round, begins ? 4 : 1, true ) ];
				front = { ...front, light: clouds.add( front.light, a.light, much ) };
				round = { ...round, light: clouds.add( round.light, b.light, much ) };
				struck = { much, bolt: boltIn( kit, clouds.cloud, stroke, eye, LIGHT.thick, unit ) };
				added.push( front.light, round.light, struck.bolt );
				await done( 'lightning' );

			}
			const picture = await putTogether( clouds, front, round, scene, heaven, goesOn ? 4 : 32, struck );
			added.forEach( ( one ) => one.destroy() );
			await done( 'whole' );
			const shown = new Uint16Array( await developed( picture, view, scene.tone, last, apart ? 1 : struck ? 0 : 0.2 ) ), bytes = new Uint8Array( shown.length );
			// a dither of one step, the same in every frame, or an even sky would show its steps
			for ( let k = 0; k < shown.length; k ++ ) bytes[ k ] = Math.min( Math.max( DataUtils.fromHalfFloat( shown[ k ] ) * 255 + ( Math.imul( k + 1, 0x9e3779b1 ) >>> 16 ) / 65536, 0 ), 255 );
			const as = `clips/${ name }/${ String( n ).padStart( 4, '0' ) }`;
			await send( `${ as }.rgba`, bytes.buffer );
			if ( light && ( n === 0 || light === 'all' ) ) {

				const by = light === 'all' ? as : name;
				await send( `${ by }.whole`, picture.light );
				await send( `${ by }.told`, new TextEncoder().encode( JSON.stringify( { view, tone: scene.tone, flares: struck?.much ?? 0, grade: grading!.gradeOf( scene.tone, open, last.bright! ) } ) ).buffer );

			}
			await done( 'colours' );
			before = { moved, unit };

		}
		[ main, rest, burning?.main, burning?.rest ].forEach( ( one ) => one?.destroy() );
		return { took: Object.fromEntries( Object.entries( took ).map( ( [ k, v ] ) => [ k, Math.round( v / frames ) ] ) ), open: opens.filter( ( _, k ) => k % 12 === 0 ), up: clouds.up };

	};

	const shoot = async ( job: Job ): Promise<Record<string, unknown>> => {

		const t0 = now(), told = job.what === 'clear' ? await shootClear( job ) : job.what === 'clip' ? await shootClip( job ) : await shootClouds( job );
		return { ms: Math.round( now() - t0 ), ...told, errors: errors.splice( 0 ) };

	};

	window.__SKY__ = { ready: true, shoot };
	status.textContent = 'the sky waits';

}
