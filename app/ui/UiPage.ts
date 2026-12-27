// The page the interface system is tried on: `scenes.html?scene=ui&place=town`, or any other of SHOWS;
// `place=bag/ink/dune` puts it over another picture, and
// `place=atlas/ink//shade` draws the map's land another way (LOOKS). Mouse, keys or a pad.
//
// The pictures under it are read from `artifacts/ui/back/`, which git does not keep: without
// them a plain evening sky lies there. A tool asks
// `window.__UI__.film( n )` for the n-th frame of the player's own script, 24 a second; without it the
// page runs, and mouse and keys are the player's.
import { Interface, Letters, Pen, InterfaceSheet, ink, type InterfaceDevice } from '../../packages/ui/index.ts';
import 'lxgw-wenkai-gb-web/lxgwwenkaigb-regular/result.css';
import '@fontsource/ma-shan-zheng/400.css';
import { atlas } from './atlas.ts';
import { bag } from './bag.ts';
import { craft } from './craft.ts';
import { duel } from './duel.ts';
import { fight } from './fight.ts';
import { pad } from './pad.ts';
import { settings } from './settings.ts';
import { skill } from './skill.ts';
import { talk } from './talk.ts';
import { town } from './town.ts';
import { trade } from './trade.ts';
import type { Show } from './Show.ts';

declare global {

	interface Window { __UI__?: { ready: boolean; errors: string[]; film( n: number ): Promise<void>; cost(): number; /** where an option stands, page pixels */ at( id: string ): readonly [ number, number ] | null } }

}

const SHOWS = { town, fight, bag, talk, duel, skill, settings, craft, atlas, trade };
/** ways to draw the land of a map, to be laid beside one another */
const LOOKS = { lines: { shade: 0.28, lines: 1 }, shade: { shade: 0.8, lines: 0 }, both: { shade: 0.62, lines: 0.5 } };

/** A sky over a dark land, for where the pictures are not. */
function dusk(): OffscreenCanvas {

	const c = new OffscreenCanvas( 1920, 1080 ), b = c.getContext( '2d' )!, g = b.createLinearGradient( 0, 0, 0, c.height );
	for ( const [ at, tone ] of [ [ 0, '#1d3350' ], [ 0.55, '#8a8f9c' ], [ 0.6, '#c9a98a' ], [ 0.61, '#2b2f33' ], [ 1, '#15181b' ] ] as const ) g.addColorStop( at, tone );
	b.fillStyle = g;
	b.fillRect( 0, 0, c.width, c.height );
	return c;

}

export async function startUi( place: string ): Promise<void> {

	const [ name = 'town', , under = '', look = 'lines' ] = place.split( '/' ), show: Show = SHOWS[ name as keyof typeof SHOWS ]();
	const gpu = ( navigator as unknown as { gpu: { requestAdapter(): Promise<{ requestDevice(): Promise<InterfaceDevice & { addEventListener( n: string, f: ( e: { error: { message: string } } ) => void ): void }> }>; getPreferredCanvasFormat(): string } } ).gpu;
	const device = await ( await gpu.requestAdapter() ).requestDevice(), errors: string[] = [];
	device.addEventListener( 'uncapturederror', ( e ) => { errors.push( e.error.message ); console.error( e.error.message ); } );
	const canvas = document.createElement( 'canvas' ), dpr = devicePixelRatio, format = gpu.getPreferredCanvasFormat();
	document.getElementById( 'app' )!.append( canvas );
	document.getElementById( 'loading' )?.remove();
	const context = canvas.getContext( 'webgpu' ) as unknown as { configure( d: object ): void; getCurrentTexture(): Parameters<InterfaceSheet[ 'draw' ]>[ 0 ] };
	context.configure( { device, format, alphaMode: 'opaque' } );
	const fit = () => Object.assign( canvas, { width: Math.round( innerWidth * dpr ), height: Math.round( innerHeight * dpr ) } );
	fit();
	addEventListener( 'resize', fit );

	const letters = new Letters( document.fonts ), pen = new Pen( letters ), sheet = new InterfaceSheet( device, format ), ui = new Interface( ink( { quotes: [ '「', '」' ], metres: '米' }, LOOKS[ look as keyof typeof LOOKS ] ) );
	ui.show( show.sayings );
	ui.eye = show.eye;
	const back = under || show.back, frames = back === show.back ? show.frames : { night: 264, day: 384 }[ back ] ?? 1, kept = new Map<number, Promise<ImageBitmap>>();
	const picture = ( n: number ) => {

		const i = n % frames + 1;
		if ( ! kept.has( i ) ) kept.set( i, fetch( `/artifacts/ui/back/${ back }/${ String( i ).padStart( 3, '0' ) }.jpg` ).then( async ( r ) => createImageBitmap( await r.blob() ) ).catch( () => createImageBitmap( dusk() ) ) );
		if ( kept.size > 30 ) { const first = kept.keys().next().value!; void kept.get( first )!.then( ( b ) => b.close() ); kept.delete( first ); }
		return kept.get( i )!;

	};
	pen.clear( canvas.width, canvas.height );
	show.step( 0, 0, ui );
	await ui.rehearse( pen );
	const world = new OffscreenCanvas( 1920, 1080 ), brush = world.getContext( '2d' )!;

	// `t` is the world's own time, which stands still while a page lies open; `lived` is the player's
	let t = 0, lived = 0, spent = 0;
	const pass = ( dt: number ) => { const there = dt * ( 1 - ui.still ); show.step( t, there, ui ); t += there; lived += dt; };
	const draw = ( dt: number, image: ImageBitmap ) => {

		pass( dt );
		if ( show.paint ) {

			show.paint( brush, image, world.width, world.height );
			sheet.lay( world );

		} else sheet.lay( image );
		// eslint-disable-next-line ponlai/scene-clock -- how long the interface takes, told to the tool that asked for it
		const from = performance.now();
		letters.turn();
		pen.clear( canvas.width, canvas.height, ui.size );
		ui.frame( dt, pen );
		sheet.draw( context.getCurrentTexture(), pen, letters, lived );
		// eslint-disable-next-line ponlai/scene-clock -- the same
		spent = performance.now() - from;

	};

	// the player's own script: its acts at their seconds, the pointer smoothly between its places
	const scripted = ( from: number, to: number ) => {

		for ( const [ at, act ] of show.script ) if ( at > from && at <= to ) act( ui );
		const { path } = show;
		if ( ! path ) return;
		const i = Math.max( 0, path.findIndex( ( p ) => p[ 0 ] > to ) - 1 ), a = path[ i ], b = path[ i + 1 ] ?? a, q = Math.min( 1, Math.max( 0, ( to - a[ 0 ] ) / Math.max( 0.01, b[ 0 ] - a[ 0 ] ) ) ), s = q * q * q * ( q * ( q * 6 - 15 ) + 10 );
		const [ ax, ay ] = a[ 1 ](), [ bx, by ] = b[ 1 ](), x = ax + ( bx - ax ) * s, y = ay + ( by - ay ) * s;
		ui.move( x, y );
		show.move?.( x, y );

	};
	let filmed = 0;
	window.__UI__ = { ready: true, errors, cost: () => spent, at: ( id ) => { const q = ui.stands( id ); return q && [ q[ 0 ] * innerHeight / 900, q[ 1 ] * innerHeight / 900 ]; }, async film( n ) {

		// from the start to the frame asked for, a frame at a time: what is seen comes of all before it
		filming = true;
		for ( ; filmed <= n; filmed ++ ) {

			scripted( ( filmed - 1 ) / 24, filmed / 24 );
			if ( filmed < n ) { pass( 1 / 24 ); letters.turn(); pen.clear( canvas.width, canvas.height, ui.size ); ui.frame( 1 / 24, pen ); } else draw( 1 / 24, await picture( Math.floor( t * 24 + 0.01 ) ) );

		}
		await document.fonts.ready;

	} };

	let filming = location.hash === '#film', last = 0, busy = false;
	const point = ( e: MouseEvent ) => { const k = innerHeight / 900; return [ e.clientX / k, e.clientY / k ] as const; };
	addEventListener( 'pointermove', ( e ) => { const [ x, y ] = point( e ); if ( show.path ) ui.move( x, y ); show.move?.( x, y ); } );
	addEventListener( 'pointerdown', ( e ) => { if ( ! ui.press() ) show.act?.( ...point( e ) ); } );
	addEventListener( 'pointerup', () => ui.release() );
	addEventListener( 'wheel', ( e ) => { if ( ui.wheel( e.deltaY * ( e.deltaMode ? 16 : 1 ) * 900 / innerHeight ) ) e.preventDefault(); }, { passive: false } );
	// what a key means to the interface comes first; the rest is the player's in the world
	const key = ( name: string, down: boolean ) => { if ( ! ui.key( name, down ) && down ) show.press( name, ui ); }, padded = pad( key );
	addEventListener( 'keydown', ( e ) => {

		if ( ! e.repeat || e.key.startsWith( 'Arrow' ) ) key( e.key, true );
		if ( e.key === 'Tab' || e.key === ' ' || e.key.startsWith( 'Arrow' ) ) e.preventDefault();

	} );
	addEventListener( 'keyup', ( e ) => key( e.key, false ) );
	document.body.style.cursor = 'none';
	const run = async ( now: number ) => {

		if ( filming ) return;
		if ( ! busy ) {

			busy = true;
			const dt = Math.min( 0.05, last ? ( now - last ) / 1000 : 1 / 60 );
			last = now;
			const n = Math.floor( t * 24 );
			void picture( n + 6 );
			const image = await picture( n );
			padded( dt );
			if ( ! show.path ) scripted( lived, lived + dt );
			draw( dt, image );
			busy = false;

		}
		requestAnimationFrame( ( q ) => void run( q ) );

	};
	requestAnimationFrame( ( q ) => void run( q ) );

}
