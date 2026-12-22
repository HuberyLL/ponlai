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
// The title stands over one of two backdrops, which the app provides:
// - before any world (`game` null), the app's own (app/TitleBackdrop.ts). 继续 reloads into the saved
//   game's world (`resume`), and a new world is always a reload (`newWorld`). There is no play and
//   no pause menu here.
// - over a loaded world, the live island. 继续 is the game the page holds. A new world that is the
//   one the page loaded is played at once; any other is a reload into it.
//
// The front end never reaches into the render pipeline or the browser's storage beyond the save
// slot's state: it goes through the app's controls below. Its keys: one listener ahead of the
// game's (capture, on the window) while a screen is up, which takes every key but the browser's
// shortcuts; in play only Esc, after the game's own listener has let it pass.

export interface GraphicsControl {
	readonly options: readonly GraphicsOption[];
	readonly record: GraphicsRecord;
	/** stored and applied at once */
	set( id: string, choice: string ): void;
	/** stored and applied at once */
	setPreset( tier: QualityTier ): void;
	/** a page's options back to the standard preset's */
	reset( page: 'display' | 'graphics' ): void;
	/** forgets the stored choice and the measured tier, saves the game, then reloads, and the
	 * load measures again */
	detect( into: 'play' | 'title' ): void;
	/** in device pixels; the resolution's choices are offered below it */
	output(): { width: number; height: number };
	/** the shares of the display's refresh the frame rate's choices are offered at
	 * (render/post/FramePacer.ts `choices()`: 30 fps or above) */
	frameRates(): ReadonlyArray<{ divisor: number; fps: number }>;
	fullscreen(): boolean;
	setFullscreen( on: boolean ): void;
	stats(): FrameReadout;
	/** `display`: whether the display and the browser can show it (the menu offers HDR only
	 * there); `on`: whether this load shows it */
	readonly hdr: { readonly display: boolean; readonly on: boolean };
	/** saves the game and reloads with HDR as the player chose it, a load setting */
	reload( into: 'play' | 'title', hdr: boolean ): void;
	/** the pattern in place of the image: the dark mark, the HDR peak's mark at `level` times SDR
	 * white, or (null) the image */
	calibrate( mode: 'dark' | 'peak' | null, level?: number ): void;
}

/** Over the last seconds: `low` is the rate of the slowest frame in a hundred, `gpuMs` null where
 * the browser does not measure it, the size the one frames render at. */
export interface FrameReadout { fps: number; low: number; ms: number; gpuMs: number | null; width: number; height: number }

export interface LanguageControl {
	/** `auto` (the browser's language), then each language there is a catalogue for */
	readonly choices: readonly string[];
	readonly choice: string;
	/** only stores it: the menu changes the interface's language itself (ui/i18n/i18n.ts
	 * `setLocale`) */
	set( choice: string ): void;
	resolve( choice: string ): string;
}

export interface FrontContext {
	/** null before any world (the title alone) */
	game: Game | null;
	/** the player's settings besides the graphics: the game's, or before a world the app's own */
	player: PlayerSettings;
	graphics: GraphicsControl;
	language: LanguageControl;
	/** on: the title's slow turn round the island; off: the island view for play */
	titleView( on: boolean ): void;
	/** play: a reload for a setting from play, or into a world */
	opening: 'title' | 'play';
	/** a paused page (the test mode): play leaves the simulation's pause as the page set it */
	holdsPause: boolean;
	/** reloads the page, which generates the world as it loads */
	newWorld( world: WorldName, names: GameNames ): void;
	/** before any world: reloads the page into the saved game's world, in play; null where the
	 * page cannot resume a save (game/save.ts `resumesSave`) */
	resume: ( () => void ) | null;
}

type Screen = 'title' | 'create' | 'play' | 'pause' | 'settings';

// the interface's frame, which the window scales (GameUi's)
const BOARD_W = 1600, BOARD_H = 900;

// it lets go of the focus a click gave it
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
	// on a loaded world only
	private readonly pause: HTMLElement | null = null;
	private readonly seed: HTMLElement | null = null;
	private readonly copy: HTMLElement | null = null;
	private copied = 0;
	private readonly settings: SettingsPage;
	private readonly stats: HTMLElement;
	private readonly statLines: HTMLElement[];
	private screen: Screen = 'title';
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
		// the words written as a screen shows or every half second are not rewritten by `words`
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
		// (`screen` starts as the title; play only on a world.) A page sent into play to resume a
		// save it then could not load opens on the title instead, which says why: the title before
		// a world offers 继续 for a save of the right format and world, not knowing the game's kinds
		// of thing (../save.ts)
		if ( context.opening === 'play' && game && ( game.resumed || game.slot().kind !== 'unreadable' ) ) this.play();
		else this.show( 'title' );

	}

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

	/** 'play': no screen. */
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

			if ( screen === 'title' ) this.titleNote( resume !== null );
			this.focusFirst();
			return;

		}
		if ( game.ui ) game.ui.hidden = screen !== 'play';
		if ( screen === 'title' ) this.titleNote( game.resumed );
		// the simulation stands still behind every screen, and play takes up the pause it had
		// before the pause menu (the player's own, Space: Game `wantsPaused`, never the hold of
		// minds that are down); a paused test page keeps its pause
		if ( screen !== 'play' ) {

			if ( screen === 'pause' && was === 'play' ) this.heldPause = game.wantsPaused;
			game.setPaused( true );

		} else {

			game.setPaused( this.context.holdsPause || ( was === 'pause' && this.heldPause ) );
			game.resumed = true;

		}
		const orbit = screen === 'title' || screen === 'create' || screen === 'settings' && this.from === 'title' ? true : screen === 'play' ? false : this.orbiting;
		if ( orbit !== this.orbiting ) {

			this.orbiting = orbit;
			this.context.titleView( orbit );

		}
		if ( screen !== 'play' ) this.focusFirst();

	}

	// `playable`: there is a game to go on with, the page's own or, before any world, a save the
	// page can resume
	private titleNote( playable: boolean ): void {

		const held = this.slot();
		this.resume.hidden = ! playable || ( ! this.context.game && held.kind !== 'readable' );
		text( this.unread, held.kind !== 'unreadable' ? '' : t( held.why === 'broken' ? 'front.title.unreadBroken' : 'front.title.unreadVersion' ) );

	}

	// (over a world the game's, which knows a save it failed to load)
	private slot(): SlotState {

		return this.context.game?.slot() ?? inspectSave( readSlot() );

	}

	private focusFirst(): void {

		this.root.querySelector<HTMLButtonElement>( '.pl-screen.shown .pl-btn:not([hidden])' )?.focus( { preventScroll: true } );

	}

	private play(): void {

		this.show( 'play' );

	}

	private goOn(): void {

		if ( this.context.game ) this.play();
		else this.context.resume?.();

	}

	private openCreate(): void {

		this.show( 'create' );
		this.create.open();

	}

	// at once on the world this page loaded, else on a reload into it
	private async createWorld( world: WorldName, names: GameNames ): Promise<void> {

		const { game } = this.context;
		if ( ! game || world.seed !== game.world.seed || world.size !== game.world.size ) return this.context.newWorld( world, names );
		await game.startOver( names );
		this.play();

	}

	// where the browser refuses the clipboard, the seed is selected for the player's own copy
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

	// While a screen is up it takes every key, the browser's shortcuts and Tab aside.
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

	// Esc that the game's interface let pass opens the pause menu.
	private readonly onPlayKey = ( e: KeyboardEvent ): void => {

		if ( this.screen !== 'play' || ! this.pause || e.key !== 'Escape' || e.ctrlKey || e.metaKey || e.altKey ) return;
		const target = e.target as Element | null;
		if ( target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ) return;
		e.preventDefault();
		this.show( 'pause' );

	};

}
