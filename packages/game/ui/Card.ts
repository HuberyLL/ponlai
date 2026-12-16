import * as THREE from 'three/webgpu';
import { along, profile, type BrushShape, type Point } from './Brush.ts';
import type { CardContent, Gauge } from './CardContent.ts';
import { attr, css, el, flag, svgEl, text } from './dom.ts';
import type { Explain } from './Explain.ts';
import { iconSvg, setIcon } from './Icons.ts';
import { t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';
import type { Space } from './Space.ts';
import { DRAWN, Stand, type Local, type Seen } from './Stand.ts';
import { Veil } from './Veil.ts';

// The information card: what is selected, read off a sheet that stands on the island beside it.
//
// The information card (docs/design/ui.md, The information card). Its pieces stand in one frame of
// the world at the foot of what is selected (Stand.ts): the card follows it, grows and shrinks with
// the camera's distance (never past reading), and keeps its heading as the camera goes round, so
// the view moves past it as past anything that stands there; past a limit, and slowly when the
// camera rests, it turns back to be read. It has no frame and no ground: a name, strokes, icons, over
// a soft dimming of the scene (Veil.ts).
//
// Three ways to stand are tried here, all of the same pieces (`CardStyle`):
// - `screen`, a single sheet hung from an upright stroke beside what it speaks of and turned away from
//   it, its rows at different depths;
// - `fold`, a folding screen: the name, the needs and what is carried each on a leaf of its own;
// - `ring`, a band curved round the front of the feet.
//
// Pointing at a piece explains it (Explain.ts); while the pointer is on the card, the card stays
// where it is, and catches up when the pointer leaves. The name opens the record's page.
//
// Rules: elements are placed each by its own matrix and never faded through a parent (the veil would
// lose the scene: Veil.ts). It writes the DOM only where something changed.

export type CardStyle = 'screen' | 'fold' | 'ring';
export const CARD_STYLES: readonly CardStyle[] = [ 'screen', 'fold', 'ring' ];

const OPEN = 360, CLOSE = 170;
const deg = Math.PI / 180;
// the turn it rests at, and the turns it keeps its heading between (radians)
const REST: Readonly<Record<CardStyle, number>> = { screen: 32 * deg, fold: 0, ring: 0 };
const SWAY: Readonly<Record<CardStyle, number>> = { screen: 16 * deg, fold: 14 * deg, ring: 14 * deg };
const FOLD = 25 * deg, RADIUS = 300;
/** from the sheet to the stroke it hangs on */
const POLE = 15;
const TRACK: BrushShape = { entry: 0.03, exit: 0.4, start: 0.4, end: 0.1, swell: 0 };

/** Where the card stands: the foot of what it speaks of, the room to leave beside it (m), and the
 * least of it on screen (interface px: the icons over a head). */
export interface Foot { at: THREE.Vector3; beside: number; clear?: number }

interface Part { e: HTMLElement; u: number; v: number; lift: number; w: number; h: number; turnAt: number | null; order: number }
interface Bar { track: SVGPathElement; fill: SVGPathElement; u0: number; u1: number; v: number; lift: number; width: number; order: number; value: number; gauge: Gauge }
interface Leaf { u: number; w: number; turn: number; x: number; z: number }

const _p = new THREE.Vector3();
const smooth = ( t: number ) => { const c = Math.min( Math.max( t, 0 ), 1 ); return c * c * ( 3 - 2 * c ); };
const easeOut = ( t: number ) => 1 - ( 1 - t ) ** 3;
const wrap = ( a: number ) => ( ( a + Math.PI ) % ( 2 * Math.PI ) + 2 * Math.PI ) % ( 2 * Math.PI ) - Math.PI;

export class CardView {

	/** the selection it shows, by key; null when closed */
	key: string | null = null;
	private closing = false;
	private readonly shared: UiShared;
	private readonly space: Space;
	private readonly explain: Explain;
	private readonly openPage: ( id: string ) => void;
	private readonly root: HTMLElement;
	private readonly veil: Veil;
	// what the pointer is on between the pieces
	private readonly hit: HTMLElement;
	private readonly svg: SVGSVGElement;
	private readonly folds: SVGPathElement;
	private readonly stand = new Stand();
	private parts = new Map<string, Part>();
	private bars = new Map<string, Bar>();
	private leaves: Leaf[] = [];
	private content: CardContent | null = null;
	private shape = '';
	private style: CardStyle = 'screen';
	private width = 0;
	private high = 0;
	private open = 0;
	private side: 1 | - 1 = 1;
	private flipping = false;
	private heading = 0;
	private readonly foot = new THREE.Vector3();
	private readonly lag = new THREE.Vector3();
	private beside: { beside: number; clear?: number } = { beside: 0.5 };
	private nudge = { x: 0, y: 0 };
	private bounds = { x0: 0, y0: 0, x1: 0, y1: 0 };
	private pointed = false;
	private fresh = true;

	constructor( parent: Element, canvas: HTMLCanvasElement, shared: UiShared, space: Space, explain: Explain, openPage: ( id: string ) => void ) {

		this.shared = shared;
		this.space = space;
		this.explain = explain;
		this.openPage = openPage;
		const root = this.root = el( 'section', 'pl-card', parent );
		this.veil = new Veil( root );
		this.hit = el( 'div', 'hit', root );
		this.svg = svgEl( 'svg', { class: 'ink pl-sh', width: 1, height: 1, 'aria-hidden': 'true' }, root );
		this.folds = svgEl( 'path', { fill: 'currentColor', opacity: 0 }, this.svg );
		root.addEventListener( 'pointerenter', () => this.pointed = true );
		root.addEventListener( 'pointerleave', () => this.pointed = false );
		// (the wheel over the card is still the camera's)
		root.addEventListener( 'wheel', ( e ) => {

			e.preventDefault();
			canvas.dispatchEvent( new WheelEvent( 'wheel', e ) );

		}, { passive: false } );

	}

	get free(): boolean {

		return this.key === null;

	}

	show( content: CardContent ): void {

		this.key = content.key;
		this.closing = this.flipping = false;
		this.fresh = true;
		this.open = 0;
		this.nudge = { x: 0, y: 0 };
		this.lag.set( 0, 0, 0 );

	}

	hide(): void {

		if ( this.key === null || this.closing ) return;
		this.closing = true;
		if ( this.explain.holds( this.root ) ) this.explain.close();
		this.root.style.pointerEvents = 'none';
		flag( this.root, 'closing', true );

	}

	/** Per frame: what it says (null: as before, while it closes) and where it stands. */
	update( content: CardContent | null, foot: Foot | null, style: CardStyle, dt: number, w: number, h: number ): void {

		if ( this.key === null ) return;
		if ( content ) this.content = content;
		const said = this.content!;
		// its pieces, built when what it holds (not how much) or the way it stands changed
		const shape = `${ style }|${ said.key }|${ said.line ? 1 : 0 }|${ said.gauges.map( ( g ) => g.id ) }|${ said.tokens.map( ( x ) => x.id ) }`;
		if ( shape !== this.shape ) {

			this.shape = shape;
			this.style = style;
			this.build( said );

		}
		this.say( said, dt );
		// opening and closing; a change of side closes and opens
		const shut = this.closing || this.flipping;
		this.open = Math.min( Math.max( this.open + ( shut ? - dt / CLOSE : dt / OPEN ), 0 ), 1 );
		if ( this.open === 0 && shut ) {

			if ( this.closing ) {

				this.clear();
				return;

			}
			this.flipping = false;
			this.side = this.side === 1 ? - 1 : 1;
			this.nudge = { x: 0, y: 0 };

		}
		const space = this.space, held = ! this.closing && ( this.pointed || this.explain.holds( this.root ) );
		// the foot: what it speaks of, or where it was while the pointer reads it
		if ( foot ) {

			if ( held && ! this.fresh ) this.lag.subVectors( this.foot, foot.at );
			else this.lag.multiplyScalar( Math.exp( - dt / 130 ) );
			this.foot.copy( foot.at ).add( this.lag );

		}
		const ring = this.style === 'ring';
		if ( ! space.project( this.foot, _p ) ) {

			this.fade( 0 );
			return;

		}
		const bx = _p.x, by = _p.y, metre = space.pixelsPerMetre( _p.z );
		if ( foot ) this.beside = foot;
		const beside = Math.max( this.beside.beside * metre, this.beside.clear ?? 0 );
		const scale = Math.min( Math.max( ( metre / 31 ) ** 0.55, 0.88 ), 1.3 );
		const azimuth = Math.atan2( space.back.x, space.back.z );
		const span = ( this.width + 24 + POLE ) * scale + beside;
		if ( this.fresh ) {

			this.heading = azimuth;
			this.side = ring || bx + span < w - 30 ? 1 : - 1;

		} else if ( ! held ) {

			const sway = SWAY[ this.style ];
			this.heading = azimuth - Math.min( Math.max( wrap( azimuth - this.heading ), - sway ), sway ) * Math.exp( - dt / 2600 );
			// room on the other side only: it changes sides
			if ( ! ring && ! this.flipping && ! this.closing && ( this.side === 1 ? bx + span > w + 30 && bx - span > 30 : bx - span < - 30 && bx + span < w - 30 ) ) this.flipping = true;

		}
		const turned = easeOut( this.open );
		const yaw = REST[ this.style ] * this.side - wrap( azimuth - this.heading ) + ( this.style === 'screen' ? ( 1 - turned ) * 46 * deg * this.side : 0 );
		const pitch = Math.asin( Math.min( Math.max( space.back.y, 0 ), 1 ) ) * 0.36;
		const x = bx + ( ring ? 0 : this.side * ( beside + ( this.style === 'screen' ? 14 + POLE : 18 ) * scale ) ), y = by + ( ring ? 0 : 8 * scale );
		// kept on the screen: its last bounds, moved as far as they hang over
		const b = this.bounds, over = { x: 0, y: 0 };
		if ( ! this.fresh && ! held ) {

			const x0 = b.x0 - this.nudge.x, x1 = b.x1 - this.nudge.x, y0 = b.y0 - this.nudge.y, y1 = b.y1 - this.nudge.y;
			over.x = x0 < 28 ? 28 - x0 : x1 > w - 28 ? w - 28 - x1 : 0;
			over.y = y0 < 92 ? 92 - y0 : y1 > h - 96 ? h - 96 - y1 : 0;
			const q = 1 - Math.exp( - dt / 110 );
			this.nudge.x += ( over.x - this.nudge.x ) * q;
			this.nudge.y += ( over.y - this.nudge.y ) * q;

		}
		this.stand.set( x + this.nudge.x, y + this.nudge.y, scale, yaw, pitch );
		this.fold( turned );
		this.place( w, h );
		this.fresh = false;

	}

	private clear(): void {

		this.key = null;
		this.closing = false;
		this.pointed = false;
		this.content = null;
		this.shape = '';
		this.fade( 0 );
		css( this.hit, 'width', '0px' );
		for ( const p of this.parts.values() ) p.e.remove();
		for ( const g of this.bars.values() ) {

			g.track.remove();
			g.fill.remove();

		}
		this.parts.clear();
		this.bars.clear();
		attr( this.folds, 'd', '' );
		this.root.style.pointerEvents = '';
		flag( this.root, 'closing', false );

	}

	private fade( to: number ): void {

		for ( const p of this.parts.values() ) css( p.e, 'opacity', String( to ) );
		css( this.svg, 'opacity', String( to ) );
		this.veil.set( 0, 0, 0, 0, to );

	}

	// ---------------------------------------------------------------- what it holds

	private build( c: CardContent ): void {

		for ( const p of this.parts.values() ) p.e.remove();
		for ( const g of this.bars.values() ) {

			g.track.remove();
			g.fill.remove();

		}
		this.parts.clear();
		const before = this.bars;
		this.bars = new Map();
		const small = c.page === null;
		const add = ( id: string, e: HTMLElement, w = 0, h = 0 ) => {

			this.parts.set( id, { e, u: 0, v: 0, lift: 0, w, h, turnAt: null, order: 0 } );
			if ( w ) css( e, 'width', `${ w * DRAWN }px` );
			if ( h ) css( e, 'height', `${ h * DRAWN }px` );
			return e;

		};
		const name = el( c.page ? 'button' : 'div', `name pl-title${ small ? ' small' : '' }`, this.root );
		add( 'name', name );
		if ( c.page ) {

			const { page } = c;
			( name as HTMLButtonElement ).type = 'button';
			name.addEventListener( 'click', ( e: Event ) => {

				this.openPage( page );
				if ( ( e as MouseEvent ).detail > 0 ) name.blur();

			} );

		}
		if ( c.line ) add( 'line', el( 'div', 'line', this.root ) );
		const bar = ( g: Gauge, width: number ) => {

			const track = svgEl( 'path', { fill: 'currentColor', opacity: 0.26 }, this.svg ), fill = svgEl( 'path', {}, this.svg );
			this.bars.set( g.id, { track, fill, u0: 0, u1: 0, v: 0, lift: 0, width, order: 0, value: before.get( g.id )?.value ?? g.value, gauge: g } );

		};
		const explained = ( e: HTMLElement, list: 'gauges' | 'tokens' | 'main', id: string ) => {

			const find = () => list === 'main' ? this.content?.main : ( this.content?.[ list ] as { id: string; explain(): ReturnType<Gauge[ 'explain' ]> }[] | undefined )?.find( ( x ) => x.id === id );
			this.explain.on( e, () => find()?.explain() ?? null, this.hit );
			e.tabIndex = 0;
			e.setAttribute( 'role', 'img' );

		};
		if ( c.main ) {

			bar( c.main, small ? 3.6 : 5.4 );
			explained( add( 'main', el( 'div', 'zone', this.root ), 60, 14 ), 'main', c.main.id );

		}
		for ( const g of c.gauges ) {

			bar( g, 2.9 );
			const row = add( `g.${ g.id }`, el( 'div', 'gauge', this.root ), 150, 20 );
			row.appendChild( iconSvg( g.icon, 18 * DRAWN, 'pl-sh' ) );
			explained( row, 'gauges', g.id );

		}
		for ( const k of c.tokens ) {

			const e = add( `t.${ k.id }`, el( 'div', 'token', this.root ), k.count ? 44 : 26, 26 );
			e.appendChild( iconSvg( k.icon, 24 * DRAWN, 'pl-sh' ) );
			el( 'span', 'count pl-num', e );
			explained( e, 'tokens', k.id );

		}

	}

	// the words, colours and levels it shows now
	private say( c: CardContent, dt: number ): void {

		const name = this.parts.get( 'name' )!, line = this.parts.get( 'line' );
		let moved = name.w === 0;
		const write = ( p: Part, words: string ) => {

			if ( p.e.textContent === words && p.w > 0 ) return;
			text( p.e, words );
			p.w = p.e.offsetWidth / DRAWN;
			p.h = p.e.offsetHeight / DRAWN;
			moved = true;

		};
		write( name, c.name );
		if ( c.page ) attr( name.e, 'aria-label', t( 'card.open', { name: c.name } ) );
		if ( line ) write( line, c.line );
		for ( const g of c.main ? [ c.main, ...c.gauges ] : c.gauges ) {

			const bar = this.bars.get( g.id )!;
			bar.gauge = g;
			bar.value += ( g.value - bar.value ) * ( 1 - Math.exp( - dt / 200 ) );
			attr( bar.fill, 'fill', g.colour || this.shared.palette.gao );
			const row = this.parts.get( `g.${ g.id }` ) ?? this.parts.get( 'main' )!;
			flag( row.e, 'alarm', g.alarm );
			attr( row.e, 'aria-label', g.label );

		}
		for ( const k of c.tokens ) {

			const { e } = this.parts.get( `t.${ k.id }` )!;
			setIcon( e.firstElementChild as SVGSVGElement, k.icon );
			text( e.lastElementChild!, k.count );
			flag( e, 'alarm', k.alarm );
			attr( e, 'aria-label', k.count ? `${ k.label } ${ k.count }` : k.label );

		}
		if ( moved ) this.arrange( c );

	}

	// ---------------------------------------------------------------- how it stands

	// Where each piece lies on the card's surface: u along it, v down (0 the ground), `lift` off it.
	private arrange( c: CardContent ): void {

		const small = c.page === null, style = this.style;
		const name = this.parts.get( 'name' )!, line = this.parts.get( 'line' ), main = this.parts.get( 'main' );
		const put = ( p: Part | undefined, u: number, v: number, lift: number, order: number, turnAt: number | null = null ) => {

			if ( p ) Object.assign( p, { u, v, lift, order, turnAt } );

		};
		const lay = ( id: string, u0: number, u1: number, v: number, lift: number, order: number ) => {

			const b = this.bars.get( id );
			if ( b ) Object.assign( b, { u0, u1, v, lift, order } );

		};
		const under = name.h + 5;
		// the name, the main stroke under it and the line under that, from `v` down
		const head = ( u: number, v: number, length: number, lift: number, centred = false ) => {

			put( name, centred ? u - name.w / 2 : u, v, lift, 0 );
			const u0 = centred ? u - length / 2 : u;
			if ( c.main ) {

				lay( c.main.id, u0, u0 + length, v + under, lift, 0.1 );
				if ( main!.w !== length ) css( main!.e, 'width', `${ length * DRAWN }px` );
				main!.w = length;
				put( main, u0, v + under - 7, lift, 0.1 );

			}
			if ( line ) put( line, centred ? u - line.w / 2 : u, v + under + 8, lift, 0.15 );
			return v + under + ( line ? 8 + line.h : 4 );

		};
		const gauges = ( u: number, v: number, length: number, gap: number, lift: number, order: number ) => c.gauges.forEach( ( g, i ) => {

			const p = this.parts.get( `g.${ g.id }` )!;
			if ( p.w !== 28 + length ) css( p.e, 'width', `${ ( 28 + length ) * DRAWN }px` );
			p.w = 28 + length;
			put( p, u, v + i * gap, lift, order + i * 0.08, u + 9 );
			lay( g.id, u + 28, u + 28 + length, v + i * gap + 10, lift, order + i * 0.08 );

		} );
		const tokens = ( u: number, v: number, across: number, lift: number, order: number ) => {

			let x = u, y = v;
			c.tokens.forEach( ( k, i ) => {

				const p = this.parts.get( `t.${ k.id }` )!;
				if ( x > u && x + p.w > u + across ) {

					x = u;
					y += 32;

				}
				put( p, x, y, lift, order + i * 0.05 );
				x += p.w + 6;

			} );
			return c.tokens.length > 0 ? y + 28 : v;

		};
		const G = c.gauges.length;
		this.leaves = [];
		let bottom = 0;
		if ( style === 'screen' ) {

			this.width = small ? Math.max( 108, name.w ) : Math.max( 172, name.w );
			bottom = head( 0, 0, small ? 96 : 168, 14 );
			if ( G ) {

				gauges( 0, bottom + 12, 140, 22, 7, 0.25 );
				bottom += 12 + G * 22;

			}
			if ( c.tokens.length ) bottom = tokens( 0, bottom + 9, this.width + 20, 0, 0.5 );

		} else if ( style === 'fold' ) {

			const first = Math.max( small ? 84 : 104, name.w, line?.w ?? 0 ) + 16;
			const tall = G ? Math.max( 84, G * 24 + 8 ) : 64;
			head( 4, ( tall - under - ( line ? 8 + line.h : 4 ) ) / 2, first - 16, 0 );
			const widths = [ first ];
			let u = first;
			if ( G ) {

				gauges( u + 14, ( tall - G * 24 ) / 2 + 2, 92, 24, 0, 0.25 );
				widths.push( 146 );
				u += 146;

			}
			if ( c.tokens.length ) {

				const across = small ? 60 : 96, rows = Math.ceil( c.tokens.length / ( small ? 1 : 2 ) );
				tokens( u + 14, Math.max( ( tall - rows * 32 ) / 2 + 2, 0 ), across, 0, 0.45 );
				widths.push( across + 20 );
				u += across + 20;

			}
			this.width = u * 0.86;
			bottom = tall;
			let at = 0;
			this.leaves = widths.map( ( w, i ) => {

				const leaf = { u: at, w, turn: i % 2 ? - 1 : 1, x: 0, z: 0 };
				at += w;
				return leaf;

			} );

		} else {

			this.width = 2 * RADIUS * 0.8;
			bottom = head( 0, 0, small ? 92 : Math.max( 112, name.w + 16 ), 0, true );
			if ( G ) gauges( - 204, 2, 84, 22, 0, 0.25 );
			if ( c.tokens.length ) tokens( small ? 62 : 88, small ? 4 : 10, small ? 50 : 104, 0, 0.4 );

		}
		// from the ground up (the band lies in front of the feet instead)
		this.high = bottom;
		const shift = style === 'ring' ? 2 : - bottom;
		for ( const p of this.parts.values() ) p.v += shift;
		for ( const b of this.bars.values() ) b.v += shift;

	}

	// the folding screen's leaves as far as it has unfolded, its near edge by what it speaks of
	private fold( turned: number ): void {

		const angle = FOLD + ( 1 - turned ) * 42 * deg;
		let x = 0, z = 0;
		for ( const leaf of this.leaves ) {

			leaf.x = x;
			leaf.z = z;
			x += Math.cos( angle ) * leaf.w;
			z -= Math.sin( angle * leaf.turn ) * leaf.w;

		}
		this.foldAngle = angle;
		this.foldWidth = x;

	}

	private foldAngle = 0;
	private foldWidth = 0;

	// A place on the surface as a place of the frame, and the surface's turn there.
	private at( u: number, v: number, lift: number, out: Local ): number {

		if ( this.style === 'ring' ) {

			const a = u / RADIUS * ( 0.5 + 0.5 * easeOut( this.open ) ), r = RADIUS + lift;
			out.x = Math.sin( a ) * r;
			out.y = v;
			// (its front a little before the feet)
			out.z = Math.cos( a ) * r - RADIUS + 60;
			return a;

		}
		if ( this.style === 'fold' && this.leaves.length > 0 ) {

			const leaf = this.leaves[ Math.max( this.leaves.filter( ( l ) => u >= l.u ).length - 1, 0 ) ], turn = this.foldAngle * leaf.turn, d = u - leaf.u;
			out.x = leaf.x + Math.cos( turn ) * d - ( this.side < 0 ? this.foldWidth : 0 );
			out.y = v;
			out.z = leaf.z - Math.sin( turn ) * d + lift;
			return turn;

		}
		out.x = u - ( this.side < 0 ? this.width : 0 );
		out.y = v;
		out.z = lift;
		return 0;

	}

	// every piece laid where it stands this frame, the strokes drawn through their points, and the veil
	private place( w: number, h: number ): void {

		const local: Local = { x: 0, y: 0, z: 0 }, seen: Seen = { x: 0, y: 0, scale: 1 }, b = { x0: Infinity, y0: Infinity, x1: - Infinity, y1: - Infinity };
		const grow = ( l: Local ) => {

			this.stand.point( l, seen );
			b.x0 = Math.min( b.x0, seen.x );
			b.x1 = Math.max( b.x1, seen.x );
			b.y0 = Math.min( b.y0, seen.y );
			b.y1 = Math.max( b.y1, seen.y );

		};
		const shown = ( order: number ) => this.closing || this.flipping ? smooth( this.open ) : smooth( ( this.open - order * 0.55 ) / 0.45 );
		for ( const p of this.parts.values() ) {

			const c = p.turnAt ?? p.u + p.w / 2, turn = this.at( c, p.v, p.lift, local ), back = c - p.u;
			local.x -= Math.cos( turn ) * back;
			local.z += Math.sin( turn ) * back;
			this.stand.lay( p.e, local, turn );
			css( p.e, 'opacity', shown( p.order ).toFixed( 3 ) );
			grow( local );
			grow( { x: local.x + Math.cos( turn ) * p.w, y: local.y + p.h, z: local.z - Math.sin( turn ) * p.w } );

		}
		css( this.svg, 'opacity', '1' );
		attr( this.svg, 'width', String( Math.ceil( w ) ) );
		attr( this.svg, 'height', String( Math.ceil( h ) ) );
		const curve = ( u0: number, u1: number, v: number, lift: number, width: number, shape: BrushShape ) => {

			// (closer together toward the ends, where the width changes)
			const n = 26, points: Point[] = [], widths: number[] = [];
			for ( let i = 0; i <= n; i ++ ) {

				const q = 0.5 - 0.5 * Math.cos( i / n * Math.PI );
				this.at( u0 + ( u1 - u0 ) * q, v - 0.5 * Math.sin( q * Math.PI ), lift, local );
				this.stand.point( local, seen );
				points.push( { x: seen.x, y: seen.y } );
				widths.push( width * seen.scale * this.scaleOf() * profile( q, shape ) );

			}
			return along( points, widths );

		};
		for ( const g of this.bars.values() ) {

			const o = shown( g.order );
			attr( g.track, 'd', curve( g.u0, g.u1, g.v, g.lift, g.width * 0.62, TRACK ) );
			attr( g.track, 'opacity', ( 0.3 * o ).toFixed( 3 ) );
			const level = g.value * smooth( ( this.open - g.order * 0.55 ) / 0.5 );
			attr( g.fill, 'd', level > 0.004 ? curve( g.u0, g.u0 + ( g.u1 - g.u0 ) * level, g.v, g.lift, g.width, { entry: Math.min( 0.4, 0.03 / level ), exit: Math.min( 0.7, 0.3 / level ), start: 0.4, end: 0.14, swell: 0.04 } ) : '' );
			attr( g.fill, 'opacity', o.toFixed( 3 ) );

		}
		// the stroke the sheet hangs on, drawn up from the ground first; a fine one down each fold
		let folds = '';
		const poles = this.style === 'screen' ? [ { u: this.side > 0 ? - POLE : this.width + POLE, width: 3, over: 16 } ] : this.leaves.slice( 1 ).map( ( l ) => ( { u: l.u, width: 1.7, over: 0 } ) );
		const grown = this.closing || this.flipping ? 1 : smooth( this.open / 0.5 );
		for ( const pole of poles ) {

			const points: Point[] = [], widths: number[] = [], tall = this.high + 4 + pole.over;
			for ( let i = 0; i <= 16; i ++ ) {

				this.at( pole.u, 4 - tall * grown * ( 1 - i / 16 ), 0, local );
				this.stand.point( local, seen );
				points.push( { x: seen.x, y: seen.y } );
				widths.push( pole.width * seen.scale * this.scaleOf() * profile( i / 16, { entry: 0.12, exit: 0.55, start: 0.2, end: 0.15 } ) );

			}
			folds += along( points, widths );

		}
		attr( this.folds, 'd', folds );
		attr( this.folds, 'opacity', ( this.style === 'screen' ? 0.9 * smooth( this.open * 3 ) : 0.6 * shown( 0.2 ) ).toFixed( 3 ) );
		this.bounds = b;
		css( this.hit, 'transform', `translate(${ Math.round( b.x0 - 8 ) }px,${ Math.round( b.y0 - 8 ) }px)` );
		css( this.hit, 'width', `${ Math.round( b.x1 - b.x0 + 16 ) }px` );
		css( this.hit, 'height', `${ Math.round( b.y1 - b.y0 + 16 ) }px` );
		this.veil.set( b.x0 + 10, b.y0 + 14, b.x1 - 10, b.y1 - 8, smooth( this.open * 1.2 ) );

	}

	private scaleOf(): number {

		return Math.min( Math.max( ( this.space.pixelsPerMetre( this.space.depth( this.foot ) ) / 31 ) ** 0.55, 0.88 ), 1.3 );

	}

}

/** The cards: the selection's, and the last one while it closes. */
export class Cards {

	style: CardStyle = 'screen';
	private readonly views: CardView[];
	private last = 0;

	constructor( ...args: ConstructorParameters<typeof CardView> ) {

		this.views = [ 0, 1, 2 ].map( () => new CardView( ...args ) );

	}

	update( now: number, w: number, h: number, content: CardContent | null, foot: ( key: string ) => Foot | null ): void {

		const dt = Math.min( now - this.last, 100 );
		this.last = now;
		for ( const v of this.views ) if ( v.key !== null && v.key !== content?.key ) v.hide();
		if ( content && ! this.views.some( ( v ) => v.key === content.key ) ) this.views.find( ( v ) => v.free )?.show( content );
		for ( const v of this.views ) if ( v.key !== null ) v.update( v.key === content?.key ? content : null, foot( v.key ), this.style, dt, w, h );

	}

	/** Whether a card shows this selection, closing too. */
	shows( key: string ): boolean {

		return this.views.some( ( v ) => v.key === key );

	}

}
