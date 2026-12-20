import * as THREE from 'three/webgpu';
import type { SimEvent } from '../sim/events.ts';
import type { EntityId, Member } from '../sim/types.ts';
import { clockWords } from './clock.ts';
import { recordKind } from './data/record.ts';
import { supplyWords } from './data/supplies.ts';
import { contentName, itemName } from './data/words.ts';
import { css, el, flag } from './dom.ts';
import type { Flight } from './Flight.ts';
import type { Focus } from './Focus.ts';
import { lookup, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// 近事: what just happened on the island, a few lines in a corner, while the world goes on.
//
// 近事 (docs/design/ui.md, 近事): the island's latest happenings and words, a line each, in the
// bottom left corner: who said what to whom, who meant to do what (an intent that changed: its first
// words), a diary entry, a note, a reaction, a hand-over, a building finished, a fire lit or gone
// out, a landing, a death. At rest it shows the last SHOWN lines that are younger than LIVES game
// seconds, the older dimmer, and none once the island has been quiet that long; no frame, a veil
// under the words from the screen's corner (ui.css). The pointer on it opens it upward to the last
// OPEN lines with their times, the older a little dimmer. A
// click on a line takes the camera there and selects whom (or what) it is about. The events beside
// it (Events.ts) are what the player should act on; this is the flow of the island's life, and the
// record (Record.ts) keeps all of it.
//
// Rules: it hears the simulation's events (Game.listen) and keeps its own short list; it reads the
// state only for what an event leaves out (a note's words, where a building stands, each islander's
// intent as a new simulation starts, to tell an intent that changed from one told again). Its lines age
// by the game's clock, so a paused game holds them still and a page loaded paused (the test mode)
// shows the same; it writes the DOM only where a line came, went or changed its age's step.

/** how many lines show at rest, and open */
const SHOWN = 3, OPEN = 14;
/** game seconds a line shows at rest (40 game minutes: 40 s on screen at the day clock's rate) */
const LIVES = 2400;
/** the most lines kept */
const KEPT = 40;

interface Line {
	tick: number;
	/** who it is about, to go to; or a place */
	who: EntityId | null;
	at: THREE.Vector3 | null;
	building: string | null;
	root: HTMLButtonElement;
	/** its age's step: 0 the newest, 1, 2 older, 3 gone (at rest) */
	step: number;
}

export class Recent {

	private readonly shared: UiShared;
	private readonly focus: Focus;
	private readonly flight: Flight;
	readonly root: HTMLElement;
	private readonly list: HTMLElement;
	private lines: Line[] = [];
	// each islander's intent as last told, so one written again in the same words is no line
	private readonly intents = new Map<EntityId, string>();
	private open = false;

	constructor( parent: Element, shared: UiShared, focus: Focus, flight: Flight ) {

		this.shared = shared;
		this.focus = focus;
		this.flight = flight;
		this.root = el( 'section', 'pl-recent', parent );
		this.root.setAttribute( 'role', 'log' );
		this.root.setAttribute( 'aria-label', t( 'recent.title' ) );
		this.list = el( 'div', 'lines', this.root );
		this.root.addEventListener( 'pointerenter', () => this.setOpen( true ) );
		this.root.addEventListener( 'pointerleave', () => this.setOpen( false ) );
		this.root.addEventListener( 'focusin', () => this.setOpen( true ) );
		this.root.addEventListener( 'focusout', ( e ) => {

			if ( ! this.root.contains( e.relatedTarget as Node | null ) ) this.setOpen( false );

		} );
		shared.game.listen( ( e ) => this.hear( e ) );

	}

	/** A new simulation: nothing just happened. */
	reset(): void {

		for ( const l of this.lines ) l.root.remove();
		this.lines = [];
		this.intents.clear();
		for ( const v of this.shared.game.sim.state.villagers ) this.intents.set( v.id, v.mind.intent );

	}

	private setOpen( open: boolean ): void {

		this.open = open;
		flag( this.root, 'open', open );
		this.steps( true );

	}

	// An event, as a line where it is one of the island's happenings.
	private hear( e: SimEvent ): void {

		const shared = this.shared, sim = shared.game.sim, name = ( id: Member ) => id === 'player' ? t( 'recent.you' ) : shared.personName( id );
		const building = ( id: string ) => sim.state.buildings.find( ( b ) => b.id === id );
		switch ( e.kind ) {

			case 'said': {

				if ( e.words === undefined ) return;
				const named = e.all ? [] : e.to.filter( ( id ) => id !== e.who );
				const to = e.who === 'player' && e.all ? t( 'recent.toAll' ) : named.length === 0 ? '' : t( 'talk.to', { names: named.map( ( id ) => id === 'player' ? sim.state.systems.names.player : shared.personName( id ) ).join( t( 'list.and' ) ) } );
				this.add( e, e.who === 'player' ? null : e.who, name( e.who ), to, e.words, e.who === 'player' ? 'player' : 'said' );
				break;

			}
			case 'planned': {

				// (an intent written again in the same words is no news: the simulation tells each one)
				const was = this.intents.get( e.who );
				this.intents.set( e.who, e.text );
				if ( was !== e.text ) this.add( e, e.who, name( e.who ), t( 'recent.intent' ), e.text, 'thought' );
				break;

			}
			case 'jotted': this.add( e, e.who, name( e.who ), t( 'recent.diary' ), e.text, 'thought' ); break;
			case 'noted': if ( ! e.cleared ) this.add( e, e.who, name( e.who ), t( 'recent.note', { about: this.about( e.about ) } ), sim.villager( e.who )?.mind.notes[ e.about ]?.text ?? '', 'thought' ); break;
			case 'reacted': this.add( e, e.who, name( e.who ), '', recordKind( 'reacted' ).deed( { kind: 'reacted', tick: e.tick, who: e.who, to: e.to === 'player' ? 'player' : [ e.to ], text: e.reaction }, this.naming, true ), 'deed' ); break;
			case 'gave': this.add( e, e.who, name( e.who ), '', t( 'recent.gave', { to: name( e.to ), count: e.count, unit: lookup( `unit.${ e.item }`, '' ), item: itemName( e.item ) } ), 'deed' ); break;
			case 'built': this.add( e, null, '', '', t( 'record.deed.built', { building: shared.buildingName( e.of ) } ), 'deed', building( e.building ) ); break;
			case 'started': case 'stopped': this.add( e, null, '', '', supplyWords( e.supply, e.kind, { building: shared.buildingName( e.of ) } ), e.kind === 'stopped' ? 'alarm' : 'deed', building( e.building ) ); break;
			case 'died': this.add( e, null, '', '', recordKind( 'died' ).deed( { kind: 'died', tick: e.tick, who: e.who, text: String( e.age ), cause: e.cause }, this.naming, false ), 'alarm', { id: '', ...e.at } ); break;
			// (a new game's islanders land at its start: no news)
			case 'landed': if ( e.tick > 0 ) this.add( e, e.who, name( e.who ), '', t( 'record.deed.landed_own' ), 'deed' ); break;

		}

	}

	private readonly naming = { person: ( id: string ) => id === 'player' ? this.shared.game.sim.state.systems.names.player : this.shared.personName( id ), building: ( kind: string ) => this.shared.buildingName( kind ) };

	// what a note is of: an islander, the player, a building, a place
	private about( key: string ): string {

		return contentName( this.shared.game.sim, key, this.shared.buildingName );

	}

	// A line: who (bright), whom or what kind of line (small, dim), then the words.
	private add( e: SimEvent, who: EntityId | null, name: string, label: string, words: string, kind: 'said' | 'player' | 'thought' | 'deed' | 'alarm', building?: { id: string; x: number; z: number } ): void {

		const shared = this.shared, root = el( 'button', `line ${ kind }`, this.list );
		root.type = 'button';
		const time = shared.game.record.timeOf( e.tick ), clock = clockWords( time.hour, time.minute, shared.game.settings.choice( 'clock' ) );
		el( 'span', 't pl-num', root, `${ clock.half ? `${ clock.half } ` : '' }${ clock.digits }` );
		if ( name ) el( 'span', 'who', root, name );
		if ( label ) el( 'span', 'to', root, label );
		el( 'span', 'w', root, words );
		root.setAttribute( 'aria-label', [ name, label, words ].filter( Boolean ).join( ' ' ) );
		const at = building ? new THREE.Vector3( building.x, shared.game.sim.grid.height( building.x, building.z ), building.z ) : null;
		const line: Line = { tick: e.tick, who, at, building: building?.id ?? null, root, step: - 1 };
		root.addEventListener( 'click', ( ev ) => {

			this.look( line );
			if ( ev.detail > 0 ) root.blur();

		} );
		this.lines.push( line );
		while ( this.lines.length > KEPT ) this.lines.shift()!.root.remove();
		requestAnimationFrame( () => flag( root, 'in', true ) );
		this.steps( true );

	}

	// take the camera to whom or what a line is about, and select it
	private look( line: Line ): void {

		const { game } = this.shared, at = new THREE.Vector3();
		if ( line.who !== null && game.sim.villager( line.who ) && game.anchor( line.who, at ) ) {

			at.y += 0.9;
			this.flight.go( at );
			const s = this.focus.subject( 'person', line.who );
			if ( this.focus.selected?.key !== s.key ) this.focus.select( s );

		} else if ( line.at ) {

			this.flight.go( line.at );
			if ( line.building && game.sim.state.buildings.some( ( b ) => b.id === line.building ) ) {

				const s = this.focus.subject( 'building', line.building );
				if ( this.focus.selected?.key !== s.key ) this.focus.select( s );

			}

		}

	}

	/** Per frame: each line's age, by the game's clock. */
	update(): void {

		this.steps( false );

	}

	// each line's step: at rest the last SHOWN younger than LIVES, the newest brightest; open the
	// last OPEN; written only where it changed
	private steps( force: boolean ): void {

		const tick = this.shared.game.sim.state.systems.clock.tick, n = this.lines.length;
		let any = false;
		this.lines.forEach( ( l, i ) => {

			const back = n - 1 - i;
			// (open, the older a little dimmer too, so the list reads down from the newest, not as a wall)
			const step = this.open ? ( back < OPEN ? Math.min( back * 0.1, 1.2 ) : 3 ) : back < SHOWN && tick - l.tick < LIVES ? back : 3;
			any ||= step < 3;
			if ( step === l.step && ! force ) return;
			l.step = step;
			css( l.root, '--step', String( step ) );
			flag( l.root, 'gone', step === 3 );
			l.root.tabIndex = step === 3 ? - 1 : 0;

		} );
		flag( this.root, 'any', any );

	}

}
