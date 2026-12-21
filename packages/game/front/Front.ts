import type { GraphicsOption, GraphicsRecord, QualityTier } from '../../render/setup.ts';
import type { WorldName } from '../../island/land.ts';
import type { Game, GameNames } from '../Game.ts';
import { inspectSave, readSlot, type SlotState } from '../save.ts';
import { CALLED, startingNames } from '../sim/Sim.ts';
import type { PlayerSettings } from '../settings/PlayerSettings.ts';
import { el, flag, text, words, type Words } from '../ui/dom.ts';
import { locale, onLanguage, t } from '../ui/i18n/i18n.ts';
import { paint, palette, type Palette } from '../ui/Palette.ts';
import { CreatePage } from './CreatePage.ts';
import { textButton as button } from './Question.ts';
import { SettingsPage } from './SettingsPage.ts';

// The game's front end: the title screen, the create page, the pause menu and the settings.
//
// The front end (docs/design/ui.md, The front end). The title: the name 蓬莱 upright in calligraphy
// and its choices beside it: 继续 (shown only when there is a game to go on with), 新游戏 and 设置,
// and under them, where the slot holds a save this build cannot read, a line that says so. It
// stands over one of two backdrops, which the app provides:
// - before any world (`game` null: the page opened on the title alone, app/TitlePage.ts), the
//   app's title backdrop (the live open sea now). 继续 is the saved game, where the page can resume
//   it, and the app reloads into its world (`resume`); a new world is always a reload (`newWorld`).
//   There is no play and no pause menu here.
// - over a loaded world (`game`: the title in play's 返回标题, or a load that opens on it), the live
//   island, the camera turning slowly round it (`titleView`). 继续 is the game the page holds (the
//   saved game it resumed as it loaded, or the one played since). Choosing to play sinks the title
//   into the mist, brings the camera to the island view and surfaces the game's interface (GameUi
//   `hidden`). A new world that is the world the page loaded is played at once (a new game on it).
// 新游戏 opens the create page (CreatePage.ts); a world the page has not loaded is a reload into it
// (`newWorld`), the loading screen drawing its chunks as they are generated. In play, Esc (when no part of the
// interface takes it) opens the pause menu over the dimmed world, the simulation paused: 继续, 设置,
// 返回标题 (which saves first), and beneath them the world's seed and size, with 复制, which puts the
// seed on the clipboard. The settings (SettingsPage.ts) open from the title or the pause menu.
//
// It reads the game through the Game's methods and the graphics through the app's `GraphicsControl`
// (app/GraphicsControl.ts), which stores the player's choice and applies an option or a preset at
// once, the player's other settings through the app's `PlayerSettings` (the
// game's, or before a world the app's own), and the language through the app's `LanguageControl`
// (app/LanguageSettings.ts): the front end never reaches into the render pipeline or the browser's
// storage beyond the save slot's state (save.ts). It shows the performance readout (性能显示) in the bottom left corner over every screen,
// and opens the pause menu when the window loses the focus in play, where the player chose so. Its
// colours are those of the player's colour-vision mode (ui/Palette.ts `palette`), as the game's are.
// Its keys: one listener ahead of the game's (capture, on the window) while a screen is up, which
// takes every key but the browser's shortcuts; in play only Esc, after the game's own listener has
// let it pass.

/** What the app gives the menu for the graphics (app/GraphicsControl.ts). */
export interface GraphicsControl {
	readonly options: readonly GraphicsOption[];
	/** the player's choice as it stands (the menu's) */
	readonly record: GraphicsRecord;
	/** a choice of one option: stored and applied at once */
	set( id: string, choice: string ): void;
	/** a whole preset: stored and applied at once */
	setPreset( tier: QualityTier ): void;
	/** a page's options back to the standard preset's */
	reset( page: 'display' | 'graphics' ): void;
	/** forgets the stored choice and the measured tier, saves the game, then reloads into play
	 * (`into`) or to the title, and the load measures again */
	detect( into: 'play' | 'title' ): void;
	/** the output's size in device pixels (the canvas's), which the resolution's choices are offered below */
	output(): { width: number; height: number };
	/** the shares of the display's refresh the frame rate's choices are offered at, each with its rate
	 * (render/post/FramePacer.ts `choices()`: 30 fps or above) */
	frameRates(): ReadonlyArray<{ divisor: number; fps: number }>;
	/** the display mode (the Fullscreen API) */
	fullscreen(): boolean;
	setFullscreen( on: boolean ): void;
	/** what the performance readout shows */
	stats(): FrameReadout;
	/** HDR: whether the display and the browser can show it (the menu offers HDR only there) and
	 * whether this load shows it */
	readonly hdr: { readonly display: boolean; readonly on: boolean };
	/** saves the game and reloads into play (`into`) or to the title with HDR as the player chose it
	 * (`hdr`), a load setting */
	reload( into: 'play' | 'title', hdr: boolean ): void;
	/** the brightness calibration's pattern in place of the image (render/post/Pipeline.ts
	 * `setCalibration`): the dark mark, the HDR peak's mark at `level` times SDR white, or the image */
	calibrate( mode: 'dark' | 'peak' | null, level?: number ): void;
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
	/** a choice: stored (the menu changes the interface's language at once: ui/i18n/i18n.ts `setLocale`) */
	set( choice: string ): void;
	/** the language a choice shows on this browser */
	resolve( choice: string ): string;
}

/** What the app gives the front end. */
export interface FrontContext {
	/** the game on the world this page loaded, or null before any world (the title alone) */
	game: Game | null;
	/** the player's settings besides the graphics: the game's, or before a world the app's own */
	player: PlayerSettings;
	graphics: GraphicsControl;
	language: LanguageControl;
	/** the title's slow turn round the island (on), or the island view for play (off) */
	titleView( on: boolean ): void;
	/** where this load opens: the title, or straight into play (a reload for a setting from play) */
	opening: 'title' | 'play';
	/** a paused page (the test mode): play leaves the simulation's pause as the page set it */
	holdsPause: boolean;
	/** reloads the page into a new game on the world named (generated as the page loads), with the
	 * names the player gave it */
	newWorld( world: WorldName, names: GameNames ): void;
	/** before any world: reloads the page into the saved game's world, in play; null where the page
	 * cannot resume a save (it does not keep one: game/save.ts `resumesSave`) */
	resume: ( () => void ) | null;
}

type Screen = 'title' | 'create' | 'play' | 'pause' | 'settings';

// the interface's frame, which the window scales (GameUi's)
const BOARD_W = 1600, BOARD_H = 900;

// a menu's button, which lets go of the focus a click gave it
function textButton( label: Words, parent: Element, onClick: () => void ): HTMLButtonElement {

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
	// the pause menu, its world's seed and the seed's 复制 (on a loaded world only)
	private readonly pause: HTMLElement | null = null;
	private readonly seed: HTMLElement | null = null;
	private readonly copy: HTMLElement | null = null;
	private copied = 0;
	private readonly settings: SettingsPage;
	private readonly stats: HTMLElement;
	private readonly statLines: HTMLElement[];
	private screen: Screen = 'title';
	// where the settings return to
	private from: 'title' | 'pause' = 'title';
	private readonly openers: Partial<Record<'title' | 'pause', HTMLButtonElement>>;
	private readonly newGame: HTMLButtonElement;
	private k = 0;
	private orbiting = false;
	// the simulation's pause when the pause menu opened
	private heldPause = false;
	private nextStats = 0;
	private painted: Palette | null = null;

	constructor( context: FrontContext ) {

		this.context = context;
		const root = this.root = el( 'div', 'pl-front', document.body );
		root.lang = locale;
		// a change of language (the settings' 语言 row): the page's language, and the words written
		// for a screen as it shows (the title's note) and every half second (the readout)
		onLanguage( () => {

			document.documentElement.lang = root.lang = locale;
			if ( this.screen === 'title' ) this.titleNote( this.context.game ? this.context.game.resumed : this.context.resume !== null );
			this.nextStats = 0;

		} );
		this.recolour();
		const stats = this.stats = el( 'div', 'pl-stats pl-num', document.body );
		stats.hidden = true;
		this.statLines = Array.from( { length: 4 }, () => el( 'div', '', stats ) );
		this.rescale();

		this.title = el( 'div', 'pl-screen pl-title-screen', root );
		el( 'div', 'pl-title-name pl-title pl-xb', this.title, () => t( 'front.name' ) );
		const menu = el( 'nav', 'pl-title-menu', this.title );
		words( menu, () => t( 'front.title.menu' ), 'aria-label' );
		this.resume = textButton( () => t( 'front.title.continue' ), menu, () => this.goOn() );
		this.newGame = textButton( () => t( 'front.title.new' ), menu, () => this.openCreate() );
		const fromTitle = textButton( () => t( 'front.title.settings' ), menu, () => this.openSettings( 'title' ) );
		this.openers = { title: fromTitle };
		this.unread = el( 'div', 'pl-title-note', this.title );
		this.unread.setAttribute( 'role', 'status' );

		this.create = new CreatePage( root, {
			slot: () => this.slot(),
			create: ( world, names ) => void this.createWorld( world, names ),
			names: () => ( { player: CALLED.player, island: CALLED.island, cast: context.game?.startingNames() ?? startingNames( { language: locale } ) } ),
			close: () => {

				this.show( 'title' );
				this.newGame.focus( { preventScroll: true } );

			},
		} );

		const { game } = context;
		if ( game ) {

			const pause = this.pause = el( 'div', 'pl-screen pl-pause', root );
			el( 'div', 'pl-pause-name pl-title pl-xb', pause, () => t( 'front.pause.title' ) );
			const pauseMenu = el( 'nav', 'pl-pause-menu', pause );
			words( pauseMenu, () => t( 'front.pause.title' ), 'aria-label' );
			textButton( () => t( 'front.pause.continue' ), pauseMenu, () => this.play() );
			this.openers.pause = textButton( () => t( 'front.pause.settings' ), pauseMenu, () => this.openSettings( 'pause' ) );
			textButton( () => t( 'front.pause.toTitle' ), pauseMenu, () => this.toTitle() );
			// the world: its seed, which the player can copy, and its size
			const world = el( 'div', 'pl-pause-world', pause );
			el( 'span', 'pl-label', world, () => t( 'front.pause.seed' ) );
			const { seed, size } = game.world;
			this.seed = el( 'span', 'pl-pause-seed pl-num', world, seed );
			el( 'span', 'pl-pause-size', world, () => t( `front.world.${ size }` ) );
			const copy = textButton( () => t( 'front.pause.copy' ), world, () => void this.copySeed() );
			words( copy, () => t( 'front.pause.copySeed' ), 'aria-label' );
			this.copy = copy.querySelector( '.pl-face' )!;

		}

		this.settings = new SettingsPage( root, {
			graphics: context.graphics, language: context.language, player: context.player,
			models: () => context.game?.minds?.choices() ?? null,
			model: () => context.game?.minds?.choice() ?? null,
			close: () => this.closeSettings(),
			into: () => this.from === 'pause' ? 'play' : 'title',
		} );

		addEventListener( 'keydown', this.onKey, { capture: true } );
		addEventListener( 'keydown', this.onPlayKey );
		addEventListener( 'blur', () => {

			if ( this.screen === 'play' && context.player.on( 'pauseOnBlur' ) ) this.show( 'pause' );

		} );
		// (the first screen: `screen` starts as the title, which it shows; play only on a world). A
		// page sent into play to resume a save it then could not load (the title before a world
		// offers 继续 for a save of the right format and world, not knowing the game's kinds of thing:
		// ../save.ts) opens on the title instead, which says why
		if ( context.opening === 'play' && game && ( game.resumed || game.slot().kind !== 'unreadable' ) ) this.play();
		else this.show( 'title' );

	}

	/** Per frame: the scale, the settings' own reading of the window, and the performance readout. */
	update(): void {

		// eslint-disable-next-line ponlai/scene-clock -- the readout's refresh: when it is written, not what is drawn
		const now = performance.now();
		this.rescale();
		this.recolour();
		this.settings.update();
		const shown = this.context.player.choice( 'stats' );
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

		const { game, resume } = this.context;
		const was = this.screen;
		this.screen = screen;
		flag( this.title, 'shown', screen === 'title' );
		this.create.shown = screen === 'create';
		if ( this.pause ) flag( this.pause, 'shown', screen === 'pause' );
		this.settings.shown = screen === 'settings';
		flag( this.stats, 'right', screen !== 'play' );
		if ( ! game ) {

			// before any world: the title and its pages over the app's backdrop, nothing to play
			if ( screen === 'title' ) this.titleNote( resume !== null );
			this.focusFirst();
			return;

		}
		if ( game.ui ) game.ui.hidden = screen !== 'play';
		if ( screen === 'title' ) this.titleNote( game.resumed );
		// the camera turns round the island behind the title (and the settings opened from it) and
		// comes to the island view for play; the simulation stands still behind every screen, and play takes up the pause it had before the
		// pause menu (the player's own, Space: Game `wantsPaused`, never the hold of minds that are down),
		// and a paused test page keeps its pause
		if ( screen !== 'play' ) {

			if ( screen === 'pause' && was === 'play' ) this.heldPause = game.wantsPaused;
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
		if ( screen !== 'play' ) this.focusFirst();

	}

	// 继续 where there is a game to go on with (`playable`: the page's own, or before any world a save
	// the page can resume), and the line under the choices where the slot holds a save it cannot read
	private titleNote( playable: boolean ): void {

		const held = this.slot();
		this.resume.hidden = ! playable || ( ! this.context.game && held.kind !== 'readable' );
		text( this.unread, held.kind !== 'unreadable' ? '' : t( held.why === 'broken' ? 'front.title.unreadBroken' : 'front.title.unreadVersion' ) );

	}

	// what the save slot holds now: the title and the create page say so (the game's, which knows a
	// save it failed to load, over a world: Game.slot)
	private slot(): SlotState {

		return this.context.game?.slot() ?? inspectSave( readSlot() );

	}

	private focusFirst(): void {

		this.root.querySelector<HTMLButtonElement>( '.pl-screen.shown .pl-btn:not([hidden])' )?.focus( { preventScroll: true } );

	}

	private play(): void {

		this.show( 'play' );

	}

	// the title's 继续: play the page's game, or before any world reload into the saved one's
	private goOn(): void {

		if ( this.context.game ) this.play();
		else this.context.resume?.();

	}

	private openCreate(): void {

		this.show( 'create' );
		this.create.open();

	}

	// a new game on the world named: at once on the world this page loaded, else on a reload into it
	private async createWorld( world: WorldName, names: GameNames ): Promise<void> {

		const { game } = this.context;
		if ( ! game || world.seed !== game.world.seed || world.size !== game.world.size ) return this.context.newWorld( world, names );
		await game.startOver( names );
		this.play();

	}

	// the seed onto the clipboard; where the browser refuses, the seed is selected for the player's own copy
	private async copySeed(): Promise<void> {

		const { game } = this.context, { seed, copy } = this;
		if ( ! game || ! seed || ! copy ) return;
		let done = false;
		try {

			await navigator.clipboard.writeText( game.world.seed );
			done = true;

		} catch {

			const range = document.createRange();
			range.selectNodeContents( seed );
			getSelection()?.removeAllRanges();
			getSelection()?.addRange( range );

		}
		text( copy, t( done ? 'front.pause.copied' : 'front.pause.selected' ) );
		const shown = ++ this.copied;
		setTimeout( () => {

			if ( shown === this.copied ) text( copy, t( 'front.pause.copy' ) );

		}, 2000 );

	}

	private toTitle(): void {

		const { game } = this.context;
		if ( game?.keeps ) game.autosave();
		this.show( 'title' );

	}

	private openSettings( from: 'title' | 'pause' ): void {

		this.from = from;
		this.show( 'settings' );
		this.settings.open();

	}

	private closeSettings(): void {

		this.show( this.from );
		this.openers[ this.from ]?.focus( { preventScroll: true } );

	}

	/** The colours of the player's colour-vision mode, painted where it changed. */
	private recolour(): void {

		const colours = palette( this.context.player.choice( 'colourVision' ) );
		if ( colours === this.painted ) return;
		this.painted = colours;
		paint( this.root, colours );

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

		if ( this.screen !== 'play' || ! this.pause || e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey ) return;
		const target = e.target as Element | null;
		if ( target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ) return;
		e.preventDefault();
		this.show( 'pause' );

	};

}
