import * as THREE from 'three/webgpu';
import type { EntityId, Villager } from '../sim/types.ts';
import { troubleIcon, troubles, type Trouble } from './Body.ts';
import { css, el, flag, text } from './dom.ts';
import { iconSvg } from './Icons.ts';
import type { UiShared } from './Shared.ts';
import { Space } from './Space.ts';

// The islanders' marks: what is wrong with them over their heads, thinking and speech.
//
// The islanders' marks (docs/design/ui.md, Alerts; Speaking; Screen and world):
//
// - What is urgent about an islander, always, selected or not: an icon in 朱 over the head for each
//   thing that is red on their card (Body.ts `troubles`: a critical need, cold, hot, ill or near
//   death), several side by side in one fixed order, tighter from afar and never fewer. Where the
//   rows of islanders standing together would lie over each other, the farther ones rise. An icon comes and goes with its width, so the others slide and none jumps.
// - Thinking (its mind asked, Sim.thinking, after hearing the player): the characters heard
//   circle the head, at most six at a time, the whole line taking turns as each passes behind the
//   head; words heard meanwhile wait for the next thought. Only an islander whose mind hears keeps
//   the characters that land (Game.hears): the stand-in's islanders have none, and no one hears
//   asleep.
// - Speaking (an islander's `said` event, sim/events.ts, heard through Game.listen: the latest
//   line each islander said, never the state polled): the characters pop out of the mouth one at a time, each
//   swinging open to face the viewer, sized by the figure's size on screen; the line holds 2.5 s
//   and 0.3 s a character, then melts away one by one, each turning aside as it rises. A line still
//   showing melts first (MELT), and the new one comes out as it goes; a line said before the new one
//   came out takes its place.
//
// The words stand in the world: the thinking ring turns round the head in 3D, each character facing
// out from it and turned half toward the viewer, so the characters at the sides show foreshortened
// and those behind the head edge on; the speech stands over the head facing the viewer (both DOM laid
// into the scene through the camera: Space.ts). Everything is placed each frame from the islanders as
// drawn (Game.anchor: their feet), at sizes from their size on screen, so near and far islanders
// keep readable words; over the head from the bottom up, always in the same places: the thinking
// ring, the alerts, the words. Who is selected, and what their card says: Focus.ts and Card.ts.
//
// Rules: it reads the simulation and the drawn figures, and changes nothing. It is DOM over the
// canvas: a paused frame's pixels never change for it. Its own motion (words, the thinking ring) runs
// on real time, as a mind's does; of it only the alerts show on a page loaded paused.

const THINK_SLOTS = 6, THINK_ROUND = 4800;
// the thinking ring is seen from this far above its plane (its height over its width on screen),
// whatever the camera's pitch: tilted toward a camera looking down, so it never reads as a halo
// seen from above; and the share by which its characters turn from facing out toward the viewer
const THINK_FLAT = 0.18, THINK_FACE = 0.45;
const POP_EVERY = 70, POP = 280, HOLD = 2500, HOLD_PER_CHAR = 300, MELT = 700, MELT_EVERY = 40;
// the speech's lines: characters to a line, a character's advance and a line's height (em)
const TALK_LINE = 14, TALK_ADVANCE = 1.04, TALK_LEADING = 1.45;
// the alerts: an icon's size and the room for it at the size an islander is played at, and from afar
const ALERT = { near: 22, far: 17, gap: 3, tight: - 1 };
// a character in the world: its element's own size (px; its font size, so it rasterises sharp at
// the sizes it is seen at), and the mouth under the head's top (m) the speech comes out of
export const GLYPH = 64;
const MOUTH = 0.2;

const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3();
const _r = new THREE.Vector3(), _d = new THREE.Vector3(), _v = new THREE.Vector3();
const _gx = new THREE.Vector3(), _gy = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const UP = new THREE.Vector3( 0, 1, 0 );

interface Talk { chars: HTMLSpanElement[]; start: number; until: number; out: boolean; melted: number; gone: number }

interface Mark {
	id: EntityId;
	/** on screen, at the head: the alerts */
	root: HTMLElement;
	alerts: HTMLElement;
	alertIcons: Map<Trouble, HTMLElement>;
	/** how many of them show, and how far the row is lifted off one nearer (interface px) */
	wrong: number;
	lift: number;
	/** in the world (Space.ts): the thinking ring's characters and the speech's */
	think: HTMLElement;
	thinkChars: HTMLSpanElement[];
	talkBox: HTMLElement;
	talk: Talk | null;
	/** the line before it, melting until the new one comes out */
	leaving: Talk | null;
	/** the line last shown, by its number (`lines`; 0: none) */
	said: number;
	/** characters heard (landed from the speak bar), each with the line it came in */
	heard: { c: string; line: number }[];
	/** the thought in flight: the last line said before it began (it thinks over the lines up to
	 * that one; later ones wait for the next thought), and when it began */
	thought: { upTo: number; t0: number } | null;
	/** this frame: on screen, the head's top and the figure's height (interface px) */
	shown: boolean;
	x: number;
	y: number;
	size: number;
	/** this frame: the head's top in the world, its depth from the camera and the interface px a
	 * metre spans across the view there, and up the figure */
	head: THREE.Vector3;
	depth: number;
	across: number;
	upright: number;
	seen: number;
}

/** Where an islander's head is this frame, for the words flying to it: on screen (interface px),
 * the figure's height there, and its depth from the camera (m). */
export interface HeadPoint { x: number; y: number; size: number; depth: number }

export class People {

	readonly root: HTMLElement;
	/** the world the marks stand in (the speak bar's words in flight too), updated first each frame */
	readonly space: Space;
	private readonly shared: UiShared;
	private readonly world: HTMLElement;
	private readonly marks = new Map<EntityId, Mark>();
	// each islander's latest line said (its `said` events), numbered as heard, so a mark shows a line
	// once, and two lines said within a frame show as the newer
	private readonly lines = new Map<EntityId, { words: string; n: number }>();
	private heardLines = 0;
	private frame = 0;
	constructor( parent: Element, shared: UiShared, camera: THREE.PerspectiveCamera ) {

		this.shared = shared;
		this.space = new Space( camera );
		this.root = el( 'div', 'pl-people', parent );
		this.world = el( 'div', 'pl-space', this.root );
		shared.game.listen( ( e ) => {

			if ( e.kind === 'said' && e.who !== 'player' && e.words !== undefined ) this.lines.set( e.who, { words: e.words, n: ++ this.heardLines } );

		} );

	}

	/** A new simulation (start, load): every mark starts over. */
	reset(): void {

		for ( const m of this.marks.values() ) this.drop( m );
		this.marks.clear();
		this.lines.clear();

	}

	/** Where an islander's head is this frame, or null when off screen. */
	head( id: EntityId ): HeadPoint | null {

		const m = this.marks.get( id );
		return m && m.shown ? { x: m.x, y: m.y, size: m.size, depth: m.depth } : null;

	}

	/** How far the icons over an islander's head reach to either side of it (interface px). */
	reach( id: EntityId ): number {

		const m = this.marks.get( id );
		return m && m.wrong > 0 ? m.wrong * ( ALERT.near + ALERT.gap ) / 2 : 0;

	}

	/** The islanders on screen now, left to right (the listeners of words to everyone). */
	inView(): EntityId[] {

		return [ ...this.marks.values() ].filter( ( m ) => m.shown ).sort( ( a, b ) => a.x - b.x ).map( ( m ) => m.id );

	}

	/** A character of the player's `line` (UiShared.lines) has sunk into an islander's head: it is
	 * heard, by a mind that hears (Game.hears). */
	hear( id: EntityId, c: string, line: number ): void {

		const m = this.marks.get( id );
		if ( m && this.shared.game.hears( id ) && ! /[，。！？、；：,.!?;:\s]/.test( c ) ) m.heard.push( { c, line } );

	}

	update(): void {

		const shared = this.shared, sim = shared.game.sim, frame = ++ this.frame;
		// the interface's size in its own pixels (the window's, over its scale)
		const w = innerWidth / shared.k, h = innerHeight / shared.k;
		this.space.update( w, h );
		for ( const v of sim.state.villagers ) {

			let m = this.marks.get( v.id );
			if ( ! m ) this.marks.set( v.id, m = this.mark( v ) );
			m.seen = frame;
			this.place( m, w, h );
			flag( m.root, 'hidden', ! m.shown );
			flag( m.think, 'hidden', ! m.shown );
			flag( m.talkBox, 'hidden', ! m.shown );
			if ( m.shown ) css( m.root, 'transform', `translate(${ m.x.toFixed( 1 ) }px,${ m.y.toFixed( 1 ) }px)` );
			this.alerts( m, v );
			// (what landed on one who hears no more, asleep or without a mind, is not thought over)
			if ( m.heard.length > 0 && ! sim.thinking( v.id ) && ! shared.game.hears( v.id ) ) m.heard = [];
			this.thinking( m, sim.thinking( v.id ) );
			this.talking( m, v );
		}
		for ( const [ id, m ] of this.marks ) {

			if ( m.seen === frame ) continue;
			this.drop( m );
			this.marks.delete( id );

		}
		this.part();

	}

	private mark( v: Villager ): Mark {

		const root = el( 'div', 'pl-person', this.root );
		const alerts = el( 'div', 'pl-alerts pl-sh', root );
		const think = el( 'div', 'pl-think', this.world );
		const thinkChars: HTMLSpanElement[] = [];
		for ( let i = 0; i < THINK_SLOTS; i ++ ) thinkChars.push( el( 'span', 'pl-glyph', think ) );
		const talkBox = el( 'div', 'pl-talk', this.world );
		return { id: v.id, root, alerts, alertIcons: new Map(), wrong: 0, lift: 0, think, thinkChars, talkBox, talk: null, leaving: null, said: this.lines.get( v.id )?.n ?? 0, heard: [], thought: null,
			shown: false, x: 0, y: 0, size: 0, head: new THREE.Vector3(), depth: 0, across: 1, upright: 1, seen: 0 };

	}

	private drop( m: Mark ): void {

		m.root.remove();
		m.think.remove();
		m.talkBox.remove();

	}

	// The islander's head on screen (interface px), the figure's height there, and the head in the
	// world, from its drawn feet.
	private place( m: Mark, w: number, h: number ): void {

		m.shown = false;
		if ( ! this.shared.game.anchor( m.id, _p ) ) return;
		const height = this.shared.game.figureHeight( m.id );
		m.head.copy( _p );
		m.head.y += height;
		const space = this.space;
		if ( ! space.project( _p, _q ) || ! space.project( m.head, _c ) ) return;
		m.x = _c.x;
		m.y = _c.y;
		m.size = Math.abs( _q.y - _c.y );
		m.depth = _c.z;
		m.across = space.pixelsPerMetre( m.depth );
		// (a camera right overhead sees the figure from its head: kept from shrinking to nothing)
		m.upright = Math.max( m.size / height, 0.3 * m.across );
		m.shown = m.x > - 100 && m.x < w + 100 && m.y > - 100 && m.y < h + 100;

	}

	// A character in the world: its middle at `centre`, its x and y (down) along `ax` and `ay`
	// (unit vectors), `size` metres to an em.
	private glyph( e: HTMLElement, centre: THREE.Vector3, ax: THREE.Vector3, ay: THREE.Vector3, size: number ): void {

		this.space.place( e, centre, _a.copy( ax ).multiplyScalar( size / GLYPH ), _b.copy( ay ).multiplyScalar( size / GLYPH ), GLYPH, GLYPH );

	}

	// What is wrong with an islander, over their head: an icon each, in the fixed order.
	private alerts( m: Mark, v: Villager ): void {

		const now = troubles( v );
		for ( const trouble of now ) {

			if ( m.alertIcons.has( trouble ) ) continue;
			const e = el( 'span', 'alert' );
			e.appendChild( iconSvg( troubleIcon( trouble ), 24, 'pl-sh' ) );
			e.dataset.trouble = trouble;
			m.alertIcons.set( trouble, e );
			// in its place among those there
			const after = now.slice( now.indexOf( trouble ) + 1 ).map( ( x ) => m.alertIcons.get( x ) ).find( ( x ) => x?.parentElement === m.alerts );
			m.alerts.insertBefore( e, after ?? null );
			void e.offsetWidth;

		}
		for ( const [ trouble, e ] of m.alertIcons ) flag( e, 'on', now.includes( trouble ) );
		m.wrong = now.length;
		// by the figure's size on screen: tighter from afar
		const near = Math.min( Math.max( ( m.size - 30 ) / 40, 0 ), 1 );
		css( m.alerts, '--icon', `${ ( ALERT.far + ( ALERT.near - ALERT.far ) * near ).toFixed( 1 ) }px` );
		css( m.alerts, '--gap', `${ ( ALERT.tight + ( ALERT.gap - ALERT.tight ) * near ).toFixed( 1 ) }px` );
		// over the thinking ring's room while a thought is in flight, else close over the head
		css( m.alerts, 'bottom', `${ ( m.lift + ( m.thought ? this.ringRoom( m ) : 0 ) + 7 ).toFixed( 1 ) }px` );
		flag( m.alerts, 'any', now.length > 0 );

	}

	// Rows of alerts that would lie over each other: from the nearest islander back, each rises over
	// those in its way.
	private part(): void {

		const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
		const rows = [ ...this.marks.values() ].filter( ( m ) => m.shown && m.wrong > 0 ).sort( ( a, b ) => b.y - a.y );
		for ( const m of rows ) {

			const near = Math.min( Math.max( ( m.size - 30 ) / 40, 0 ), 1 ), icon = ALERT.far + ( ALERT.near - ALERT.far ) * near;
			const half = m.wrong * ( icon + ALERT.tight + ( ALERT.gap - ALERT.tight ) * near ) / 2 + 2;
			let y1 = m.y - 7;
			for ( let again = true; again; ) {

				again = false;
				for ( const p of placed ) if ( m.x - half < p.x1 && m.x + half > p.x0 && y1 > p.y0 && y1 - icon < p.y1 ) {

					y1 = p.y0 - 1;
					again = true;

				}

			}
			placed.push( { x0: m.x - half, x1: m.x + half, y0: y1 - icon, y1 } );
			m.lift += ( m.y - 7 - y1 - m.lift ) * 0.18;

		}

	}

	// the height kept over the head for the thinking ring (interface px)
	private ringRoom( m: Mark ): number {

		return Math.max( 9, this.wordSize( m ) * 0.58 ) * 2.2 + 8;

	}

	// the size of the words over the head, from the figure's size on screen (about 0.4 of it)
	private wordSize( m: Mark ): number {

		return Math.min( Math.max( 0.4 * m.size, 13 ), 24 );

	}

	// The thinking ring: while a thought is in flight, the characters of the lines heard before it
	// began, as they land; a thought's end lets them go, and lines heard meanwhile wait for the next.
	private thinking( m: Mark, inFlight: boolean ): void {

		const now = this.shared.now;
		if ( inFlight && ! m.thought ) m.thought = { upTo: this.shared.lines, t0: now };
		if ( ! inFlight && m.thought ) {

			const upTo = m.thought.upTo;
			m.heard = m.heard.filter( ( h ) => h.line > upTo );
			m.thought = null;

		}
		const upTo = m.thought?.upTo ?? - 1;
		const chars = m.thought ? m.heard.filter( ( h ) => h.line <= upTo ).map( ( h ) => h.c ) : [];
		const th = m.thought && chars.length > 0 ? { chars, t0: m.thought.t0 } : null;
		css( m.think, 'opacity', th ? '1' : '0' );
		if ( ! th || ! m.shown ) return;
		const gp = Math.max( 9, this.wordSize( m ) * 0.58 ), nr = Math.min( THINK_SLOTS, th.chars.length );
		const rx = Math.min( Math.max( gp * 1.6 + 10, nr * gp * 0.62 ), THINK_SLOTS * gp * 0.62 );
		// the ring's middle over the head; its axes: to the right as seen, toward the viewer in its
		// plane, and its plane's normal, tilted toward the viewer until it is seen THINK_FLAT
		_c.copy( m.head ).addScaledVector( UP, ( gp * 0.6 + 6 ) / m.upright );
		_v.subVectors( this.space.eye, _c ).normalize();
		_d.set( _v.x, 0, _v.z );
		if ( _d.lengthSq() < 1e-8 ) _d.copy( this.space.up ).negate().setY( 0 );
		_d.normalize();
		_r.crossVectors( UP, _d ).normalize();
		const tilt = Math.asin( Math.min( Math.max( _v.y, - 1 ), 1 ) ) - Math.asin( THINK_FLAT );
		_n.copy( UP ).multiplyScalar( Math.cos( tilt ) ).addScaledVector( _d, - Math.sin( tilt ) );
		_d.multiplyScalar( Math.cos( tilt ) ).addScaledVector( UP, Math.sin( tilt ) );
		const radius = rx / m.across;
		for ( let k = 0; k < THINK_SLOTS; k ++ ) {

			const span = m.thinkChars[ k ];
			if ( k >= nr ) {

				css( span, 'opacity', '0' );
				continue;

			}
			// place k is k / nr ahead on the ring; with more words than places, a place changes word
			// as it passes behind the head, so the words come round the front in the order heard
			const u = ( ( now - th.t0 ) / THINK_ROUND + k / nr ) % 1;
			const count = th.chars.length, turn = Math.floor( ( now - th.t0 ) / THINK_ROUND + k / nr + 0.25 );
			const at = count <= nr ? k : turn * nr - k + Math.ceil( nr / 2 ) - 1;
			text( span, th.chars[ ( ( at % count ) + count ) % count ] );
			// round from the right, across the front to the left, and back behind
			const a = u * Math.PI * 2, frontness = Math.sin( a );
			const opacity = frontness >= 0 ? 0.35 + 0.45 * frontness : Math.max( 0, 0.35 + 0.6 * frontness ) * ( 1 - smoothBack( u ) );
			const scale = 1 + 0.12 * Math.max( frontness, 0 ) - 0.13 * Math.max( - frontness, 0 );
			_p.copy( _c ).addScaledVector( _r, radius * Math.cos( a ) ).addScaledVector( _d, radius * frontness );
			// facing out from the ring, turned toward the viewer by THINK_FACE (from the front)
			const off = ( ( a - Math.PI / 2 ) % ( 2 * Math.PI ) + 3 * Math.PI ) % ( 2 * Math.PI ) - Math.PI;
			const b = Math.PI / 2 + off * ( 1 - THINK_FACE );
			_gx.copy( _r ).multiplyScalar( Math.sin( b ) ).addScaledVector( _d, - Math.cos( b ) );
			_gy.copy( _n ).negate();
			this.glyph( span, _p, _gx, _gy, gp * scale / m.across );
			css( span, 'opacity', opacity.toFixed( 3 ) );

		}

	}

	// Speech over the head: a new line pops out a character at a time, holds, then melts. A line still
	// showing melts first, drawn as it goes until the new one comes out (`leaving`); a new line that
	// has not come out yet gives way to a newer one, which comes out when it would have.
	private talking( m: Mark, v: Villager ): void {

		const now = this.shared.now, line = this.lines.get( v.id );
		if ( line && line.n !== m.said ) {

			m.said = line.n;
			const old = m.talk;
			let start = now;
			if ( old && now < old.start ) {

				clear( old );
				start = old.start;

			} else if ( old ) {

				if ( ! old.out ) {

					this.melt( old );
					start = now + MELT;

				}
				if ( m.leaving ) clear( m.leaving );
				m.leaving = old;

			}
			const chars = Array.from( line.words );
			m.talk = { chars: chars.map( ( c ) => el( 'span', 'pl-glyph', m.talkBox, c ) ), start, until: start + ( chars.length - 1 ) * POP_EVERY + HOLD + HOLD_PER_CHAR * chars.length, out: false, melted: 0, gone: 0 };

		}
		if ( m.leaving && ( ! m.talk || now >= m.talk.start ) ) {

			clear( m.leaving );
			m.leaving = null;

		}
		if ( m.leaving ) this.say( m, m.leaving );
		const talk = m.talk;
		if ( ! talk ) return;
		if ( ! talk.out && now >= talk.until ) this.melt( talk );
		if ( talk.out && now >= talk.gone ) {

			clear( talk );
			m.talk = null;
			return;

		}
		this.say( m, talk );

	}

	// A line's characters over the head, as far as it has come out (or melted) now.
	private say( m: Mark, talk: Talk ): void {

		const now = this.shared.now;
		if ( talk.chars.length === 0 || ! m.shown ) return;
		// facing the viewer over the thinking ring's room (and the alerts', when they show), in lines
		// of TALK_LINE centred and stacked upward from the last
		const space = this.space, size = this.wordSize( m ) / m.across, n = talk.chars.length, lines = Math.ceil( n / TALK_LINE );
		const bottom = this.ringRoom( m ) + ( m.wrong > 0 ? 30 + m.lift : 6 );
		_c.copy( m.head ).addScaledVector( UP, bottom / m.upright );
		// where each character comes from: the mouth
		_q.copy( m.head ).addScaledVector( UP, - MOUTH );
		talk.chars.forEach( ( s, q ) => {

			const line = Math.floor( q / TALK_LINE ), col = q % TALK_LINE, inLine = Math.min( TALK_LINE, n - line * TALK_LINE );
			_p.copy( _c ).addScaledVector( space.up, ( lines - line - 0.5 ) * TALK_LEADING * size )
				.addScaledVector( space.right, ( col - ( inLine - 1 ) / 2 ) * TALK_ADVANCE * size );
			const popped = Math.min( Math.max( ( now - talk.start - q * POP_EVERY ) / POP, 0 ), 1 );
			if ( popped <= 0 ) {

				css( s, 'opacity', '0' );
				return;

			}
			// out of the mouth, small and edge on, swinging open to face the viewer (overshooting a little)
			const e = backOut( popped ), side = q % 2 ? 1 : - 1;
			_p.lerpVectors( _q, _p, e );
			let opacity = Math.min( 1, popped / 0.55 ), yaw = side * ( 1 - e ) * 1.4, scale = 0.3 + 0.7 * e, blur = 0;
			if ( talk.out ) {

				// melting: rising a little, turning aside and blurring as it fades
				const g = smooth( Math.min( Math.max( ( now - talk.melted - q * MELT_EVERY ) / MELT, 0 ), 1 ) );
				_p.addScaledVector( space.up, 8 * g / m.across );
				opacity *= 1 - g;
				yaw += side * 0.9 * g;
				blur = 2 * g;

			}
			space.facing( yaw, 0, 0, _gx, _gy );
			this.glyph( s, _p, _gx, _gy, size * scale );
			css( s, 'opacity', opacity.toFixed( 3 ) );
			css( s, 'filter', blur > 0.01 ? `blur(${ ( blur * GLYPH / Math.max( this.wordSize( m ) * scale, 1 ) ).toFixed( 1 ) }px)` : 'none' );

		} );

	}

	private melt( talk: Talk ): void {

		talk.out = true;
		talk.melted = this.shared.now;
		talk.gone = this.shared.now + MELT + MELT_EVERY * talk.chars.length;

	}

}

// the back half of the ring's round, hidden behind the head around three quarters of it
function smoothBack( u: number ): number {

	const d = Math.abs( u - 0.75 );
	return d < 0.03 ? 1 : d > 0.07 ? 0 : 1 - ( d - 0.03 ) / 0.04;

}

const smooth = ( t: number ) => t * t * ( 3 - 2 * t );

// rising past 1 and settling back (an ease out with an overshoot)
function backOut( t: number ): number {

	const c = 1.4, u = t - 1;
	return 1 + ( c + 1 ) * u * u * u + c * u * u;

}

// a line's characters off the page
function clear( talk: Talk ): void {

	talk.chars.forEach( ( s ) => s.remove() );

}
