// The page the new sea is built on: a cove of its own, apart from the island, and pictures of it for comparing.
//
// `scenes.html?scene=cove&place=<address>` reads skies and stones from a small file server outside the repository and waits; a tool then
// asks `window.__COVE__.shoot( job )` for pictures, which go back to the same server as raw light. Nothing of the old sea is loaded.
import { WebGPURenderer } from 'three/webgpu';
import { Kit, type Device } from '../../../packages/render/light/Gpu.ts';
import { ALL, Depths, Heaven, Kernels, lawn, lightOf, narrow, Sea, Sheet, View, Waves, Whitecaps, type Parts, type Photo, type Vec } from '../../../packages/render/sea/index.ts';
import { gpuDevice } from '../../../packages/render/three/Backend.ts';
import { Bed, Ground } from './Ground.ts';
import ground from './ground.wgsl?raw';
import { SHOTS } from './shots.ts';
import { Stone, Stones } from './Stones.ts';
import stones from './stones.wgsl?raw';

export interface Job {
	/** the picture's file */
	name: string;
	shot: string;
	/** of the shot's own size */
	scale?: number;
	passes?: number;
	facets?: number;
	/** how much of each part of the water's light is shown; all of it by default */
	parts?: Parts;
}
interface SkyFile { elevation: number; u: number; sun: Vec; sky: Vec; width: number; height: number }

declare global {

	interface Window { __COVE__?: { ready: boolean; shoot( job: Job ): Promise<Record<string, unknown>> } }

}

// eslint-disable-next-line ponlai/scene-clock -- how long a picture took, told to the tool that asked for it
const now = () => performance.now();

/** Each thing is fetched once. */
function once<T>( make: ( name: string ) => Promise<T> ): ( name: string ) => Promise<T> {

	const known = new Map<string, Promise<T>>();
	return ( name ) => {

		if ( ! known.has( name ) ) known.set( name, make( name ) );
		return known.get( name )!;

	};

}

export async function startCove( address: string ): Promise<void> {

	const status = document.getElementById( 'loading' )!, errors: string[] = [];
	// (a fine grid of the water is larger than a buffer may be by default)
	const { gpu } = navigator as unknown as { gpu: { requestAdapter( options: object ): Promise<{ limits: Record<string, number> }> } }, { limits } = await gpu.requestAdapter( { powerPreference: 'high-performance' } );
	const renderer = new WebGPURenderer( { antialias: false, requiredLimits: { maxBufferSize: limits.maxBufferSize, maxStorageBufferBindingSize: limits.maxStorageBufferBindingSize } } );
	await renderer.init();
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device ), kernels = new Kernels( kit, { 'ground.wgsl': ground, 'stones.wgsl': stones } ), sea = new Sea( kernels );
	device.addEventListener( 'uncapturederror', ( event ) => errors.push( event.error.message ) );
	const stoneOf = once( ( name ) => Stone.load( kit, address, name ) ), bedOf = once( ( name ) => Bed.load( kernels, address, name ) );
	const skyOf = once( async ( name ): Promise<{ file: SkyFile; photo: Photo }> => {

		const file = await fetch( `${ address }sky/${ name }.json` ).then( ( r ) => r.json() as Promise<SkyFile> );
		const texels: ArrayBuffer = await fetch( `${ address }sky/${ name }.f16` ).then( ( r ) => r.arrayBuffer() );
		return { file, photo: { width: file.width, height: file.height, texels: new Uint16Array( texels ) } };

	} );

	/** The light as a white card in the open would have it, in a screen's primaries, sent back three numbers to a pixel. */
	async function send( name: string, light: Float32Array, white: Vec ): Promise<void> {

		const out = new Float32Array( light.length / 4 * 3 );
		for ( let i = 0, o = 0; i < light.length; i += 4 ) for ( const c of narrow( [ light[ i ] / white[ 0 ], light[ i + 1 ] / white[ 1 ], light[ i + 2 ] / white[ 2 ] ] ) ) out[ o ++ ] = c;
		const answer = await fetch( `${ address }out/${ name }.f32`, { method: 'PUT', body: out } );
		if ( ! answer.ok ) throw new Error( `cove: ${ name } was not kept (${ answer.status })` );

	}

	/** The light that comes through the waves over a ground, laid on it as a net. */
	async function netOn( bed: Bed, waves: Waves, depths: Depths ): Promise<void> {

		const { corner, cell, cells: [ columns, rows ] } = bed, over = new Sheet( kernels, lawn( [ corner[ 0 ] + cell / 2, corner[ 1 ] + cell / 2 ], columns, rows, cell, true ) ), work = kernels.work( 'the net' );
		over.open( work, waves, ALL );
		depths.bake( work ).cast( work, { surface: over.water, rows, columns } );
		work.go();
		await device.queue.onSubmittedWorkDone();
		over.destroy();

	}

	async function shoot( { name, shot: which, scale = 1, passes = 64, facets = 4, parts }: Job ): Promise<Record<string, unknown>> {

		const shot = SHOTS[ which ], t0 = now();
		if ( ! shot ) throw new Error( `cove: there is no shot ${ which }; there are ${ Object.keys( SHOTS ).join( ', ' ) }` );
		const [ width, height ] = shot.size.map( ( n ) => Math.round( n * scale ) ), view = new View( shot.camera, width, height ), { file, photo } = await skyOf( shot.sky.name );
		const heaven = new Heaven( kernels, { photo, at: file.u, height: shot.sky.height === undefined ? file.elevation : shot.sky.height * Math.PI / 180, way: shot.sky.way * Math.PI / 180, sun: file.sun.map( ( c ) => c * ( shot.sky.gain ?? 1 ) ) as unknown as Vec, sky: file.sky, air: shot.air } );
		const deep = lightOf( shot.water, heaven );
		heaven.bake( deep );
		const waves = await Waves.draw( kernels, shot.waves ), whitecaps = shot.whitecaps && await new Whitecaps( kernels, waves, view, shot.time, shot.whitecaps ).go( shot.time ), foam = whitecaps?.cover;
		waves.at( shot.time );
		const sheet = new Sheet( kernels, view.fan( shot.grid ) ), work = kernels.work( 'the water' );
		sheet.open( work, waves, shot.shares ).settle( work, [ view.camera.at[ 0 ], view.camera.at[ 1 ] ], { curved: true } );
		work.go();
		const bed = shot.bed && await bedOf( shot.bed.name ), depths = new Depths( kernels, heaven, shot.water, deep, { ground: bed, ...shot.bed } );
		if ( bed ) await netOn( bed, waves, depths );
		const { stones } = shot, stood = stones && new Stones( kernels, 0, await Promise.all( Object.entries( stones ).map( async ( [ stone, copies ] ) => ( { stone: await stoneOf( stone ), copies } ) ) ) );
		const shade = shot.shaded && stood?.shade( heaven, shot.shaded );
		await stood?.light( heaven, deep, depths.given( 0, shade ) );
		const standing = [ ...( stood ? [ stood ] : [] ), ...( bed ? [ new Ground( kernels, bed, heaven, depths, 0, shade ) ] : [] ) ];
		const t1 = now(), light = await sea.take( { view, heaven, water: shot.water, waves, shares: shot.shares, sheet, foam, standing, depths, shade, passes, facets, parts } );
		await send( name, light, heaven.white );
		const told = { size: [ width, height ], points: sheet.points, height: 4 * Math.sqrt( waves.height.reduce( ( a, b ) => a + b ) ), slopes: waves.steepness.reduce( ( a, b ) => a + b ), ready: Math.round( t1 - t0 ), taken: Math.round( now() - t1 ), errors: errors.splice( 0 ) };
		for ( const thing of [ heaven, waves, sheet, whitecaps, depths, shade?.map ] ) thing?.destroy();
		return told;

	}

	window.__COVE__ = { ready: true, shoot };
	status.textContent = 'cove';

}
