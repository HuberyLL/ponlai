// The page the new sea is built on: a cove of its own, apart from the island, and pictures of it for comparing.
//
// `scenes.html?scene=cove&place=<address>` reads skies and stones from a small file server outside the repository and waits; a tool then
// asks `window.__COVE__.shoot( job )` for pictures, which go back to the same server as raw light. Nothing of the old sea is loaded.
import { WebGPURenderer } from 'three/webgpu';
import { BUFFER, Kit, gpuDevice, type Device } from '../../../packages/render/detail/index.ts';
import type { Vec } from '../../../packages/render/light/index.ts';
import { ALL, Breakers, WaterDepths, Flying, Heaven, Kernels, lawn, lightOf, narrow, pour, Sea, WaterSheet, Surf, Timing, WaterView, Waves, Whitecaps, type FanOptions, type Heights, type WaterParts, type Photo } from '../../../packages/render/sea/index.ts';
import { grow, runs } from './coasts.ts';
import { Bed, Ground, Relief } from './Ground.ts';
import ground from './ground.wgsl?raw';
import relief from './relief.wgsl?raw';
import { Saved } from './Saved.ts';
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
	parts?: WaterParts;
	/** how much of the sun's light there is, of what the shot has */
	sun?: number;
	/** a shore is run here, from rest (coasts.ts), instead of being taken as the lab has kept it; `till`: until its foam has moved for so many seconds, not for as many as in the shot */
	run?: boolean;
	till?: number;
	/** so many pictures, one every `each` seconds: `name`/000 and so on */
	frames?: number;
	each?: number;
	/** tells how long each step kept the GPU, of all pictures but the first, if there are more ( Timing.ts ) */
	timed?: boolean;
	/** other numbers for the grid of the water than the shot's own: a fan's, and a plain grid's */
	grid?: FanOptions & { step?: number };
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
	const device = gpuDevice<Device>( renderer ), kit = new Kit( device ), kernels = new Kernels( kit, { 'ground.wgsl': ground, 'relief.wgsl': relief, 'stones.wgsl': stones } ), sea = new Sea( kernels );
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

	/** Points for the water over a ground, one for each of its cells. */
	const overOf = ( { corner, cell, cells: [ columns, rows ] }: Bed ) => new WaterSheet( kernels, lawn( [ corner[ 0 ] + cell / 2, corner[ 1 ] + cell / 2 ], columns, rows, cell, true ) );

	async function shoot( { name, shot: which, scale = 1, passes = 64, facets = 1, parts, sun = 1, run = false, till, frames = 1, each = 1 / 12, timed = false, grid }: Job ): Promise<Record<string, unknown>> {

		const shot = SHOTS[ which ], t0 = now();
		if ( ! shot ) throw new Error( `cove: there is no shot ${ which }; there are ${ Object.keys( SHOTS ).join( ', ' ) }` );
		const [ width, height ] = shot.size.map( ( n ) => Math.round( n * scale ) ), view = new WaterView( shot.camera, width, height ), { file, photo } = await skyOf( shot.sky.name );
		const heaven = new Heaven( kernels, { photo, at: file.u, height: shot.sky.height === undefined ? file.elevation : shot.sky.height * Math.PI / 180, way: shot.sky.way * Math.PI / 180, sun: file.sun.map( ( c ) => c * sun * ( shot.sky.gain ?? 1 ) ) as unknown as Vec, sky: file.sky, air: shot.air } );
		const deep = lightOf( shot.water, heaven );
		heaven.bake( deep );
		const coast = 'shore' in shot.sea ? run || runs( shot.sea.shore ) ? await grow( kernels, address, shot.sea.shore, till ) : await Saved.load( kernels, address, shot.sea.shore ) : undefined, waves = 'waves' in shot.sea ? await Waves.draw( kernels, shot.sea.waves ) : coast!.waves, from = 'time' in shot.sea ? shot.sea.time : coast!.time;
		if ( frames > 1 && coast instanceof Saved ) throw new Error( 'cove: a shore as it was kept does not move; let it `run`' );
		const whitecaps = shot.whitecaps && new Whitecaps( kernels, waves, view, from, shot.whitecaps ), surf = coast && 'look' in shot.sea ? new Surf( kernels, coast, shot.sea.look ) : undefined;
		const tall = 4 * Math.sqrt( waves.height.reduce( ( a, b ) => a + b ) ), bed = shot.bed && await bedOf( shot.bed.name ), sheet = new WaterSheet( kernels, 'step' in shot.grid ? view.lawn( grid?.step ?? shot.grid.step, { margin: 0.03 } ) : view.fan( { crest: tall, ...shot.grid, ...grid } ) ), over = bed && overOf( bed ), depths = new WaterDepths( kernels, heaven, shot.water, deep, { ground: bed, ...shot.bed } );
		const { stones } = shot, stood = stones && new Stones( kernels, 0, await Promise.all( Object.entries( stones ).map( async ( [ stone, copies ] ) => ( { stone: await stoneOf( stone ), copies } ) ) ) );
		const flying = coast?.drops && 'shore' in shot.sea && shot.sea.flying ? new Flying( kernels, heaven, coast.drops, shot.sea.flying ) : undefined, mist = parts?.mist === false ? undefined : flying?.shading, lit = bed && new Relief( kernels, bed, heaven, shot.water, deep );
		const shade = shot.shaded ? stood?.shade( heaven, shot.shaded ) : surf && lit?.shade, told: Record<string, unknown>[] = [], first = kernels.work( 'the light by depth' );
		depths.bake( first );
		first.go();
		// (where no ground is in sight the water stands over a flat one far down)
		const floor: Heights = { corner: [ - 1e4, - 1e4 ], cell: 1e4, cells: [ 2, 2 ], heights: kit.buffer( 'far down', 16, BUFFER.STORAGE | BUFFER.COPY_DST ), low: - 100, tall: - 100 };
		pour( kit, floor.heights, new Float32Array( 4 ).fill( - 100 ) );
		let started = t0;
		for ( let frame = 0; frame < frames; frame ++ ) {

			const time = from + frame * each;
			if ( timed && frame === Math.min( frames - 1, 1 ) ) kernels.timing = new Timing( device );
			if ( frame > 0 && coast instanceof Breakers ) await coast.go( each );
			if ( whitecaps ) await whitecaps.go( time );
			waves.at( time );
			const water = kernels.work( 'the water' );
			if ( coast instanceof Breakers ) coast.level( water );
			if ( surf ) surf.lay( water ).raise( water, sheet, bed ?? floor, shot.shares ); else sheet.open( water, waves, shot.shares );
			sheet.settle( water, [ view.camera.at[ 0 ], view.camera.at[ 1 ] ], { curved: ! surf, shore: !! surf } );
			if ( over && bed ) if ( surf ) surf.raise( water, over, bed ); else over.open( water, waves, ALL );
			water.go();
			const left = surf && over ? await over.left() : 0, light = kernels.work( 'the net, the spray, the light on the ground' );
			if ( over && bed ) depths.cast( light, { surface: over.water, foam: over.laid ?? undefined, rows: bed.cells[ 1 ], columns: bed.cells[ 0 ], left } );
			if ( over ) lit?.cast( light, over.water );
			flying?.lay( light, depths.given( 0, shade ) );
			if ( over ) lit?.lay( light, over.water, mist, surf?.cover.given );
			light.go();
			const below = depths.given( 0, shade, mist );
			await stood?.light( heaven, deep, below );
			const standing = [ ...( stood ? [ stood ] : [] ), ...( bed && lit ? [ new Ground( kernels, bed, heaven, { ...below, around: lit.shade.land.around }, surf?.left( shot.water, { foam: parts?.foam } ), shot.vines ) ] : [] ) ];
			await device.queue.onSubmittedWorkDone();
			const ready = now(), picture = await sea.take( { view, heaven, water: shot.water, waves, shares: shot.shares, sheet, foam: surf?.given( shot.water, heaven ) ?? whitecaps?.cover.given, standing, flying, depths, shade, passes, facets, parts } );
			await send( frames > 1 ? `${ name }/${ String( frame ).padStart( 3, '0' ) }` : name, picture, heaven.white );
			told.push( { time, ready: Math.round( ready - started ), taken: Math.round( now() - ready ) } );
			started = now();

		}
		for ( const thing of [ heaven, coast, waves, sheet, whitecaps, surf, flying, depths, over, lit, shot.shaded ? shade?.map : undefined, floor.heights ] ) thing?.destroy();
		const times = await kernels.timing?.told();
		kernels.timing?.destroy();
		kernels.timing = null;
		return { size: [ width, height ], points: sheet.points, height: tall, slopes: waves.steepness.reduce( ( a, b ) => a + b ), ...told[ 0 ], ...( frames > 1 ? { frames: told } : {} ), times, errors: errors.splice( 0 ) };

	}

	window.__COVE__ = { ready: true, shoot };
	status.textContent = 'cove';

}
