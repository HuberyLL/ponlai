import type { GraphicsOption, GraphicsRecord, QualityTier } from '../../render/setup.ts';
import type { WorldName } from '../../island/land.ts';
import type { Game } from '../Game.ts';
import { el, flag, text } from '../ui/dom.ts';
import { t } from '../ui/i18n/i18n.ts';
import { PALETTE } from '../ui/Palette.ts';
import { CreatePage } from './CreatePage.ts';
import { textButton as button } from './Question.ts';
import { SettingsPage } from './SettingsPage.ts';

// The game's front end over the live island: the title screen, the pause menu and the settings.
//
// The front end (docs/design/ui.md, The front end): the page opens on the title screen over the live
// island, the camera turning slowly round it, the name 蓬莱 upright in calligraphy and its choices
// beside it: 继续 (the saved game, which the game resumed as it loaded; shown only when there is
// one), 新游戏 and 设置, and under them, where the slot holds a save this build cannot read, a line
// that says so. Choosing to play sinks the title into the mist, brings the camera to the
// island view and surfaces the game's interface (GameUi `hidden`). 新游戏 opens the create page
// (CreatePage.ts): the world it names is played at once where it is the world the page loaded
// (a new game on it), else the app reloads into it (`newWorld`), the loading screen counting its
// chunks as they are generated. In play, Esc (when no part of the
// interface takes it) opens the pause menu over the dimmed world, the simulation paused: 继续, 设置,
// 返回标题 (which saves first), and beneath them the world's seed and size, with 复制, which puts the
// seed on the clipboard. The settings (SettingsPage.ts) open from the title or the pause menu.
//
// It reads the game through the Game's methods and the graphics through the app's `GraphicsControl`
// (app/GraphicsControl.ts), which stores the player's choice, applies a live option at once and
// reloads for the rest, and the language through the app's `LanguageControl`
// (app/LanguageSettings.ts): the front end never reaches into the render pipeline or the browser's
// storage. It shows the performance readout (性能显示) in the bottom left corner over every screen,
// and opens the pause menu when the window loses the focus in play, where the player chose so.
// Its keys: one listener ahead of the game's (capture, on the window) while a screen is up, which
// takes every key but the browser's shortcuts; in play only Esc, after the game's own listener has
// let it pass.

/** What the app gives the menu for the graphics (app/GraphicsControl.ts). */
export interface GraphicsControl {
	readonly options: readonly GraphicsOption[];
	/** the player's choice as it stands (the menu's) */
	readonly record: GraphicsRecord;
	/** a choice of one option: stored, applied at once when live */
	set( id: string, choice: string ): void;
	/** a whole preset */
	setPreset( tier: QualityTier ): void;
	/** the reload options whose choice differs from what this load built */
	pending(): string[];
	/** a page's options back to the standard preset's */
	reset( page: 'display' | 'graphics' ): void;
	/** the reload options back to what this load built */
	discard(): void;
	/** forgets the stored choice and the measured tier, then reloads, which measures again */
	detect( into: 'play' | 'title' ): void;
	/** saves the game, then reloads into play (`into`) or to the title */
	reload( into: 'play' | 'title' ): void;
	/** the output's size in device pixels (the canvas's), which the resolution's choices are offered below */
	output(): { width: number; height: number };
	/** the display mode (the Fullscreen API) */
	fullscreen(): boolean;
	setFullscreen( on: boolean ): void;
	/** what the performance readout shows */
	stats(): FrameReadout;
}

/** The frames shown in the last seconds: their rate and mean time, the rate of the slowest one in a
 * hundred, the GPU's time (null where the browser does not measure it), and the size they render at. */
export interface FrameReadout { fps: number; low: number; ms: number; gpuMs: number | null; width: number; height: number }

/** What the app gives the menu for the language (app/LanguageSettings.ts). */
export interface LanguageControl {
	/** auto (the browser's language), then each language there is a catalogue for */
	readonly choices: readonly string[];
	/** the player's choice as it stands */
	readonly choice: string;
	/** a choice: stored, shown from the next load */
	set( choice: string ): void;
	/** the language a choice shows on this browser */
	resolve( choice: string ): string;
}

/** What the app gives the front end besides the game. */
export interface FrontContext {
	game: Game;
	graphics: GraphicsControl;
	language: LanguageControl;
	/** the title's slow turn round the island (on), or the island view for play (off) */
	titleView( on: boolean ): void;
	/** where this load opens: the title, or straight into play (a reload for a setting from play) */
	opening: 'title' | 'play';
	/** a paused page (the test mode): play leaves the simulation's pause as the page set it */
	holdsPause: boolean;
	/** reloads the page into a new game on the world named (generated as the page loads) */
	newWorld( world: WorldName ): void;
}

type Screen = 'title' | 'create' | 'play' | 'pause' | 'settings';

// the interface's frame, which the window scales (GameUi's)
const BOARD_W = 1600, BOARD_H = 900;

// a menu's button, which lets go of the focus a click gave it
function textButton( label: string, parent: Element, onClick: () => void ): HTMLButtonElement {

	const b = button( label, parent, () => undefined );
	b.addEventListener( 'click', ( e ) => {

		onClick();
		if ( e.detail > 0 ) b.blur();

	} );
	return b;

}

export class Front {

	private readonly context: FrontContext;
	private readonly root: HTMLElement;
	private readonly title: HTMLElement;
	private readonly resume: HTMLButtonElement;
	private readonly unread: HTMLElement;
	private readonly create: CreatePage;
	private readonly pause: HTMLElement;
	private readonly seed: HTMLElement;
	private readonly copy: HTMLElement;
	private copied = 0;
	private readonly settings: SettingsPage;
	private readonly stats: HTMLElement;
	private readonly statLines: HTMLElement[];
	private screen: Screen = 'title';
	// where the settings return to
	private from: 'title' | 'pause' = 'title';
	private readonly openers: Record<'title' | 'pause', HTMLButtonElement>;
	private readonly newGame: HTMLButtonElement;
	private k = 0;
	private orbiting = false;
	// the simulation's pause when the pause menu opened
	private heldPause = false;
	private nextStats = 0;

	constructor( context: FrontContext ) {

		this.context = context;
		const root = this.root = el( 'div', 'pl-front', document.body );
		root.lang = document.documentElement.lang;
		for ( const [ name, colour ] of Object.entries( PALETTE ) ) root.style.setProperty( `--${ name }`, colour );
		const stats = this.stats = el( 'div', 'pl-stats pl-num', document.body );
		stats.hidden = true;
		this.statLines = Array.from( { length: 4 }, () => el( 'div', '', stats ) );
		this.rescale();

		this.title = el( 'div', 'pl-screen pl-title-screen', root );
		el( 'div', 'pl-title-name pl-title pl-xb', this.title, t( 'front.name' ) );
		const menu = el( 'nav', 'pl-title-menu', this.title );
		menu.setAttribute( 'aria-label', t( 'front.title.menu' ) );
		this.resume = textButton( t( 'front.title.continue' ), menu, () => this.play() );
		this.newGame = textButton( t( 'front.title.new' ), menu, () => this.openCreate() );
		const fromTitle = textButton( t( 'front.title.settings' ), menu, () => this.openSettings( 'title' ) );
		this.unread = el( 'div', 'pl-title-note', this.title );
		this.unread.setAttribute( 'role', 'status' );

		this.create = new CreatePage( root, {
			slot: () => context.game.slot(),
			create: ( world ) => void this.createWorld( world ),
			close: () => {

				this.show( 'title' );
				this.newGame.focus( { preventScroll: true } );

			},
		} );

		this.pause = el( 'div', 'pl-screen pl-pause', root );
		el( 'div', 'pl-pause-name pl-title pl-xb', this.pause, t( 'front.pause.title' ) );
		const pauseMenu = el( 'nav', 'pl-pause-menu', this.pause );
		pauseMenu.setAttribute( 'aria-label', t( 'front.pause.title' ) );
		textButton( t( 'front.pause.continue' ), pauseMenu, () => this.play() );
		const fromPause = textButton( t( 'front.pause.settings' ), pauseMenu, () => this.openSettings( 'pause' ) );
		this.openers = { title: fromTitle, pause: fromPause };
		textButton( t( 'front.pause.toTitle' ), pauseMenu, () => this.toTitle() );
		// the world: its seed, which the player can copy, and its size
		const world = el( 'div', 'pl-pause-world', this.pause );
		el( 'span', 'pl-label', world, t( 'front.pause.seed' ) );
		const { seed, size } = context.game.world;
		this.seed = el( 'span', 'pl-pause-seed pl-num', world, seed );
		el( 'span', 'pl-pause-size', world, t( `front.world.${ size }` ) );
		const copy = textButton( t( 'front.pause.copy' ), world, () => void this.copySeed() );
		copy.setAttribute( 'aria-label', t( 'front.pause.copySeed' ) );
		this.copy = copy.querySelector( '.pl-face' )!;

		this.settings = new SettingsPage( root, {
			graphics: context.graphics, language: context.language, player: context.game.settings,
			close: () => this.closeSettings(),
			into: () => this.from === 'pause' ? 'play' : 'title',
		} );

		addEventListener( 'keydown', this.onKey, { capture: true } );
		addEventListener( 'keydown', this.onPlayKey );
		addEventListener( 'blur', () => {

			if ( this.screen === 'play' && context.game.settings.on( 'pauseOnBlur' ) ) this.show( 'pause' );

		} );
		// (the first screen: `screen` starts as the title, which it shows)
		if ( context.opening === 'play' ) this.play();
		else this.show( 'title' );

	}

	/** Per frame: the scale, the settings' own reading of the window, and the performance readout. */
	update(): void {

		// eslint-disable-next-line ponlai/scene-clock -- the readout's refresh: when it is written, not what is drawn
		const now = performance.now();
		this.rescale();
		this.settings.update();
		const { settings } = this.context.game, shown = settings.choice( 'stats' );
		if ( this.stats.hidden !== ( shown === 'off' ) ) this.stats.hidden = shown === 'off';
		if ( shown !== 'off' && now >= this.nextStats ) {

			this.nextStats = now + 500;
			const { fps, low, ms, gpuMs, width, height } = this.context.graphics.stats(), full = shown === 'full';
			const lines = [
				full ? t( 'front.stats.frame', { fps: Math.round( fps ), ms: ms.toFixed( 1 ) } ) : t( 'front.stats.fps', { fps: Math.round( fps ) } ),
				full ? t( 'front.stats.low', { fps: Math.round( low ) } ) : '',
				full && gpuMs !== null ? t( 'front.stats.gpu', { ms: gpuMs.toFixed( 1 ) } ) : '',
				full ? t( 'front.stats.size', { width, height } ) : '',
			];
			lines.forEach( ( line, i ) => text( this.statLines[ i ], line ) );

		}

	}

	/** The screen shown ('play': none). */
	get current(): Screen {

		return this.screen;

	}

	private show( screen: Screen ): void {

		const { game } = this.context;
		const was = this.screen;
		this.screen = screen;
		flag( this.title, 'shown', screen === 'title' );
		this.create.shown = screen === 'create';
		flag( this.pause, 'shown', screen === 'pause' );
		this.settings.shown = screen === 'settings';
		flag( this.stats, 'right', screen !== 'play' );
		if ( game.ui ) game.ui.hidden = screen !== 'play';
		if ( screen === 'title' ) {

			this.resume.hidden = ! game.resumed;
			const slot = game.slot();
			text( this.unread, slot.kind !== 'unreadable' ? '' : t( slot.why === 'broken' ? 'front.title.unreadBroken' : 'front.title.unreadVersion' ) );

		}
		// the camera turns round the island behind the title (and the settings opened from it) and
		// comes to the island view for play; the simulation stands still behind every screen, and play takes up the pause it had before the
		// pause menu (the player's own, Space), and a paused test page keeps its pause
		if ( screen !== 'play' ) {

			if ( screen === 'pause' && was === 'play' ) this.heldPause = game.sim.paused;
			game.setPaused( true );

		} else {

			game.setPaused( this.context.holdsPause || ( was === 'pause' && this.heldPause ) );
			// the game is on: the title offers to go back to it
			game.resumed = true;

		}
		const orbit = screen === 'title' || screen === 'create' || screen === 'settings' && this.from === 'title' ? true : screen === 'play' ? false : this.orbiting;
		if ( orbit !== this.orbiting ) {

			this.orbiting = orbit;
			this.context.titleView( orbit );

		}
		const first = this.root.querySelector<HTMLButtonElement>( '.pl-screen.shown .pl-btn:not([hidden])' );
		if ( screen !== 'play' ) first?.focus( { preventScroll: true } );

	}

	private play(): void {

		this.show( 'play' );

	}

	private openCreate(): void {

		this.show( 'create' );
		this.create.open();

	}

	// a new game on the world named: at once on the world this page loaded, else on a reload into it
	private async createWorld( world: WorldName ): Promise<void> {

		const { game } = this.context;
		if ( world.seed !== game.world.seed || world.size !== game.world.size ) return this.context.newWorld( world );
		await game.startOver();
		this.play();

	}

	// the seed onto the clipboard; where the browser refuses, the seed is selected for the player's own copy
	private async copySeed(): Promise<void> {

		let done = false;
		try {

			await navigator.clipboard.writeText( this.context.game.world.seed );
			done = true;

		} catch {

			const range = document.createRange();
			range.selectNodeContents( this.seed );
			getSelection()?.removeAllRanges();
			getSelection()?.addRange( range );

		}
		text( this.copy, t( done ? 'front.pause.copied' : 'front.pause.selected' ) );
		const shown = ++ this.copied;
		setTimeout( () => {

			if ( shown === this.copied ) text( this.copy, t( 'front.pause.copy' ) );

		}, 2000 );

	}

	private toTitle(): void {

		if ( this.context.game.keeps ) this.context.game.autosave();
		this.show( 'title' );

	}

	private openSettings( from: 'title' | 'pause' ): void {

		this.from = from;
		this.show( 'settings' );
		this.settings.open();

	}

	private closeSettings(): void {

		this.show( this.from );
		this.openers[ this.from ].focus( { preventScroll: true } );

	}

	private rescale(): void {

		const k = Math.min( Math.max( Math.min( innerWidth / BOARD_W, innerHeight / BOARD_H ), 0.75 ), 3 );
		if ( k === this.k ) return;
		this.k = k;
		this.root.style.setProperty( '--k', String( k ) );
		this.stats.style.setProperty( '--k', String( k ) );

	}

	// While a screen is up it takes every key (the browser's shortcuts and Tab aside).
	private readonly onKey = ( e: KeyboardEvent ): void => {

		if ( this.screen === 'play' || e.ctrlKey || e.metaKey || e.altKey ) return;
		if ( e.key === 'Tab' ) {

			e.stopImmediatePropagation();
			return;

		}
		let taken = false;
		if ( this.screen === 'settings' ) taken = this.settings.key( e );
		else if ( this.screen === 'create' ) taken = this.create.key( e );
		else if ( e.key === 'Escape' && this.screen === 'pause' ) {

			this.play();
			taken = true;

		} else if ( e.key === 'ArrowDown' || e.key === 'ArrowUp' ) {

			const buttons = [ ...this.root.querySelectorAll<HTMLButtonElement>( '.pl-screen.shown nav .pl-btn' ) ].filter( ( b ) => ! b.hidden );
			const at = buttons.indexOf( document.activeElement as HTMLButtonElement );
			const next = at < 0 ? 0 : ( at + ( e.key === 'ArrowDown' ? 1 : buttons.length - 1 ) ) % buttons.length;
			buttons[ next ]?.focus();
			taken = true;

		}
		// Enter and Space on a focused button are the button's
		if ( ! taken && ( e.key === 'Enter' || e.key === ' ' ) ) return void e.stopImmediatePropagation();
		if ( taken ) e.preventDefault();
		e.stopImmediatePropagation();

	};

	// In play: Esc that the game's interface let pass opens the pause menu.
	private readonly onPlayKey = ( e: KeyboardEvent ): void => {

		if ( this.screen !== 'play' || e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey ) return;
		const target = e.target as Element | null;
		if ( target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ) return;
		e.preventDefault();
		this.show( 'pause' );

	};

}
