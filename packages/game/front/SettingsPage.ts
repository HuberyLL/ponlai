import { ACTIVE_QUALITY, type GraphicsOption, type QualityTier } from '../../render/setup.ts';
import { KEY_ROWS, PLAYER_SETTINGS, bindable, type PlayerSetting, type PlayerSettings, type SettingPage } from '../settings/PlayerSettings.ts';
import { levelStroke } from '../ui/Brush.ts';
import { el, flag, svgEl, words, type Words } from '../ui/dom.ts';
import { InkPath } from '../ui/InkPath.ts';
import { lookup, onLanguage, setLocale, t } from '../ui/i18n/i18n.ts';
import { PALETTE } from '../ui/Palette.ts';
import { ActionRow, KeysRow, SliderRow, StepperRow, scrollStroke, type Choice, type Row } from './SettingsRows.ts';
import type { GraphicsControl, LanguageControl } from './Front.ts';
import { Question, textButton } from './Question.ts';
import { Calibration } from './Calibration.ts';

// The settings menu: five pages of rows over the live scene, the foot's actions and its questions.
//
// The settings menu (docs/design/ui.md, Settings): the heading 设置 with the pages beside it (显示,
// 画质, 操控, 键位, 游戏), one long stroke beneath them, the page's rows (SettingsRows.ts) in a column
// at the left under a mist that clears to the right, where the island shows what a change does, and
// at the foot the keys' hints, 恢复默认 and 返回.
//
// The rows are data: the graphics options of the render pipeline's table (GraphicsOptions.ts)
// through the app's control, by group; the player's settings (PlayerSettings.ts) by page and
// section; the keys' actions. Their words are in the catalogue by id (`front.option.<id>.name`; a
// choice's, `front.option.<id>.<choice>`, else the shared `front.choice.<choice>`), so a new row
// needs its data and its words. What is the menu's own: the display mode, the preset, the detection
// and the language.
//
// - A setting acts at once, the graphics' presets and the language included: a change of language
//   (ui/i18n/i18n.ts `setLocale`) rewrites every word on the screen, the menu's own with the page
//   and the row in hand kept.
// - The resolution's choices are named by their size in pixels as the output stands (its height,
//   the width the view's aspect), and only those below the output's own height are offered besides
//   the output's size itself (native); a stored height the output no longer exceeds shows as
//   native, which is what it renders.
// - 自定义 is shown, never chosen: it stands past the presets while the options differ from each.
// - A question is asked over a mist with the page behind it inert (Question.ts); Esc takes its last
//   answer.
// - HDR's rows show on a display that reports a high dynamic range, or on a load drawn in HDR. HDR is a load setting: a change
//   asks to reload (稍后 keeps it for the next load); the peak and the paper white take no choice on
//   an SDR load. 亮度校准 opens the calibration over the screen, the menu hidden (Calibration.ts).
//
// Keys: ↑/↓ between rows and on to the foot, ←/→ the row's control, Enter takes, Q/E turn the
// pages, Esc goes back (first out of a cell that listens or a question).

const PAGES = [ 'display', 'graphics', 'controls', 'keys', 'game' ] as const;
type Page = typeof PAGES[ number ];

export interface SettingsContext {
	graphics: GraphicsControl;
	language: LanguageControl;
	player: PlayerSettings;
	/** the islanders' models the player may choose now (the `model` setting's ids that the
	 * development server has a key for: Game.ts `minds`); null where the islanders do not think with
	 * them (the stand-in, a page before any world) or the server has not said */
	models(): readonly string[] | null;
	/** the model they think with now, one the player chose or, without a key for that, the game's own;
	 * null where they think with none */
	model(): string | null;
	/** back to the screen the menu was opened from */
	close(): void;
	/** where a reload opens: the screen's own place */
	into(): 'play' | 'title';
}

// (the keys of rows that are data are built from their ids)
const say = ( key: string, values?: Record<string, unknown> ) => ( t as unknown as ( key: string, values?: Record<string, unknown> ) => string )( key, values );
const nameOf = ( id: string ) => say( `front.option.${ id }.name` );
const choiceOf = ( id: string, choice: string ) => lookup( `front.option.${ id }.${ choice }`, lookup( `front.choice.${ choice }`, choice ) );

export class SettingsPage {

	private readonly context: SettingsContext;
	private readonly screen: HTMLElement;
	private readonly list: HTMLElement;
	private readonly tabs = new Map<Page, HTMLButtonElement>();
	private readonly bodies = new Map<Page, HTMLElement>();
	private readonly rows: Record<Page, Row[]> = { display: [], graphics: [], controls: [], keys: [], game: [] };
	private readonly hints: HTMLElement;
	private readonly foot: HTMLElement;
	private readonly question: Question;
	private readonly calibration: Calibration;
	private readonly placeScroll: () => void;
	private page: Page = 'display';
	// the pages whose rows have been drawn
	private readonly drawn = new Set<Page>();
	private isShown = false;
	// what the resolution's names and the display mode were read from
	private output = '';

	constructor( parent: Element, context: SettingsContext ) {

		this.context = context;
		const screen = this.screen = el( 'div', 'pl-screen pl-settings', parent );
		screen.setAttribute( 'role', 'dialog' );
		words( screen, () => t( 'front.settings.title' ), 'aria-label' );
		const main = el( 'div', 'pl-settings-main', screen );

		const head = el( 'div', 'pl-settings-head', main );
		el( 'div', 'pl-settings-name pl-title pl-xb', head, () => t( 'front.settings.title' ) );
		const nav = el( 'nav', 'pl-settings-tabs', head );
		nav.setAttribute( 'role', 'tablist' );
		el( 'span', 'pl-hint-key', nav, 'Q' );
		for ( const page of PAGES ) {

			const b = this.button( () => say( `front.settings.page.${ page }` ), nav, () => this.turnTo( page ) );
			b.setAttribute( 'role', 'tab' );
			this.tabs.set( page, b );

		}
		el( 'span', 'pl-hint-key', nav, 'E' );
		const rule = svgEl( 'svg', { class: 'pl-settings-rule pl-sh', viewBox: '0 0 1000 14', 'aria-hidden': 'true' }, head );
		new InkPath( rule, { colour: PALETTE.gao, opacity: 0.8 }, 23 ).set( levelStroke( 2, 996, 7, 4.2, 1.6, { entry: 0.05, exit: 0.55 } ) );

		this.list = el( 'div', 'pl-settings-list', main );
		this.placeScroll = scrollStroke( main, this.list );
		for ( const page of PAGES ) this.bodies.set( page, el( 'div', 'pl-settings-body', this.list ) );
		this.buildDisplay();
		this.buildGraphics();
		this.buildPlayer( 'controls' );
		this.buildKeys();
		this.buildPlayer( 'game' );

		const foot = this.foot = el( 'div', 'pl-settings-foot', main );
		this.hints = el( 'div', 'pl-settings-hints', foot );
		this.hints.setAttribute( 'aria-hidden', 'true' );
		this.button( () => t( 'front.settings.reset' ), foot, () => this.askReset() );
		this.button( () => t( 'front.settings.back' ), foot, () => this.leave() );
		this.question = new Question( screen, main );
		this.calibration = new Calibration( screen, context.graphics, context.player, () => {

			flag( this.screen, 'calibrating', false );
			this.rows.display.find( ( r ) => r.id === 'calibrate' )?.element.focus( { preventScroll: true } );
			this.refresh();

		} );
		// the hints follow the row in hand
		main.addEventListener( 'focusin', () => this.showHints() );
		// a change of language: the rows' values (on every page drawn so far) and the hints are written
		// again (the names, headings and buttons follow by themselves: ui/dom.ts `words`)
		onLanguage( () => {

			for ( const page of this.drawn ) if ( page !== this.page ) for ( const row of this.rows[ page ] ) row.refresh();
			if ( this.drawn.has( this.page ) ) this.refresh();

		} );

	}

	set shown( on: boolean ) {

		this.isShown = on;
		flag( this.screen, 'shown', on );
		if ( ! on ) this.ask( null );
		// (the calibration's pattern never outlives the menu)
		if ( ! on ) this.calibration.close();

	}

	/** Opened on its first page: every row shows its value as it stands. */
	open(): void {

		this.turnTo( 'display' );

	}

	/** Per frame: the window may have changed, the display mode (the browser's own key, Esc), or the
	 * display's refresh (measured over the first frames, or another display's once the window moves:
	 * the frame rate's choices follow it). */
	update(): void {

		if ( ! this.isShown ) return;
		const { width, height } = this.context.graphics.output(), full = this.context.graphics.fullscreen();
		const rates = this.context.graphics.frameRates().map( ( r ) => r.fps ).join( ',' );
		const output = `${ width } ${ height } ${ full } ${ rates }`;
		if ( output === this.output ) return;
		this.output = output;
		this.refresh();

	}

	/** A key while the menu is up; true when it took it. */
	key( e: KeyboardEvent ): boolean {

		// (a held Enter takes once)
		if ( e.repeat && ( e.key === 'Enter' || e.key === ' ' || e.key === 'Escape' ) ) return true;
		if ( this.calibration.open ) return this.calibration.key( e );
		if ( this.question.open ) return this.question.key( e );
		const rows = this.rows[ this.page ], focused = document.activeElement;
		const row = rows.find( ( r ) => r.element === focused );
		if ( row instanceof KeysRow && row.listening ) return row.key( e );
		if ( e.key === 'Escape' ) {

			this.leave();
			return true;

		}
		if ( e.code === 'KeyQ' || e.code === 'KeyE' ) {

			const at = PAGES.indexOf( this.page ) + ( e.code === 'KeyQ' ? PAGES.length - 1 : 1 );
			this.turnTo( PAGES[ at % PAGES.length ] );
			return true;

		}
		const foot = this.footButtons(), inFoot = foot.indexOf( focused as HTMLButtonElement );
		if ( e.key === 'ArrowDown' || e.key === 'ArrowUp' ) {

			const down = e.key === 'ArrowDown', at = row ? rows.indexOf( row ) : - 1;
			if ( inFoot >= 0 ) ( down ? null : rows[ rows.length - 1 ] )?.element.focus();
			else if ( at < 0 ) rows[ 0 ].element.focus();
			else if ( down && at === rows.length - 1 ) foot[ foot.length - 1 ].focus();
			else rows[ Math.max( at + ( down ? 1 : - 1 ), 0 ) ].element.focus();
			return true;

		}
		if ( inFoot >= 0 && ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) ) {

			foot[ inFoot + ( e.key === 'ArrowLeft' ? - 1 : 1 ) ]?.focus();
			return true;

		}
		return row?.key( e ) ?? false;

	}

	private button( label: Words, parent: Element, onClick: () => void ): HTMLButtonElement {

		return textButton( label, parent, onClick );

	}

	// ------------------------------------------------------------------ the pages' rows

	private heading( page: Page, id: string ): void {

		el( 'div', 'pl-settings-group pl-label', this.bodies.get( page )!, () => say( `front.settings.section.${ id }` ) );

	}

	private addStepper( page: Page, id: string, choices: () => readonly Choice[], current: () => string, choose: ( id: string ) => void, more: { inactive?: () => boolean } = {} ): void {

		this.rows[ page ].push( new StepperRow( this.bodies.get( page )!, { id, label: () => nameOf( id ), choices, current, inactive: more.inactive, choose: ( c ) => {

			choose( c );
			this.refresh();

		} } ) );

	}

	private buildDisplay(): void {

		const { graphics } = this.context;
		this.heading( 'display', 'screen' );
		this.addStepper( 'display', 'display', () => [ 'full', 'window' ].map( ( c ) => ( { id: c, words: choiceOf( 'display', c ) } ) ), () => graphics.fullscreen() ? 'full' : 'window', ( c ) => graphics.setFullscreen( c === 'full' ) );
		for ( const option of graphics.options ) if ( option.group === 'display' ) this.addOption( 'display', option );
		this.buildPlayer( 'display' );

	}

	private buildGraphics(): void {

		const { graphics } = this.context;
		const custom = () => graphics.record.preset === 'custom';
		this.heading( 'graphics', 'overall' );
		this.addStepper( 'graphics', 'preset', () => [ ...ACTIVE_QUALITY, ...( custom() ? [ 'custom' ] : [] ) ].map( ( c ) => ( { id: c, words: choiceOf( 'preset', c ) } ) ), () => graphics.record.preset, ( c ) => {

			if ( c !== 'custom' ) graphics.setPreset( c as QualityTier );

		} );
		this.rows.graphics.push( new ActionRow( this.bodies.get( 'graphics' )!, { id: 'detect', label: () => nameOf( 'detect' ), words: () => choiceOf( 'detect', 'run' ), act: () => this.ask( t( 'front.settings.ask.detect' ), [
			[ t( 'front.settings.ask.run' ), () => graphics.detect( this.context.into() ) ],
			[ t( 'front.settings.ask.cancel' ), () => {} ],
		] ) } ) );
		for ( const group of [ 'image', 'shadows', 'lighting', 'world', 'effects' ] as const ) {

			this.heading( 'graphics', group );
			for ( const option of graphics.options ) if ( option.group === group ) this.addOption( 'graphics', option );

		}

	}

	private addOption( page: Page, option: GraphicsOption ): void {

		const { graphics } = this.context, { id } = option;
		const sizes = id === 'resolution', rates = id === 'frameRate';
		const choices = sizes ? () => this.sizes() : rates ? () => this.rates() : () => option.choices.map( ( c ) => ( { id: c.id, words: choiceOf( id, c.id ) } ) );
		const record = () => graphics.record.options;
		// an option's off: the choice that sets each of its fields false (a switch's `off`, a levelled
		// switch's low)
		const offOf = ( o: GraphicsOption | undefined ) => o?.choices.find( ( c ) => Object.values( c.values ).every( ( v ) => v === false ) )?.id;
		const isOff = ( other: string ) => record()[ other ] === offOf( graphics.options.find( ( o ) => o.id === other ) );
		// an option another one leaves nothing to do: the ambient occlusion and the contact shadows
		// read the meadow shadows' prepass, the flare the bloom's chain
		const inactive: Record<string, () => boolean> = {
			contactShadows: () => isOff( 'meadowShadows' ),
			ao: () => isOff( 'meadowShadows' ),
			flare: () => isOff( 'bloom' ),
		};
		const off = inactive[ id ], shownOff = offOf( option );
		const current = sizes ? () => this.shownHeight() : rates ? () => this.shownRate() : () => off?.() && shownOff !== undefined ? shownOff : record()[ id ];
		this.addStepper( page, id, choices, current, ( c ) => graphics.set( id, c ), { inactive: off } );

	}

	private buildPlayer( page: SettingPage ): void {

		let section = '';
		for ( const s of PLAYER_SETTINGS ) {

			if ( s.page !== page ) continue;
			if ( s.section !== section ) {

				this.heading( page, section = s.section );
				if ( section === 'interface' ) this.addLanguage();

			}
			this.addPlayerSetting( page, s );

		}

	}

	private addPlayerSetting( page: Page, s: PlayerSetting ): void {

		const { player, graphics } = this.context;
		const hdr = s.id === 'hdr' || s.id === 'hdrPeak' || s.id === 'paperWhite';
		if ( hdr && ! graphics.hdr.display && ! graphics.hdr.on ) return;
		if ( s.kind === 'choice' ) {

			// (the models: those offered now, the one they think with among them; none offered, that one, dimmed)
			const model = s.id === 'model', current = () => model && this.context.model() || player.choice( s.id );
			const offered = () => s.choices.filter( ( c ) => c === current() || this.context.models()?.includes( c ) );
			return this.addStepper( page, s.id, () => ( model ? offered() : s.choices ).map( ( c ) => ( { id: c, words: choiceOf( s.id, c ) } ) ), current, ( c ) => {

				player.set( s.id, c );
				if ( s.id === 'hdr' ) this.askHdrReload();

			}, { inactive: model ? () => this.context.models() === null : undefined } );

		}
		this.rows[ page ].push( new SliderRow( this.bodies.get( page )!, {
			id: s.id, label: () => nameOf( s.id ), min: s.min, max: s.max, step: s.step, standard: s.standard,
			inactive: hdr ? () => ! graphics.hdr.on : undefined,
			current: () => player.number( s.id ),
			words: ( value ) => lookup( `front.option.${ s.id }.value`, String( value ), { value } ),
			choose: ( value ) => {

				player.set( s.id, value );
				this.refresh();

			},
		} ) );
		if ( s.id === 'brightness' ) this.rows[ page ].push( new ActionRow( this.bodies.get( page )!, { id: 'calibrate', label: () => nameOf( 'calibrate' ), words: () => choiceOf( 'calibrate', 'run' ), act: () => {

			flag( this.screen, 'calibrating', true );
			this.calibration.start();

		} } ) );

	}

	// HDR chosen otherwise than this load draws: the reload asked for (稍后: the next load)
	private askHdrReload(): void {

		const { graphics, player } = this.context;
		if ( player.on( 'hdr' ) === graphics.hdr.on ) return;
		this.ask( t( 'front.settings.ask.hdr' ), [
			[ t( 'front.settings.ask.reload' ), () => graphics.reload( this.context.into(), player.on( 'hdr' ) ) ],
			[ t( 'front.settings.ask.later' ), () => {} ],
		] );

	}

	private addLanguage(): void {

		const { language } = this.context;
		// (a language is named in its own words, the same in every catalogue)
		this.addStepper( 'game', 'lang', () => language.choices.map( ( c ) => ( { id: c, words: choiceOf( 'lang', c ) } ) ), () => language.choice, ( c ) => this.setLanguage( c ) );

	}

	// a language chosen: stored, and the interface's language at once (auto: the browser's)
	private setLanguage( choice: string ): void {

		const { language } = this.context;
		language.set( choice );
		setLocale( language.resolve( choice ) );

	}

	private buildKeys(): void {

		const { player } = this.context;
		let section = '';
		for ( const { action, section: s } of KEY_ROWS ) {

			if ( s !== section ) this.heading( 'keys', section = s );
			this.rows.keys.push( new KeysRow( this.bodies.get( 'keys' )!, {
				id: action, label: () => say( `front.key.action.${ action }` ),
				bound: () => player.bound( action ),
				bind: ( slot, code ) => {

					if ( code !== '' && ! bindable( code ) ) return false;
					player.bind( action, slot, code );
					this.refresh();
					return true;

				},
			} ) );

		}

	}

	// ------------------------------------------------------------------ the frame rate's choices

	// auto, then each share of the display's refresh it holds at 30 fps or above, named by its rate
	// (120, 60, 40, 30 at 120 Hz; 144, 72, 48, 36 at 144 Hz)
	private rates(): Choice[] {

		const option = this.context.graphics.options.find( ( o ) => o.id === 'frameRate' )!;
		const offered = new Map( this.context.graphics.frameRates().map( ( r ) => [ String( r.divisor ), r.fps ] ) );
		return option.choices.filter( ( c ) => c.id === 'auto' || offered.has( c.id ) ).map( ( c ) => ( {
			id: c.id, words: c.id === 'auto' ? choiceOf( 'frameRate', 'auto' ) : t( 'front.option.frameRate.rate', { fps: Math.round( offered.get( c.id )! * 10 ) / 10 } ),
		} ) );

	}

	// the frame rate's choice as it shows: a stored share this display does not offer (every fourth
	// refresh, 15 fps at 60 Hz) runs at the slowest it offers (FramePacer `setDivisor`)
	private shownRate(): string {

		const stored = this.context.graphics.record.options.frameRate, offered = this.rates();
		return offered.some( ( c ) => c.id === stored ) ? stored : offered[ offered.length - 1 ].id;

	}

	// ------------------------------------------------------------------ the resolution's sizes

	private sizes(): Choice[] {

		const option = this.context.graphics.options.find( ( o ) => o.id === 'resolution' )!;
		const { width, height } = this.context.graphics.output(), aspect = width / Math.max( height, 1 );
		return option.choices.filter( ( c ) => this.rowsOf( c.id ) < height ).map( ( c ) => {

			const rows = this.rowsOf( c.id );
			return { id: c.id, words: rows > 0 ? t( 'front.option.resolution.size', { width: Math.round( rows * aspect ), height: rows } ) : t( 'front.option.resolution.size', { width, height } ) };

		} );

	}

	// the resolution's height of a choice (0 for native)
	private rowsOf( choice: string ): number {

		const option = this.context.graphics.options.find( ( o ) => o.id === 'resolution' );
		return Number( option?.choices.find( ( c ) => c.id === choice )?.values[ 'render.dynamic.rows' ] ?? 0 );

	}

	// the resolution's choice as it shows: a stored height the output no longer exceeds renders natively
	private shownHeight(): string {

		const choice = this.context.graphics.record.options.resolution, rows = this.rowsOf( choice );
		return rows > 0 && rows >= this.context.graphics.output().height ? 'native' : choice;

	}

	// ------------------------------------------------------------------ what is shown

	private turnTo( page: Page ): void {

		this.page = page;
		for ( const [ id, body ] of this.bodies ) body.hidden = id !== page;
		for ( const [ id, tab ] of this.tabs ) {

			flag( tab, 'on', id === page );
			flag( tab, 'dim', id !== page );
			tab.setAttribute( 'aria-selected', String( id === page ) );

		}
		this.list.scrollTop = 0;
		this.refresh();
		this.rows[ page ][ 0 ].element.focus( { preventScroll: true } );

	}

	private refresh(): void {

		for ( const row of this.rows[ this.page ] ) row.refresh();
		this.drawn.add( this.page );
		this.placeScroll();
		this.showHints();

	}

	private showHints(): void {

		const row = this.rows[ this.page ].find( ( r ) => r.element === document.activeElement );
		const hint = row?.hint ?? 'confirm';
		const keys: Array<[ string, string ]> = [ [ '↑ ↓', t( 'front.settings.hint.move' ) ] ];
		if ( hint === 'adjust' ) keys.push( [ '← →', t( 'front.settings.hint.adjust' ) ] );
		else keys.push( [ 'Enter', t( hint === 'bind' ? 'front.settings.hint.bind' : 'front.settings.hint.confirm' ) ] );
		if ( hint === 'bind' ) keys.push( [ 'Del', t( 'front.settings.hint.clear' ) ] );
		keys.push( [ 'Esc', t( 'front.settings.hint.back' ) ] );
		const key = JSON.stringify( keys );
		if ( this.hints.dataset.shown === key ) return;
		this.hints.dataset.shown = key;
		this.hints.replaceChildren();
		for ( const [ name, words ] of keys ) {

			const item = el( 'span', 'pl-hint', this.hints );
			el( 'span', 'pl-hint-key', item, name );
			el( 'span', '', item, words );

		}

	}

	private footButtons(): HTMLButtonElement[] {

		return [ ...this.foot.querySelectorAll<HTMLButtonElement>( '.pl-btn' ) ].filter( ( b ) => ! b.hidden );

	}

	// ------------------------------------------------------------------ the questions

	private askReset(): void {

		const { graphics, language, player } = this.context, { page } = this;
		this.ask( t( 'front.settings.ask.reset', { page: say( `front.settings.page.${ page }` ) } ), [
			[ t( 'front.settings.ask.restore' ), () => {

				if ( page === 'display' || page === 'graphics' ) graphics.reset( page );
				if ( page === 'keys' ) player.resetKeys();
				else if ( page !== 'graphics' ) player.reset( page );
				if ( page === 'game' ) this.setLanguage( language.choices[ 0 ] );
				this.refresh();
				if ( page === 'display' ) this.askHdrReload();

			} ],
			[ t( 'front.settings.ask.cancel' ), () => {} ],
		] );

	}

	private leave(): void {

		this.context.close();

	}

	// a question over the page (null: none); its last answer is the one that changes nothing
	private ask( words: string | null, answers: ReadonlyArray<readonly [ string, () => void ]> = [] ): void {

		this.question.ask( words, answers );

	}

}
