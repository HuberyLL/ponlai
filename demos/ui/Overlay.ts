// The game's interface on a page: its letters, its pen and its card, the stand-in it asks (StandIn.ts), the
// settings the browser keeps, and the keys, the mouse and the pad in the player's hands.
//
// The page draws its world, whatever that is, gives this the picture (`sheet.lay`, `sheet.over`) and
// calls `draw`. What a key means is the interface's to say first (`GameInterface.key`); what is left
// reaches the stand-in's `held`.
import { Interface, InterfaceSheet, Letters, Pen, type InterfaceDevice } from '../../packages/ui/index.ts';
import { Settings, type Host } from '../../game/interface/data.ts';
import { GameInterface, lookOf } from '../../game/interface/index.ts';
import 'lxgw-wenkai-gb-web/lxgwwenkaigb-regular/result.css';
import '@fontsource/ma-shan-zheng/400.css';
import { DEFAULT_QUALITY, PICTURE_GRAPHICS, createGraphics, type PictureProfile } from '../../packages/render/setup.ts';
import { pad } from './pad.ts';
import { StandIn, type Eye } from './StandIn.ts';
import type { Ground } from './land.ts';

const KEPT = 'ponlai.settings', GRAPHICS = createGraphics( [ PICTURE_GRAPHICS ] );
type Target = Parameters<InterfaceSheet[ 'draw' ]>[ 0 ];

export class Overlay {

	readonly settings = new Settings( GRAPHICS, DEFAULT_QUALITY );
	readonly ui: Interface;
	readonly sheet: InterfaceSheet;
	readonly play: StandIn;
	readonly game: GameInterface;
	/** the page takes hold of the mouse while nothing here wants it, to turn its view by it */
	private grabs = false;
	/** how long the interface's own work took in the last picture, milliseconds */
	cost = 0;
	private readonly letters = new Letters( document.fonts );
	private readonly pen = new Pen( this.letters );
	private readonly canvas: HTMLCanvasElement;
	private readonly paper: HTMLInputElement;
	private readonly padded: ( dt: number ) => void;
	private readonly down = new Set<string>();
	private lived = 0;
	/** a frame's length, evened out, seconds, and the shortest there was: the screen's own beat */
	private pace = 1 / 60;
	private beat = 1 / 60;

	/** `kept`: the settings of the last visit are taken up, and this one's kept. */
	constructor( canvas: HTMLCanvasElement, device: InterfaceDevice, format: string, eye: Eye, land: Ground, kept = true ) {

		this.canvas = canvas;
		if ( kept ) this.settings.restore( localStorage.getItem( KEPT ) );
		this.ui = new Interface( lookOf( this.settings ) );
		this.sheet = new InterfaceSheet( device, format );
		this.play = new StandIn( eye, land );
		// (what the player writes goes through a line of the page's own, out of sight, so that any way of writing works in it)
		this.paper = document.body.appendChild( Object.assign( document.createElement( 'input' ), { type: 'text', autocomplete: 'off', spellcheck: false } ) );
		Object.assign( this.paper.style, { position: 'fixed', left: '30%', bottom: '12%', width: '40%', opacity: '0', pointerEvents: 'none' } );
		this.game = new GameInterface( this.ui, this.play, this.settings, this.host() );
		this.play.got = ( name, picture, count ) => this.game.got( name, picture, count );
		this.play.news = ( text ) => this.game.news( text );
		this.settings.changed = ( id ) => {

			if ( id === 'colourVision' || id === null ) this.ui.style = lookOf( this.settings );
			if ( kept ) localStorage.setItem( KEPT, this.settings.kept() );

		};
		this.padded = pad( ( code, down ) => this.key( code, down ), () => this.game.pointing );

	}

	/** What the player has chosen of the picture under it, for the page to draw it by. */
	get picture(): PictureProfile { return GRAPHICS.graphicsProfile( this.settings.graphics ); }

	private host(): Host {

		const { canvas, paper } = this, now = () => ( { wide: canvas.width, high: canvas.height, rate: Math.round( 1 / this.beat ) } );
		let to: Parameters<Host[ 'write' ]>[ 0 ] = null;
		const tell = () => to?.change( paper.value, paper.selectionStart ?? paper.value.length );
		for ( const n of [ 'input', 'keyup', 'select' ] ) paper.addEventListener( n, tell );
		return {
			get output() { return now(); },
			get fullscreen() { return document.fullscreenElement !== null; },
			set fullscreen( on ) { void ( on ? document.documentElement.requestFullscreen() : document.exitFullscreen() ).catch( () => {} ); },
			stats: ( all ) => `${ Math.round( 1 / this.pace ) } FPS${ all ? `   ${ ( this.pace * 1000 ).toFixed( 1 ) } ms   ${ canvas.width } × ${ canvas.height }` : '' }`,
			write: ( who ) => { to = who; paper.value = ''; if ( who ) paper.focus(); else paper.blur(); },
		};

	}

	/** Nothing has to be made ready after this. */
	async ready(): Promise<void> {

		this.pen.clear( this.canvas.width, this.canvas.height );
		await this.game.rehearse( this.pen, StandIn.words );

	}

	/** One picture on; `to` null: only the time goes on. Tells how much of it went by in the world, which waits under a page. */
	draw( to: Target | null, dt: number ): number {

		const { ui, pen, letters, canvas, play, game } = this, there = dt * ( 1 - ui.still );
		this.lived += dt;
		this.padded( dt );
		play.step( there );
		play.pass( dt );
		game.step( dt );
		// eslint-disable-next-line ponlai/scene-clock -- how long the interface takes, told to the tool that asked for it
		const from = performance.now();
		if ( ! game.pointing ) ui.pointer.seen = false;
		letters.turn();
		pen.clear( canvas.width, canvas.height, ui.size );
		ui.frame( dt, pen );
		if ( to ) this.sheet.draw( to, pen, letters, this.lived );
		// eslint-disable-next-line ponlai/scene-clock -- the same
		this.cost = performance.now() - from;
		return there;

	}

	/** How long the last picture stood on the screen, seconds. */
	took( dt: number ): void {

		if ( dt <= 0 || dt > 0.5 ) return;
		this.pace += ( dt - this.pace ) * 0.05;
		this.beat = Math.min( this.beat + 1e-6, Math.max( dt, 1 / 240 ) );

	}

	/** A key goes down or up, from whichever device. */
	key( code: string, down: boolean ): void {

		if ( down ) this.down.add( code ); else this.down.delete( code );
		this.game.key( code, down );
		// (a page needs the pointer, and the world the mouse)
		if ( this.grabs && down ) this.grab();

	}

	/** Writes on the line the player writes on, as their hand would. */
	write( text: string ): void {

		this.paper.value = text;
		this.paper.dispatchEvent( new Event( 'input' ) );

	}

	private grab(): void {

		const has = document.pointerLockElement === this.canvas;
		if ( this.game.pointing && has ) document.exitPointerLock();
		if ( ! this.game.pointing && ! has ) void ( this.canvas.requestPointerLock() as Promise<void> | undefined )?.catch( () => {} );

	}

	/** Takes the devices up, before anything else on the page hears of them. `grabs`: the page turns its view by the mouse. */
	listen( grabs = false ): void {

		const { game, ui, paper, down } = this, unit = () => 900 / innerHeight, first = { capture: true, passive: false } as const;
		this.grabs = grabs;
		addEventListener( 'keydown', ( e ) => {

			e.stopImmediatePropagation();
			if ( document.activeElement === paper ) {

				// (while a character is being put together, its keys are the way of writing's own)
				if ( ! e.isComposing && [ 'Enter', 'NumpadEnter', 'Escape' ].includes( e.code ) ) { e.preventDefault(); this.key( e.code, true ); }
				return;

			}
			if ( ! e.metaKey && ! /^F\d+$/.test( e.code ) ) e.preventDefault();
			if ( ! e.repeat || game.waiting && /^(Arrow|Minus|Equal|Page|Key[WASD]$)/.test( e.code ) ) this.key( e.code, true );

		}, first );
		addEventListener( 'keyup', ( e ) => { e.stopImmediatePropagation(); if ( down.has( e.code ) ) this.key( e.code, false ); }, first );
		addEventListener( 'blur', () => { for ( const code of [ ...down ] ) this.key( code, false ); } );
		addEventListener( 'pointermove', ( e ) => {

			if ( ! game.pointing ) return;
			e.stopImmediatePropagation();
			ui.move( e.clientX * unit(), e.clientY * unit() );

		}, first );
		addEventListener( 'pointerdown', ( e ) => {

			e.stopImmediatePropagation();
			// (the click that takes hold of the mouse does nothing else)
			if ( grabs && ! game.pointing && ! document.pointerLockElement ) { this.grab(); return; }
			if ( game.pointing ) ui.move( e.clientX * unit(), e.clientY * unit() );
			this.key( `Mouse${ e.button }`, true );

		}, first );
		addEventListener( 'pointerup', ( e ) => { if ( down.has( `Mouse${ e.button }` ) ) this.key( `Mouse${ e.button }`, false ); } );
		for ( const n of [ 'contextmenu', 'mousedown', 'mouseup', 'auxclick' ] ) addEventListener( n, ( e ) => e.preventDefault() );
		addEventListener( 'wheel', ( e ) => { e.preventDefault(); e.stopImmediatePropagation(); game.wheel( e.deltaY * ( e.deltaMode ? 16 : 1 ) * unit() ); }, first );
		// a browser takes Esc for itself while it holds the mouse: that the mouse was let go is all one hears of it (and the same is said when it was never given)
		let held = false;
		document.addEventListener( 'pointerlockchange', () => {

			const had = held;
			held = document.pointerLockElement !== null;
			if ( had && ! held && ! game.pointing && document.hasFocus() ) this.key( 'Escape', true );

		} );
		document.body.style.cursor = 'none';

	}

}
