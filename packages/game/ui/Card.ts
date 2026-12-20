import * as THREE from 'three/webgpu';
import { along, profile, type BrushShape, type Point } from './Brush.ts';
import type { CardAction, CardContent, Gauge, Token } from './CardContent.ts';
import { attr, css, el, flag, svgEl, text, under } from './dom.ts';
import type { Explain } from './Explain.ts';
import { iconSvg, setIcon } from './Icons.ts';
import { itemCell } from './ItemCell.ts';
import { t } from './i18n/i18n.ts';
import { PALETTE } from './Palette.ts';
import type { Space } from './Space.ts';
import { DRAWN, Stand, type Local, type Seen } from './Stand.ts';
import { Veil } from './Veil.ts';

// The information card: what is selected, read off a sheet that stands on the island beside it.
//
// The information card (docs/design/ui.md, The information card). Its pieces lie on one upright sheet
// of the world at the foot of what is selected (Stand.ts). It opens facing the viewer and is turned
// no further for show: its depth is the place's own. It follows what it speaks of, grows and shrinks
// with the camera's distance (never past reading) and keeps its heading as the camera goes round, so
// the view moves past it as past anything that stands there, and is seen at that angle when the
// camera rests; past a limit it turns along, to be read. It has no frame: words, strokes and icons over a soft
// dimming of the scene (Veil.ts).
//
// Everything on it shares two lines: the icons stand on one, what each says starts on the other.
// From the top: the name, with what is wrong now beside it (in danger's 鹅黄 where it puts someone
// in danger); what they are doing; what they
// mean to do (their intent: a small 苍 意图 on the icons' line and the words beside it, two lines at
// most, the rest shown while the pointer is on them); the gauges,
// health first and thicker, the body's temperature last, a short stroke on a scale of colours from
// cold to hot; what they carry, each kind an item's cell (ItemCell.ts: its picture and its count,
// 朱 when short), in rows that wrap; last, what the player can do with it: its actions, each a button of
// an icon and a word on the icons' line, set apart from the counts above by air and a short faint
// stroke beneath it at rest (the pointer and the keyboard's focus light it as they light any button:
// 精白, the stroke longer and brighter), or, where the rules refuse, the reason in 苍.
//
// Pointing at a piece explains it (Explain.ts); while the pointer is on the card, the card stays
// where it is, and catches up when the pointer leaves. The name opens the record's page.
//
// Rules: elements are placed each by its own matrix and never faded through a parent (the veil would
// lose the scene: Veil.ts). It writes the DOM only where something changed.

const OPEN = 300, CLOSE = 170;
const deg = Math.PI / 180;
/** how far the view goes round it before it turns along */
const SWAY = 28 * deg;
/** the share of the camera's height over the land it is seen from: all of it would press the words flat */
const SEEN_FROM_ABOVE = 0.6;
const TRACK: BrushShape = { entry: 0.03, exit: 0.4, start: 0.4, end: 0.1, swell: 0 };
// a bar that is a scale: as thick at both ends
const SCALE: BrushShape = { entry: 0.06, exit: 0.06, start: 0.25, end: 0.25, swell: 0 }, MARK: BrushShape = { entry: 0.1, exit: 0.1, start: 0.7, end: 0.7, swell: 0 };
let shades = 0;
// its measures (units of its frame): the icons, where what they say starts, a bar's length, a row
const ICON = 19, TEXT = 31, BAR = { person: 148, thing: 92 }, ROW = 23;
// an item's cell: its picture, its count in the corner
const CELL = 44, GAP = 4;

/** Where the card stands: the foot of what it speaks of, the room to leave beside it (m), and the
 * least of it on screen (interface px: the icons over a head). */
export interface Foot { at: THREE.Vector3; beside: number; clear?: number }

interface Part { e: HTMLElement; u: number; v: number; w: number; h: number; order: number }
interface Bar { track: SVGPathElement; fill: SVGPathElement; mark: SVGPathElement | null; shade: SVGLinearGradientElement | null; v: number; order: number; value: number; length: number }

const _p = new THREE.Vector3();
const smooth = ( t: number ) => { const c = Math.min( Math.max( t, 0 ), 1 ); return c * c * ( 3 - 2 * c ); };
const easeOut = ( t: number ) => 1 - ( 1 - t ) ** 3;
const wrap = ( a: number ) => ( ( a + Math.PI ) % ( 2 * Math.PI ) + 2 * Math.PI ) % ( 2 * Math.PI ) - Math.PI;

export class CardView {

	/** the selection it shows, by key; null when closed */
	key: string | null = null;
	private closing = false;
	private readonly space: Space;
	private readonly explain: Explain;
	private readonly openPage: ( id: string ) => void;
	private readonly root: HTMLElement;
	private readonly veil: Veil;
	// what the pointer is on between the pieces
	private readonly hit: HTMLElement;
	private readonly svg: SVGSVGElement;
	private readonly stand = new Stand();
	private parts = new Map<string, Part>();
	private bars = new Map<string, Bar>();
	private content: CardContent | null = null;
	private shape = '';
	private width = 0;
	private high = 0;
	private open = 0;
	private scale = 1;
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

	constructor( parent: Element, canvas: HTMLCanvasElement, space: Space, explain: Explain, openPage: ( id: string ) => void ) {

		this.space = space;
		this.explain = explain;
		this.openPage = openPage;
		const root = this.root = el( 'section', 'pl-card', parent );
		this.veil = new Veil( root );
		this.hit = el( 'div', 'hit', root );
		this.svg = svgEl( 'svg', { class: 'ink pl-sh', width: 1, height: 1, 'aria-hidden': 'true' }, root );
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
		this.root.inert = false;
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
		// (and out of the keyboard's reach: its actions are the last selection's)
		this.root.inert = true;
		flag( this.root, 'closing', true );

	}

	/** Per frame: what it says (null: as before, while it closes) and where it stands. */
	update( content: CardContent | null, foot: Foot | null, dt: number, w: number, h: number ): void {

		if ( this.key === null ) return;
		if ( content ) this.content = content;
		const said = this.content!;
		// its pieces, built when what it holds (not how much) changed
		const ids = ( list: readonly { id: string }[] ) => list.map( ( x ) => x.id ).join();
		const shape = `${ said.key }|${ said.line ? 1 : 0 }|${ said.intent ? 1 : 0 }|${ ids( said.states ) }|${ ids( said.gauges ) }|${ said.held.map( ( k ) => k.id + ( k.aside !== undefined ? '+' : '' ) ).join() }|${ ids( said.actions ) }|${ said.note ? 1 : 0 }`;
		if ( shape !== this.shape ) {

			// (the keyboard's focus on a piece stays on it as the card is built again: an action whose
			// mark was set takes a line above it)
			const focused = [ ...this.parts ].find( ( [ , p ] ) => p.e === document.activeElement )?.[ 0 ];
			this.shape = shape;
			this.build( said );
			if ( focused ) this.parts.get( focused )?.e.focus( { preventScroll: true } );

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
			this.beside = foot;

		}
		if ( ! space.project( this.foot, _p ) ) {

			this.fade();
			return;

		}
		const bx = _p.x, by = _p.y, metre = space.pixelsPerMetre( _p.z );
		const scale = this.scale = Math.min( Math.max( ( metre / 31 ) ** 0.55, 0.88 ), 1.3 );
		const beside = Math.max( this.beside.beside * metre, this.beside.clear ?? 0 ) + 24 * scale;
		const azimuth = Math.atan2( space.back.x, space.back.z );
		const span = ( this.width + 10 ) * scale + beside;
		if ( this.fresh ) {

			this.heading = azimuth;
			this.side = bx + span < w - 30 ? 1 : - 1;

		} else if ( ! held ) {

			this.heading = azimuth - Math.min( Math.max( wrap( azimuth - this.heading ), - SWAY ), SWAY );
			// room on the other side only: it changes sides
			if ( ! this.flipping && ! this.closing && ( this.side === 1 ? bx + span > w + 30 && bx - span > 30 : bx - span < - 30 && bx + span < w - 30 ) ) this.flipping = true;

		}
		const pitch = Math.asin( Math.min( Math.max( space.back.y, 0 ), 1 ) ) * SEEN_FROM_ABOVE;
		// kept on the screen: its last bounds, moved as far as they hang over
		const b = this.bounds, over = { x: 0, y: 0 };
		if ( ! this.fresh && ! held ) {

			const x0 = b.x0 - this.nudge.x, x1 = b.x1 - this.nudge.x, y0 = b.y0 - this.nudge.y, y1 = b.y1 - this.nudge.y;
			over.x = x0 < 28 ? 28 - x0 : x1 > w - 28 ? w - 28 - x1 : 0;
			over.y = y0 < 104 ? 104 - y0 : y1 > h - 96 ? h - 96 - y1 : 0;
			const q = 1 - Math.exp( - dt / 110 );
			this.nudge.x += ( over.x - this.nudge.x ) * q;
			this.nudge.y += ( over.y - this.nudge.y ) * q;

		}
		// (it comes up out of the ground a little as it opens)
		const rise = ( 1 - easeOut( this.open ) ) * 12 * scale;
		this.stand.set( bx + this.side * beside + this.nudge.x, by + 8 * scale + rise + this.nudge.y, scale, wrap( this.heading - azimuth ), pitch );
		this.place( w, h );
		this.fresh = false;

	}

	private clear(): void {

		this.key = null;
		this.closing = false;
		this.pointed = false;
		this.content = null;
		this.shape = '';
		this.fade();
		css( this.hit, 'width', '0px' );
		this.empty();
		this.root.style.pointerEvents = '';
		flag( this.root, 'closing', false );

	}

	private empty(): void {

		for ( const p of this.parts.values() ) p.e.remove();
		for ( const b of this.bars.values() ) {

			b.track.remove();
			b.fill.remove();
			b.mark?.remove();
			b.shade?.remove();

		}
		this.parts = new Map();
		this.bars = new Map();

	}

	private fade(): void {

		for ( const p of this.parts.values() ) css( p.e, 'opacity', '0' );
		css( this.svg, 'opacity', '0' );
		this.veil.set( 0, 0, 0, 0, 0 );

	}

	// ---------------------------------------------------------------- what it holds

	private build( c: CardContent ): void {

		const before = this.bars;
		this.empty();
		const small = c.page === null, length = small ? BAR.thing : BAR.person;
		const add = ( id: string, e: HTMLElement, w = 0, h = 0 ) => {

			this.parts.set( id, { e, u: 0, v: 0, w, h, order: 0 } );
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
		if ( c.intent ) {

			// (its words wrap in the gauges' width, two lines until the pointer is on them)
			const e = add( 'intent', el( 'div', 'intent', this.root ), TEXT + length );
			el( 'span', 'k', e, () => t( 'card.intent' ) );
			el( 'span', 'w', e );
			const whole = ( on: boolean ) => {

				flag( e, 'whole', on );
				this.parts.get( 'intent' )!.h = 0;

			};
			e.addEventListener( 'pointerenter', () => whole( true ) );
			e.addEventListener( 'pointerleave', () => whole( false ) );

		}
		const explained = ( e: HTMLElement, list: 'states' | 'gauges' | 'held', id: string ) => {

			const all = (): readonly ( Gauge | Token )[] => this.content?.[ list ] ?? [];
			this.explain.on( e, () => all().find( ( x ) => x.id === id )?.explain() ?? null, this.hit );
			e.tabIndex = 0;
			e.setAttribute( 'role', 'img' );

		};
		for ( const k of c.states ) {

			const e = add( `states.${ k.id }`, el( 'div', `token${ k.danger ? ' danger' : '' }`, this.root ), 24, 24 );
			e.appendChild( iconSvg( k.icon, 22 * DRAWN, 'pl-sh' ) );
			explained( e, 'states', k.id );

		}
		for ( const g of c.gauges ) {

			const track = svgEl( 'path', { fill: 'currentColor' }, this.svg ), fill = svgEl( 'path', {}, this.svg );
			// (a thin dark edge keeps the mark apart from the scale's white middle)
			const mark = g.scale ? svgEl( 'path', { fill: 'currentColor', stroke: PALETTE.dai, 'stroke-width': 1.6, 'paint-order': 'stroke' }, this.svg ) : null, shade = g.scale ? this.shade( g.scale ) : null;
			if ( shade ) attr( fill, 'fill', `url(#${ shade.id })` );
			this.bars.set( g.id, { track, fill, mark, shade, v: 0, order: 0, value: before.get( g.id )?.value ?? g.value, length } );
			const row = add( `gauges.${ g.id }`, el( 'div', 'gauge', this.root ), TEXT + length, ROW );
			row.appendChild( iconSvg( g.icon, ICON * DRAWN, 'pl-sh' ) );
			explained( row, 'gauges', g.id );

		}
		if ( c.lead && c.held.length > 0 ) add( 'lead', el( 'div', 'lead', this.root ), ICON, 26 ).appendChild( iconSvg( c.lead, ICON * DRAWN, 'pl-sh' ) );
		for ( const k of c.held ) {

			// (one with words aside takes the room they need: measured as they are written)
			if ( k.item !== undefined ) {

				const e = add( `held.${ k.id }`, itemCell( k.item, this.root, 'token' ), CELL, CELL );
				if ( k.aside !== undefined ) el( 'span', 'aside', e );
				explained( e, 'held', k.id );
				continue;

			}
			const e = add( `held.${ k.id }`, el( 'div', 'token', this.root ), k.aside !== undefined ? 0 : 46, 26 );
			e.appendChild( iconSvg( k.icon, 22 * DRAWN, 'pl-sh' ) );
			el( 'span', 'count pl-num', e );
			if ( k.aside !== undefined ) el( 'span', 'aside', e );
			explained( e, 'held', k.id );

		}
		for ( const a of c.actions ) {

			const b = add( `actions.${ a.id }`, el( 'button', 'act', this.root ) ) as HTMLButtonElement;
			b.type = 'button';
			b.appendChild( iconSvg( a.icon, 22 * DRAWN, 'pl-sh' ) );
			el( 'span', 'word', b );
			under( b );
			const { id } = a;
			b.addEventListener( 'click', ( e: MouseEvent ) => {

				this.content?.actions.find( ( x: CardAction ) => x.id === id )?.run();
				// (from the pointer the focus goes back to the page, so Space stays the pause)
				if ( e.detail > 0 ) b.blur();

			} );

		}
		if ( c.note ) add( 'note', el( 'div', 'note', this.root ) );

	}

	// a blend of colours along a bar, its ends set as the bar is placed
	private shade( colours: readonly string[] ): SVGLinearGradientElement {

		const g = svgEl( 'linearGradient', { id: `pl-scale${ shades ++ }`, gradientUnits: 'userSpaceOnUse' }, this.svg );
		// (the first in the middle of the bar is the normal's, the rest go on to the far end)
		colours.forEach( ( _, i ) => svgEl( 'stop', { offset: i === 0 ? 0.06 : ( 0.5 + 0.44 * ( i - 1 ) / ( colours.length - 2 ) ).toFixed( 3 ) }, g ) );
		return g;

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
		const intent = this.parts.get( 'intent' );
		if ( intent ) {

			const w = intent.e.querySelector( '.w' )!;
			if ( w.textContent !== c.intent || intent.h === 0 ) {

				text( w, c.intent );
				intent.h = intent.e.offsetHeight / DRAWN;
				moved = true;

			}

		}
		for ( const g of c.gauges ) {

			const bar = this.bars.get( g.id )!;
			bar.value += ( g.value - bar.value ) * ( 1 - Math.exp( - dt / 200 ) );
			if ( g.scale ) g.scale.forEach( ( c, i ) => attr( bar.shade!.children[ i ], 'stop-color', c ) );
			else attr( bar.fill, 'fill', g.colour );
			attr( this.parts.get( `gauges.${ g.id }` )!.e, 'aria-label', g.label );

		}
		for ( const k of c.states ) attr( this.parts.get( `states.${ k.id }` )!.e, 'aria-label', k.label );
		for ( const k of c.held ) {

			const p = this.parts.get( `held.${ k.id }` )!, { e } = p;
			if ( k.item === undefined ) setIcon( e.firstElementChild as SVGSVGElement, k.icon );
			flag( e, 'short', k.short === true );
			flag( e, 'none', k.count === '0' );
			const count = e.querySelector( '.count' )!, aside = e.querySelector( '.aside' );
			const changed = count.textContent !== k.count || ( aside !== null && aside.textContent !== ( k.aside ?? '' ) );
			text( count, k.count );
			if ( aside ) text( aside, k.aside ?? '' );
			attr( e, 'aria-label', [ k.label, k.count, k.aside ?? '' ].join( ' ' ).trim() );
			if ( aside && ( changed || p.w === 0 ) ) {

				p.w = k.item !== undefined ? CELL + ( aside as HTMLElement ).offsetWidth / DRAWN + 4 : e.offsetWidth / DRAWN;
				moved = true;

			}

		}
		for ( const a of c.actions ) {

			const p = this.parts.get( `actions.${ a.id }` )!;
			setIcon( p.e.firstElementChild as SVGSVGElement, a.icon );
			attr( p.e, 'aria-label', a.aria );
			if ( p.e.querySelector( '.word' )!.textContent !== a.label || p.w === 0 ) {

				text( p.e.querySelector( '.word' )!, a.label );
				p.w = p.e.offsetWidth / DRAWN;
				p.h = p.e.offsetHeight / DRAWN;
				moved = true;

			}

		}
		const note = this.parts.get( 'note' );
		if ( note ) write( note, c.note );
		if ( moved ) this.arrange( c );

	}

	// ---------------------------------------------------------------- how it stands

	// Where each piece lies on the sheet: u along it, v down (0 the ground), and when it comes.
	private arrange( c: CardContent ): void {

		const small = c.page === null, name = this.parts.get( 'name' )!, line = this.parts.get( 'line' );
		let v = 0, order = 0;
		const put = ( p: Part, u: number, at: number ) => Object.assign( p, { u, v: at, order } );
		// (the calligraphy's own side bearing, so its stroke stands on the icons' line)
		put( name, - 1, v );
		let across = name.w + 12;
		for ( const k of c.states ) {

			put( this.parts.get( `states.${ k.id }` )!, across, v + name.h / 2 - 12 );
			across += 28;

		}
		this.width = Math.max( across, line?.w ?? 0, c.gauges.length > 0 ? TEXT + ( small ? BAR.thing : BAR.person ) : 0 );
		v += name.h + ( small ? 4 : 3 );
		order = 0.15;
		if ( line ) {

			put( line, 0, v );
			v += line.h;

		}
		const intent = this.parts.get( 'intent' );
		if ( intent ) {

			put( intent, 0, v + 3 );
			v += intent.h + 3;

		}
		if ( c.gauges.length > 0 ) v += small ? 5 : 12;
		for ( const g of c.gauges ) {

			order += 0.08;
			put( this.parts.get( `gauges.${ g.id }` )!, 0, v );
			Object.assign( this.bars.get( g.id )!, { v: v + ROW / 2, order } );
			v += ROW + ( g.thick ? 2 : 0 );

		}
		if ( c.held.length > 0 ) {

			order += 0.1;
			v += small ? 4 : 9;
			const lead = this.parts.get( 'lead' ), from = lead ? TEXT - 2 : 0, room = Math.max( this.width, from + 4 * ( CELL + GAP ) );
			// (beside the middle of the first row: its cells stand taller than the icon)
			if ( lead ) put( lead, 0, v + ( c.held[ 0 ].item !== undefined ? ( CELL - 26 ) / 2 : 0 ) );
			let u = from, high = 0;
			for ( const k of c.held ) {

				const p = this.parts.get( `held.${ k.id }` )!;
				if ( u > from && u + p.w > room ) {

					u = from;
					v += high + 4;
					high = 0;

				}
				put( p, u, v );
				u += p.w + GAP;
				high = Math.max( high, p.h );
				this.width = Math.max( this.width, u - GAP );

			}
			v += high;

		}
		// the actions in a row on the icons' line, or the reason there are none
		const note = this.parts.get( 'note' );
		if ( c.actions.length > 0 || note ) {

			order += 0.1;
			// (air above: an action is something to press, not one more count)
			v += 16;
			let u = 0, high = 0;
			for ( const a of c.actions ) {

				const p = this.parts.get( `actions.${ a.id }` )!;
				put( p, u - 2, v );
				u += p.w + 18;
				high = Math.max( high, p.h );

			}
			if ( note ) {

				put( note, 0, v );
				u = note.w + 18;
				high = Math.max( high, note.h );

			}
			this.width = Math.max( this.width, u - 18 );
			v += high;

		}
		// from the ground up
		this.high = v;
		for ( const p of this.parts.values() ) p.v -= v;
		for ( const b of this.bars.values() ) b.v -= v;

	}

	// every piece laid where it stands this frame, the bars drawn through their points, and the veil
	private place( w: number, h: number ): void {

		const local: Local = { x: 0, y: 0, z: 0 }, seen: Seen = { x: 0, y: 0, scale: 1 }, from = this.side < 0 ? - this.width : 0;
		const b = { x0: Infinity, y0: Infinity, x1: - Infinity, y1: - Infinity };
		for ( const x of [ 0, this.width ] ) for ( const y of [ - this.high, 0 ] ) {

			this.stand.point( { x: from + x, y, z: 0 }, seen );
			b.x0 = Math.min( b.x0, seen.x );
			b.x1 = Math.max( b.x1, seen.x );
			b.y0 = Math.min( b.y0, seen.y );
			b.y1 = Math.max( b.y1, seen.y );

		}
		const shown = ( order: number ) => this.closing || this.flipping ? smooth( this.open ) : smooth( ( this.open - order * 0.6 ) / 0.5 );
		for ( const p of this.parts.values() ) {

			local.x = from + p.u;
			local.y = p.v;
			this.stand.lay( p.e, local );
			css( p.e, 'opacity', shown( p.order ).toFixed( 3 ) );

		}
		css( this.svg, 'opacity', '1' );
		attr( this.svg, 'width', String( Math.ceil( w ) ) );
		attr( this.svg, 'height', String( Math.ceil( h ) ) );
		const curve = ( length: number, v: number, width: number, shape: BrushShape, start = 0 ) => {

			// (closer together toward the ends, where the width changes)
			const n = 34, points: Point[] = [], widths: number[] = [];
			for ( let i = 0; i <= n; i ++ ) {

				const q = 0.5 - 0.5 * Math.cos( i / n * Math.PI );
				local.x = from + TEXT + start + length * q;
				local.y = v - 0.5 * Math.sin( q * Math.PI );
				this.stand.point( local, seen );
				points.push( { x: seen.x, y: seen.y } );
				widths.push( width * seen.scale * this.scale * profile( q, shape ) );

			}
			return along( points, widths );

		};
		for ( const g of this.content!.gauges ) {

			const bar = this.bars.get( g.id )!, o = shown( bar.order ), width = g.thick ? 5.6 : 3.8;
			attr( bar.track, 'd', curve( bar.length, bar.v, width * 0.6, TRACK ) );
			attr( bar.track, 'opacity', ( 0.3 * o ).toFixed( 3 ) );
			const level = bar.value * smooth( ( this.open - bar.order * 0.6 ) / 0.6 );
			attr( bar.fill, 'opacity', o.toFixed( 3 ) );
			if ( bar.mark ) {

				// the whole scale in its colours, and a short stroke across it where it stands
				attr( bar.track, 'd', '' );
				attr( bar.fill, 'd', curve( bar.length, bar.v, width, SCALE ) );
				const at = ( u: number, v: number ): Point => {

					Object.assign( local, { x: from + TEXT + u, y: bar.v + v } );
					this.stand.point( local, seen );
					return { x: seen.x, y: seen.y };

				};
				const a = at( 0, 0 ), z = at( bar.length, 0 ), u = bar.length * ( 0.5 + 0.5 * level );
				for ( const [ key, value ] of [ [ 'x1', a.x ], [ 'y1', a.y ], [ 'x2', z.x ], [ 'y2', z.y ] ] as const ) attr( bar.shade!, key, value.toFixed( 1 ) );
				attr( bar.mark, 'd', along( [ at( u, - 7 ), at( u, 0 ), at( u, 7 ) ], 2.6 * seen.scale * this.scale, MARK ) );
				attr( bar.mark, 'opacity', o.toFixed( 3 ) );
				continue;

			}
			attr( bar.fill, 'd', level > 0.004 ? curve( bar.length * level, bar.v, width, { entry: Math.min( 0.4, 0.035 / level ), exit: Math.min( 0.7, 0.3 / level ), start: 0.16, end: 0.14, swell: 0.04 } ) : '' );

		}
		this.bounds = b;
		css( this.hit, 'transform', `translate(${ Math.round( b.x0 - 10 ) }px,${ Math.round( b.y0 - 8 ) }px)` );
		css( this.hit, 'width', `${ Math.round( b.x1 - b.x0 + 20 ) }px` );
		css( this.hit, 'height', `${ Math.round( b.y1 - b.y0 + 16 ) }px` );
		this.veil.set( b.x0 + 6, b.y0 + 10, b.x1 - 6, b.y1 - 6, smooth( this.open * 1.2 ) );

	}

}

/** The cards: the selection's, and the last one while it closes. */
export class Cards {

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
		for ( const v of this.views ) if ( v.key !== null ) v.update( v.key === content?.key ? content : null, foot( v.key ), dt, w, h );

	}

	/** Whether a card shows this selection, closing too. */
	shows( key: string ): boolean {

		return this.views.some( ( v ) => v.key === key );

	}

}
