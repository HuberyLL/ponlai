// The game's interface: what is said over the world (hud.ts), the pages (pages.ts, settingsPages.ts), and what
// every key means at each moment.
//
// It is one interface with one state: which page lies open, whether somebody writes, whether a key is
// being given to an act. A key is asked about here first, in this order: whoever waits for one, the page
// that lies open, what goes on in the world (a talk, a trade, building), and what is left is the
// world's (`Play.act`). The pages of the bag and the map are turned like a book's, with Q and E; Esc
// leads one step back, and from the world to the settings. What the keys are called follows the
// device that was touched last.
import type { Interface, Pen } from '../../packages/ui/index.ts';
import { choice, page, say, when, type KeyAct, type Choice, type Key, type Option, type Saying } from '../../packages/ui/sentences.ts';
import { Hud } from './hud.ts';
import { ofPad, sealOf, type Action } from './keys.ts';
import { bag, building, map, talk, trade, type Desk, type Writing } from './pages.ts';
import type { Host, Play } from './Play.ts';
import { PAGES, settingsPages, type SettingsPage } from './settingsPages.ts';
import type { Settings } from './Settings.ts';
import { word, written } from './words.ts';

/** The books of pages, each turned by itself. */
const BOOKS = { own: [ 'bag', 'map' ], settings: PAGES } as const;
export type Page = typeof BOOKS.own[ number ] | SettingsPage;
/** what a page's keys are to the interface system, by what a browser calls them */
const NAMES: Readonly<Record<string, string>> = { Space: ' ', NumpadEnter: 'Enter', Equal: '=', Minus: '-', KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight', PadA: 'Enter', PadX: ' ', PadUp: 'ArrowUp', PadDown: 'ArrowDown', PadLeft: 'ArrowLeft', PadRight: 'ArrowRight', PadLeftStickUp: 'ArrowUp', PadLeftStickDown: 'ArrowDown', PadLeftStickLeft: 'ArrowLeft', PadLeftStickRight: 'ArrowRight', PadLT: '-', PadRT: '=' };
/** the keys of a page's foot: a keyboard's and a pad's */
const FEET: Readonly<Record<string, readonly [ string, string ]>> = { back: [ 'Escape', 'PadB' ], use: [ 'KeyF', 'PadY' ], drop: [ 'KeyG', 'PadR3' ], unaim: [ 'KeyX', 'PadY' ], reset: [ 'KeyR', 'PadY' ] };
const TURNS = [ [ 'KeyQ', 'PadLB' ], [ 'KeyE', 'PadRB' ] ] as const;

export class GameInterface {

	/** the page that lies open */
	open: Page | null = null;
	/** a pad was touched last */
	pad = false;
	private readonly ui: Interface;
	private readonly play: Play;
	private readonly settings: Settings;
	private readonly host: Host;
	private readonly hud: Hud;
	private readonly fixed: readonly Saying[];
	private readonly talking: ReturnType<typeof talk>;
	/** the foot of the page that is seen, and what its options do */
	private readonly feet: { of: Choice; there: () => boolean }[] = [];
	private writing: Writing | null = null;
	private waits: { act: Action; column: number } | null = null;
	private last: readonly Saying[] = [];
	/** what is held down in the world */
	private readonly held = new Set<Action>();

	constructor( ui: Interface, play: Play, settings: Settings, host: Host ) {

		this.ui = ui; this.play = play; this.settings = settings; this.host = host;
		const turns = TURNS.map( ( k ) => () => sealOf( k[ Number( this.pad ) ] ) ) as unknown as readonly [ () => Key, () => Key ];
		const book = ( of: readonly Page[] ) => choice( of.map( ( p ) => ( { id: p, name: word( `page.${ p }` ) } ) ), () => this.open, ( id ) => { this.open = id as Page; }, { sort: 'pages', turns } );
		const foot = ( of: () => readonly Option[], pick: ( id: string ) => void ): Choice => {

			return choice( () => of().map( ( o ) => ( { ...o, key: () => sealOf( FEET[ o.id ][ Number( this.pad ) ] ) } ) ), () => null, ( id ) => { if ( id === 'back' ) this.back(); else pick( id ); }, { sort: 'foot' } );

		};
		let pointed: string | null = null;
		const desk: Desk = { play, open: () => this.open, at: () => pointed, foot, head: () => book( BOOKS.own ) };
		this.point = () => { pointed = this.ui.carrying ?? this.ui.pointed; };
		this.hud = new Hud( play, settings, host, () => this.open === null && play.talk === null && play.trade === null && play.building === null, () => ( play.near?.acts ?? [] ).map( ( a ): KeyAct => ( { key: () => this.seal( a.action ), name: a.does, on: play.near!.name, done: a.held } ) ) );
		this.talking = talk( desk, () => this.writing, () => this.write(), ( i ) => sealOf( `Digit${ i + 1 }` ) );
		const set = when( () => ( PAGES as readonly ( string | null )[] ).includes( this.open ) );
		this.fixed = [
			...bag( desk ), ...map( desk ), ...trade( desk ), ...this.talking.sayings,
			...building( desk, () => [ { key: () => this.seal( 'attack' ), name: word( 'foot.place' ) }, { key: () => this.seal( 'heal' ), name: word( 'foot.turn' ) }, { key: () => sealOf( FEET.back[ Number( this.pad ) ] ), name: word( 'foot.back' ) } ], turns ),
			say( book( PAGES ), set, page( 'top', true ) ),
			...settingsPages( settings, host, () => PAGES.find( ( p ) => p === this.open ) ?? null, () => this.waits, ( act, column ) => { this.waits = { act, column }; } ),
			say( foot( () => [ { id: 'reset', name: word( 'foot.reset' ), slow: 0.8 }, { id: 'back', name: word( 'foot.back' ) } ], () => settings.reset( this.open! ) ), set, page( 'foot', true ) ),
		];
		for ( const s of this.fixed ) for ( const f of s.what ) if ( f.is === 'choice' && f.sort === 'foot' ) this.feet.push( { of: f, there: () => s.when( { since: 0, low: false } ) } );
		this.say();

	}

	private readonly point: () => void;

	/** The key an act has, on the device in the player's hands. */
	private seal( act: Action ): Key { return sealOf( this.settings.keyFor( act, this.pad ) ); }

	/** Everything it can say, for the interface to have said once before it is needed. */
	private say(): void {

		const now = [ ...this.hud.sayings(), ...this.fixed ];
		if ( now.length === this.last.length && now.every( ( s, i ) => s === this.last[ i ] ) ) return;
		this.ui.show( now );
		this.last = now;

	}

	/** Everything it can say said once, out of sight, so that nothing has to be made ready later. `names`: the world's own words, that may come up in it. */
	async rehearse( pen: Pen, names: string ): Promise<void> { await this.ui.rehearse( pen, written + names ); }

	/** Each frame, before the interface is drawn. */
	step( dt: number ): void {

		if ( this.pointing ) for ( const a of this.held ) this.do( a, false );
		this.hud.step( dt );
		this.point();
		if ( this.pad && this.pointing ) this.ui.start();
		this.say();
		if ( this.writing && ! this.play.talk ) this.stopWriting();
		this.ui.size = this.settings.number( 'uiScale' ) / 100;

	}

	/** The world waits: a page lies open. */
	get waiting(): boolean { return this.open !== null || this.play.trade !== null; }
	/** The pointer is wanted for what is said: on a page, or for an answer. Else the mouse is the world's. */
	get pointing(): boolean { return this.waiting || this.play.talk !== null; }

	/** One got or lost something. */
	got( name: string, picture: string, count: number ): void { this.ui.tell( name, { picture, count } ); }
	news( text: string, sort = 'plain' ): void { this.ui.tell( text, { sort } ); }

	/** A key or a button went down or up, by its place on its device (keys.ts). */
	key( code: string, down: boolean ): void {

		this.pad = ofPad( code );
		const { ui, play, settings, waits } = this;
		if ( ! down ) { const a = settings.actionOf( code ); if ( a && this.held.has( a ) ) { this.do( a, false ); if ( code !== 'Mouse0' ) return; } }
		if ( waits ) {

			if ( ! down ) return;
			if ( code !== 'Escape' && code !== 'PadMenu' && ! settings.bind( waits.act, waits.column, code ) ) return;
			this.waits = null;
			return;

		}
		if ( this.writing ) {

			if ( down && ( code === 'Enter' || code === 'NumpadEnter' ) ) { const { text } = this.writing; this.stopWriting(); if ( text.trim() ) play.talk!.say( text.trim() ); }
			if ( down && ( code === 'Escape' || code === 'PadB' ) ) this.stopWriting();
			return;

		}
		if ( code === 'Mouse0' ) { if ( down ? ui.press() : ( ui.release(), this.waiting ) ) return; }
		if ( down && ( code === 'Escape' || code === 'PadMenu' || code === 'PadB' && this.away ) ) { this.back(); return; }
		if ( this.waiting ) { this.turn( code, down ); return; }
		const act = settings.actionOf( code );
		if ( play.talk ) { this.answer( code, down ); return; }
		if ( down && ( act === 'bag' || act === 'map' ) ) { this.open = act; return; }
		if ( play.building && down ) {

			if ( this.leaf( code, play.building.kinds, play.building.kind, ( id ) => play.building!.setKind( id ) ) ) return;
			const { parts, part } = play.building, n = act?.startsWith( 'quick' ) ? Number( act.slice( 5 ) ) - 1 : - 1, by = act === 'quickAfter' ? 1 : act === 'quickBefore' ? - 1 : 0, to = parts[ n ] ?? ( by ? parts[ ( parts.findIndex( ( p ) => p.id === part ) + by + parts.length ) % parts.length ] : undefined );
			if ( to ) { play.building.setPart( to.id ); return; }

		} else if ( down && act?.startsWith( 'quick' ) ) { this.reach( act ); return; }
		if ( down && act === 'glance' ) this.hud.asked = 0;
		if ( act && down ) this.do( act, true );

	}

	private do( act: Action, down: boolean ): void {

		if ( down ) this.held.add( act ); else this.held.delete( act );
		this.play.act( act, down );

	}

	/** The wheel: a page's own first, then what is at hand. */
	wheel( d: number ): void {

		if ( this.ui.wheel( d ) || this.waiting || this.play.talk || Math.abs( d ) < 1 ) return;
		this.key( this.settings.keysOf( d > 0 ? 'quickAfter' : 'quickBefore' )[ 2 ] || 'PadRight', true );
		this.pad = false;

	}

	/** Something is open that one can step back from. */
	private get away(): boolean { return this.waiting || this.play.talk !== null || this.play.building !== null; }

	/** One step back; from the world itself to the settings. */
	private back(): void {

		const { play, ui } = this;
		if ( ui.drop() ) return;
		if ( this.open ) this.open = null; else if ( play.trade ) play.trade.leave(); else if ( play.talk ) play.talk.leave(); else if ( play.building ) play.building.leave(); else this.open = 'display';

	}

	/** A key on a page. */
	private turn( code: string, down: boolean ): void {

		const { ui, open } = this, act = this.settings.actionOf( code );
		if ( ! down ) { ui.end(); ui.key( NAMES[ code ] ?? code, false ); return; }
		if ( open && ( act === 'bag' || act === 'map' ) && ! ofPad( code ) ) { this.open = open === act ? null : act; return; }
		const book = Object.values( BOOKS ).find( ( b ) => ( b as readonly ( string | null )[] ).includes( open ) );
		if ( book && this.leaf( code, book.map( ( id ) => ( { id } ) ), open!, ( id ) => { this.open = id as Page; } ) ) return;
		const foot = this.feet.find( ( f ) => f.there() )?.of, does = foot && Object.keys( FEET ).find( ( id ) => ( FEET[ id ] as readonly string[] ).includes( code ) && ( typeof foot.of === 'function' ? foot.of() : foot.of ).some( ( o ) => o.id === id ) );
		if ( foot && does ) { ui.begin( foot, does ); return; }
		ui.key( NAMES[ code ] ?? code );

	}

	/** Q and E, or a pad's shoulders, go to the one before and the one after. */
	private leaf( code: string, of: readonly { id: string }[], now: string, to: ( id: string ) => void ): boolean {

		const by = ( TURNS[ 0 ] as readonly string[] ).includes( code ) ? - 1 : ( TURNS[ 1 ] as readonly string[] ).includes( code ) ? 1 : 0;
		if ( by ) to( of[ ( of.findIndex( ( o ) => o.id === now ) + by + of.length ) % of.length ].id );
		return by !== 0;

	}

	private answer( code: string, down: boolean ): void {

		const { ui, talking, play } = this, n = Number( /^Digit(\d)$/.exec( code )?.[ 1 ] ?? 0 ), offer = talking.offers()[ n - 1 ];
		if ( play.talk!.thinks ) return;
		if ( down && offer ) ui.pick( talking.answers, offer.id ); else ui.key( NAMES[ code ] ?? code, down );

	}

	private reach( act: Action ): void {

		const { play } = this, { quick } = play.places, now = quick.indexOf( play.quick );
		this.hud.reached = 0;
		play.setQuick( quick[ act === 'quickAfter' ? ( now + 1 ) % quick.length : act === 'quickBefore' ? ( now + quick.length - 1 ) % quick.length : Number( act.slice( 5 ) ) - 1 ] );

	}

	private write(): void {

		this.writing = { text: '', caret: 0 };
		this.host.write( { change: ( text, caret ) => { if ( this.writing ) this.writing = { text, caret }; } } );

	}

	private stopWriting(): void {

		this.writing = null;
		this.host.write( null );

	}

}
