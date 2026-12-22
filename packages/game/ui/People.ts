import * as THREE from 'three/webgpu';
import type { EntityId, Member, Villager } from '../sim/types.ts';
import { troubleIcon, troubles, type Trouble } from './Body.ts';
import { css, el, flag } from './dom.ts';
import { iconSvg } from './Icons.ts';
import { t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';
import { Space } from './Space.ts';
import { along, ease, swing, type FlightPoint } from './WordFlight.ts';

// The islanders' marks: what is wrong with them, the words they say and their thoughts, over their heads.
//
// The islanders' marks (docs/design/ui.md, Alerts; Words and thoughts over heads; Screen and world).
// Only three things show over a head: alerts, words said and thoughts.
//
// - What puts an islander in danger, always, selected or not: an icon in 朱 over the head for each
//   thing that is in danger's colour on their card (Body.ts `troubles`: a critical need, cold, hot,
//   ill or near death), several side by side in one fixed order, small and close, each with its own
//   thin dark edge (no pool behind the row). An icon comes and goes with its width, so the others
//   slide and none jumps. Rows of islanders standing together may overlap, the nearer over the
//   farther; none moves out of its place.
// - Speaking (an islander's `said` event, sim/events.ts, heard through Game.listen: the latest
//   line each islander said, never the state polled): the characters pop out of the mouth one at a
//   time, each swinging open to face the viewer; the line holds 2.5 s and 0.3 s a character, or 2.5 s
//   where the next line said waits for its place. The full stop it ends with is not shown (近事 and
//   the record keep it). Then
//   words said to everyone near melt away one by one, each turning aside as it rises; words said to
//   some fly to them, a character about every 55 ms, each along an arc into its listener's head
//   (shared with the speak bar's flight: WordFlight.ts), the line cut into runs across the
//   listeners left to right as they stand on screen; to the player, into the speak bar; toward a
//   listener off screen, a short way and fading; a near listener's flight is shorter. A new line
//   while one still shows: the old melts quickly (its characters already in the air fly on), and
//   the new comes out as it goes; a line said before the new one came out takes its place.
// - A thought (its mind wrote a new plan: the `planned` event, a change of its words): the
//   plan's first words come out a character at a time, in a form apart from words said (the
//   looks being compared: UiShared `looks`), and an ellipsis where it is cut; the whole is on the
//   card, in 近事 and in the record. It waits for words said to have gone: one thing over a head at a
//   time, words said first, a thought after.
// - Far from the camera (its figure under FAR on screen), no words over a head at all, unless it is
//   the islander selected; the alerts still show.
//
// Where they stand: a stack over the crown as drawn (Game.crown, wherever the pose puts the head:
// standing, sitting, lying), offset along the screen's up so a camera's pitch never squeezes the
// gaps. Bottom up: the alerts' row, only while there are alerts, then the line (words said, or else a
// thought: one at a time); what is not there takes no room, so with no alerts the line sits on the
// head, and with them the row sits on the head and the line on the row. Every size comes from the
// figure's size on screen (its standing height in the interface px a metre spans at its depth,
// `size`): the air between the layers is GAP of it, the icons ALERT of it and the words WORD of it,
// each within its least and most, so the stack keeps its proportions at every distance. When the row
// comes or goes, the line above eases to its new place in SETTLE ms (`stack`), never jumping. A line
// that would lie on a neighbour's alerts rises over them, by at most a row (`raise`). Words
// never lie over words: one spot holds one line at a time, the rest waiting for it or going only to
// 近事 (`arrange`). A line in the way of the top row, a card or the screen's top moves aside by at most
// a character, else does not show while it is in the way.
//
// The words stand in the world facing the viewer (DOM laid into the scene through the camera:
// Space.ts), placed each frame from the islanders as drawn. Who is selected, and what their card
// says: Focus.ts and Card.ts.
//
// Rules: it reads the simulation and the drawn figures, and changes nothing. It is DOM over the
// canvas: a paused frame's pixels never change for it. Its own motion (words, flights) runs on real
// time, as a mind's does; of it only the alerts show on a page loaded paused.

// the full stop a line ends with, not shown over a head (one of an ellipsis is)
const LAST_STOP = /(?<![.。])[.。]$/;
const POP_EVERY = 70, POP = 280, HOLD = 2500, HOLD_PER_CHAR = 300, MELT = 700, MELT_EVERY = 40;
// how quickly a line giving way to another melts, all at once (ms); how far ahead a line waiting for
// its place keeps its coming out, longer than a frame, so not a character of it shows (ms)
const YIELD = 220, AHEAD = 120;
// a thought's characters come out a little slower and only fade in, as typed
const TYPE_EVERY = 85, TYPE = 220;
// a thought's size and opacity against words said, by its look
const IDEA: Record<'small' | 'paren' | 'trail', { size: number; alpha: number }> = { small: { size: 0.8, alpha: 0.62 }, paren: { size: 0.9, alpha: 0.85 }, trail: { size: 0.8, alpha: 0.62 } };
// the least height of a figure on screen (interface px) that has words over its head
const FAR = 18;
// shares of the figure's size on screen, and their least and most (interface px): the air between
// the head and the layers stacked on it; an alert's icon; the words; and the air between two icons
// (a share of an icon)
const GAP = { share: 0.06, least: 2, most: 5 }, ALERT = { share: 0.24, least: 11, most: 16 }, WORD = { share: 0.4, least: 16, most: 24 };
const ICON_GAP = 0.08;
// how quickly the line settles to its new place when the alerts' row comes or goes (ms: the time
// constant of an ease out)
const SETTLE = 70;
// how much longer a line holds from afar; how long a line waits for its place (ms)
const FAR_HOLD = 0.3, WAIT = 6000;
// the least size of a thought over a head (interface px): smaller than words said, but read from afar
const THOUGHT_LEAST = 14;
// where a plan may be cut short of its length: after a pause in it
const BREAK = /[，。；！？、,.;!?]/;
// the speech's lines: characters to a line, a character's advance, a line's height, and the last
// line's middle over the bottom of the words' slot (em: half a character and a hair)
const TALK_LINE = 14, TALK_ADVANCE = 1.04, TALK_LEADING = 1.45, TALK_BASE = 0.56;
// characters a line holds: a thought, already cut short, stays on one line
const perLine = ( talk: Talk ) => talk.idea ? Math.max( talk.chars.length, 1 ) : TALK_LINE;
// words flying to whom they were said to: a character leaves this often (ms); a flight's length
// from its distance on screen (ms, from a least to a most); the share at its end that sinks into the
// head; how far it goes toward a listener off screen (a share of the way, at most px); where the
// speak bar's words stand on screen (px over the bottom edge) and how far before the camera (m)
const FLY_EVERY = 55, FLY = { base: 380, perPx: 1.0, least: 480, most: 1300 }, SINK = 0.18, AWAY = { share: 0.3, most: 140 };
const BAR = { up: 64, depth: 3 };
// a character in the world: its element's own size (px; its font size, so it rasterises sharp at
// the sizes it is seen at), and the mouth under the head's top (m) the speech comes out of
export const GLYPH = 64;
const MOUTH = 0.2;

const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _c = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _gx = new THREE.Vector3(), _gy = new THREE.Vector3(), _w = new THREE.Vector3();
const _f: FlightPoint = { x: 0, y: 0, tx: 0, ty: 0 };

/** A character's flight to whom its line was said to. */
interface Flight {
	/** whom to: an islander, the player (the speak bar) */
	to: Member;
	/** when it leaves after the flight began, and its length (ms) */
	delay: number;
	dur: number;
	/** its arc's bow (interface px, up), its sway's size, turns and phase */
	bow: number;
	sway: number;
	turns: number;
	phase: number;
}

interface Talk { chars: HTMLSpanElement[]; start: number; until: number; out: boolean; melted: number; gone: number;
	/** it melts quickly, all at once, giving way to another line */
	quick: boolean;
	/** it has found its place clear (arrange); how long it has waited for one (ms) */
	clear: boolean;
	waited: number;
	/** whom it was said to (none: everyone near, or a thought) */
	to: Member[];
	/** flying to them: since when, when its last character leaves its slot, each character's
	 * flight, and when a newer line cut the rest short */
	flew: number;
	leftAll: number;
	flights: Flight[];
	cut: number;
	/** a thought's trail of small rings, in its look */
	trail: HTMLSpanElement[];
	idea: 'small' | 'paren' | 'trail' | null }

interface Mark {
	id: EntityId;
	/** on screen, at the head: the alerts */
	root: HTMLElement;
	alerts: HTMLElement;
	alertIcons: Map<Trouble, HTMLElement>;
	/** how many of them show, how far the alerts' row lifts the line now (0 to 1, eased), and how
	 * far the line rises over a neighbour's alerts it would lie on (interface px, eased) */
	wrong: number;
	stack: number;
	raise: number;
	/** in the world (Space.ts): the speech */
	talkBox: HTMLElement;
	talk: Talk | null;
	/** the line before it, melting until the new one comes out; lines whose characters are flying */
	leaving: Talk | null;
	flying: Talk[];
	/** the line last shown, by its number (`lines`; 0: none), and the thought last taken, by its own */
	said: number;
	thought: number;
	/** a thought waiting for the words over the head to go */
	idea: { words: string; n: number } | null;
	/** this frame: near enough to have words over its head */
	near: boolean;
	/** how far the words stand aside from the top row or a card (screen right, interface px), and
	 * whether they are in the way with no room to stand aside */
	aside: number;
	blocked: boolean;
	/** this frame: on screen, the crown (interface px) and the figure's size there */
	shown: boolean;
	x: number;
	y: number;
	size: number;
	/** this frame: the crown in the world, its depth from the camera and the interface px a metre
	 * spans across the view there */
	head: THREE.Vector3;
	depth: number;
	across: number;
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
	private readonly lines = new Map<EntityId, { words: string; n: number; to: Member[] }>();
	// each islander's latest new plan, numbered as heard, and the plan it last had
	private readonly thoughts = new Map<EntityId, { words: string; n: number }>();
	private readonly plans = new Map<EntityId, string>();
	private heardLines = 0;
	private frame = 0;
	private arranged = 0;
	// when the alerts last settled (`stack`), the clock of the line's ease
	private stacked = 0;
	// the interface's size this frame (interface px)
	private w = 0;
	private h = 0;
	/** Whether words show over a head (last frame): the interface reads what they keep clear of. */
	speaking = false;
	constructor( parent: Element, shared: UiShared, camera: THREE.PerspectiveCamera ) {

		this.shared = shared;
		this.space = new Space( camera );
		this.root = el( 'div', 'pl-people', parent );
		this.world = el( 'div', 'pl-space', this.root );
		shared.game.listen( ( e ) => {

			if ( e.kind === 'said' && e.who !== 'player' && e.words !== undefined ) this.lines.set( e.who, { words: e.words.replace( LAST_STOP, '' ), n: ++ this.heardLines, to: e.all ? [] : e.to.filter( ( id ) => id !== e.who ) } );
			// (a thought is a plan that changed)
			if ( e.kind === 'planned' ) {

				if ( this.plans.get( e.who ) !== e.text ) this.thoughts.set( e.who, { words: e.text, n: ++ this.heardLines } );
				this.plans.set( e.who, e.text );

			}

		} );

	}

	/** A new simulation (start, load): every mark starts over. */
	reset(): void {

		for ( const m of this.marks.values() ) this.drop( m );
		this.marks.clear();
		this.lines.clear();
		this.thoughts.clear();
		this.plans.clear();

	}

	/** Where an islander's head is this frame, or null when off screen. */
	head( id: EntityId ): HeadPoint | null {

		const m = this.marks.get( id );
		return m && m.shown ? { x: m.x, y: m.y, size: m.size, depth: m.depth } : null;

	}

	/** How far the icons over an islander's head reach to either side of it (interface px). */
	reach( id: EntityId ): number {

		const m = this.marks.get( id );
		return m && m.wrong > 0 ? m.wrong * this.icon( m ) * ( 1 + ICON_GAP ) / 2 : 0;

	}

	/** The islanders on screen now, left to right (the listeners of words to everyone), or only those
	 * of `among` (the listeners named). */
	inView( among?: readonly EntityId[] ): EntityId[] {

		return [ ...this.marks.values() ].filter( ( m ) => m.shown && ( ! among || among.includes( m.id ) ) ).sort( ( a, b ) => a.x - b.x ).map( ( m ) => m.id );

	}

	update(): void {

		const shared = this.shared, sim = shared.game.sim, frame = ++ this.frame;
		// the interface's size in its own pixels (the window's, over its scale)
		const w = this.w = innerWidth / shared.k, h = this.h = innerHeight / shared.k;
		this.space.update( w, h );
		for ( const v of sim.state.villagers ) {

			let m = this.marks.get( v.id );
			if ( ! m ) this.marks.set( v.id, m = this.mark( v ) );
			m.seen = frame;
			this.place( m, w, h );
			m.near = m.size >= FAR || shared.selected === v.id;
			flag( m.root, 'hidden', ! m.shown );
			flag( m.talkBox, 'hidden', ! m.shown || ! m.near || m.blocked );
			if ( m.shown && m.near ) css( m.talkBox, '--far', this.farness( m ).toFixed( 2 ) );
			if ( m.shown ) css( m.root, 'transform', `translate(${ m.x.toFixed( 1 ) }px,${ m.y.toFixed( 1 ) }px)` );
			this.alerts( m, v );
			this.talking( m, v );
			if ( ! m.talk && ! m.leaving ) m.raise = 0;

		}
		this.stacked = shared.now;
		for ( const [ id, m ] of this.marks ) {

			if ( m.seen === frame ) continue;
			this.drop( m );
			this.marks.delete( id );

		}
		// the words in the air, after every head is placed (they fly to heads)
		for ( const m of this.marks.values() ) this.fly( m );
		this.arrange();

	}

	private mark( v: Villager ): Mark {

		const root = el( 'div', 'pl-person', this.root );
		const alerts = el( 'div', 'pl-alerts', root );
		const talkBox = el( 'div', 'pl-talk', this.world );
		if ( ! this.plans.has( v.id ) ) this.plans.set( v.id, v.mind.plan );
		return { id: v.id, root, alerts, alertIcons: new Map(), wrong: 0, stack: troubles( v ).length > 0 ? 1 : 0, raise: 0, talkBox, talk: null, leaving: null, flying: [], said: this.lines.get( v.id )?.n ?? 0,
			thought: this.thoughts.get( v.id )?.n ?? 0, idea: null, near: false, aside: 0, blocked: false, shown: false, x: 0, y: 0, size: 0, head: new THREE.Vector3(), depth: 0, across: 1, seen: 0 };

	}

	private drop( m: Mark ): void {

		m.root.remove();
		m.talkBox.remove();

	}

	// The islander's crown on screen (interface px), the figure's size there and the crown in the
	// world, as drawn.
	private place( m: Mark, w: number, h: number ): void {

		m.shown = false;
		if ( ! this.shared.game.crown( m.id, m.head ) ) return;
		const space = this.space;
		if ( ! space.project( m.head, _c ) ) return;
		m.x = _c.x;
		m.y = _c.y;
		m.depth = _c.z;
		m.across = space.pixelsPerMetre( m.depth );
		// (its standing height as seen from here, from its feet: the same however it stands; a camera
		// right overhead sees the figure from its head, so kept from shrinking to nothing)
		const height = this.shared.game.figureHeight( m.id );
		m.size = 0.3 * m.across * height;
		if ( this.shared.game.anchor( m.id, _w ) && space.project( _w, _a ) && space.project( _w.setY( _w.y + height ), _b ) ) m.size = Math.max( Math.abs( _a.y - _b.y ), m.size );
		m.shown = m.x > - 100 && m.x < w + 100 && m.y > - 100 && m.y < h + 100;

	}

	// the air between the layers, an alert's icon, and the bottom of the line over the crown
	// (interface px), from the figure's size on screen: on the head, or on the alerts' row
	private gap( m: Mark ): number {

		return within( GAP.share * m.size, GAP );

	}

	private icon( m: Mark ): number {

		return within( ALERT.share * m.size, ALERT );

	}

	private wordsAt( m: Mark ): number {

		return this.gap( m ) + m.stack * ( this.icon( m ) + this.gap( m ) ) + m.raise;

	}

	// A character in the world: its middle at `centre`, its x and y (down) along `ax` and `ay`
	// (unit vectors), `size` metres to an em.
	private glyph( e: HTMLElement, centre: THREE.Vector3, ax: THREE.Vector3, ay: THREE.Vector3, size: number ): void {

		this.space.place( e, centre, _a.copy( ax ).multiplyScalar( size / GLYPH ), _b.copy( ay ).multiplyScalar( size / GLYPH ), GLYPH, GLYPH );

	}

	// What is wrong with an islander, over their head: an icon each, in the fixed order, in their slot.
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
		// the line over them settles to its new place (at once while unseen)
		const target = now.length > 0 ? 1 : 0, dt = Math.min( Math.max( this.shared.now - this.stacked, 0 ), 100 );
		m.stack = m.shown ? target + ( m.stack - target ) * Math.exp( - dt / SETTLE ) : target;
		if ( Math.abs( m.stack - target ) < 0.002 ) m.stack = target;
		if ( now.length === 0 || ! m.shown ) return;
		const icon = this.icon( m );
		css( m.alerts, '--icon', `${ icon.toFixed( 1 ) }px` );
		css( m.alerts, '--gap', `${ ( ICON_GAP * icon ).toFixed( 1 ) }px` );
		css( m.alerts, 'bottom', `${ this.gap( m ).toFixed( 1 ) }px` );

	}

	// Words over heads, each in its own slot. Words never climb over each other (a word far over a head
	// reads as no one's), so one spot holds one thing at a time. A line is placed once, when it would
	// come out: those out already, and the selected islander's, keep their places; one whose place is
	// taken waits, its coming out put off, until the place is clear, and after WAIT goes only to 近事
	// (UiShared looks `crowd`: 'wait'; 'drop' gives it up at once). Words said waiting for thoughts
	// make the thoughts melt at once: words said first; waiting for words said before them, they have
	// those hold only HOLD, so the lines of a talk come out in the order they were said. Two lines out
	// that come to lie over each other as their islanders walk together: the thought, else the later
	// line, melts at once (it is in 近事). A line in the way of the top row, a card or the screen's top
	// stands aside by at most a character, else it does not show while it is in the way.
	private arrange(): void {

		const now = this.shared.now, dt = Math.min( Math.max( now - this.arranged, 0 ), 100 );
		this.arranged = now;
		const talking = [ ...this.marks.values() ].filter( ( m ) => m.shown && m.near && ( m.talk || m.leaving ) );
		this.speaking = talking.length > 0;
		if ( ! this.speaking ) return;
		// (and the screen's top edge)
		const avoid = [ ...this.shared.keepClear, { x0: - 1e4, x1: 1e4, y0: - 1e4, y1: 4 } ];
		const selected = this.shared.selected;
		// the alerts' rows on screen: a line that would lie on another's rises over it, by at most a row
		const rows = [ ...this.marks.values() ].filter( ( m ) => m.shown && m.wrong > 0 ).map( ( m ) => {

			const reach = this.reach( m.id ), gap = this.gap( m );
			return { m, x0: m.x - reach, x1: m.x + reach, y0: m.y - gap - this.icon( m ), y1: m.y - gap };

		} );
		const settle = 1 - Math.exp( - dt / SETTLE );
		for ( const m of talking ) {

			const main = m.talk ?? m.leaving!, own = this.box( m, main, m.aside, 0 ), most = this.icon( m ) + 2 * this.gap( m );
			let rise = 0;
			for ( const r of rows ) if ( r.m !== m && own.x0 < r.x1 && own.x1 > r.x0 && own.y0 < r.y1 && own.y1 > r.y0 ) rise = Math.max( rise, own.y1 - r.y0 + this.gap( m ) );
			const target = rise <= most ? rise : 0;
			m.raise += ( target - m.raise ) * settle;

		}
		// what is out first (by when it came out), then what waits (the selected islander's first)
		const rank = ( m: Mark ) => {

			const t = m.talk;
			return ! t || t.clear ? - 1e15 + ( t?.start ?? 0 ) : ( m.id === selected ? - 1e14 : 0 ) + t.start;

		};
		talking.sort( ( a, b ) => rank( a ) - rank( b ) );
		const placed: { x0: number; x1: number; y0: number; y1: number; m: Mark; talk: Talk }[] = [];
		for ( const m of talking ) {

			const main = m.talk ?? m.leaving!;
			// aside from what it is in the way of, the least way, at most a character
			const box = this.box( m, main, 0 ), most = this.lineSize( m, main ) * TALK_ADVANCE;
			let ax = 0, blocked = false;
			for ( const r of avoid ) {

				if ( box.x1 + ax <= r.x0 || box.x0 + ax >= r.x1 || box.y1 <= r.y0 || box.y0 >= r.y1 ) continue;
				const left = r.x0 - box.x1 - 4, right = r.x1 - box.x0 + 4;
				const step = - left < right ? left : right;
				if ( Math.abs( ax + step ) > most ) blocked = true;
				else ax += step;

			}
			m.aside += ( ax - m.aside ) * 0.35;
			if ( blocked !== m.blocked ) {

				m.blocked = blocked;
				flag( m.talkBox, 'hidden', blocked );

			}
			if ( blocked ) continue;
			if ( m.leaving ) placed.push( { ...this.box( m, m.leaving, m.aside ), m, talk: m.leaving } );
			const talk = m.talk;
			if ( ! talk ) continue;
			const own = this.box( m, talk, m.aside );
			if ( ! talk.clear ) {

				const blocking = placed.filter( ( p ) => own.x0 < p.x1 && own.x1 > p.x0 && own.y0 < p.y1 && own.y1 > p.y0 );
				if ( blocking.length > 0 ) {

					// words said make thoughts in their way melt; what is melting (its own line before
					// too) is waited for, never given up for
					if ( ! talk.idea ) for ( const p of blocking ) {

						if ( p.talk.idea && ! p.talk.out ) this.melt( p.talk, true );
						// (words said before, once they could be read: a talk's next line answers them)
						else if ( ! p.talk.idea ) p.talk.until = Math.min( p.talk.until, p.talk.start + ( p.talk.chars.length - 1 ) * POP_EVERY + HOLD );

					}
					const passing = blocking.every( ( p ) => p.talk.out );
					if ( ! passing ) talk.waited += dt;
					const giveUp = ! passing && ( this.shared.looks.crowd === 'drop' || talk.waited > WAIT );
					if ( giveUp ) {

						clear( talk );
						m.talk = null;
						continue;

					}
					// its coming out put off by a frame at a time
					const late = now + AHEAD - talk.start;
					if ( late > 0 ) {

						talk.start += late;
						talk.until += late;

					}
					continue;

				}
				talk.clear = true;

			} else if ( ! talk.out ) for ( const p of placed ) {

				// two lines out that came to lie over each other as their islanders walked together:
				// a thought gives way to words said, else the later line to the earlier
				if ( p.m === m || p.talk.out || own.x0 >= p.x1 || own.x1 <= p.x0 || own.y0 >= p.y1 || own.y1 <= p.y0 ) continue;
				this.melt( p.talk.idea && ! talk.idea ? p.talk : talk, true );
				if ( talk.out ) break;

			}
			placed.push( { ...own, m, talk } );

		}

	}

	// A line's box on screen in its slot (interface px), stood aside by x (risen as it is, or by `raise`).
	private box( m: Mark, talk: Talk, x: number, raise = m.raise ): { x0: number; x1: number; y0: number; y1: number } {

		const size = this.lineSize( m, talk ), n = Math.max( talk.chars.length, 1 ), per = perLine( talk );
		const half = Math.min( n, per ) * TALK_ADVANCE * size / 2;
		const high = ( ( Math.ceil( n / per ) - 1 ) * TALK_LEADING + 2 * TALK_BASE ) * size;
		const y1 = m.y - this.wordsAt( m ) + m.raise - raise;
		return { x0: m.x + x - half, x1: m.x + x + half, y0: y1 - high, y1 };

	}

	// the size of a line's characters (interface px): the words' size, a thought's smaller in its look
	private lineSize( m: Mark, talk: Talk ): number {

		const size = this.wordSize( m );
		return talk.idea ? Math.max( size * IDEA[ talk.idea ].size, THOUGHT_LEAST ) : size;

	}

	// how far off an islander stands, 0 at the game's distance and nearer to 1 at the farthest that
	// has words (its figure's size on screen)
	private farness( m: Mark ): number {

		return Math.min( Math.max( ( 44 - m.size ) / 24, 0 ), 1 );

	}

	// the size of the words over the head, from the figure's size on screen, within WORD's least and
	// most: at the game's distance words at its share are too small to read
	private wordSize( m: Mark ): number {

		return within( WORD.share * m.size, WORD );

	}

	// Speech over the head: a new line pops out a character at a time, holds, then melts or flies to
	// whom it was said to. A line still showing melts quickly, drawn as it goes until the new one
	// comes out (`leaving`); a new line that has not come out yet gives way to a newer one, which
	// comes out when it would have. A thought waits for the words to go, and gives way to words said
	// and to a newer thought.
	private talking( m: Mark, v: Villager ): void {

		const now = this.shared.now, line = this.lines.get( v.id ), idea = this.thoughts.get( v.id );
		if ( idea && idea.n !== m.thought ) {

			m.thought = idea.n;
			m.idea = idea;

		}
		if ( line && line.n !== m.said ) {

			m.said = line.n;
			this.begin( m, line.words, line.to, null );

		} else if ( m.idea && ( ! m.talk || m.talk.idea ) && m.flying.every( ( f ) => now >= f.leftAll ) ) {

			this.begin( m, this.cut( m.idea.words ), [], this.shared.looks.thought );
			m.idea = null;

		}
		if ( m.leaving && ( ! m.talk || now >= m.talk.start ) ) {

			clear( m.leaving );
			m.leaving = null;

		}
		if ( m.leaving ) this.say( m, m.leaving );
		const talk = m.talk;
		if ( ! talk ) return;
		if ( ! talk.out && now >= talk.until ) {

			// words to some fly to them, from where they can be seen; the rest melt
			if ( talk.to.length > 0 && m.shown && m.near && ! m.blocked && this.launch( m, talk ) ) {

				m.flying.push( talk );
				m.talk = null;
				return;

			}
			this.melt( talk );

		}
		if ( talk.out && now >= talk.gone ) {

			clear( talk );
			m.talk = null;
			return;

		}
		this.say( m, talk );

	}

	// A new line, or thought, over the head: the one showing melts quickly first, and the characters
	// of a line still waiting to fly melt where they stand.
	private begin( m: Mark, words: string, to: Member[], idea: Talk[ 'idea' ] ): void {

		const now = this.shared.now, old = m.talk;
		for ( const f of m.flying ) if ( f.cut === 0 ) f.cut = now;
		let start = now;
		if ( old && now < old.start ) {

			clear( old );
			start = old.start;

		} else if ( old ) {

			if ( ! old.out ) {

				this.melt( old, true );
				start = now + YIELD;

			}
			if ( m.leaving ) clear( m.leaving );
			m.leaving = old;

		}
		const chars = Array.from( idea === 'paren' ? t( 'talk.thought', { words } ) : words );
		const span = ( c: string ) => el( 'span', `pl-glyph${ idea ? ` thought ${ idea }` : '' }`, m.talkBox, c );
		// (small words from afar take longer to read: up to a third longer)
		const hold = ( idea ? this.shared.looks.hold : HOLD + HOLD_PER_CHAR * chars.length ) * ( 1 + FAR_HOLD * this.farness( m ) );
		const trail = idea === 'trail' ? [ '○', '○' ].map( ( c ) => el( 'span', `pl-glyph thought ${ idea }`, m.talkBox, c ) ) : [];
		m.talk = { chars: chars.map( span ), trail, idea, to: idea ? [] : to, flew: 0, leftAll: 0, flights: [], cut: 0,
			start, until: start + ( chars.length - 1 ) * ( idea ? TYPE_EVERY : POP_EVERY ) + hold, out: false, melted: 0, gone: 0, quick: false, clear: false, waited: 0 };

	}

	// A plan's first words: up to the looks' count of characters, cut after a pause in it where
	// one comes late enough, else at the count, with an ellipsis where it was cut.
	private cut( words: string ): string {

		const chars = Array.from( words.trim() ), most = this.shared.looks.chars;
		if ( chars.length <= most ) return chars.join( '' );
		let end = most;
		for ( let i = most; i >= Math.ceil( most * 0.6 ); i -- ) if ( BREAK.test( chars[ i ] ) ) {

			end = i;
			break;

		}
		return chars.slice( 0, end ).join( '' ) + t( 'talk.more' );

	}

	// The centre of a line's character q in its slot, in the world, into `out`.
	private slot( m: Mark, talk: Talk, q: number, out: THREE.Vector3 ): THREE.Vector3 {

		const space = this.space, size = this.lineSize( m, talk ) / m.across, n = talk.chars.length, per = perLine( talk ), lines = Math.ceil( n / per );
		const line = Math.floor( q / per ), col = q % per, inLine = Math.min( per, n - line * per );
		return out.copy( m.head ).addScaledVector( space.up, this.wordsAt( m ) / m.across + ( ( lines - line - 1 ) * TALK_LEADING + TALK_BASE ) * size )
			.addScaledVector( space.right, m.aside / m.across + ( col - ( inLine - 1 ) / 2 ) * TALK_ADVANCE * size );

	}

	// A line's characters over the head, as far as it has come out (or melted) now; a thought typed
	// out in its look.
	private say( m: Mark, talk: Talk ): void {

		const now = this.shared.now;
		if ( talk.chars.length === 0 || ! m.shown || ! m.near ) return;
		// (a thought from afar is less dim: up to half way to words said)
		const look = talk.idea ? IDEA[ talk.idea ] : { size: 1, alpha: 1 }, alpha = look.alpha + ( 1 - look.alpha ) * 0.5 * this.farness( m );
		const space = this.space, size = this.lineSize( m, talk ) / m.across;
		// where each character comes from: the mouth
		_q.copy( m.head ).addScaledVector( space.up, - MOUTH );
		const every = talk.idea ? TYPE_EVERY : POP_EVERY;
		const melting = ( q: number ) => talk.out ? smooth( Math.min( Math.max( talk.quick ? ( now - talk.melted ) / YIELD : ( now - talk.melted - q * MELT_EVERY ) / MELT, 0 ), 1 ) ) : 0;
		talk.chars.forEach( ( s, q ) => {

			this.slot( m, talk, q, _p );
			const popped = Math.min( Math.max( ( now - talk.start - q * every ) / ( talk.idea ? TYPE : POP ), 0 ), 1 );
			if ( popped <= 0 ) {

				css( s, 'opacity', '0' );
				return;

			}
			let opacity: number, yaw = 0, scale = 1, blur = 0;
			const side = q % 2 ? 1 : - 1;
			if ( talk.idea ) {

				// typed: it fades in where it stands, rising a hair
				opacity = popped * alpha;
				_p.addScaledVector( space.up, ( 1 - popped ) * - 3 / m.across );

			} else {

				// out of the mouth, small and edge on, swinging open to face the viewer (overshooting a little)
				const e = backOut( popped );
				_p.lerpVectors( _q, _p, e );
				opacity = Math.min( 1, popped / 0.55 );
				yaw = side * ( 1 - e ) * 1.4;
				scale = 0.3 + 0.7 * e;

			}
			const g = melting( q );
			if ( g > 0 ) {

				// melting: rising a little, turning aside and blurring as it fades
				_p.addScaledVector( space.up, 8 * g / m.across );
				opacity *= 1 - g;
				yaw += side * 0.9 * g;
				blur = 2 * g;

			}
			space.facing( yaw, 0, 0, _gx, _gy );
			this.glyph( s, _p, _gx, _gy, size * scale );
			css( s, 'opacity', opacity.toFixed( 3 ) );
			css( s, 'filter', blur > 0.01 ? `blur(${ ( blur * GLYPH / Math.max( this.wordSize( m ) * look.size * scale, 1 ) ).toFixed( 1 ) }px)` : 'none' );

		} );
		// a thought's trail: two small rings under the words, smaller toward the head
		if ( talk.trail.length === 0 ) return;
		const g = melting( 0 ), shown = Math.min( Math.max( ( now - talk.start ) / POP, 0 ), 1 );
		_c.copy( m.head ).addScaledVector( space.up, this.wordsAt( m ) / m.across ).addScaledVector( space.right, m.aside / m.across );
		space.facing( 0, 0, 0, _gx, _gy );
		talk.trail.forEach( ( s, q ) => {

			_p.copy( _c ).addScaledVector( space.up, - ( 0.3 + 0.5 * q ) * size ).addScaledVector( space.right, - ( 0.4 + 0.3 * q ) * size );
			this.glyph( s, _p, _gx, _gy, size * ( 0.6 - 0.2 * q ) );
			css( s, 'opacity', ( look.alpha * shown * ( 1 - g ) ).toFixed( 3 ) );

		} );

	}

	// Words to some take flight: the line cut into runs across its listeners left to right as they
	// stand on screen now (the player at the speak bar, under the middle), each run's characters
	// leaving one after another, each flight as long as its way. False with nobody to fly to.
	private launch( m: Mark, talk: Talk ): boolean {

		const n = talk.chars.length, w = this.w;
		const xOf = ( to: Member ): number | null => {

			if ( to === 'player' ) return w / 2;
			const other = this.marks.get( to );
			return other?.shown ? other.x : this.shared.game.anchor( to, _w ) && this.space.project( _w, _c ) ? _c.x : null;

		};
		const listeners = talk.to.map( ( to ) => ( { to, x: xOf( to ) } ) ).filter( ( l ) => l.x !== null ).sort( ( a, b ) => a.x! - b.x! );
		if ( listeners.length === 0 || n === 0 ) return false;
		const runs = Math.min( listeners.length, n );
		const firstOf = ( r: number ) => Math.ceil( r * n / runs );
		const rnd = hashed( talk.start );
		talk.flew = this.shared.now;
		talk.out = true;
		talk.flights = talk.chars.map( ( _, q ) => {

			const r = Math.floor( q * runs / n ), to = listeners[ runs === listeners.length ? r : Math.round( r * ( listeners.length - 1 ) / Math.max( 1, runs - 1 ) ) ].to;
			this.slot( m, talk, q, _p );
			this.space.project( _p, _a );
			const end = this.endOf( to, _a.x, _a.y, _b ), way = end ? Math.hypot( end.x - _a.x, end.y - _a.y ) : 0;
			return { to, delay: ( q - firstOf( r ) ) * FLY_EVERY, dur: within( FLY.base + FLY.perPx * way, FLY ) * ( 1 + 0.08 * rnd( q, 1 ) ),
				bow: Math.min( 0.3 * way, 110 ) * ( 0.8 + 0.3 * rnd( q, 2 ) ), sway: 4 + 3 * Math.abs( rnd( q, 3 ) ), turns: 1 + 0.4 * rnd( q, 4 ), phase: Math.PI * rnd( q, 5 ) };

		} );
		talk.gone = talk.flew + Math.max( ...talk.flights.map( ( f ) => f.delay + f.dur ) );
		talk.leftAll = talk.flew + Math.max( ...talk.flights.map( ( f ) => f.delay ) );
		return true;

	}

	// Where a flight to `to` ends this frame, leaving from ( x, y ): on screen (interface px) into
	// `out` (x, y, and z its depth, m), with the size it ends at (interface px) and whether it fades
	// short of a listener off screen; null with no listener drawn.
	private endOf( to: Member, x: number, y: number, out: THREE.Vector3 ): { x: number; y: number; depth: number; size: number; away: boolean } | null {

		if ( to === 'player' ) return { x: this.w / 2, y: this.h - BAR.up, depth: BAR.depth, size: 12, away: false };
		const other = this.marks.get( to );
		if ( other?.shown && other.x > 0 && other.x < this.w && other.y > 0 && other.y < this.h ) {

			// into the head, a little under its top
			return { x: other.x, y: other.y + 0.07 * other.size, depth: other.depth, size: 0.45 * this.wordSize( other ), away: false };

		}
		// off screen: a short way toward them, fading (behind the camera: up, fading)
		if ( ! this.shared.game.anchor( to, _w ) ) return null;
		if ( ! this.space.project( _w, out ) ) return { x, y: y - AWAY.most / 2, depth: 0, size: 10, away: true };
		const dx = out.x - x, dy = out.y - y, l = Math.hypot( dx, dy ) || 1, go = Math.min( AWAY.share * l, AWAY.most );
		return { x: x + dx / l * go, y: y + dy / l * go, depth: Math.max( out.z, 1 ), size: 10, away: true };

	}

	// The characters of lines flying to whom they were said to: each waits in its slot until its
	// turn, then flies an arc bowing upward to its listener's head (following it as it walks), and
	// sinks in, shrinking and fading; toward one off screen it fades on the way. A newer line cuts
	// short those still waiting: they melt where they stand.
	private fly( m: Mark ): void {

		const now = this.shared.now, space = this.space;
		for ( let i = m.flying.length - 1; i >= 0; i -- ) {

			const talk = m.flying[ i ];
			if ( now >= talk.gone || ! m.shown || ! m.near ) {

				clear( talk );
				m.flying.splice( i, 1 );
				continue;

			}
			const size = this.wordSize( m );
			talk.chars.forEach( ( s, q ) => {

				const f = talk.flights[ q ], left = talk.flew + f.delay;
				this.slot( m, talk, q, _p );
				if ( now < left || ( talk.cut > 0 && talk.cut < left ) ) {

					// in its slot until it leaves, or melting there once a newer line cut it short
					const g = talk.cut > 0 && talk.cut < left ? Math.min( ( now - talk.cut ) / YIELD, 1 ) : 0;
					space.facing( 0, 0, 0, _gx, _gy );
					this.glyph( s, _p, _gx, _gy, size / m.across );
					css( s, 'opacity', ( 1 - g ).toFixed( 3 ) );
					css( s, 'filter', 'none' );
					return;

				}
				const u = Math.min( ( now - left ) / f.dur, 1 );
				space.project( _p, _a );
				const x0 = _a.x, y0 = _a.y, end = this.endOf( f.to, x0, y0, _b );
				if ( ! end || u >= 1 ) {

					css( s, 'opacity', '0' );
					return;

				}
				// along the arc, eased, bowing upward; the last of it sinking into the head
				const a = ease( Math.min( u / ( 1 - SINK ), 1 ) ), b = u < 1 - SINK ? 0 : ( u - ( 1 - SINK ) ) / SINK;
				const cx = ( end.x - x0 ) / 3, cy = ( end.y - y0 ) / 3;
				const p = along( [ x0, y0 ], [ x0 + cx, y0 + cy - f.bow ], [ end.x - cx, end.y - cy - f.bow ], [ end.x, end.y ], a, _f );
				const tl = Math.hypot( p.tx, p.ty ) || 1, sw = swing( a, f.turns, f.phase ), d = f.sway * sw;
				const px = size + ( end.size - size ) * a - 0.4 * end.size * b;
				const opacity = end.away ? 1 - a : ( 1 - 0.3 * a ) * ( 1 - b );
				// from the speaker's depth to the listener's, even in the log of the depth (fading short of
				// one out of sight, at the speaker's)
				const depth = end.depth > 0 ? m.depth * ( end.depth / m.depth ) ** a : m.depth;
				space.unproject( p.x - p.ty / tl * d, p.y + p.tx / tl * d, depth, _c );
				space.facing( 0.7 * sw, 0, 0.12 * sw, _gx, _gy );
				this.glyph( s, _c, _gx, _gy, Math.max( px, 1 ) / space.pixelsPerMetre( depth ) );
				css( s, 'opacity', Math.max( opacity, 0 ).toFixed( 3 ) );
				css( s, 'filter', 'none' );

			} );

		}

	}

	private melt( talk: Talk, quick = false ): void {

		talk.out = true;
		talk.quick = quick;
		talk.melted = this.shared.now;
		talk.gone = this.shared.now + ( quick ? YIELD : MELT + MELT_EVERY * talk.chars.length );

	}

}

// a value at a share within its least and most
function within( v: number, r: { least: number; most: number } ): number {

	return Math.min( Math.max( v, r.least ), r.most );

}

// a fixed hash of a line and a character, -1 to 1: each flight a little different, the same each time
function hashed( seed: number ): ( i: number, j: number ) => number {

	return ( i, j ) => {

		const v = Math.sin( ( ( seed % 9973 ) * 977 + i * 131 + j * 17.3 ) * 12.9898 ) * 43758.5453;
		return 2 * ( v - Math.floor( v ) ) - 1;

	};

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
	talk.trail.forEach( ( s ) => s.remove() );

}
