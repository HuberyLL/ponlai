import * as THREE from 'three/webgpu';
import type { EntityId } from '../sim/types.ts';
import { levelStroke, upright } from './Brush.ts';
import { PALETTE } from './Palette.ts';
import { css, el, flag, svgEl, words } from './dom.ts';
import { InkPath } from './InkPath.ts';
import { t } from './i18n/i18n.ts';
import { GLYPH } from './People.ts';
import type { People } from './People.ts';
import type { UiShared } from './Shared.ts';
import { along, ease, swing as swingAt, type FlightPoint } from './WordFlight.ts';

// 说话, the speak bar: the player talks to the islanders in words, across the island.
//
// A sent line flies off a character at a time to its listeners' heads: the words leave the screen
// for the world, lifting off the glass toward the player and then diving into the scene (Space.ts).
// The end follows the head every frame, so the words turn when the islander walks. The words reach
// the mind through Game.speak, not through the flight. A line sent while one is still leaving
// queues behind it.
//
// While the player writes, the bar tells the game (Game.typing), so words sent just before wait for
// the rest; the rules take the player to have stopped a while after the last word in any case
// (sim/chat.ts TYPING_HOLD).
//
// Enter while an input method is composing belongs to the input method. The bar's keys come after
// the build bar's (GameUi routes them). The flights run on real time.

const AT_MOST = 6;
const MAX_W = 560, REST_MID = 68, SLOT_LEAVE = 100, SLOT_CLOSE = 350, WAIT = 450, FLY = 1600, ARC = 0.82;
const PUNCTUATION = /[，。！？、；：,.!?;:]/;
// where a character stands while it is on the bar: this far before the camera (m), past its near
// plane; the most it turns in flight (rad) and how far it lifts toward the player as it leaves
const BAR_DEPTH = 3, TURN = 0.9, LIFT = 0.5;
// a character's size on the bar (the field's font size, ui.css)
const BAR_PX = 19;
const _at = new THREE.Vector3(), _ax = new THREE.Vector3(), _ay = new THREE.Vector3();
const _f: FlightPoint = { x: 0, y: 0, tx: 0, ty: 0 };

interface Flight {
	el: HTMLElement;
	c: string;
	/** its centre on the bar while it waits */
	cx: number;
	y: number;
	/** its slot on the bar (to the next character) and its own width */
	w: number;
	gw: number;
	person: EntityId | null;
	start: number;
	dur: number;
	c1: [ number, number ];
	c2: [ number, number ];
	sway: number;
	turns: number;
	phase: number;
	tilt: number;
	/** where it left from, once it has */
	x?: number;
	hidden?: boolean;
}

export class SpeakBar {

	readonly root: HTMLElement;
	readonly field: HTMLInputElement;
	private readonly shared: UiShared;
	private readonly people: People;
	private readonly layer: HTMLElement;
	private readonly who: HTMLElement;
	private readonly row: HTMLElement;
	private readonly mid: HTMLElement;
	private readonly hint: HTMLElement;
	private readonly mirror: HTMLElement;
	private readonly caret: SVGSVGElement;
	private flights: Flight[] = [];
	private composing = false;
	private textW = 0;
	private textX: number | undefined;
	private midW = REST_MID;
	private snap = false;
	private nextFree = 0;
	private sentences = 0;
	private last = 0;
	// the listeners' names as last written, and the @ list: its element, the names it offers, which is
	// lit, and where the @ stands in the field (-1: closed)
	private names = '';
	private readonly at: HTMLElement;
	private offered: EntityId[] = [];
	private lit = 0;
	private atFrom = - 1;

	constructor( parent: Element, flights: HTMLElement, shared: UiShared, people: People ) {

		this.shared = shared;
		this.people = people;
		this.layer = flights;
		const root = this.root = el( 'div', 'pl-speak', parent );
		this.who = el( 'div', 'who', root );
		const row = this.row = el( 'div', 'row', root );
		row.addEventListener( 'click', () => this.field.focus() );
		// the two strokes fade outwards: the left one drawn toward the middle, the right its mirror
		const stroke = ( mirrored: boolean ) => {

			const svg = svgEl( 'svg', { class: 'pl-sh', viewBox: '0 0 260 12', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, row );
			if ( mirrored ) svg.style.transform = 'scaleX(-1)';
			// (each its own seed: the mirror's ink is not the left one's turned over)
			new InkPath( svg, { colour: PALETTE.gao, gradient: { x1: 0, x2: 260, stops: [ [ 0, 0 ], [ 0.6, 0.85 ], [ 1, 1 ] ] } }, mirrored ? 52 : 51 )
				.set( levelStroke( 2, 257, 6.4, 2.4, 0.9, { entry: 0.1, exit: 0.12, start: 0.3, end: 0.35 } ) );

		};
		stroke( false );
		this.mid = el( 'div', 'mid', row );
		this.hint = el( 'span', 'hint', this.mid, () => t( 'speak.title' ) );
		stroke( true );
		this.mirror = el( 'div', 'pl-mirror', root );
		this.mirror.setAttribute( 'aria-hidden', 'true' );
		const field = this.field = el( 'input', 'pl-field', root );
		words( field, () => t( 'speak.title' ), 'aria-label' );
		field.autocomplete = 'off';
		field.spellcheck = false;
		this.caret = svgEl( 'svg', { class: 'pl-caret', viewBox: '0 0 6 22', 'aria-hidden': 'true' }, root );
		svgEl( 'path', { d: upright( 3, 1, 21, 2.2, 0.5, { exit: 0.5 } ), fill: 'currentColor' }, this.caret );
		this.at = el( 'div', 'pl-at', root );
		this.at.setAttribute( 'role', 'listbox' );
		field.addEventListener( 'input', this.measure );
		field.addEventListener( 'input', this.onInput );
		field.addEventListener( 'blur', () => this.closeAt() );
		field.addEventListener( 'compositionstart', () => { this.composing = true; } );
		field.addEventListener( 'compositionend', () => {

			this.composing = false;
			this.measure();

		} );
		field.addEventListener( 'keydown', this.onFieldKey );
		for ( const type of [ 'focus', 'blur', 'select', 'keyup', 'pointerup' ] ) field.addEventListener( type, this.blink );
		field.addEventListener( 'blur', () => shared.game.typing( false ) );
		document.addEventListener( 'visibilitychange', () => {

			if ( document.visibilityState === 'hidden' ) shared.game.typing( false );

		} );

	}

	get typing(): boolean {

		return document.activeElement === this.field;

	}

	/** Set while the build bar is open; an unsent line is kept. */
	set away( on: boolean ) {

		flag( this.root, 'away', on );
		if ( on && this.typing ) this.field.blur();

	}

	focus(): void {

		this.field.focus();

	}

	close(): void {

		this.field.value = '';
		this.measure();
		this.field.blur();

	}

	/** For a new simulation. */
	reset(): void {

		for ( const g of this.flights ) g.el.remove();
		this.flights = [];
		this.nextFree = 0;
		this.names = '';
		this.closeAt();

	}

	update(): void {

		const shared = this.shared, now = shared.now, k = shared.k;
		const w = innerWidth / k, cx = w / 2, wl = cx - MAX_W / 2, wr = cx + MAX_W / 2;
		// (read before this frame's writes: whether the field has scrolled past its cap)
		const scrolled = this.field.value.length > 0 && this.field.scrollLeft > 0;
		this.writeNames();
		// the bar laid out afresh every frame: the characters still waiting, then the field, together
		// centred and at most MAX_W wide; every character and the field glide to their places, so the
		// line closes up as soon as a character has left
		const dt = Math.min( 0.05, ( now - ( this.last || now ) ) / 1000 );
		this.last = now;
		const kf = 1 - Math.exp( - dt / 0.04 );
		// a slot narrows smoothly once its character has set off, so the line closes up behind it
		const slot = ( g: Flight ) => {

			const t = ( now - g.start - SLOT_LEAVE ) / SLOT_CLOSE;
			return t <= 0 ? g.w : t >= 1 ? 0 : g.w * ( 1 - t * t * ( 3 - 2 * t ) );

		};
		const waiting = this.flights.filter( ( g ) => now < g.start + WAIT );
		const c = waiting.reduce( ( a, g ) => a + slot( g ), 0 ) + this.textW;
		let lx = c <= MAX_W ? cx - c / 2 : wr - c;
		for ( const g of waiting ) {

			g.cx += ( lx + g.gw / 2 - g.cx ) * kf;
			lx += slot( g );

		}
		// right after sending the caret jumps to the end of the line instead of sliding across it
		this.textX = this.snap || this.textX === undefined ? lx : this.textX + ( lx - this.textX ) * kf;
		this.snap = false;
		const open = this.typing || this.field.value.length > 0 || waiting.length > 0;
		flag( this.row, 'open', open );
		css( this.hint, 'opacity', open ? '0' : '1' );
		css( this.field, 'opacity', open ? '1' : '0' );
		this.midW += ( ( open ? Math.min( c, MAX_W ) + 48 : REST_MID ) - this.midW ) * kf;
		css( this.mid, 'width', `${ this.midW.toFixed( 1 ) }px` );
		// the field runs ahead of its text, so it scrolls only past the cap, fading at its left edge then
		const fl = Math.max( wl, this.textX );
		css( this.field, 'left', `${ fl.toFixed( 1 ) }px` );
		css( this.field, 'width', `${ Math.max( 24, Math.min( this.textW + 160, wr + 2 - fl ) ).toFixed( 1 ) }px` );
		const fade = scrolled ? 'linear-gradient(90deg, transparent 0, #000 28px)' : 'none';
		css( this.field, 'mask-image', fade );
		css( this.field, '-webkit-mask-image', fade );
		css( this.mirror, 'left', `${ fl.toFixed( 1 ) }px` );
		this.placeCaret( fl );
		this.fly( now, wl );

	}

	// Written only when they changed. One who is gone (died) is no listener.
	private writeNames(): void {

		const shared = this.shared, { game } = shared;
		shared.listeners = shared.listeners.filter( ( id ) => game.sim.villager( id ) );
		const listeners = shared.listeners, now = listeners.map( ( id ) => `${ id }${ game.asleep( id ) ? 'z' : '' }` ).join();
		if ( now === this.names ) return;
		this.names = now;
		this.who.textContent = '';
		for ( const id of listeners ) {

			const asleep = game.asleep( id ), name = el( 'span', `name${ asleep ? ' asleep' : '' }`, this.who, shared.personName( id ) );
			if ( asleep ) el( 'span', 'state', name, t( 'speak.asleep' ) );

		}
		flag( this.who, 'shown', listeners.length > 0 );

	}

	// An @ before the caret opens the list of names narrowed by the letters after it.
	private readonly onInput = (): void => {

		const field = this.field, before = field.value.slice( 0, field.selectionStart ?? field.value.length );
		const m = /@([^\s@]*)$/.exec( before );
		if ( ! m ) {

			this.closeAt();
			return;

		}
		const shared = this.shared, part = m[ 1 ].toLowerCase();
		const offered = shared.game.sim.state.villagers.filter( ( v ) => ! shared.listeners.includes( v.id ) && v.name.toLowerCase().includes( part ) )
			.sort( ( a, b ) => Number( ! a.name.toLowerCase().startsWith( part ) ) - Number( ! b.name.toLowerCase().startsWith( part ) ) ).slice( 0, AT_MOST ).map( ( v ) => v.id );
		this.atFrom = m.index;
		this.offered = offered;
		this.lit = 0;
		this.writeAt();

	};

	private writeAt(): void {

		const at = this.at;
		at.textContent = '';
		this.offered.forEach( ( id, i ) => {

			const b = el( 'button', `name${ i === this.lit ? ' lit' : '' }`, at, this.shared.personName( id ) );
			b.type = 'button';
			b.setAttribute( 'role', 'option' );
			b.setAttribute( 'aria-selected', String( i === this.lit ) );
			// (the field keeps the focus: the list is pressed, not focused)
			b.addEventListener( 'pointerdown', ( e ) => e.preventDefault() );
			b.addEventListener( 'click', () => this.pick( id ) );

		} );
		flag( at, 'open', this.offered.length > 0 );
		// (over the listeners' names, starting where the caret stands)
		css( at, 'left', this.caret.style.left || this.field.style.left );

	}

	private closeAt(): void {

		this.atFrom = - 1;
		this.offered = [];
		this.at.textContent = '';
		flag( this.at, 'open', false );

	}

	// the @ and its letters go out of the field
	private pick( id: EntityId ): void {

		const field = this.field, end = field.selectionStart ?? field.value.length;
		field.value = field.value.slice( 0, this.atFrom ) + field.value.slice( end );
		field.setSelectionRange( this.atFrom, this.atFrom );
		if ( ! this.shared.listeners.includes( id ) ) this.shared.listeners.push( id );
		this.closeAt();
		this.measure();

	}

	// It stands after the character before the selection.
	private placeCaret( fl: number ): void {

		const show = this.typing && this.field.selectionStart === this.field.selectionEnd;
		css( this.caret, 'display', show ? '' : 'none' );
		if ( ! show ) return;
		const at = this.field.selectionStart ?? 0, spans = this.mirror.children;
		const k = this.shared.k, left = this.mirror.getBoundingClientRect().left / k;
		const x = at === 0 || spans.length === 0 ? fl : spans[ Math.min( at, spans.length ) - 1 ].getBoundingClientRect().right / k - left + fl;
		css( this.caret, 'left', `${ ( x - this.field.scrollLeft - 2 ).toFixed( 1 ) }px` );

	}

	// It shows at once after a key or a click.
	private readonly blink = (): void => {

		this.caret.classList.remove( 'blink' );
		void this.caret.getBoundingClientRect();
		this.caret.classList.add( 'blink' );

	};

	// Measured on the field's mirror, a span per character (pinyin included while composing).
	private readonly measure = (): void => {

		const chars = Array.from( this.field.value );
		this.mirror.textContent = '';
		for ( const c of chars ) el( 'span', '', this.mirror, c );
		this.textW = chars.length > 0 ? this.mirror.getBoundingClientRect().width / this.shared.k : 0;
		this.shared.game.typing( chars.length > 0 );
		this.blink();

	};

	private readonly onFieldKey = ( e: KeyboardEvent ): void => {

		// Enter while picking a word in the input method belongs to the input method
		if ( this.composing || e.isComposing || e.keyCode === 229 ) return;
		if ( this.offered.length > 0 && ( e.key === 'ArrowDown' || e.key === 'ArrowUp' ) ) {

			e.preventDefault();
			this.lit = ( this.lit + ( e.key === 'ArrowDown' ? 1 : this.offered.length - 1 ) ) % this.offered.length;
			this.writeAt();

		} else if ( this.offered.length > 0 && ( e.key === 'Enter' || e.key === 'Tab' ) ) {

			e.preventDefault();
			this.pick( this.offered[ this.lit ] );

		} else if ( this.offered.length > 0 && e.key === 'Escape' ) {

			e.preventDefault();
			this.closeAt();

		} else if ( e.key === 'Enter' ) {

			e.preventDefault();
			this.send();

		} else if ( e.key === 'Escape' ) {

			e.preventDefault();
			this.close();

		}

	};

	// The field stays open for the next line.
	private send(): void {

		const words = this.field.value;
		if ( ! words.trim() ) {

			this.close();
			return;

		}
		const shared = this.shared, k = shared.k, now = shared.now;
		const fieldBox = this.field.getBoundingClientRect();
		const y = ( fieldBox.top + fieldBox.height / 2 ) / k, scroll = this.field.scrollLeft;
		// every character on its own, from where it stands in the field (out of sight past the left
		// edge, if the field has scrolled); each keeps a slot reaching to the next, so spaces keep their gaps
		const pts = Array.from( this.mirror.children ).filter( ( s ) => ( s.textContent ?? '' ).trim() ).map( ( s ) => {

			const r = s.getBoundingClientRect();
			return { c: s.textContent ?? '', l: r.left / k - scroll, gw: r.width / k, w: 0, x: 0 };

		} );
		pts.forEach( ( p, i ) => {

			p.w = i + 1 < pts.length ? pts[ i + 1 ].l - p.l : p.gw;
			p.x = p.l + p.gw / 2;

		} );
		const n = pts.length;
		const to = shared.listeners;
		shared.game.speak( words, to.length > 0 ? [ ...to ] : 'all' );
		shared.game.typing( false );
		// to the ones named, or to everyone in view, cut into runs left to right as they stand now
		const listeners = to.length > 0 ? this.people.inView( to ) : this.people.inView();
		const runs = Math.max( 1, Math.min( listeners.length, n ) );
		const runOf = ( i: number ) => Math.floor( i * runs / n );
		const firstOf = ( r: number ) => Math.ceil( r * n / runs );
		const sent = ++ this.sentences;
		const rnd = ( i: number, j: number ) => {

			const v = Math.sin( ( sent * 977 + i * 131 + j * 17.3 ) * 12.9898 ) * 43758.5453;
			return 2 * ( v - Math.floor( v ) ) - 1;

		};
		const start = Math.max( now, this.nextFree );
		// the gaps breathe like speech: a little uneven, longer after punctuation and between words
		const gapAfter = ( i: number ) => {

			const spaced = i + 1 < n && pts[ i + 1 ].l - ( pts[ i ].l + pts[ i ].gw ) > 3;
			return 80 * ( 1 + 0.3 * rnd( i, 0 ) ) + ( PUNCTUATION.test( pts[ i ].c ) ? 150 : spaced ? 60 : 0 );

		};
		const offs: number[] = [], arrive: number[] = [];
		let longest = 0;
		for ( let i = 0; i < n; i ++ ) {

			const p = pts[ i ], r = runOf( i );
			offs[ i ] = i === firstOf( r ) ? 0 : offs[ i - 1 ] + gapAfter( i - 1 );
			let dur = FLY * ( 1 + 0.1 * rnd( i, 1 ) );
			// never overtake the character before in the same run
			if ( i > firstOf( r ) ) dur = Math.max( dur, ( arrive[ i - 1 ] + 40 - offs[ i ] ) / ARC );
			arrive[ i ] = offs[ i ] + dur * ARC;
			longest = Math.max( longest, offs[ i ] + gapAfter( i ) );
			// fewer characters than listeners: they go to listeners spread across the group
			const person = listeners.length === 0 ? null : listeners[ runs === listeners.length ? r : Math.round( r * ( listeners.length - 1 ) / Math.max( 1, runs - 1 ) ) ];
			const e = el( 'div', 'pl-glyph pl-fly', this.layer, p.c );
			e.setAttribute( 'aria-hidden', 'true' );
			this.flights.push( { el: e, c: p.c, cx: p.x, y, w: p.w, gw: p.gw, person, start: start + offs[ i ], dur,
				c1: [ 110 * rnd( i, 2 ), 70 * rnd( i, 3 ) ], c2: [ 80 * rnd( i, 4 ), 60 * rnd( i, 5 ) ],
				sway: 10 + 8 * Math.abs( rnd( i, 6 ) ), turns: 1.2 + 0.6 * rnd( i, 7 ), phase: Math.PI * rnd( i, 8 ), tilt: 10 * rnd( i, 9 ) } );

		}
		this.nextFree = start + longest;
		this.snap = true;
		this.field.value = '';
		this.measure();

	}

	private fly( now: number, wl: number ): void {

		for ( let j = this.flights.length - 1; j >= 0; j -- ) {

			const g = this.flights[ j ], e = g.el;
			if ( now < g.start ) {

				// still on the bar, fading out towards the left edge like the field's text
				this.put( e, g.cx, g.y, BAR_DEPTH, 1, 0, 0, 0 );
				css( e, 'opacity', Math.max( 0, Math.min( 1, ( g.cx - wl ) / 28 ) ).toFixed( 3 ) );
				continue;

			}
			// leaving: from where it stands now; one out of sight leaves from the left edge
			if ( g.x === undefined ) {

				g.hidden = g.cx - wl < 10;
				g.x = Math.max( wl, g.cx );

			}
			const u = Math.min( Math.max( ( now - g.start ) / g.dur, 0 ), 1 );
			const head = g.person !== null ? this.people.head( g.person ) : null;
			if ( u >= 1 || ( ! head && u > 0.35 ) ) {

				e.remove();
				this.flights.splice( j, 1 );
				continue;

			}
			if ( ! head ) {

				// nobody on screen to hear it: it rises a little and fades where it stands
				const t = u / 0.35;
				this.put( e, g.x, g.y - 30 * t, BAR_DEPTH, 1, 0, 0, 0 );
				css( e, 'opacity', ( 1 - t ).toFixed( 3 ) );
				continue;

			}
			const hx = head.x + head.size * 0.03, hy = head.y + head.size * 0.12;
			// along the arc over the first 82 % of the time, eased; then sinking into the head
			const a = u < ARC ? ease( u / ARC ) : 1;
			const b = u < ARC ? 0 : ease( ( u - ARC ) / ( 1 - ARC ) );
			const { x, y: yy, tx, ty } = along( [ g.x, g.y ], [ g.x + ( hx - g.x ) * 0.1 - 210 + g.c1[ 0 ], g.y - 120 + g.c1[ 1 ] ], [ hx - 160 + g.c2[ 0 ], hy + 120 + g.c2[ 1 ] ], [ hx, hy ], a, _f );
			// drifting: a sway across the path and a slight tilt, swelling in mid-flight, gone at either end
			const tl = Math.hypot( tx, ty ) || 1, swing = swingAt( a, g.turns, g.phase );
			const d = g.sway * swing, sx = - ty / tl * d, sy = tx / tl * d;
			const tilt = g.tilt * Math.sin( Math.PI * a ) * Math.PI / 180;
			// lifting off the glass toward the player over the first third of the arc, its top tipping out
			const lift = Math.sin( Math.PI * Math.min( a / 0.3, 1 ) );
			const scale = ( u < ARC ? 1 - 0.5 * a : 0.5 - 0.15 * b ) * ( 1 + LIFT * lift );
			const opacity = u < 0.1 ? 1 : u < ARC ? 1 - 0.4 * ease( ( u - 0.1 ) / ( ARC - 0.1 ) ) : 0.6 * ( 1 - b );
			// into the scene: from the bar's depth to the head's, even in the log of the depth
			const depth = BAR_DEPTH * ( Math.max( head.depth, BAR_DEPTH ) / BAR_DEPTH ) ** a;
			this.put( e, x + sx, yy + sy, depth, scale, TURN * swing, 0.6 * lift, tilt );
			// one from out of sight shows only once it has left the edge
			const shown = g.hidden ? Math.min( 1, Math.max( 0, ( now - g.start ) / 150 ) ) : 1;
			css( e, 'opacity', ( opacity * shown ).toFixed( 3 ) );

		}

	}

	// Seen at (x, y) on screen (interface px), `depth` metres before the camera, `scale` times its
	// size on the bar, turned as Space.facing turns.
	private put( e: HTMLElement, x: number, y: number, depth: number, scale: number, yaw: number, pitch: number, roll: number ): void {

		const space = this.people.space, size = BAR_PX * scale / space.pixelsPerMetre( depth ) / GLYPH;
		space.facing( yaw, pitch, roll, _ax, _ay );
		space.place( e, space.unproject( x, y, depth, _at ), _ax.multiplyScalar( size ), _ay.multiplyScalar( size ), GLYPH, GLYPH );

	}

}
