// The page the detail system is built on: one thing at a time, drawn with what the view needs of it and at its finest.
//
// `scenes.html?scene=detail&place=<address>` reads built things from a small file server outside the repository and
// waits; a tool then asks `window.__DETAIL__` for pictures, which go back to the same server as raw bytes.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Depths, Detail, Kit, Picks, TEXTURE, gpuDevice, idTarget, type Device, type Encoder, type GpuBuffer, type GpuTexture, type Hiding, type Motion, type Room, type Seen, type Standing } from '../../../packages/render/detail/index.ts';
import type { Packed } from '../../../packages/render/detail/data.ts';
import { Lights, type Lit, SUNLIGHT, SUNWARD, add, cross, dot, fromRows, unit, type Vec } from './Lights.ts';
import ask from '../../../packages/render/detail/ask.wgsl?raw';
import format from '../../../packages/render/detail/format.wgsl?raw';
import spread from '../../../packages/render/detail/spread.wgsl?raw';
import develop from './develop.wgsl?raw';
import knows from './scene.wgsl?raw';
import shade from './shade.wgsl?raw';
import blowing from './wind.wgsl?raw';

export interface Job {
	thing: string;
	/** the file it is kept as, `out/<name>` */
	name: string;
	eye: Vec;
	target: Vec;
	/** the picture's height as an angle, degrees */
	wide: number;
	width: number;
	height: number;
	/** the error that may be seen, pixels; 0 draws the finest */
	limit: number;
	/** pictures of the same, each shifted by a part of a pixel, gathered in one */
	turns?: number;
	/** the light itself, four floats a pixel, the fourth how much of the pixel is covered; instead of a picture */
	raw?: boolean;
	exposure?: number;
	/** the wind: how hard it blows, 1 for a fresh breeze, and the second it is */
	wind?: { strength: number; time: number };
	/** as many of it on a side of a square, so far apart, metres, each turned by a quarter more than the last */
	copies?: { side: number; apart: number };
	/** what stands behind something else is drawn too */
	through?: boolean;
	/** counts how much of what is drawn is seen in the last turn */
	tell?: boolean;
	/** nothing is kept */
	idle?: boolean;
	/** how long the steps of a frame take, each measured over so many frames, once the picture is taken */
	clock?: number;
}
/** What of a frame is done, for the clock: each holds those before it. */
const STEPS = [ 'nothing', 'pick', 'draw', 'eye', 'sun', 'all' ];
interface Surface { kind: string; ages?: Vec[]; through?: Vec; share?: number; gloss?: number; matt?: number; shine?: number; pale?: number; relief: number; mottle?: number; vein?: Vec; clear?: number; grain?: number; /** which of the pictures is its own; by default they lie as the materials do */ sheet?: number }
interface ThingFile { name: string; node: number; ball: [ number, number, number, number ]; finest: number; height: number; /** how high the even ground round it lies */ level?: number; materials: { name: string; sheet: boolean; surface: Surface }[]; sheets: number; side: number }

declare global {

	interface Window { __DETAIL__?: { ready: boolean; errors: string[]; shoot( job: Job ): Promise<Record<string, unknown>> } }

}

/** the most materials a thing has here (shade.wgsl) */
/** how far the wind takes anything at strength 1 (wind.wgsl), metres */
const STRAYS = 0.27;
const SKINS = 128;

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();

/** A thing once, or many of it on a square; the first stands where it is, the others round it. And the ball round all. */
function copiesOf( ball: readonly number[], copies = { side: 1, apart: 0 } ): { standing: Standing[]; ball: number[] } {

	const { side, apart } = copies, middle = ( side - 1 ) >> 1, standing: Standing[] = [], shift = ( ( side - 1 ) / 2 - middle ) * apart;
	for ( let i = 0; i < side * side; i ++ ) {

		const x = i % side - middle, z = Math.floor( i / side ) - middle, turn = ( ( x + 2 * z ) % 4 + 4 ) % 4, c = [ 1, 0, - 1, 0 ][ turn ], s = [ 0, 1, 0, - 1 ][ turn ];
		standing.push( { root: 0, rows: [ c, 0, s, x * apart, 0, 1, 0, 0, - s, 0, c, z * apart ] } );

	}
	return { standing, ball: side === 1 ? [ ...ball ] : [ shift, ball[ 1 ], shift, ball[ 3 ] + Math.hypot( ball[ 0 ], ball[ 2 ] ) + Math.SQRT1_2 * ( side - 1 ) * apart ] };

}

interface Side { view: Picks; lights: Picks; /** what its last picture showed */ hiding: Hiding | null }
interface Shown { file: ThingFile; detail: Detail; sheets: GpuTexture; skins: GpuBuffer }

export async function startDetail( address: string ): Promise<void> {

	const adapter = await ( navigator as unknown as { gpu: { requestAdapter(): Promise<{ limits: Record<string, number> }> } } ).gpu.requestAdapter();
	const most = ( name: string, want: number ) => Math.min( adapter.limits[ name ], want );
	const renderer = new WebGPURenderer( { antialias: false, requiredLimits: { maxBufferSize: most( 'maxBufferSize', 2 ** 31 ), maxStorageBufferBindingSize: most( 'maxStorageBufferBindingSize', 2 ** 31 - 4 ) } } as object );
	await renderer.init();
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device ), errors: string[] = [];
	device.addEventListener( 'uncapturederror', ( event ) => {

		errors.push( event.error.message );
		console.error( event.error.message );

	} );
	const fetched = async ( file: string ) => {

		const r = await fetch( address + file );
		if ( ! r.ok ) throw new Error( `detail: no ${ file } (${ r.status })` );
		return r;

	};

	const wind = kit.buffer( 'wind', 16, BUFFER.UNIFORM | BUFFER.COPY_DST ), motion: Motion = { code: blowing, bindings: { wind }, strays: 0 };
	const things = new Map<string, Promise<Shown>>();
	async function load( name: string ): Promise<Shown> {

		const file = await fetched( `things/${ name }/thing.json` ).then( ( r ) => r.json() as Promise<ThingFile> );
		const [ nodes, blocks, parts, corners, triangles, pictures ] = await Promise.all( [ 'nodes', 'blocks', 'parts', 'corners', 'triangles', 'sheets' ].map( ( f ) => fetched( `things/${ name }/${ f }.bin` ).then( ( r ) => r.arrayBuffer() ) ) );
		const packed: Packed = { nodes, blocks, parts, corners: new Uint32Array( corners ), triangles: new Uint32Array( triangles ), roots: [ file ], materials: file.materials.map( ( m ) => ( { ...m, thing: name } ) ) };
		const levels = Math.log2( file.side ) + 1, sheets = kit.texture( 'sheets', 'rgba8unorm', [ file.side, file.side, Math.max( 2, file.sheets ) ], TEXTURE.SAMPLED | TEXTURE.COPY_DST, '2d', levels );
		let at = 0;
		for ( let layer = 0; layer < file.sheets; layer ++ ) for ( let level = 0; level < levels; level ++ ) {

			const side = file.side >> level, bytes = side * side * 4;
			device.queue.writeTexture( { texture: sheets, mipLevel: level, origin: [ 0, 0, layer ] }, new Uint8Array( pictures, at, bytes ), { bytesPerRow: side * 4, rowsPerImage: side }, [ side, side, 1 ] );
			at += bytes;

		}
		const skins = new Float32Array( SKINS * 36 );
		file.materials.forEach( ( { surface: s }, k ) => {

			const o = k * 36, w = [ s.kind === 'sheet' ? 1 : s.kind === 'rind' ? 2 : 3, s.relief, s.mottle ?? 0, s.sheet ?? k, s.pale ?? 1, s.share ?? 0 ];
			w.forEach( ( v, i ) => skins.set( [ ...( s.ages?.[ i ] ?? [ 0, 0, 0 ] ), v ], o + i * 4 ) );
			skins.set( [ ...( s.through ?? [ 0, 0, 0 ] ), s.clear ?? 0.5 ], o + 24 );
			skins.set( [ ...( s.vein ?? [ 1, 1, 1 ] ), 0 ], o + 28 );
			skins.set( [ s.gloss ?? 0.5, s.matt ?? s.gloss ?? 0.5, s.shine ?? 0.5, s.grain ?? 0 ], o + 32 );

		} );
		return { file, detail: new Detail( kit, packed, motion ), sheets, skins: kit.uniform( 'skins', skins ) };

	}

	const lights = new Lights( kit ), weave = kit.sampler( 'weave', true, 'repeat', 'repeat', 8 );

	const looks = new Map<string, GpuBuffer>();
	const look = ( name: string, matrix: number[], eye: number[], begins = 0 ): GpuBuffer => {

		if ( ! looks.has( name ) ) looks.set( name, kit.buffer( name, 96, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		device.queue.writeBuffer( looks.get( name )!, 0, Float32Array.of( ...matrix, ...eye ) );
		device.queue.writeBuffer( looks.get( name )!, 80, Uint32Array.of( begins, 0, 0, 0 ) );
		return looks.get( name )!;

	};
	const sides = new Map<string, Side>();
	function sideOf( name: string, room: Room ): Side {

		if ( ! sides.has( name ) ) sides.set( name, { view: new Picks( kit, `${ name } view`, room ), lights: new Picks( kit, `${ name } lights`, room ), hiding: null } );
		return sides.get( name )!;

	}
	let target: ReturnType<typeof idTarget> & { width: number; height: number; light: GpuBuffer; bytes: GpuBuffer; depths: Map<Side, Depths> } | null = null;
	const scene = kit.buffer( 'scene', 208, BUFFER.UNIFORM | BUFFER.COPY_DST ), how = kit.buffer( 'how', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
	const shading = kit.compute( 'shade', format + blowing + ask + spread + knows + shade ), developing = kit.compute( 'develop', develop );

	async function shoot( job: Job ): Promise<Record<string, unknown>> {

		const t0 = now(), { width, height } = job, turns = job.turns ?? 16;
		if ( ! things.has( job.thing ) ) things.set( job.thing, load( job.thing ) );
		const { file, detail, sheets, skins } = await things.get( job.thing )!;
		const most = Math.max( 40000, job.limit === 0 ? Math.ceil( file.finest / 60 ) : 4000000 ), side = sideOf( job.limit === 0 ? `finest ${ job.thing }` : 'ours', { queue: 2 * most, picks: most, places: 1e6, late: 2 * most } );
		if ( target?.width !== width || target.height !== height ) target = { ...idTarget( kit, width, height ), width, height, light: kit.buffer( 'light', width * height * 16 ), bytes: kit.buffer( 'bytes', width * height * 4 ), depths: new Map() };
		const { ids, depth, idView, depthView, light, bytes, depths } = target;
		if ( ! depths.has( side ) ) {

			depths.set( side, new Depths( kit, width, height ) );
			side.hiding = null;

		}
		const by = depths.get( side )!;
		const toward = unit( add( job.target, job.eye, - 1 ) ), right = unit( cross( toward, [ 0, 1, 0 ] ) ), up = cross( right, toward );
		const half = Math.tan( job.wide * Math.PI / 360 ), focal = height / 2 / half, near = 0.02, wide = half * width / height;
		const planes = [ add( toward.map( ( v ) => v * wide ) as Vec, right ), add( toward.map( ( v ) => v * wide ) as Vec, right, - 1 ), add( toward.map( ( v ) => v * half ) as Vec, up ), add( toward.map( ( v ) => v * half ) as Vec, up, - 1 ), toward ].flatMap( ( n ) => {

			const u = unit( n );
			return [ ...u, - dot( u, job.eye ) ];

		} ).concat( [ 0, 0, 0, 1 ] );
		const { standing, ball } = copiesOf( file.ball, job.copies ), seen: Seen = { planes, eye: job.eye, focal, limit: job.limit, near };
		const blows = job.wind ?? { strength: 0, time: 0 }, stands = `${ job.thing } ${ job.copies?.side } ${ job.copies?.apart }`;
		const blow = ( { strength, time }: typeof blows ) => {

			motion.strays = STRAYS * strength;
			device.queue.writeBuffer( wind, 0, Float32Array.of( 0.86, 0.51, strength, time ) );

		};
		const lit: Lit = { detail, picks: side.lights, standing, ball, eye: job.eye, toward, view: [ ...job.eye, ...job.target, job.wide, width, height ].join( ' ' ), focal, limit: job.limit, scene, depth, through: job.through ?? false };
		blow( { strength: 0, time: 0 } );
		lights.takeSky( lit, stands );
		blow( blows );
		/** One picture. `upTo` leaves out what comes after that step, `again` takes the sun's squares anew. */
		const frame = ( turn: number, upTo = 'all', again = '' ) => {

			const does = ( step: string ) => STEPS.indexOf( upTo ) >= STEPS.indexOf( step );
			// (evenly over the pixel: Roberts, The Unreasonable Effectiveness of Quasirandom Sequences, 2018)
			const jx = ( 0.5 + ( turn + 1 ) * 0.7548776662 ) % 1 - 0.5, jy = ( 0.5 + ( turn + 1 ) * 0.5698402910 ) % 1 - 0.5;
			const clip = fromRows( [
				[ 0, 1, 2 ].map( ( k ) => right[ k ] / wide - toward[ k ] * 2 * jx / width ).concat( - dot( right, job.eye ) / wide + dot( toward, job.eye ) * 2 * jx / width ),
				[ 0, 1, 2 ].map( ( k ) => up[ k ] / half + toward[ k ] * 2 * jy / height ).concat( - dot( up, job.eye ) / half - dot( toward, job.eye ) * 2 * jy / height ),
				[ 0, 0, 0, near ], [ ...toward, - dot( toward, job.eye ) ],
			] );
			const stepX = right.map( ( v ) => v * 2 * wide / width ) as Vec, stepY = up.map( ( v ) => - v * 2 * half / height ) as Vec;
			const corner = add( add( add( add( toward, right, - wide ), up, half ), stepX, jx ), stepY, jy );
			device.queue.writeBuffer( scene, 0, Float32Array.of( ...clip, ...job.eye, turn, ...corner, 0, ...stepX, near, ...stepY, 0, ...SUNWARD, 0, ...SUNLIGHT, file.level ?? 0, ...ball, width, height, turn, turns ) );
			const shown: Hiding = { by, matrix: clip, wide: [ 1 / wide, 1 / half ] }, first = look( 'eye', clip, [ ...job.eye, 1 ] ), second = look( 'eye again', clip, [ ...job.eye, 1 ], side.view.room.picks );
			const drawing = ( encoder: Encoder, go: 1 | 2 ) => {

				const load = go === 1 ? 'clear' : 'load';
				const pass = encoder.beginRenderPass( { colorAttachments: [ { view: idView, clearValue: [ 0xffffffff, 0, 0, 0 ], loadOp: load, storeOp: 'store' } ], depthStencilAttachment: { view: depthView, depthClearValue: 0, depthLoadOp: load, depthStoreOp: 'store' } } );
				detail.draw( pass, side.view, go === 1 ? first : second, true, go );
				pass.end();

			};
			if ( does( 'pick' ) ) kit.submit( 'turn', ( encoder ) => {

				// (the first picture of all has nothing to go by: it takes everything in view at once)
				if ( job.through ) detail.pick( encoder, side.view, standing, seen );
				else detail.pick( encoder, side.view, standing, seen, 1, side.hiding ?? undefined );
				if ( does( 'draw' ) ) drawing( encoder, 1 );
				if ( ! job.through && does( 'eye' ) ) {

					by.take( encoder, depth );
					detail.pick( encoder, side.view, standing, seen, 2, shown );
					drawing( encoder, 2 );
					by.take( encoder, depth );

				}
				side.hiding = job.through ? null : shown;

			} );
			// (what the light needs is what the eye asks for, so the eye goes first)
			if ( ( turn === 0 || again ) && does( 'sun' ) ) lights.take( lit, `${ stands } ${ blows.strength } ${ blows.strength && blows.time }${ again }` );
			if ( does( 'all' ) ) kit.submit( 'shade', ( encoder ) => {

				const compute = encoder.beginComputePass( { label: 'shade' } );
				shading.run( compute, { scene, blocks: detail.blocks, places: side.view.places, picks: side.view.picks, corners: detail.corners, triangles: detail.triangles, light, ids, sunMaps: lights.sunMaps, skyMaps: lights.skyMaps, sheets, weave, skins, wind, ways: lights.ways, squares: lights.squares }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );
				compute.end();

			} );

		};
		for ( let turn = 0; turn < turns; turn ++ ) {

			frame( turn );
			// (the finest takes long: the machine's other pictures get their turn)
			if ( job.limit === 0 ) await device.queue.onSubmittedWorkDone();

		}
		const picked = await side.view.count(), suns = await lights.count();
		await side.lights.count();
		const clock: Record<string, number[]> = {};
		if ( job.clock ) for ( let round = 0; round < 6; round ++ ) for ( const upTo of round % 2 ? [ ...STEPS ].reverse() : STEPS ) {

			// (one frame first, so that each begins with the pictures its own kind leaves)
			frame( 0, 'eye' );
			await device.queue.onSubmittedWorkDone();
			const begun = now();
			for ( let k = 0; k < job.clock; k ++ ) frame( 0, upTo, ` ${ round } ${ upTo } ${ k }` );
			await device.queue.onSubmittedWorkDone();
			( clock[ upTo ] ??= [] ).push( ( now() - begun ) / job.clock );

		}
		let data: ArrayBuffer;
		if ( job.raw ) {

			const f = new Float32Array( await kit.read( light ) );
			for ( let i = 0; i < f.length; i ++ ) f[ i ] /= turns;
			data = f.buffer;

		} else {

			device.queue.writeBuffer( how, 0, Float32Array.of( turns, job.exposure ?? 0.5, 0, 0 ) );
			kit.computing( 'develop', ( pass ) => developing.run( pass, { how, light, bytes }, Math.min( 65535, Math.ceil( width * height / 64 ) ), Math.ceil( width * height / 64 / 65535 ) ) );
			data = await kit.read( bytes );

		}
		let seenOf: Record<string, number> | undefined;
		if ( job.tell ) {

			const row = Math.ceil( width * 4 / 256 ) * 256, copy = kit.buffer( 'ids read', row * height );
			kit.submit( 'ids', ( encoder ) => encoder.copyTextureToBuffer( { texture: ids }, { buffer: copy, bytesPerRow: row }, [ width, height, 1 ] ) );
			const all = new Uint32Array( await kit.read( copy ) ).filter( ( id ) => id !== 0xffffffff ), once = new Set( all );
			copy.destroy();
			seenOf = { pixels: all.length, triangles: once.size };
			// (by what they are: triangles drawn, those of blocks of which something is seen, those seen, those of the finest)
			const shownPicks = new Set( Array.from( once, ( id ) => id >>> 7 ) ), room = side.view.room.picks, lists = new Uint32Array( await kit.read( side.view.picks ) ), many = await Promise.all( side.view.args.map( async ( b ) => new Uint32Array( await kit.read( b ) )[ 5 ] ) );
			const blockU = new Uint32Array( detail.packed.blocks ), blockF = new Float32Array( detail.packed.blocks );
			for ( const go of [ 0, 1 ] ) for ( let k = 0; k < many[ go ]; k ++ ) {

				const at = go * room + k, o = lists[ at * 2 + 1 ] * 16, n = blockU[ o + 11 ] & 0xffff, name = file.materials[ detail.packed.triangles[ blockU[ o + 10 ] ] >>> 24 ].name;
				[ n, shownPicks.has( at ) ? n : 0, blockF[ o + 8 ] === 0 ? n : 0 ].forEach( ( v, i ) => seenOf![ `${ name } ${ [ 'drawn', 'in seen blocks', 'finest' ][ i ] }` ] = ( seenOf![ `${ name } ${ [ 'drawn', 'in seen blocks', 'finest' ][ i ] }` ] ?? 0 ) + v );

			}

		}
		if ( ! job.idle ) {

			const answer = await fetch( `${ address }out/${ job.name }`, { method: 'PUT', body: data } );
			if ( ! answer.ok ) throw new Error( `detail: ${ job.name } was not kept` );

		}
		if ( errors.length > 0 ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return { triangles: picked.triangles, blocks: picked.blocks, places: picked.places, seen: seenOf, sun: suns.sun, sky: suns.sky, finest: file.finest * standing.length, clock: job.clock ? clock : undefined, ms: Math.round( now() - t0 ) };

	}
	window.__DETAIL__ = { ready: true, errors, shoot };

}
