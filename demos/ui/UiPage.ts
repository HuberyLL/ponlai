// The page the game's interface is tried on: `scenes.html?scene=ui&place=fight`, or any other of SCENES. Mouse, keys or a pad.
//
// The pictures under it are read from `artifacts/ui/back/`, which git does not keep, with where the eye
// was in each of them (`eye.json`); without them a plain evening sky lies there. A tool asks
// `window.__UI__.film( n )` for the n-th frame of the scene's script, 24 a second, on a page opened
// with `#film`; without it mouse and keys are the player's. Over the open world itself the same
// interface is `world.html?ui`.
import type { InterfaceDevice } from '../../packages/ui/index.ts';
import type { PictureSpot } from '../../packages/ui/sentences.ts';
import { WORLD } from '../../packages/world/data.ts';
import { groundOf } from './land.ts';
import { Overlay } from './Overlay.ts';
import { SCENES, type Scene } from './scenes.ts';
import { spotFrom, type Pose } from './spot.ts';

declare global {

	interface Window { __UI__?: { ready: boolean; errors: string[]; long: number; film( n: number ): Promise<void>; cost(): number; /** where an option stands, page pixels */ at( id: string ): readonly [ number, number ] | null; overlay: Overlay } }

}

/** A sky over a dark land, for where the pictures are not. */
function dusk(): OffscreenCanvas {

	const c = new OffscreenCanvas( 1920, 1080 ), b = c.getContext( '2d' )!, g = b.createLinearGradient( 0, 0, 0, c.height );
	for ( const [ at, tone ] of [ [ 0, '#1d3350' ], [ 0.55, '#8a8f9c' ], [ 0.6, '#c9a98a' ], [ 0.61, '#2b2f33' ], [ 1, '#15181b' ] ] as const ) g.addColorStop( at, tone );
	b.fillStyle = g;
	b.fillRect( 0, 0, c.width, c.height );
	return c;

}

export async function startUi( place: string ): Promise<void> {

	const scene: Scene = SCENES[ place as keyof typeof SCENES ] ?? SCENES.walk, filmed = location.hash === '#film';
	const gpu = ( navigator as unknown as { gpu: { requestAdapter(): Promise<{ requestDevice(): Promise<InterfaceDevice & { addEventListener( n: string, f: ( e: { error: { message: string } } ) => void ): void }> }>; getPreferredCanvasFormat(): string } } ).gpu;
	const device = await ( await gpu.requestAdapter() ).requestDevice(), errors: string[] = [];
	device.addEventListener( 'uncapturederror', ( e ) => { errors.push( e.error.message ); console.error( e.error.message ); } );
	const canvas = document.createElement( 'canvas' ), dpr = devicePixelRatio, format = gpu.getPreferredCanvasFormat();
	document.getElementById( 'app' )!.append( canvas );
	document.getElementById( 'loading' )?.remove();
	const context = canvas.getContext( 'webgpu' ) as unknown as { configure( d: object ): void; getCurrentTexture(): NonNullable<Parameters<Overlay[ 'draw' ]>[ 0 ]> };
	context.configure( { device, format, alphaMode: 'opaque' } );
	const fit = () => Object.assign( canvas, { width: Math.round( innerWidth * dpr ), height: Math.round( innerHeight * dpr ) } );
	fit();
	addEventListener( 'resize', fit );

	// the pictures, and where the eye was in them
	const { back, frames } = scene, folder = `artifacts/ui/back/${ back }/`, kept = new Map<number, Promise<ImageBitmap>>();
	const picture = ( n: number ) => {

		const i = n % frames + 1;
		if ( ! kept.has( i ) ) kept.set( i, fetch( `${ folder }${ String( i ).padStart( 3, '0' ) }.jpg` ).then( async ( r ) => createImageBitmap( await r.blob() ) ).catch( () => createImageBitmap( dusk() ) ) );
		if ( kept.size > 30 ) { const first = kept.keys().next().value!; void kept.get( first )!.then( ( b ) => b.close() ); kept.delete( first ); }
		return kept.get( i )!;

	};
	const [ land, poses ] = await Promise.all( [ groundOf( WORLD ), fetch( `${ folder }eye.json` ).then( async ( r ) => await r.json() as Pose[] ).catch( (): Pose[] => [ [ - 4008, 180, 4392, - 2.16, 0.03, 55 ] ] ) ] );
	let t = 0;
	const pose = () => poses[ Math.floor( t * 24 + 0.01 ) % poses.length ], wide = () => 900 * canvas.width / canvas.height;
	const eye = {
		get at() { const p = pose(); return [ p[ 0 ] + land.half, p[ 2 ] + land.half ] as const; },
		get facing() { return pose()[ 3 ]; },
		spot: ( x: number, z: number, y: number ): PictureSpot => spotFrom( pose(), [ x - land.half, land.sea + Math.max( 0, land.ground( x, z ) ) + y, z - land.half ], wide() ),
	};
	const overlay = new Overlay( canvas, device, format, eye, land, ! filmed ), { ui } = overlay;
	scene.begin?.( overlay );
	await overlay.ready();
	const pass = ( dt: number, image: ImageBitmap | null ) => {

		if ( image ) overlay.sheet.lay( image );
		scene.step?.( overlay, t );
		t += overlay.draw( image && context.getCurrentTexture(), dt );

	};

	// the scene's script: its acts at their seconds, the pointer smoothly between its places
	const stand = ( at: string | readonly [ number, number ] ) => typeof at === 'string' ? ui.stands( at ) ?? [ ui.pointer.x, ui.pointer.y ] as const : at;
	const scripted = ( from: number, to: number ) => {

		const { path, script } = scene;
		if ( path && overlay.game.pointing ) {

			const i = Math.max( 0, path.filter( ( p ) => p[ 0 ] <= to ).length - 1 ), a = path[ i ], b = path[ i + 1 ] ?? a, q = Math.min( 1, Math.max( 0, ( to - a[ 0 ] ) / Math.max( 0.01, b[ 0 ] - a[ 0 ] ) ) ), s = q * q * q * ( q * ( q * 6 - 15 ) + 10 );
			const [ ax, ay ] = stand( a[ 1 ] ), [ bx, by ] = stand( b[ 1 ] );
			if ( to >= path[ 0 ][ 0 ] ) ui.move( ax + ( bx - ax ) * s, ay + ( by - ay ) * s );

		}
		for ( const [ at, act ] of script ) if ( at > from && at <= to ) act( overlay );

	};
	let next = 0;
	window.__UI__ = { ready: true, errors, long: scene.long, overlay, cost: () => overlay.cost, at: ( id ) => { const q = ui.stands( id ); return q && [ q[ 0 ] * innerHeight / 900, q[ 1 ] * innerHeight / 900 ]; }, async film( n ) {

		// from the start to the frame asked for, a frame at a time: what is seen comes of all before it
		for ( ; next <= n; next ++ ) {

			scripted( ( next - 1 ) / 24, next / 24 );
			pass( 1 / 24, next < n ? null : await picture( Math.floor( t * 24 + 0.01 ) ) );

		}
		await document.fonts.ready;

	} };
	if ( filmed ) return;

	overlay.listen();
	let last = 0;
	const run = async ( now: number ) => {

		const dt = last ? ( now - last ) / 1000 : 1 / 60, n = Math.floor( t * 24 );
		last = now;
		overlay.took( dt );
		void picture( n + 6 );
		pass( Math.min( 0.05, dt ), await picture( n ) );
		requestAnimationFrame( ( q ) => void run( q ) );

	};
	requestAnimationFrame( ( q ) => void run( q ) );

}
