import * as THREE from 'three/webgpu';
import 'lxgw-wenkai-gb-web/lxgwwenkaigb-regular/result.css';
import '@fontsource/ma-shan-zheng/400.css';
import './ui.css';
import type { ResourcePointing } from '../../island/index.ts';
import type { Game } from '../Game.ts';
import { BlueprintPlacement } from '../Placement.ts';
import { BuildBar } from './BuildBar.ts';
import { Cards, type Foot } from './Card.ts';
import { cardContent } from './CardContent.ts';
import { BUILDINGS, rosterTimes } from './data/buildings.ts';
import { dayName } from './data/record.ts';
import { el, flag } from './dom.ts';
import { Explain } from './Explain.ts';
import { Flight } from './Flight.ts';
import { Focus, type Subject } from './Focus.ts';
import { Hint } from './Hint.ts';
import { Marks } from './Marks.ts';
import { MindsDown } from './MindsDown.ts';
import { Outages } from './Outages.ts';
import { setInkUnit } from './InkPath.ts';
import type { KeyAction } from '../settings/PlayerSettings.ts';
import { locale, onLanguage, t } from './i18n/i18n.ts';
import { paint, palette, type Palette } from './Palette.ts';
import { People } from './People.ts';
import { Record } from './Record.ts';
import { UiShared } from './Shared.ts';
import { SpeakBar } from './SpeakBar.ts';
import { TalkLog } from './TalkLog.ts';
import { TopRow } from './TopRow.ts';
import { tones } from './Veil.ts';

// 蜃光, the player's interface in the game: a mirage over the sea, assembled from its parts.
//
// The spec it follows is docs/design/ui.md. What the player reads stays on the screen; what belongs
// to the islanders' world (the card, the words over a head, the words in flight) stands in it, laid
// into the scene through the camera (Space.ts).
//
// The parts are laid out on a 1600 x 900 frame scaled to the window (`--k`; 1.2 at 1920 x 1080 CSS
// pixels), each anchored to the edge it is drawn against. LXGW WenKai GB is sliced by
// unicode-range, so a page loads only the slices its characters need; our own brush fonts
// (public/fonts/) come first in every stack, for numerals and Latin.
//
// Keys: one listener ahead of the app's (capture, on the window) routes them; a key it takes
// reaches neither the camera nor the app.
//
// Rules: the interface reads the simulation and acts only through the Game's methods; it never
// duplicates a game rule but asks the simulation (a refusal: buildings.ts; a shortfall: stock.ts).
// It never touches the canvas's pixels, so paused frames stay exact, and writes the DOM only where
// it changed. Its own motion keeps real time; what moves with the world (the weather icon, the
// forecast) follows the game's clock, so a game loaded paused shows a still interface.

export interface UiContext {
	canvas: HTMLCanvasElement;
	camera: THREE.PerspectiveCamera;
	scene: THREE.Scene;
	/** tells the temporal anti-aliasing of a change of the scene (Game.ts) */
	sceneEvent( reason: 'game input' ): void;
	pointing: ResourcePointing;
}

const _box = new THREE.Box3(), _size = new THREE.Vector3();

// the frame the parts are laid out on, which the window scales
const BOARD_W = 1600, BOARD_H = 900;
// what the fonts must have before the interface shows: the slices of the words it opens with
const FONT_SAMPLES = [ '26px "Ma Shan Zheng"', '18px "LXGW WenKai GB"', '18px "Ponlai Brush"', '30px "Ponlai Brush Display"' ];
// and the front end's, whose title screen shows first
const FONT_TEXT = [ ...Array.from( { length: 10 }, ( _, i ) => dayName( i + 1 ) ), t( 'record.title' ), t( 'speak.title' ), t( 'record.island' ), t( 'front.name' ), t( 'front.title.continue' ), t( 'front.title.new' ), t( 'front.title.settings' ), t( 'front.pause.title' ), t( 'front.settings.title' ), ' 0123456789:' ].join( '' );

export class GameUi {

	/** the app's (FrontStart.ts) */
	resetView: () => void = () => {};
	private readonly shared: UiShared;
	private readonly root: HTMLElement;
	private readonly people: People;
	private readonly top: TopRow;
	private readonly speak: SpeakBar;
	private readonly build: BuildBar;
	private readonly record: Record;
	private readonly placement: BlueprintPlacement;
	readonly focus: Focus;
	/** to what a row of 近事 is about */
	readonly flight: Flight;
	readonly cards: Cards;
	private readonly cardsRoot: HTMLElement;
	private readonly explain: Explain;
	private readonly hint: Hint;
	private readonly talkLog: TalkLog;
	private readonly marks: Marks;
	private readonly outages: Outages;
	private readonly mindsDown: MindsDown;
	// the one closing too
	private readonly subjects = new Map<string, Subject>();
	private readonly feet = new Map<string, Foot>();
	private fontsLoaded = false;
	private painted: Palette | null = null;

	constructor( game: Game, context: UiContext ) {

		const shared = this.shared = new UiShared( game );
		const root = this.root = el( 'div', 'pl-ui', document.body );
		root.lang = locale;
		tones( root );
		const edges = el( 'div', 'pl-edges', root );
		for ( const part of [ 'top', 'sky', 'record', 'speak', 'mallet', 'talk' ] ) el( 'div', `pl-veil edge ${ part }`, edges );
		this.recolour();
		// (the scale first: the parts' inked strokes draw for it as they are built)
		this.rescale();
		// (the islanders' marks first: their clicks on the scene are heard before the placement's,
		// so a click that places a building never also selects)
		this.people = new People( root, shared, context.camera );
		this.focus = new Focus( shared, context );
		this.flight = new Flight( context.camera, context.canvas );
		this.explain = new Explain( root, shared );
		// (the marks under the words beside the pointer and the cards)
		this.marks = new Marks( root, shared, this.focus, this.people.space );
		this.outages = new Outages( root, shared, this.focus, this.people.space );
		this.hint = new Hint( root, shared, this.focus, this.people.space );
		const cards = this.cardsRoot = el( 'div', 'pl-cards', root );
		this.cards = new Cards( cards, context.canvas, this.people.space, this.explain, ( id ) => this.record.setOpen( true, id ) );
		const hud = el( 'div', 'pl-hud', root );
		this.top = new TopRow( hud, shared, () => this.record.setOpen( true ) );
		this.mindsDown = new MindsDown( hud, game );
		this.talkLog = new TalkLog( hud, shared, this.focus, this.flight );
		const flights = el( 'div', 'pl-flights', root );
		this.speak = new SpeakBar( root, flights, shared, this.people );
		this.placement = new BlueprintPlacement( game, context );
		this.build = new BuildBar( hud, shared, this.placement, ( open ) => {

			this.speak.away = open;

		}, () => this.speak.focus() );
		this.placement.onPlaced = () => this.build.placed();
		this.record = new Record( root, shared, this.explain, ( open ) => {

			this.explain.close();
			flag( root, 'recording', open );

		} );
		// (the explanations over all of it)
		root.appendChild( this.explain.root );
		this.focus.able = () => this.placement.armed === null && ! this.record.open && ! this.away;
		// the lists the parts drew from the rows' words are drawn again
		onLanguage( () => {

			root.lang = locale;
			shared.lists ++;

		} );
		addEventListener( 'keydown', this.onKey, { capture: true } );
		Promise.all( FONT_SAMPLES.map( ( f ) => document.fonts.load( f, FONT_TEXT ) ) ).catch( () => [] ).then( () => {

			this.fontsLoaded = true;

		} );

	}

	/** For the title screen and the menus over it (front/Front.ts); hidden, it takes no keys. */
	set hidden( on: boolean ) {

		this.away = on;
		flag( this.root, 'away', on );
		// (nothing in it takes the focus or a click while the screens are up)
		this.root.inert = on;
		if ( on ) this.focus.select( null );

	}

	get hidden(): boolean {

		return this.away;

	}

	private away = false;

	/** Its fonts are in (the app's loading screen waits). */
	get ready(): boolean {

		return this.fontsLoaded;

	}

	/** What it draws into the scene, for the game to compile at start (GameView "First draws"). */
	samples(): THREE.Object3D[] {

		return this.placement.samples;

	}

	/** For a new simulation (start, load). */
	reset(): void {

		this.focus.reset();
		this.talkLog.reset();
		this.people.reset();
		this.marks.reset();
		this.outages.reset();
		this.speak.reset();
		this.build.reset();
		this.record.reset();
		this.placement.reset();

	}

	/** After the simulation advanced and the record noted it. */
	update(): void {

		// what words over heads keep clear of, read before anything is written this frame (a read after a
		// write lays the page out again)
		if ( this.people.speaking ) this.shared.keepClear = this.keepClear();
		this.rescale();
		this.recolour();
		// eslint-disable-next-line ponlai/scene-clock -- the interface's animations (the words melting, the speak bar) run in the player's time, as the wheel's repeat limit does: they go on while the scene is paused
		this.shared.refresh( performance.now() );
		this.placement.update();
		this.flight.update( this.shared.now );
		this.focus.update();
		this.people.update();
		this.marks.update( innerWidth / this.shared.k, innerHeight / this.shared.k );
		this.outages.update( innerWidth / this.shared.k, innerHeight / this.shared.k );
		this.read();
		this.talkLog.update();
		this.top.update();
		this.mindsDown.update();
		this.build.update();
		this.speak.update();
		this.record.update();

	}

	// the top row's pieces and the part of each card the pointer takes as the card's (interface px)
	private keepClear(): UiShared[ 'keepClear' ] {

		const k = this.shared.k, boxes: UiShared[ 'keepClear' ] = [];
		for ( const piece of [ ...this.top.root.children, ...this.cardsRoot.querySelectorAll( '.pl-card:not( .closing ) > .hit' ) ] ) {

			const r = piece.getBoundingClientRect();
			if ( r.width > 0 && r.height > 0 ) boxes.push( { x0: r.left / k, x1: r.right / k, y0: r.top / k, y1: r.bottom / k } );

		}
		return boxes;

	}

	// What the cards and the words beside the pointer say.
	private read(): void {

		const shared = this.shared, w = innerWidth / shared.k, h = innerHeight / shared.k, { selected } = this.focus;
		const content = selected && ! this.record.open ? cardContent( shared, selected ) : null;
		if ( selected && content ) this.subjects.set( content.key, selected );
		this.cards.update( shared.now, w, h, content, this.foot );
		for ( const key of this.subjects.keys() ) if ( ! this.cards.shows( key ) ) {

			this.subjects.delete( key );
			this.feet.delete( key );

		}
		this.hint.update( w, h );

	}

	private readonly foot = ( key: string ): Foot | null => {

		const s = this.subjects.get( key );
		if ( ! s ) return null;
		let foot = this.feet.get( key );
		if ( ! foot ) this.feet.set( key, foot = { at: new THREE.Vector3(), beside: 0.5 } );
		if ( s.kind === 'person' ) {

			foot.clear = this.people.reach( s.id );
			return this.shared.game.anchor( s.id, foot.at ) ? foot : null;

		}
		// (a patch's: at the clump pointed at, where the player looks, while it stands)
		const r = s.resource, box = ( r && this.focus.standing( r.id ) ) ?? this.focus.box( s, _box );
		if ( ! box ) return null;
		const size = box.getSize( _size );
		if ( r ) foot.at.set( r.x, this.shared.game.sim.grid.height( r.x, r.z ), r.z );
		else foot.at.set( ( box.min.x + box.max.x ) / 2, box.min.y, ( box.min.z + box.max.z ) / 2 );
		foot.beside = Math.min( Math.max( size.x, size.z ) / 2 * ( r && r.kind !== 'stone' ? 0.8 : 1 ), 3 );
		return foot;

	};

	/** The debug panel's lists: the data's rows, or the roster three times over, to see the bar
	 * scroll. */
	setMany( many: boolean ): void {

		const shared = this.shared;
		shared.roster = many ? rosterTimes( 3 ) : [ ...BUILDINGS ];
		shared.lists ++;

	}

	private recolour(): void {

		const colours = palette( this.shared.game.settings.choice( 'colourVision' ) );
		if ( colours === this.painted ) return;
		this.painted = this.shared.palette = colours;
		paint( this.root, colours );

	}

	private rescale(): void {

		const k = Math.min( Math.max( Math.min( innerWidth / BOARD_W, innerHeight / BOARD_H ), 0.75 ), 3 ) * this.shared.game.settings.number( 'uiScale' ) / 100;
		// the inked strokes' pixels: the scale's and the screen's (a zoom, a window moved to another screen)
		setInkUnit( k * devicePixelRatio );
		if ( k === this.shared.k ) return;
		this.shared.k = k;
		this.root.style.setProperty( '--k', String( k ) );

	}

	private readonly onKey = ( e: KeyboardEvent ): void => {

		const take = () => {

			e.preventDefault();
			e.stopImmediatePropagation();

		};
		const target = e.target as Element | null, { settings } = this.shared.game;
		const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
		// the browser's own shortcuts are never the interface's, nor any key while it is hidden
		if ( e.ctrlKey || e.metaKey || e.altKey || this.away ) return;
		if ( this.record.open ) {

			// the world behind is still: no other key reaches the app or the camera (their
			// defaults stay: Tab, a button's Enter and Space, F5)
			if ( settings.isKey( 'record', e.code ) ) {

				this.record.setOpen( false );
				take();

			} else if ( this.record.key( e ) ) take();
			else e.stopImmediatePropagation();
			return;

		}
		if ( typing ) return;
		if ( this.build.key( e ) ) {

			take();
			return;

		}
		if ( target instanceof HTMLButtonElement && ( e.key === 'Enter' || e.key === ' ' ) ) return;
		const pressed = ( action: KeyAction ) => settings.isKey( action, e.code );
		if ( pressed( 'talk' ) ) {

			this.build.talk();
			take();

		} else if ( pressed( 'pause' ) ) {

			if ( ! e.repeat ) this.shared.game.togglePause();
			take();

		} else if ( pressed( 'build' ) ) {

			if ( ! e.repeat ) this.build.setOpen( ! this.build.open );
			take();

		} else if ( pressed( 'record' ) ) {

			if ( ! e.repeat ) this.record.setOpen( true );
			take();

		} else if ( pressed( 'resetView' ) ) {

			this.resetView();
			take();

		} else if ( e.key === 'Escape' && ( this.focus.selected !== null || this.shared.listeners.length > 0 ) ) {

			this.focus.select( null );
			take();

		}

	};

}
