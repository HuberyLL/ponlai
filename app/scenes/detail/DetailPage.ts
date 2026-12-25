// The page the detail system is built on: one thing at a time, drawn with what the view needs of it and at its finest.
//
// `scenes.html?scene=detail&place=<address>` reads built things from a small file server outside the repository and
// waits; a tool then asks `window.__DETAIL__` for pictures, which go back to the same server as raw bytes.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Depths, Detail, Kit, Picks, TEXTURE, gpuDevice, idTarget, type Device, type Encoder, type GpuBuffer, type GpuTexture, type GpuView, type Hiding, type Seen, type Standing } from '../../../packages/render/detail/index.ts';
import type { Packed } from '../../../packages/render/detail/data.ts';
import ask from '../../../packages/render/detail/ask.wgsl?raw';
import format from '../../../packages/render/detail/format.wgsl?raw';
import spread from '../../../packages/render/detail/spread.wgsl?raw';
import develop from './develop.wgsl?raw';
import shade from './shade.wgsl?raw';

type Vec = [ number, number, number ];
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
	/** what stands behind something else is drawn too */
	through?: boolean;
	/** nothing is kept */
	idle?: boolean;
}
interface Surface { kind: string; ages?: Vec[]; through?: Vec; share?: number; gloss?: number; matt?: number; shine?: number; pale?: number; relief: number; mottle?: number; vein?: Vec; clear?: number; grain?: number; /** which of the pictures is its own; by default they lie as the materials do */ sheet?: number }
interface ThingFile { name: string; node: number; ball: [ number, number, number, number ]; finest: number; height: number; /** how high the even ground round it lies */ level?: number; materials: { name: string; sheet: boolean; surface: Surface }[]; sheets: number; side: number }

declare global {

	interface Window { __DETAIL__?: { ready: boolean; errors: string[]; shoot( job: Job ): Promise<Record<string, unknown>> } }

}

const SKIES = 32;
/** the most materials a thing has here (shade.wgsl) */
const SKINS = 128;
const add = ( a: Vec, b: Vec, k = 1 ): Vec => [ a[ 0 ] + b[ 0 ] * k, a[ 1 ] + b[ 1 ] * k, a[ 2 ] + b[ 2 ] * k ];
const dot = ( a: Vec, b: Vec ) => a[ 0 ] * b[ 0 ] + a[ 1 ] * b[ 1 ] + a[ 2 ] * b[ 2 ];
const cross = ( a: Vec, b: Vec ): Vec => [ a[ 1 ] * b[ 2 ] - a[ 2 ] * b[ 1 ], a[ 2 ] * b[ 0 ] - a[ 0 ] * b[ 2 ], a[ 0 ] * b[ 1 ] - a[ 1 ] * b[ 0 ] ];
const unit = ( a: Vec ): Vec => add( [ 0, 0, 0 ], a, 1 / Math.hypot( ...a ) );
/** Two ways across a way. */
const frame = ( to: Vec ): [ across: Vec, up: Vec ] => {

	const across = unit( cross( Math.abs( to[ 1 ] ) > 0.95 ? [ 0, 0, 1 ] : [ 0, 1, 0 ], to ) );
	return [ across, cross( to, across ) ];

};
/** A matrix from its four rows, as WGSL wants it. */
const fromRows = ( rows: number[][] ) => [ 0, 1, 2, 3 ].flatMap( ( c ) => rows.map( ( r ) => r[ c ] ) );

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();

interface Side { view: Picks; lights: Picks; sun: GpuTexture; sky: GpuTexture; lit: string; /** what its last picture showed */ hiding: Hiding | null }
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
		return { file, detail: new Detail( kit, packed ), sheets, skins: kit.uniform( 'skins', skins ) };

	}

	// the lights: the sky's ways lie evenly all round, those from below bring what the ground turns back
	const sunward = unit( [ - 0.62, 0.95, 0.55 ] ), sunlight: Vec = [ 9.2, 8.5, 7.2 ];
	const skyOf = ( to: Vec ): Vec => {

		const h = Math.max( 0, to[ 1 ] ) ** 0.45, a: Vec = [ 0.78, 0.86, 0.95 ], b: Vec = [ 0.2, 0.38, 0.75 ];
		return a.map( ( v, k ) => v + ( b[ k ] - v ) * h ) as Vec;

	};
	const ways = Array.from( { length: SKIES }, ( _, i ) => {

		// (one turn asks two, one from each half)
		const j = ( i % 2 ) * SKIES / 2 + ( i >> 1 ), y = 1 - ( j + 0.5 ) * 2 / SKIES, r = Math.sqrt( 1 - y * y ), a = j * 2.399963, to: Vec = [ r * Math.cos( a ), y, r * Math.sin( a ) ];
		const light = y > 0 ? skyOf( to ).map( ( v ) => v * 1.7 ) : [ 0.1, 0.09, 0.05 ].map( ( c, k ) => c * ( sunlight[ k ] * sunward[ 1 ] + 2.5 ) / Math.PI );
		return { to, light: light.map( ( v ) => v * 4 * Math.PI / SKIES * ( SKIES / 2 ) ) as Vec };

	} );
	ways.push( { to: sunward, light: sunlight } );
	const wayData = new Float32Array( ways.length * 16 );
	ways.forEach( ( { to, light }, k ) => frame( to ).forEach( ( v, i ) => {

		wayData.set( to, k * 16 );
		wayData.set( v, k * 16 + 4 + i * 4 );
		wayData.set( light, k * 16 + 12 );

	} ) );
	const wayBuffer = kit.uniform( 'ways', wayData ), weave = kit.sampler( 'weave', true, 'repeat', 'repeat', 8 );

	const looks = new Map<string, GpuBuffer>();
	const look = ( name: string, matrix: number[], eye: number[], begins = 0 ): GpuBuffer => {

		if ( ! looks.has( name ) ) looks.set( name, kit.buffer( name, 96, BUFFER.UNIFORM | BUFFER.COPY_DST ) );
		device.queue.writeBuffer( looks.get( name )!, 0, Float32Array.of( ...matrix, ...eye ) );
		device.queue.writeBuffer( looks.get( name )!, 80, Uint32Array.of( begins, 0, 0, 0 ) );
		return looks.get( name )!;

	};
	const sides = new Map<string, Side>();
	function sideOf( name: string, room: number, mapSide: number ): Side {

		if ( ! sides.has( name ) ) sides.set( name, {
			view: new Picks( kit, `${ name } view`, { queue: 2 * room, picks: room, places: 400000, late: 2 * room } ), lights: new Picks( kit, `${ name } lights`, { queue: 2 * room, picks: room, places: 400000 } ),
			sun: kit.texture( 'sun map', 'depth32float', [ mapSide, mapSide ], TEXTURE.TARGET | TEXTURE.SAMPLED ), sky: kit.texture( 'sky maps', 'depth32float', [ 1024, 1024, SKIES ], TEXTURE.TARGET | TEXTURE.SAMPLED ), lit: '', hiding: null,
		} );
		return sides.get( name )!;

	}
	let target: ReturnType<typeof idTarget> & { width: number; height: number; light: GpuBuffer; bytes: GpuBuffer; depths: Map<Side, Depths> } | null = null;
	const scene = kit.buffer( 'scene', 208, BUFFER.UNIFORM | BUFFER.COPY_DST ), how = kit.buffer( 'how', 16, BUFFER.UNIFORM | BUFFER.COPY_DST );
	const shading = kit.compute( 'shade', format + ask + spread + shade ), developing = kit.compute( 'develop', develop );

	/** A thing from far away along `to`, all of it. */
	const afar = ( name: string, to: Vec, [ x, y, z, r ]: number[] ): GpuBuffer => {

		const [ across, up ] = frame( to ), m: Vec = [ x, y, z ];
		return look( name, fromRows( [ [ ...across, - dot( across, m ) ], [ ...up, - dot( up, m ) ], [ ...to.map( ( v ) => v / 2 ), r / 2 - dot( to, m ) / 2 ].map( ( v, i ) => i < 3 ? v : v ), [ 0, 0, 0, r ] ] ), [ ...to, 0 ] );

	};

	async function shoot( job: Job ): Promise<Record<string, unknown>> {

		const t0 = now(), { width, height } = job, turns = job.turns ?? 16;
		if ( ! things.has( job.thing ) ) things.set( job.thing, load( job.thing ) );
		const { file, detail, sheets, skins } = await things.get( job.thing )!;
		// (a finer map for the sun where the thing is a whole place)
		const vast = file.ball[ 3 ] > 40, side = sideOf( `${ job.limit === 0 ? `finest ${ job.thing }` : 'ours' }${ vast ? ' vast' : '' }`, Math.max( 40000, job.limit === 0 ? Math.ceil( file.finest / 60 ) : 400000 ), vast ? 8192 : 4096 );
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
		const standing: Standing[] = [ { root: 0, rows: [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0 ] } ], seen: Seen = { planes, eye: job.eye, focal, limit: job.limit, near };
		const lit = job.limit === 0 ? 'finest' : JSON.stringify( [ job.thing, job.eye, focal, job.limit ] ), relit = side.lit !== lit;
		side.lit = lit;
		if ( relit ) kit.submit( 'pick', ( encoder ) => detail.pick( encoder, side.lights, standing, { ...seen, planes: undefined } ) );
		if ( relit ) for ( let k = 0; k <= SKIES; k ++ ) {

			const way = afar( `way ${ k }`, ways[ k ].to, file.ball ), map: GpuView = k === SKIES ? side.sun.createView() : side.sky.createView( { dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 } );
			kit.submit( 'light', ( encoder ) => {

				const pass = encoder.beginRenderPass( { colorAttachments: [], depthStencilAttachment: { view: map, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } } );
				detail.draw( pass, side.lights, way, false );
				pass.end();

			} );

		}
		for ( let turn = 0; turn < turns; turn ++ ) {

			// (evenly over the pixel: Roberts, The Unreasonable Effectiveness of Quasirandom Sequences, 2018)
			const jx = ( 0.5 + ( turn + 1 ) * 0.7548776662 ) % 1 - 0.5, jy = ( 0.5 + ( turn + 1 ) * 0.5698402910 ) % 1 - 0.5;
			const clip = fromRows( [
				[ 0, 1, 2 ].map( ( k ) => right[ k ] / wide - toward[ k ] * 2 * jx / width ).concat( - dot( right, job.eye ) / wide + dot( toward, job.eye ) * 2 * jx / width ),
				[ 0, 1, 2 ].map( ( k ) => up[ k ] / half + toward[ k ] * 2 * jy / height ).concat( - dot( up, job.eye ) / half - dot( toward, job.eye ) * 2 * jy / height ),
				[ 0, 0, 0, near ], [ ...toward, - dot( toward, job.eye ) ],
			] );
			const stepX = right.map( ( v ) => v * 2 * wide / width ) as Vec, stepY = up.map( ( v ) => - v * 2 * half / height ) as Vec;
			const corner = add( add( add( add( toward, right, - wide ), up, half ), stepX, jx ), stepY, jy );
			device.queue.writeBuffer( scene, 0, Float32Array.of( ...clip, ...job.eye, turn, ...corner, 0, ...stepX, 0, ...stepY, 0, ...sunward, 0, ...sunlight, file.level ?? 0, ...file.ball, width, height, turn, turns ) );
			const shown: Hiding = { by, matrix: clip, wide: [ 1 / wide, 1 / half ] }, first = look( 'eye', clip, [ ...job.eye, 1 ] ), second = look( 'eye again', clip, [ ...job.eye, 1 ], side.view.room.picks );
			const drawing = ( encoder: Encoder, go: 1 | 2 ) => {

				const load = go === 1 ? 'clear' : 'load';
				const pass = encoder.beginRenderPass( { colorAttachments: [ { view: idView, clearValue: [ 0xffffffff, 0, 0, 0 ], loadOp: load, storeOp: 'store' } ], depthStencilAttachment: { view: depthView, depthClearValue: 0, depthLoadOp: load, depthStoreOp: 'store' } } );
				detail.draw( pass, side.view, go === 1 ? first : second, true, go );
				pass.end();

			};
			kit.submit( 'turn', ( encoder ) => {

				// (the first picture of all has nothing to go by: it takes everything in view at once)
				if ( job.through ) detail.pick( encoder, side.view, standing, seen );
				else detail.pick( encoder, side.view, standing, seen, 1, side.hiding ?? undefined );
				drawing( encoder, 1 );
				if ( ! job.through ) {

					by.take( encoder, depth );
					detail.pick( encoder, side.view, standing, seen, 2, shown );
					drawing( encoder, 2 );
					by.take( encoder, depth );

				}
				side.hiding = job.through ? null : shown;
				const compute = encoder.beginComputePass( { label: 'shade' } );
				shading.run( compute, { scene, blocks: detail.blocks, places: side.view.places, picks: side.view.picks, corners: detail.corners, triangles: detail.triangles, light, ids, sunMap: side.sun, skyMaps: side.sky, sheets, weave, skins, ways: wayBuffer }, Math.ceil( width / 8 ), Math.ceil( height / 8 ) );
				compute.end();

			} );
			// (the finest takes long: the machine's other pictures get their turn)
			if ( job.limit === 0 ) await device.queue.onSubmittedWorkDone();

		}
		const picked = await side.view.count(), litBy = await side.lights.count();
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
		if ( ! job.idle ) {

			const answer = await fetch( `${ address }out/${ job.name }`, { method: 'PUT', body: data } );
			if ( ! answer.ok ) throw new Error( `detail: ${ job.name } was not kept` );

		}
		if ( errors.length > 0 ) throw new Error( errors.splice( 0 ).slice( 0, 3 ).join( '\n' ) );
		return { triangles: picked.triangles, blocks: picked.blocks, places: picked.places, lit: litBy.triangles, finest: file.finest, ms: Math.round( now() - t0 ) };

	}
	window.__DETAIL__ = { ready: true, errors, shoot };

}
