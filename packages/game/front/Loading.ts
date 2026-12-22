import 'lxgw-wenkai-gb-web/lxgwwenkaigb-regular/result.css';
import '@fontsource/ma-shan-zheng/400.css';
import '../ui/ui.css';
import './front.css';
import type { LoadPart, LoadStage } from '../../render/setup.ts';
import { MAP_CELLS, MAP_KINDS, type MapFrame, type MapTile, type WorldName } from '../../island/land.ts';
import { el, svgEl, text, words } from '../ui/dom.ts';
import { levelStroke } from '../ui/Brush.ts';
import { locale, onLanguage, t } from '../ui/i18n/i18n.ts';
import { PALETTE, channels } from '../ui/Palette.ts';

// The loading screen: plain dark before the title, or the world's map filling in chunk by chunk over one real progress bar.
//
// It is index.html's `#loading`, which the render pipeline's host lifts once the scene shows
// (render/browser.ts `browserHost`: the first `span` takes a status line, the class `done` fades it
// out). Before the title alone it is the page's plain dark, since nothing there is a world's load.
//
// The progress is real: the bar moves only when a piece of the load's work completes, and never
// between. Each piece counts by its share of the load's time (WEIGHTS): a new world's shares, until
// the land answers that it comes from the cache, and from then a cached world's. The world's
// generation runs beside the renderer's set-up, so the bar is the weighted sum of what is done,
// whatever order it finishes in.
//
// It shows before the game's code loads (app/Boot.ts, through game/front.ts), with the fonts and
// the interface's styles. The map is drawn once per chunk, with no script per frame: the load's own
// work has the main thread.

// The share of the load each piece of work takes, the bar's weights: the chunks' span from the
// world's start, each stage's own time once what it waits for is in (the previous stage, and the
// chunks for `ground`), and the wait from the loop's start to the lift (`shown`: the first frames,
// which build the materials' shaders, and the render scale settling). Measured on a production
// build at 1920 x 1080 and DPR 2, on medium worlds:
// - `fresh`: new seeds generated without the cache (high; the browser's caches empty and warm alike,
//   which differed by under a point). The world's generation is about three quarters.
// - `cached`: a world read whole from the cache, entered from the title as 继续 does (ultra, the
//   browser's caches warm; three loads within 0.1 s of each other). The chunks are about a seventh,
//   the island's build (`world`, `plants`) a third, and the first frames a third.
type Piece = 'chunks' | LoadStage | 'shown';
const WEIGHTS: Record<'fresh' | 'cached', Record<Piece, number>> = {
	fresh: {
		chunks: 0.74, renderer: 0.005, sky: 0.05, ground: 0.01, world: 0.02, plants: 0.03,
		water: 0.005, haze: 0.015, 'warm-up': 0.02, loop: 0.005, shown: 0.10,
	},
	cached: {
		chunks: 0.14, renderer: 0.002, sky: 0.105, ground: 0.055, world: 0.23, plants: 0.115,
		water: 0.003, haze: 0.004, 'warm-up': 0.002, loop: 0.02, shown: 0.32,
	},
};
const TOTALS = { fresh: sum( WEIGHTS.fresh ), cached: sum( WEIGHTS.cached ) };
function sum( weights: Record<Piece, number> ): number { return Object.values( weights ).reduce( ( a, b ) => a + b, 0 ); }

// the stroke's frame (viewBox units), the map's box (the interface's px)
const W = 520, H = 18, MAP_BOX = 430;
// the map: the sea's depth (m) at which its colour has gone into the screen's, and the relief's
// strength (light from the top left)
const DEPTH = 6, RELIEF = 0.16;
const RGB = Object.fromEntries( Object.entries( PALETTE ).map( ( [ name, hex ] ) => [ name, channels( hex ) ] ) ) as Record<keyof typeof PALETTE, [ number, number, number ]>;

/** `at`: the page's clock (ms); `share`: the bar's after the event. */
export type LoadEvent = { at: number; share: number } & Heard;
type Heard =
	| { kind: 'world'; name: WorldName }
	| { kind: 'frame'; frame: MapFrame }
	| { kind: 'tile'; tile: MapTile }
	| { kind: 'chunks'; done: number; total: number; cached: boolean }
	| { kind: 'stage'; stage: LoadStage; part?: LoadPart }
	| { kind: 'shown' };

export interface LoadingScreen {
	readonly element: HTMLElement;
	world( name: WorldName ): void;
	frame( frame: MapFrame ): void;
	tile( tile: MapTile ): void;
	/** `cached` while all so far came from the cache */
	chunks( done: number, total: number, cached: boolean ): void;
	/** the load passed `stage`, or with `part` is that far through it */
	progress( stage: LoadStage, part?: LoadPart ): void;
	/** shows the world's face over the page at once, before a reload into the world named */
	cover( name: WorldName ): void;
	fail( message: string ): void;
	/** without the map's data; null where the events are not kept */
	timeline(): { kind: string; at: number; share: number; what?: string }[] | null;
	/** a copy of the screen over the page as it stood at `share` of the bar, for a capture of it
	 * mid-load; null where the events are not kept */
	replay( share: number ): HTMLElement | null;
}

/** `world`: whether the page loads one (else the plain dark); `record` keeps the load's events
 * (debug pages). */
export function showLoading( element: HTMLElement, { world, record = false }: { world: boolean; record?: boolean } ): LoadingScreen {

	for ( const [ name, colour ] of Object.entries( PALETTE ) ) element.style.setProperty( `--${ name }`, colour );
	element.replaceChildren();
	document.documentElement.lang = locale;
	// the interface's scale (GameUi's: its 1600 x 900 frame to the window)
	const rescale = () => element.style.setProperty( '--k', String( Math.min( Math.max( Math.min( innerWidth / 1600, innerHeight / 900 ), 0.75 ), 3 ) ) );
	rescale();
	addEventListener( 'resize', rescale );
	element.classList.add( 'pl-loading' );
	// (the host writes a status line into the first span: a failure such as no WebGPU)
	el( 'span', 'pl-load-status', element );
	const box = el( 'div', 'pl-load-box', element );
	// the title alone comes in whole, at once, as its first frame is drawn: a short fade, no delay
	if ( ! world ) element.style.transition = 'opacity 0.5s ease';

	const log: LoadEvent[] | null = record ? [] : null;
	let face: WorldFace | null = null;
	const ensureFace = () => face ??= new WorldFace( element, box );
	// the log takes the bar's share after the event
	const hear = ( event: Heard ) => {

		const f = ensureFace();
		f.apply( event );
		// eslint-disable-next-line ponlai/scene-clock -- when the load's events came: a readout for the tools
		log?.push( { ...event, at: performance.now(), share: f.share() } );

	};
	if ( world ) ensureFace();

	// the lift: the bar ends whole as the screen fades
	new MutationObserver( () => {

		if ( element.classList.contains( 'done' ) && face && ! face.shown ) hear( { kind: 'shown' } );

	} ).observe( element, { attributes: true, attributeFilter: [ 'class' ] } );

	return {
		element,
		world: ( name ) => hear( { kind: 'world', name } ),
		frame: ( frame ) => hear( { kind: 'frame', frame } ),
		tile: ( tile ) => hear( { kind: 'tile', tile } ),
		chunks: ( done, total, cached ) => hear( { kind: 'chunks', done, total, cached } ),
		progress: ( stage, part ) => hear( { kind: 'stage', stage, part } ),
		cover( name ) {

			// at once, without the fade: the page is about to go
			element.style.transition = 'none';
			element.classList.remove( 'done', 'failed' );
			void element.offsetWidth;
			element.style.transition = '';
			hear( { kind: 'world', name } );

		},
		fail( message ) {

			element.classList.add( 'failed' );
			face?.fail();
			// the host's own line, where it wrote one (no WebGPU), says it better than the error
			const status = element.querySelector( '.pl-load-status' );
			if ( status && ! status.textContent ) text( status, message );

		},
		timeline: () => log?.map( ( e ) => ( {
			kind: e.kind, at: Math.round( e.at ), share: + e.share.toFixed( 4 ),
			what: e.kind === 'stage' ? e.stage + ( e.part ? ` ${ e.part.done }/${ e.part.total }` : '' ) : e.kind === 'chunks' ? `${ e.done }/${ e.total }${ e.cached ? ' cached' : '' }` : e.kind === 'world' ? `${ e.name.seed } ${ e.name.size }` : undefined,
		} ) ) ?? null,
		replay( share ) {

			if ( ! log ) return null;
			const copy = el( 'div', 'pl-load-replay', document.body );
			const screen = showLoading( copy, { world: true } );
			const events: Record<LoadEvent[ 'kind' ], ( e: never ) => void> = {
				world: ( e: { name: WorldName } ) => screen.world( e.name ),
				frame: ( e: { frame: MapFrame } ) => screen.frame( e.frame ),
				tile: ( e: { tile: MapTile } ) => screen.tile( e.tile ),
				chunks: ( e: { done: number; total: number; cached: boolean } ) => screen.chunks( e.done, e.total, e.cached ),
				stage: ( e: { stage: LoadStage; part?: LoadPart } ) => screen.progress( e.stage, e.part ),
				shown: () => undefined,
			};
			for ( const e of log ) {

				if ( e.share > share ) break;
				events[ e.kind ]( e as never );

			}
			return copy;

		},
	};

}

class WorldFace {

	shown = false;
	private failed = false;
	private readonly element: HTMLElement;
	private readonly map: HTMLCanvasElement;
	private context: CanvasRenderingContext2D | null = null;
	private mapFrame: MapFrame | null = null;
	private readonly seed: HTMLElement;
	private readonly size: HTMLElement;
	private readonly reach: SVGRectElement;
	private readonly step: HTMLElement;
	private readonly percent: HTMLElement;
	private named = false;
	private sizeName: WorldName[ 'size' ] | null = null;
	private readonly passed = new Set<LoadStage>();
	private chunks = { done: 0, total: 0, cached: false };
	private compiles: LoadPart | null = null;
	private shownPercent = - 1;
	private shownStep = '';
	// it never moves back
	private reached = 0;

	constructor( element: HTMLElement, box: HTMLElement ) {

		this.element = element;
		element.classList.add( 'world' );
		element.setAttribute( 'role', 'progressbar' );
		element.setAttribute( 'aria-valuemin', '0' );
		element.setAttribute( 'aria-valuemax', '100' );
		const head = el( 'div', 'pl-load-head', box );
		// (a change of language can come before a new world's load covers the page)
		words( el( 'div', 'pl-load-name pl-title pl-xb', head, () => t( 'front.name' ) ), () => locale, 'lang' );
		this.map = el( 'canvas', 'pl-load-map', head );
		this.map.width = this.map.height = 0;
		const world = el( 'div', 'pl-load-world', box );
		el( 'span', 'pl-label', world, () => t( 'front.pause.seed' ) );
		this.seed = el( 'span', 'pl-load-seed pl-num', world );
		this.size = el( 'span', 'pl-load-size', world );
		const bar = svgEl( 'svg', { class: 'pl-load-bar', viewBox: `0 0 ${ W } ${ H }`, 'aria-hidden': 'true' }, box );
		const stroke = levelStroke( 6, W - 6, H / 2, 7, 1.6, { entry: 0.06, exit: 0.3 } ).d;
		svgEl( 'path', { d: stroke, fill: 'currentColor', class: 'paper' }, bar );
		// (one id per page: the replay's copy draws in the same document)
		const id = `pl-load-clip-${ document.querySelectorAll( '.pl-load-bar' ).length }`;
		const clip = svgEl( 'clipPath', { id }, bar );
		this.reach = svgEl( 'rect', { x: 0, y: 0, width: W, height: H }, clip );
		this.reach.style.transformBox = 'fill-box';
		this.reach.style.transformOrigin = '0 0';
		this.reach.style.transform = 'scaleX( 0 )';
		svgEl( 'path', { d: stroke, fill: 'currentColor', class: 'ink', 'clip-path': `url(#${ id })` }, bar );
		const line = el( 'div', 'pl-load-line', box );
		this.step = el( 'span', 'pl-load-step', line );
		this.percent = el( 'span', 'pl-load-percent pl-num', line );
		this.render();
		// the words written as the load went are written again
		onLanguage( () => {

			if ( this.sizeName ) text( this.size, t( `front.world.${ this.sizeName }` ) );
			this.shownPercent = - 1;
			this.shownStep = '';
			this.render();

		} );

	}

	apply( event: Heard ): void {

		switch ( event.kind ) {

			case 'world':
				this.named = true;
				text( this.seed, event.name.seed );
				this.sizeName = event.name.size;
				text( this.size, t( `front.world.${ this.sizeName }` ) );
				break;
			case 'frame':
				this.drawFrame( event.frame );
				break;
			case 'tile':
				this.drawTile( event.tile );
				break;
			case 'chunks':
				this.chunks = { done: event.done, total: event.total, cached: event.cached };
				break;
			case 'stage':
				if ( event.part && event.stage === 'warm-up' ) this.compiles = event.part;
				else this.passed.add( event.stage );
				break;
			case 'shown':
				this.shown = true;
				break;

		}
		this.render();

	}

	fail(): void {

		this.failed = true;
		this.render();

	}

	/** A cached world's shares once its land came from the cache, else a new world's. A partly
	 * cached world's chunks turn it back to a new world's, so it is held at what it reached. */
	share(): number {

		if ( this.shown ) return 1;
		const kind = this.chunks.total > 0 && this.chunks.cached ? 'cached' : 'fresh', weight = WEIGHTS[ kind ];
		let done = this.chunks.total > 0 ? weight.chunks * this.chunks.done / this.chunks.total : 0;
		for ( const stage of this.passed ) done += weight[ stage ];
		if ( this.compiles && ! this.passed.has( 'warm-up' ) && this.compiles.total > 0 ) done += weight[ 'warm-up' ] * this.compiles.done / this.compiles.total;
		return this.reached = Math.max( this.reached, done / TOTALS[ kind ] );

	}

	// the last stages first, the world's chunks before the rest, then the first stage not yet
	// passed
	private stepWords(): string {

		if ( this.failed ) return t( 'front.load.failed' );
		if ( this.shown || this.passed.has( 'loop' ) ) return t( 'front.load.enter' );
		if ( this.passed.has( 'haze' ) ) return this.compiles ? t( 'front.load.shadersCount', { done: this.compiles.done, total: this.compiles.total } ) : t( 'front.load.shaders' );
		const { done, total, cached } = this.chunks;
		// (until the land answers, whether the world is read or generated is not known)
		if ( this.named && ( total === 0 || done < total ) ) return total === 0 ? t( 'front.load.prepare' ) : t( cached ? 'front.load.terrainRead' : 'front.load.terrainCount', { done, total } );
		if ( ! this.passed.has( 'renderer' ) ) return this.named ? t( 'front.load.renderer' ) : t( 'front.load.prepare' );
		if ( ! this.passed.has( 'sky' ) ) return t( 'front.load.sky' );
		if ( ! this.passed.has( 'ground' ) ) return t( 'front.load.ground' );
		if ( ! this.passed.has( 'world' ) ) return t( 'front.load.island' );
		if ( ! this.passed.has( 'plants' ) ) return t( 'front.load.plants' );
		return t( 'front.load.sea' );

	}

	private render(): void {

		const share = this.share(), p = Math.floor( share * 100 );
		this.reach.style.transform = `scaleX( ${ share } )`;
		if ( p !== this.shownPercent ) {

			this.shownPercent = p;
			text( this.percent, this.failed ? '' : `${ p }%` );
			this.element.setAttribute( 'aria-valuenow', String( p ) );
			this.element.setAttribute( 'aria-valuetext', t( 'front.load.label', { percent: p } ) );

		}
		const words = this.stepWords();
		if ( words !== this.shownStep ) {

			this.shownStep = words;
			text( this.step, words );

		}

	}

	// with the land's outline faint on it
	private drawFrame( frame: MapFrame ): void {

		this.mapFrame = frame;
		const w = frame.ni * MAP_CELLS, h = frame.nj * MAP_CELLS, fit = MAP_BOX / Math.max( w, h );
		this.map.width = w;
		this.map.height = h;
		this.map.style.setProperty( '--w', `${ w * fit }px` );
		this.map.style.setProperty( '--h', `${ h * fit }px` );
		const context = this.context = this.map.getContext( '2d' );
		if ( ! context ) return;
		const image = context.createImageData( w, h ), [ r, g, b ] = RGB.cang;
		for ( let k = 0; k < frame.land.length; k ++ ) {

			if ( ! frame.land[ k ] ) continue;
			image.data.set( [ r, g, b, 40 ], k * 4 );

		}
		context.putImageData( image, 0, 0 );

	}

	// the sea goes from 天水碧 into the screen's own dark with depth, the land takes its kind's
	// colour, lit by its relief
	private drawTile( tile: MapTile ): void {

		const frame = this.mapFrame, context = this.context;
		if ( ! frame || ! context ) return;
		const n = MAP_CELLS, { kind, height } = tile, image = context.createImageData( n, n ), data = image.data;
		const at = ( i: number, j: number ) => height[ Math.min( Math.max( j, 0 ), n - 1 ) * n + Math.min( Math.max( i, 0 ), n - 1 ) ];
		for ( let j = 0; j < n; j ++ ) for ( let i = 0; i < n; i ++ ) {

			const c = j * n + i, h = height[ c ], o = c * 4;
			if ( kind[ c ] === MAP_KINDS.sea ) {

				const d = Math.min( - h / DEPTH, 1 ), s = Math.sqrt( d );
				for ( let q = 0; q < 3; q ++ ) data[ o + q ] = RGB.tianshuibi[ q ] + ( RGB.dai[ q ] - RGB.tianshuibi[ q ] ) * s;
				data[ o + 3 ] = 225 * ( 1 - d ) * ( 1 - d );
				continue;

			}
			const ground = kind[ c ] === MAP_KINDS.meadow ? RGB.zhuqing : kind[ c ] === MAP_KINDS.sand ? RGB.xiangya : RGB.cang;
			const lit = Math.min( Math.max( 1 + RELIEF * ( at( i - 1, j ) - at( i + 1, j ) + at( i, j - 1 ) - at( i, j + 1 ) ), 0.62 ), 1.3 );
			for ( let q = 0; q < 3; q ++ ) data[ o + q ] = ground[ q ] * lit;
			data[ o + 3 ] = 235;

		}
		context.putImageData( image, ( tile.ci - frame.i0 ) * n, ( tile.cj - frame.j0 ) * n );

	}

}
