import { PLAYER_SETTINGS, type PlayerSettings, type SliderSetting } from '../settings/PlayerSettings.ts';
import { el, flag } from '../ui/dom.ts';
import { lookup, t } from '../ui/i18n/i18n.ts';
import { SliderRow } from './SettingsRows.ts';
import { textButton } from './Question.ts';
import type { GraphicsControl } from './Front.ts';

// The brightness calibration: a pattern in place of the image, one slider and one line of words.
//
// The menu is hidden meanwhile. The brightness has a mark just above black, set until it is barely
// seen; an HDR load then has a mark at the peak set, over a patch past any display's peak, raised
// until the mark is lost in the patch, where the display clips. A change applies and is stored at
// once; 返回 (Esc) puts back what the calibration found.

// (a key built from a setting's id is not one the type check can know)
const say = ( key: string ) => ( t as unknown as ( key: string ) => string )( key );

interface Step {
	readonly id: 'brightness' | 'hdrPeak';
	readonly pattern: 'dark' | 'peak';
}

export class Calibration {

	private readonly graphics: GraphicsControl;
	private readonly player: PlayerSettings;
	private readonly element: HTMLElement;
	private readonly words: HTMLElement;
	private readonly slot: HTMLElement;
	private readonly next: HTMLButtonElement;
	private readonly onClose: () => void;
	private steps: readonly Step[] = [];
	private at = - 1;
	private row: SliderRow | null = null;
	private before: Record<string, number> = {};

	constructor( parent: Element, graphics: GraphicsControl, player: PlayerSettings, onClose: () => void ) {

		this.graphics = graphics;
		this.player = player;
		this.onClose = onClose;
		this.element = el( 'div', 'pl-calibrate', parent );
		this.element.setAttribute( 'role', 'dialog' );
		const box = el( 'div', 'pl-calibrate-box', this.element );
		this.words = el( 'div', 'pl-calibrate-words', box );
		this.slot = el( 'div', 'pl-calibrate-row', box );
		const answers = el( 'div', 'pl-confirm-row', box );
		this.next = textButton( () => this.nextWords(), answers, () => this.go( this.at + 1 ) );
		textButton( () => t( 'front.settings.back' ), answers, () => this.back() );

	}

	get open(): boolean {

		return this.at >= 0;

	}

	start(): void {

		this.steps = [ { id: 'brightness', pattern: 'dark' }, ...( this.graphics.hdr.on ? [ { id: 'hdrPeak', pattern: 'peak' } as const ] : [] ) ];
		this.before = Object.fromEntries( this.steps.map( ( s ) => [ s.id, this.player.number( s.id ) ] ) );
		this.go( 0 );

	}

	/** What it changed is kept (the menu closed under it). */
	close(): void {

		if ( this.open ) this.go( this.steps.length );

	}

	/** True when it took the key. */
	key( e: KeyboardEvent ): boolean {

		if ( e.repeat && ( e.key === 'Enter' || e.key === 'Escape' ) ) return true;
		if ( e.key === 'Escape' ) this.back();
		else if ( e.key === 'Enter' && document.activeElement === this.row?.element ) this.go( this.at + 1 );
		else if ( ! this.row?.key( e ) ) return false;
		return true;

	}

	// past the last step: closed
	private go( at: number ): void {

		this.at = at < this.steps.length ? at : - 1;
		flag( this.element, 'shown', this.open );
		this.row?.element.remove();
		this.row = null;
		if ( ! this.open ) {

			this.graphics.calibrate( null );
			this.onClose();
			return;

		}
		const step = this.steps[ at ], { id } = step;
		const setting = PLAYER_SETTINGS.find( ( s ) => s.id === id ) as SliderSetting;
		this.words.textContent = say( `front.settings.calibrate.${ step.pattern }` );
		this.next.querySelector( '.pl-face' )!.textContent = this.nextWords();
		const show = () => this.graphics.calibrate( step.pattern, this.player.number( 'hdrPeak' ) / 10 );
		const row = this.row = new SliderRow( this.slot, {
			id, label: () => say( `front.option.${ id }.name` ), min: setting.min, max: setting.max, step: setting.step, standard: setting.standard,
			current: () => this.player.number( id ),
			words: ( value ) => lookup( `front.option.${ id }.value`, String( value ), { value } ),
			choose: ( value ) => {

				this.player.set( id, value );
				row.refresh();
				show();

			},
		} );
		row.refresh();
		row.element.focus( { preventScroll: true } );
		show();

	}

	private nextWords(): string {

		return t( this.at === this.steps.length - 1 ? 'front.settings.calibrate.done' : 'front.settings.calibrate.next' );

	}

	private back(): void {

		for ( const [ id, value ] of Object.entries( this.before ) ) this.player.set( id, value );
		this.go( this.steps.length );

	}

}
