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
// It reads the record's entries (game.record), so a game loaded mid-day shows that day's rows. What
// ages reads the game's clock, so a paused game holds the corner still and a page loaded paused
// shows nothing. It writes the DOM only where a row came or changed, and reads the layout only when
// a row comes while it is open.
//
// The same words said again to the same listeners are one row with ×N. A new row keeps the place of
// a player reading higher up.

/** rows at rest, and the most a day keeps */
const REST = 6, KEPT = 400;
/** game seconds without a new row before the rest folds to the title (an hour) */
const QUIET = 3600;

interface Row {
	tick: number;
	/** `to`: `all` is everyone */
	who: string;
	to: string;
	words: string;
	plan: boolean;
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
	private seen = 0;
	private day = 0;
	private readonly plans = new Map<string, string>();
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

	/** For a new simulation: the record is read again from its start. */
	reset(): void {

		this.clear();
		this.seen = 0;
		this.day = 0;
		this.plans.clear();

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
		if ( open ) this.scroll.scrollTop = this.scroll.scrollHeight;

	}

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

				const was = this.plans.get( e.who );
				this.plans.set( e.who, e.text ?? '' );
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

	private add( e: RecordEntry ): void {

		const shared = this.shared, plan = e.kind === 'planned', words = e.text ?? '';
		const to = plan ? '' : e.to === 'all' || e.to === undefined ? 'all' : e.to === 'player' ? 'player' : e.to.filter( ( id ) => id !== e.who ).join();
		const last = this.rows.at( - 1 );
		if ( last && ! plan && ! last.plan && last.who === e.who && last.to === to && last.words === words ) {

			last.count ++;
			text( last.root.querySelector( '.x' )!, `×${ last.count }` );
			last.tick = e.tick;
			return;

		}
		// (the scroll's place, read before the row goes in: at the newest, it follows)
		const follow = this.open && this.scroll.scrollHeight - this.scroll.scrollTop - this.scroll.clientHeight < 4;
		const player = e.who === 'player', head = ! last || last.who !== e.who;
		const root = el( 'button', `row ${ plan ? 'plan' : player ? 'player' : 'said' }${ head ? '' : ' cont' }`, this.list );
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
		const row: Row = { tick: e.tick, who: e.who, to, words, plan, count: 1, root };
		root.addEventListener( 'click', ( ev ) => {

			this.look( row );
			if ( ev.detail > 0 ) root.blur();

		} );
		this.rows.push( row );
		while ( this.rows.length > KEPT ) this.rows.shift()!.root.remove();
		requestAnimationFrame( () => flag( root, 'in', true ) );
		if ( follow ) this.scroll.scrollTop = this.scroll.scrollHeight;

	}

	private look( row: Row ): void {

		const { game } = this.shared, at = new THREE.Vector3();
		if ( row.who === 'player' || ! game.sim.villager( row.who ) || ! game.anchor( row.who, at ) ) return;
		at.y += 0.9;
		this.flight.go( at );
		const s = this.focus.subject( 'person', row.who );
		if ( this.focus.selected?.key !== s.key ) this.focus.select( s );

	}

	// the first row shown names its speaker even inside a run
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
