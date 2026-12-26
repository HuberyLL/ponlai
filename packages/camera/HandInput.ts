// A browser's mouse, trackpad and keys as the player's hand on the camera (Hand.ts).
//
// - A right drag holds the ground where the view may leave its subject, and turns it elsewhere. A middle
//   drag, or the left with Option or Ctrl, always turns. A plain left drag turns where the ground is not
//   held; where it is, the left button is the page's own.
// - The wheel zooms, a pinch too. A trackpad's two-finger swipe moves the ground with the fingers, or
//   turns the view where the ground is not held; with Option it always turns.
// - With the pointer locked ( `lock` ) every motion of the mouse turns the view, as in a game played over
//   the shoulder.
//
// A drag is read at a fixed time before the frame it is drawn in, between the two samples around it. The
// newest sample's age varies from frame to frame, so read as it comes a steady drag moves the view in
// uneven steps (Android resamples a touch for the same reason).
import type { Hand, Keys, Spot } from './Hand.ts';

/** What a key does: which of the hand's keys, and which way. */
export type KeyMap = Readonly<Record<string, readonly [ keyof Keys, 1 | - 1 ]>>;

/** Turning left carries the camera left round its subject, so the view itself swings right. */
export const TURN_KEYS: KeyMap = {
	KeyQ: [ 'turn', - 1 ], KeyE: [ 'turn', 1 ], PageUp: [ 'zoom', - 1 ], PageDown: [ 'zoom', 1 ], Equal: [ 'zoom', - 1 ], Minus: [ 'zoom', 1 ],
};
export const PAN_KEYS: KeyMap = {
	...TURN_KEYS,
	KeyW: [ 'ahead', 1 ], ArrowUp: [ 'ahead', 1 ], KeyS: [ 'ahead', - 1 ], ArrowDown: [ 'ahead', - 1 ],
	KeyA: [ 'right', - 1 ], ArrowLeft: [ 'right', - 1 ], KeyD: [ 'right', 1 ], ArrowRight: [ 'right', 1 ],
};

interface Drag { id: number; holds: boolean; samples: { t: number; x: number; y: number }[]; interval: number; used: { x: number; y: number }; usedTime: number; over: boolean }

// how long before the frame a drag is read, at most (ms): a sample of a 125 Hz mouse
const LATE = 8;
// samples kept (ms)
const KEPT = 80;
// a wheel's notch as a change of size (natural log)
const NOTCH = 0.18;
// a mouse wheel's notch on macOS, which Chrome and Safari report in multiples of this (px)
const MAC_NOTCH = 4.000244140625;
// a scroll ends after this long without an event (ms)
const SCROLL_GAP = 250;

const macNotch = ( delta: number ) => delta !== 0 && Math.abs( delta ) % MAC_NOTCH === 0;
/** Whether the page's own controls have what is typed and scrolled over `target`. */
const formField = ( target: EventTarget | null ) => target instanceof Element && target.closest( 'input, textarea, select, button, [contenteditable]:not([contenteditable="false"]), .lil-gui' ) !== null;

export class HandInput {

	/** what the keys do in the view that is on */
	keyMap: KeyMap = TURN_KEYS;

	private readonly hand: Hand;
	private readonly element: HTMLElement;
	private readonly holds: () => boolean;
	private readonly page: Document;
	private readonly down = new Set<string>();
	private readonly listeners = new AbortController();
	private drag: Drag | null = null;
	private scrolling: 'wheel' | 'swipe' = 'wheel';
	private lastScroll = - Infinity;
	private pinched = 1;

	/** `holds` says whether a drag holds the ground in the view that is on. */
	constructor( hand: Hand, element: HTMLElement, holds: () => boolean ) {

		this.hand = hand;
		this.element = element;
		this.holds = holds;
		this.page = element.ownerDocument;
		const { signal } = this.listeners, view = this.page.defaultView!;
		element.style.touchAction = 'none';
		element.addEventListener( 'pointerdown', this.onDown, { signal } );
		element.addEventListener( 'pointermove', this.onMove, { signal } );
		element.addEventListener( 'pointerup', ( e ) => this.finish( e, true ), { signal } );
		element.addEventListener( 'pointercancel', ( e ) => this.finish( e, false ), { signal } );
		element.addEventListener( 'pointerleave', () => hand.point( null ), { signal } );
		element.addEventListener( 'contextmenu', ( e ) => e.preventDefault(), { signal } );
		element.addEventListener( 'wheel', this.onWheel, { signal, passive: false } );
		// (Safari's pinch; Chrome sends one as a wheel with ctrlKey)
		element.addEventListener( 'gesturestart', ( e ) => { e.preventDefault(); this.pinched = 1; }, { signal } );
		element.addEventListener( 'gesturechange', ( e ) => {

			const { scale = 1 } = e as Event & { scale?: number };
			e.preventDefault();
			hand.pinch( - Math.log( scale / this.pinched ) );
			this.pinched = scale;

		}, { signal } );
		view.addEventListener( 'keydown', this.onKey, { signal } );
		view.addEventListener( 'keyup', ( e ) => this.down.delete( e.code ), { signal } );
		view.addEventListener( 'blur', this.drop, { signal } );
		this.page.addEventListener( 'visibilitychange', this.drop, { signal } );
		this.page.addEventListener( 'focusin', ( e ) => { if ( formField( e.target ) ) this.drop(); }, { signal } );

	}

	/** Whether the pointer is locked: every motion of the mouse turns the view. */
	get locked(): boolean { return this.page.pointerLockElement === this.element; }

	/** Locks the pointer (only from within a click or a key), or lets it go. */
	lock( on: boolean ): void {

		if ( on === this.locked ) return;
		// (refused where the page may not have it: the drags go on working)
		if ( on ) void Promise.resolve( this.element.requestPointerLock() ).catch( () => {} ); else this.page.exitPointerLock();

	}

	/** Whether a key is held that the page reads for itself. */
	pressed( ...codes: string[] ): boolean { return codes.some( ( c ) => this.down.has( c ) ); }

	/** Hands over what was done since the last frame; `time` is the frame's own (its callback's, ms). */
	update( time: number ): void {

		const { drag, hand } = this;
		if ( drag ) {

			const p = this.read( drag, time ), h = this.element.clientHeight;
			if ( drag.holds ) hand.moveHold( this.spot( p.x, p.y ) );
			else hand.turn( ( p.x - drag.used.x ) / h, ( p.y - drag.used.y ) / h );
			drag.used = p;
			if ( drag.over ) this.drag = null;

		} else hand.letGo();
		const keys: Keys = { turn: 0, tilt: 0, zoom: 0, right: 0, ahead: 0 };
		for ( const code of this.down ) {

			const does = this.keyMap[ code ];
			if ( does ) keys[ does[ 0 ] ] = Math.max( - 1, Math.min( 1, keys[ does[ 0 ] ] + does[ 1 ] ) );

		}
		hand.keys( keys );

	}

	dispose(): void {

		this.lock( false );
		this.drop();
		this.listeners.abort();

	}

	private readonly drop = (): void => {

		this.down.clear();
		this.drag = null;
		this.hand.drop();

	};

	private spot( x: number, y: number ): Spot {

		return { x: x / this.element.clientWidth * 2 - 1, y: 1 - y / this.element.clientHeight * 2 };

	}

	private at( e: MouseEvent ): { x: number; y: number } {

		const box = this.element.getBoundingClientRect();
		return { x: e.clientX - box.left, y: e.clientY - box.top };

	}

	private readonly onDown = ( e: PointerEvent ): void => {

		if ( this.drag || this.locked ) return;
		const holds = this.holds() && e.button === 2, turns = ! holds && ( e.button === 1 || e.altKey || e.ctrlKey || ! this.holds() );
		if ( ! holds && ! turns ) return;
		e.preventDefault();
		// (back on the picture, a control lets the keys go)
		if ( formField( this.page.activeElement ) ) ( this.page.activeElement as HTMLElement ).blur();
		const p = this.at( e );
		this.drag = { id: e.pointerId, holds, samples: [ { t: e.timeStamp, ...p } ], interval: LATE, used: p, usedTime: e.timeStamp, over: false };
		if ( holds ) this.hand.takeHold( this.spot( p.x, p.y ) );
		this.element.setPointerCapture( e.pointerId );

	};

	private readonly onMove = ( e: PointerEvent ): void => {

		const p = this.at( e ), { drag } = this;
		this.hand.point( this.spot( p.x, p.y ) );
		if ( this.locked ) {

			const h = this.element.clientHeight;
			this.hand.turn( e.movementX / h, e.movementY / h );
			return;

		}
		if ( ! drag || drag.id !== e.pointerId || drag.over ) return;
		const all = e.getCoalescedEvents?.() ?? [], { samples } = drag;
		for ( const c of all.length ? all : [ e ] ) {

			const gap = c.timeStamp - samples[ samples.length - 1 ].t;
			if ( gap <= 0 ) continue;
			if ( gap < 50 ) drag.interval += ( gap - drag.interval ) * 0.2;
			samples.push( { t: c.timeStamp, ...this.at( c ) } );

		}
		while ( samples.length > 2 && samples[ 1 ].t < e.timeStamp - KEPT ) samples.shift();

	};

	// (the next frame still takes the drag to where it was let go)
	private finish( e: PointerEvent, whole: boolean ): void {

		const { drag } = this;
		if ( ! drag || drag.id !== e.pointerId ) return;
		if ( whole ) drag.over = true; else this.drag = null;

	}

	// Where the pointer was a sample before the frame's time, and never before what a frame has shown.
	private read( d: Drag, time: number ): { x: number; y: number } {

		const { samples } = d, last = samples[ samples.length - 1 ], t = d.over ? Infinity : Math.max( time - Math.min( d.interval, LATE ), d.usedTime );
		d.usedTime = Math.min( t, last.t );
		if ( t >= last.t ) return { x: last.x, y: last.y };
		for ( let i = samples.length - 2; i >= 0; i -- ) {

			const a = samples[ i ], b = samples[ i + 1 ];
			if ( a.t > t ) continue;
			// (a pointer that had rested set out about a sample before it was seen to move)
			const from = Math.max( a.t, b.t - d.interval ), k = Math.max( 0, ( t - from ) / Math.max( b.t - from, 1e-6 ) );
			return { x: a.x + ( b.x - a.x ) * k, y: a.y + ( b.y - a.y ) * k };

		}
		return { x: samples[ 0 ].x, y: samples[ 0 ].y };

	}

	private readonly onWheel = ( e: WheelEvent ): void => {

		e.preventDefault();
		const h = this.element.clientHeight, lines = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1, dx = e.deltaX * lines / h, dy = e.deltaY * lines / h, kind = this.kindOf( e );
		// (Chrome's pinch: deltaY = -100 ln( scale ))
		if ( kind === 'pinch' ) this.hand.pinch( Math.max( - 1, Math.min( 1, e.deltaY / 100 ) ) );
		else if ( kind === 'wheel' ) this.hand.wheel( NOTCH * Math.max( - 3, Math.min( 3, e.deltaMode === 1 ? e.deltaY / 3 : e.deltaMode === 2 ? e.deltaY * 10 : macNotch( e.deltaY ) ? e.deltaY / MAC_NOTCH : e.deltaY / 100 ) ) );
		// (a swipe's numbers run against the fingers)
		else if ( e.altKey || ! this.holds() ) this.hand.turn( - dx, - dy );
		else this.hand.slide( dx, - dy );

	};

	// No browser says what scrolled. A wheel's notch is a multiple of MAC_NOTCH on macOS and a whole number
	// of 50 px or more, or of 120 in wheelDelta, elsewhere; a trackpad sends small steps, sideways ones too,
	// and a wheelDelta of just three times its own. What stays unclear is what the scroll was so far.
	private kindOf( e: WheelEvent ): 'pinch' | 'wheel' | 'swipe' {

		const { deltaX: dx, deltaY: dy } = e, legacy = ( e as WheelEvent & { wheelDeltaY?: number } ).wheelDeltaY ?? 0;
		let kind: 'wheel' | 'swipe' | null = null;
		if ( e.deltaMode !== 0 || macNotch( dy ) && dx === 0 ) kind = 'wheel';
		else if ( dx !== 0 || dy !== 0 && legacy === - 3 * dy || Math.abs( dy ) < 4 ) kind = 'swipe';
		else if ( Number.isInteger( dy ) && Math.abs( dy ) >= 50 || legacy !== 0 && legacy % 120 === 0 ) kind = 'wheel';
		if ( e.ctrlKey ) return kind === 'wheel' ? 'wheel' : 'pinch';
		const fresh = e.timeStamp - this.lastScroll > SCROLL_GAP;
		this.lastScroll = e.timeStamp;
		if ( kind ) this.scrolling = kind;
		else if ( fresh ) this.scrolling = 'swipe';
		return this.scrolling;

	}

	private readonly onKey = ( e: KeyboardEvent ): void => {

		// (a shortcut of the browser's, or something typed)
		if ( e.ctrlKey || e.metaKey || e.altKey || formField( e.target ) ) {

			this.down.clear();
			return;

		}
		if ( /^(Arrow|Page|Space)/.test( e.code ) ) e.preventDefault();
		this.down.add( e.code );

	};

}
