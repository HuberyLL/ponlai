import * as THREE from 'three/webgpu';
import type { RecordEntry } from '../Chronicle.ts';
import { clockWords } from './clock.ts';
import { css, el, flag, text } from './dom.ts';
import type { Flight } from './Flight.ts';
import type { Focus } from './Focus.ts';
import { t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// 近事: what was said today and what each islander came to mean to do, in the bottom left corner.
//
// 近事 (docs/design/ui.md, 近事): the day's words, the islanders' and the player's, and each
// islander's intents as they change (not the same words again), a row each, to read back what was
// said. Nothing else comes here: the events (Events.ts) tell what happened, the record (Record.ts)
// keeps it all and every earlier day. A row is who (the player: 你), whom it was said to (small and
// dim: 对阿青, 对岛主; none when said to everyone near) and the words, cut with an ellipsis; an
// intent's words are smaller, cooler and dimmer, as a thought over a head is, and its row has no
// whom. Rows of one speaker in a row stand under one name, and the same words said again to the
// same listeners are one row with ×N.
//
// At rest the last REST rows show, the older dimmer, over a light veil (ui.css); once the island has
// been quiet for QUIET they fold away, leaving only the title and today's count. The pointer on it
// opens it upward to the whole day with each row's time, light; the wheel scrolls it (the camera
// keeps still), and a new row keeps the place of a player reading higher up. The pointer on a row
// shows its words whole. A click on a row takes the camera to the islander who said it and selects
// them. A new day starts empty.
//
// Rules: it reads the record's entries (game.record: the words and intents as the simulation's
// events left them, in order), so a game loaded mid-day shows that day's rows; it changes nothing.
// What ages reads the game's clock, so a paused game holds the corner still and a page loaded paused
// (the test mode, a new game) shows nothing. It writes the DOM only where a row came or changed, and
// reads the layout only when a row comes while it is open.

/** rows at rest, and the most a day keeps */
const REST = 6, KEPT = 400;
/** game seconds without a new row before the rest folds to the title (an hour) */
const QUIET = 3600;

interface Row {
	tick: number;
	/** who said it (an islander, or the player), and whom to (`all`: everyone) */
	who: string;
	to: string;
	words: string;
	intent: boolean;
	count: number;
	root: HTMLButtonElement;
}

export class TalkLog {

	readonly root: HTMLElement;
	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly flight: Flight;
	private readonly title: HTMLElement;
	private readonly total: HTMLElement;
	private readonly scroll: HTMLElement;
	private readonly list: HTMLElement;
	private rows: Row[] = [];
	// the record's entries read so far, the day shown, and each islander's last intent
	private seen = 0;
	private day = 0;
	private readonly intents = new Map<string, string>();
	private open = false;
	private folded = false;
	private lead: Row | null = null;

	constructor( parent: Element, shared: UiShared, focus: Focus, flight: Flight ) {

		this.shared = shared;
		this.focus = focus;
		this.flight = flight;
		const root = this.root = el( 'section', 'pl-talk-log', parent );
		root.setAttribute( 'role', 'log' );
		root.setAttribute( 'aria-label', t( 'talk.log' ) );
		this.title = el( 'div', 'title', root );
		el( 'span', '', this.title, () => t( 'talk.log' ) );
		this.total = el( 'span', 'n pl-num', this.title );
		this.scroll = el( 'div', 'scroll', root );
		this.list = el( 'div', 'rows', this.scroll );
		root.addEventListener( 'pointerenter', () => this.setOpen( true ) );
		root.addEventListener( 'pointerleave', () => this.setOpen( false ) );
		root.addEventListener( 'focusin', () => this.setOpen( true ) );
		root.addEventListener( 'focusout', ( e ) => {

			if ( ! root.contains( e.relatedTarget as Node | null ) ) this.setOpen( false );

		} );

	}

	/** A new simulation: the record is read again from its start. */
	reset(): void {

		this.clear();
		this.seen = 0;
		this.day = 0;
		this.intents.clear();

	}

	private clear(): void {

		for ( const r of this.rows ) r.root.remove();
		this.rows = [];
		this.lead = null;

	}

	private setOpen( open: boolean ): void {

		if ( open === this.open ) return;
		this.open = open;
		flag( this.root, 'open', open );
		this.shape();
		// (open, at the newest)
		if ( open ) this.scroll.scrollTop = this.scroll.scrollHeight;

	}

	/** Per frame: the record's new rows, and the rest's fold, by the game's clock. */
	update(): void {

		const { record, sim } = this.shared.game, entries = record.entries, tick = sim.state.systems.clock.tick;
		const today = record.timeOf( tick ).day;
		if ( entries.length < this.seen ) this.reset();
		if ( today !== this.day ) {

			this.clear();
			this.day = today;

		}
		let came = false;
		for ( ; this.seen < entries.length; this.seen ++ ) {

			const e = entries[ this.seen ];
			if ( e.kind === 'planned' ) {

				const was = this.intents.get( e.who );
				this.intents.set( e.who, e.text ?? '' );
				if ( was === e.text ) continue;

			} else if ( e.kind !== 'said' ) continue;
			if ( record.timeOf( e.tick ).day !== today ) continue;
			this.add( e );
			came = true;

		}
		const last = this.rows.at( - 1 ), folded = ! last || tick - last.tick > QUIET;
		if ( came || folded !== this.folded ) {

			this.folded = folded;
			this.shape();

		}

	}

	// A row for words said or an intent; or one more of the same words to the same listeners.
	private add( e: RecordEntry ): void {

		const shared = this.shared, intent = e.kind === 'planned', words = e.text ?? '';
		const to = intent ? '' : e.to === 'all' || e.to === undefined ? 'all' : e.to === 'player' ? 'player' : e.to.filter( ( id ) => id !== e.who ).join();
		const last = this.rows.at( - 1 );
		if ( last && ! intent && ! last.intent && last.who === e.who && last.to === to && last.words === words ) {

			last.count ++;
			text( last.root.querySelector( '.x' )!, `×${ last.count }` );
			last.tick = e.tick;
			return;

		}
		// (the scroll's place, read before the row goes in: at the newest, it follows)
		const follow = this.open && this.scroll.scrollHeight - this.scroll.scrollTop - this.scroll.clientHeight < 4;
		const player = e.who === 'player', head = ! last || last.who !== e.who;
		const root = el( 'button', `row ${ intent ? 'intent' : player ? 'player' : 'said' }${ head ? '' : ' cont' }`, this.list );
		root.type = 'button';
		const time = shared.game.record.timeOf( e.tick ), clock = clockWords( time.hour, time.minute, shared.game.settings.choice( 'clock' ) );
		el( 'span', 't pl-num', root, `${ clock.half ? `${ clock.half } ` : '' }${ clock.digits }` );
		const name = player ? t( 'talk.you' ) : shared.personName( e.who );
		el( 'span', 'who', root, name );
		const named = to === 'all' || to === '' ? [] : to === 'player' ? [ shared.game.sim.state.systems.names.player ] : to.split( ',' ).map( ( id ) => id === 'player' ? shared.game.sim.state.systems.names.player : shared.personName( id ) );
		const whom = named.length > 0 ? t( 'talk.to', { names: named.join( t( 'list.and' ) ) } ) : '';
		if ( whom ) el( 'span', 'to', root, whom );
		el( 'span', 'w', root, words );
		el( 'span', 'x pl-num', root );
		root.setAttribute( 'aria-label', [ name, whom, words ].filter( Boolean ).join( ' ' ) );
		const row: Row = { tick: e.tick, who: e.who, to, words, intent, count: 1, root };
		root.addEventListener( 'click', ( ev ) => {

			this.look( row );
			if ( ev.detail > 0 ) root.blur();

		} );
		this.rows.push( row );
		while ( this.rows.length > KEPT ) this.rows.shift()!.root.remove();
		requestAnimationFrame( () => flag( root, 'in', true ) );
		if ( follow ) this.scroll.scrollTop = this.scroll.scrollHeight;

	}

	// take the camera to the islander who said it, and select them
	private look( row: Row ): void {

		const { game } = this.shared, at = new THREE.Vector3();
		if ( row.who === 'player' || ! game.sim.villager( row.who ) || ! game.anchor( row.who, at ) ) return;
		at.y += 0.9;
		this.flight.go( at );
		const s = this.focus.subject( 'person', row.who );
		if ( this.focus.selected?.key !== s.key ) this.focus.select( s );

	}

	// which rows show: open, the whole day; at rest the last REST, the older dimmer, or none once
	// folded; the first row shown names its speaker even inside a run
	private shape(): void {

		const n = this.rows.length, rest = ! this.open;
		this.rows.forEach( ( r, i ) => {

			const back = n - 1 - i, shown = ! rest || ( ! this.folded && back < REST );
			flag( r.root, 'gone', ! shown );
			css( r.root, '--step', String( rest ? back : 0 ) );
			r.root.tabIndex = shown ? 0 : - 1;

		} );
		const first = rest ? this.rows[ Math.max( n - REST, 0 ) ] ?? null : this.rows[ 0 ] ?? null;
		if ( this.lead !== first ) {

			if ( this.lead ) flag( this.lead.root, 'lead', false );
			if ( first ) flag( first.root, 'lead', true );
			this.lead = first;

		}
		text( this.total, String( n ) );
		flag( this.root, 'any', n > 0 && ( this.open || ! this.folded ) );
		flag( this.root, 'folded', n > 0 && this.folded && ! this.open );

	}

}
