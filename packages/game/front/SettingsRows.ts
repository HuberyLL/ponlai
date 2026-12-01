import { along, level, upright } from '../ui/Brush.ts';
import { attr, css, el, flag, svgEl, text } from '../ui/dom.ts';
import { t } from '../ui/i18n/i18n.ts';
import { keyName } from './keyNames.ts';

// The settings menu's rows: a stepper, a slider, an action and a pair of key cells.
//
// The rows of the settings menu (SettingsPage.ts; docs/design/ui.md, Settings). A row is one line,
// its name at the left and its control at the right, and is itself what takes the focus: the pointer
// over it focuses it as ↑/↓ do, and its keys act on its control. Its parts are only drawn (hidden
// from a screen reader, which reads the row's role, name and value).
//
// - A stepper shows one choice between two arrows, with a short stroke beneath for each choice, the
//   current one lit: ←/→ and the arrows step, without wrapping; a click on the words or Enter takes
//   the next, wrapping (so a switch is one click).
// - A slider is a track with a knob and its number: it drags, ←/→ step to the next multiple of
//   five, and a faint tick marks the standard value.
// - An action does something at Enter or a click.
// - A key row holds an action's two keys: ←/→ choose the cell, Enter or a click listens for the
//   key, Backspace or Delete clears it.
//
// A row reads its value when refreshed and holds none; a row another setting makes pointless is
// `inactive`: dimmed, still readable, taking nothing. A change waiting for a reload shows a 金 tick
// before the name.

export interface RowSpec {
	readonly id: string;
	readonly label: string;
	/** a change waiting for the reload */
	pending?(): boolean;
	/** another setting makes this one pointless */
	inactive?(): boolean;
}

export abstract class Row {

	readonly id: string;
	readonly element: HTMLElement;
	protected readonly control: HTMLElement;
	protected readonly spec: RowSpec;
	protected off = false;

	constructor( parent: Element, spec: RowSpec, role: string ) {

		this.id = spec.id;
		this.spec = spec;
		const e = this.element = el( 'div', 'pl-set-row', parent );
		e.tabIndex = 0;
		e.setAttribute( 'role', role );
		e.setAttribute( 'aria-label', spec.label );
		e.dataset.id = spec.id;
		const mark = svgEl( 'svg', { class: 'pl-set-mark', viewBox: '0 0 8 30', 'aria-hidden': 'true' }, e );
		svgEl( 'path', { d: upright( 3.4, 1, 29, 3.6, 0.8 ), fill: 'currentColor' }, mark );
		const name = el( 'div', 'pl-set-name', e );
		name.setAttribute( 'aria-hidden', 'true' );
		el( 'span', '', name, spec.label );
		const tick = svgEl( 'svg', { class: 'pl-set-pending', viewBox: '0 0 14 8' }, name );
		svgEl( 'path', { d: level( 1, 13, 4, 3.4, 0.8 ), fill: 'currentColor' }, tick );
		this.control = el( 'div', 'pl-set-control', e );
		this.control.setAttribute( 'aria-hidden', 'true' );
		// the pointer focuses as it moves over the row (not as a scroll moves the row under it)
		e.addEventListener( 'pointermove', ( event ) => {

			if ( ( event.movementX !== 0 || event.movementY !== 0 ) && event.buttons === 0 && document.activeElement !== e ) e.focus( { preventScroll: true } );

		} );

	}

	refresh(): void {

		this.off = this.spec.inactive?.() ?? false;
		flag( this.element, 'inactive', this.off );
		attr( this.element, 'aria-disabled', String( this.off ) );
		flag( this.element, 'pending', this.spec.pending?.() ?? false );

	}

	/** A key on the focused row; true when the row took it. */
	abstract key( e: KeyboardEvent ): boolean;

	/** What the row says at the menu's foot. */
	abstract readonly hint: 'adjust' | 'confirm' | 'bind';

}

export interface Choice { readonly id: string; readonly words: string }

export interface StepperSpec extends RowSpec {
	choices(): readonly Choice[];
	current(): string;
	choose( id: string ): void;
}

const LEFT = along( [ { x: 12, y: 3 }, { x: 8.4, y: 6.4 }, { x: 5, y: 10 }, { x: 8.2, y: 13.8 }, { x: 11.6, y: 17 } ], 2.5, { entry: 0.3, exit: 0.4, start: 0.2 } );
// the pips' strip, in the interface's units
const PIPS = 236, PIP = 30, GAP = 7;

export class StepperRow extends Row {

	declare protected readonly spec: StepperSpec;
	readonly hint = 'adjust';
	private readonly words: HTMLElement;
	private readonly arrows: HTMLElement[];
	private readonly pips: SVGSVGElement;
	private count = 0;

	constructor( parent: Element, spec: StepperSpec ) {

		super( parent, spec, 'spinbutton' );
		flag( this.control, 'step', true );
		this.arrows = [ - 1, 1 ].map( ( by ) => {

			const b = el( 'span', 'pl-step-arrow', this.control );
			const svg = svgEl( 'svg', { viewBox: '0 0 20 20' }, b );
			svgEl( 'path', { d: LEFT, fill: 'currentColor', ...( by > 0 ? { transform: 'matrix(-1 0 0 1 20 0)' } : {} ) }, svg );
			b.addEventListener( 'click', () => this.step( by ) );
			return b;

		} );
		this.words = el( 'span', 'pl-step-words' );
		this.control.insertBefore( this.words, this.arrows[ 1 ] );
		this.words.addEventListener( 'click', () => this.next() );
		this.pips = svgEl( 'svg', { class: 'pl-step-pips', viewBox: `0 0 ${ PIPS } 6` }, this.control );

	}

	private step( by: number ): void {

		if ( this.off ) return;
		const choices = this.spec.choices(), i = choices.findIndex( ( c ) => c.id === this.spec.current() );
		const next = choices[ i + by ];
		if ( next ) this.spec.choose( next.id );

	}

	private next(): void {

		if ( this.off ) return;
		const choices = this.spec.choices(), i = choices.findIndex( ( c ) => c.id === this.spec.current() );
		if ( choices.length > 1 ) this.spec.choose( choices[ ( i + 1 ) % choices.length ].id );

	}

	override refresh(): void {

		super.refresh();
		const choices = this.spec.choices(), now = this.spec.current(), i = choices.findIndex( ( c ) => c.id === now );
		const words = choices[ i ]?.words ?? '';
		text( this.words, words );
		attr( this.element, 'aria-valuetext', words );
		flag( this.arrows[ 0 ], 'end', i <= 0 );
		flag( this.arrows[ 1 ], 'end', i >= choices.length - 1 );
		if ( this.count !== choices.length ) {

			this.count = choices.length;
			const n = choices.length, width = Math.min( PIP, ( PIPS - GAP * ( n - 1 ) ) / n ), x0 = ( PIPS - n * width - ( n - 1 ) * GAP ) / 2;
			this.pips.replaceChildren();
			for ( let k = 0; k < n; k ++ ) svgEl( 'path', { d: level( x0 + k * ( width + GAP ), x0 + k * ( width + GAP ) + width, 3, 2.6, 0.5, { entry: 0.2, exit: 0.45 } ), fill: 'currentColor' }, this.pips );

		}
		[ ...this.pips.children ].forEach( ( p, k ) => flag( p, 'on', k === i ) );

	}

	key( e: KeyboardEvent ): boolean {

		if ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) this.step( e.key === 'ArrowLeft' ? - 1 : 1 );
		else if ( e.key === 'Enter' || e.key === ' ' ) this.next();
		else return false;
		return true;

	}

}

export interface SliderSpec extends RowSpec {
	readonly min: number;
	readonly max: number;
	readonly step: number;
	readonly standard: number;
	current(): number;
	choose( value: number ): void;
	words( value: number ): string;
}

// the track's ends in its drawing, and the keys' step
const TRACK = 264, X0 = 4, X1 = 260, KEY_STEP = 5;

export class SliderRow extends Row {

	declare protected readonly spec: SliderSpec;
	readonly hint = 'adjust';
	private readonly number: HTMLElement;
	private readonly fill: SVGSVGElement;
	private readonly knob: SVGGElement;
	private shown = NaN;

	constructor( parent: Element, spec: SliderSpec ) {

		super( parent, spec, 'slider' );
		flag( this.control, 'slide', true );
		this.element.setAttribute( 'aria-valuemin', String( spec.min ) );
		this.element.setAttribute( 'aria-valuemax', String( spec.max ) );
		const svg = svgEl( 'svg', { class: 'pl-slide', viewBox: `0 0 ${ TRACK } 28` }, this.control );
		const d = level( X0, X1, 14, 3.4, 0.6, { entry: 0.06, exit: 0.2, end: 0.3 } );
		svgEl( 'path', { class: 'paper', d, fill: 'currentColor' }, svg );
		svgEl( 'path', { class: 'standard', d: upright( this.x( spec.standard ), 18, 25, 1.8 ), fill: 'currentColor' }, svg );
		this.fill = svgEl( 'svg', { x: 0, y: 0, width: 0, height: 28, overflow: 'hidden' }, svg );
		svgEl( 'path', { class: 'ink', d, fill: 'currentColor' }, this.fill );
		this.knob = svgEl( 'g', { class: 'knob' }, svg );
		svgEl( 'path', { d: upright( 0, 4, 24, 6, 0.8, { entry: 0.3, exit: 0.5, start: 0.35, end: 0.1 } ), fill: 'currentColor' }, this.knob );
		this.number = el( 'span', 'pl-slide-number pl-num', this.control );
		const take = ( e: PointerEvent ) => {

			const box = svg.getBoundingClientRect(), u = ( ( e.clientX - box.left ) / box.width * TRACK - X0 ) / ( X1 - X0 );
			this.choose( spec.min + Math.min( Math.max( u, 0 ), 1 ) * ( spec.max - spec.min ) );

		};
		svg.addEventListener( 'pointerdown', ( e ) => {

			if ( this.off || e.button !== 0 ) return;
			svg.setPointerCapture( e.pointerId );
			take( e );

		} );
		svg.addEventListener( 'pointermove', ( e ) => {

			if ( svg.hasPointerCapture( e.pointerId ) ) take( e );

		} );

	}

	private x( value: number ): number {

		const { min, max } = this.spec;
		return X0 + ( value - min ) / ( max - min ) * ( X1 - X0 );

	}

	// the nearest of the slider's values
	private choose( value: number ): void {

		const { min, max, step } = this.spec;
		this.spec.choose( Math.min( Math.max( min + Math.round( ( value - min ) / step ) * step, min ), max ) );

	}

	override refresh(): void {

		super.refresh();
		const value = this.spec.current();
		if ( value === this.shown ) return;
		this.shown = value;
		const x = this.x( value );
		this.fill.setAttribute( 'width', String( x ) );
		this.knob.setAttribute( 'transform', `translate(${ x.toFixed( 1 ) } 0)` );
		const words = this.spec.words( value );
		text( this.number, words );
		attr( this.element, 'aria-valuenow', String( value ) );
		attr( this.element, 'aria-valuetext', words );

	}

	key( e: KeyboardEvent ): boolean {

		const value = this.spec.current();
		if ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) {

			if ( this.off ) return true;
			this.choose( e.key === 'ArrowLeft' ? ( Math.ceil( value / KEY_STEP ) - 1 ) * KEY_STEP : ( Math.floor( value / KEY_STEP ) + 1 ) * KEY_STEP );
			return true;

		}
		return false;

	}

}

export interface ActionSpec extends RowSpec {
	readonly words: string;
	act(): void;
}

export class ActionRow extends Row {

	declare protected readonly spec: ActionSpec;
	readonly hint = 'confirm';

	constructor( parent: Element, spec: ActionSpec ) {

		super( parent, spec, 'button' );
		flag( this.control, 'act', true );
		el( 'span', 'pl-step-words', this.control, spec.words ).addEventListener( 'click', () => spec.act() );

	}

	key( e: KeyboardEvent ): boolean {

		if ( e.key !== 'Enter' && e.key !== ' ' ) return false;
		this.spec.act();
		return true;

	}

}

export interface KeysSpec extends RowSpec {
	bound(): readonly [ string, string ];
	/** binds a key to a cell ('' clears it); false when the key cannot be bound */
	bind( slot: 0 | 1, code: string ): boolean;
}

export class KeysRow extends Row {

	declare protected readonly spec: KeysSpec;
	readonly hint = 'bind';
	private readonly cells: HTMLElement[];
	private slot: 0 | 1 = 0;
	private waits = false;

	constructor( parent: Element, spec: KeysSpec ) {

		super( parent, spec, 'button' );
		flag( this.control, 'keys', true );
		this.cells = ( [ 0, 1 ] as const ).map( ( slot ) => {

			const cell = el( 'span', 'pl-key', this.control );
			el( 'span', 'pl-key-name', cell );
			const line = svgEl( 'svg', { class: 'pl-key-line', viewBox: '0 0 150 6', preserveAspectRatio: 'none' }, cell );
			svgEl( 'path', { d: level( 4, 146, 3, 2.4, 0.6, { entry: 0.1, exit: 0.4 } ), fill: 'currentColor' }, line );
			cell.addEventListener( 'pointerenter', () => {

				if ( this.waits ) return;
				this.slot = slot;
				this.refresh();

			} );
			cell.addEventListener( 'click', () => {

				this.slot = slot;
				this.listen( true );

			} );
			return cell;

		} );
		this.element.addEventListener( 'blur', () => this.listen( false ) );

	}

	/** Whether the row waits for a key. */
	get listening(): boolean {

		return this.waits;

	}

	listen( on: boolean ): void {

		if ( this.waits === on ) return;
		this.waits = on;
		this.refresh();

	}

	override refresh(): void {

		super.refresh();
		const bound = this.spec.bound();
		this.cells.forEach( ( cell, i ) => {

			const here = i === this.slot;
			text( cell.firstElementChild!, here && this.waits ? t( 'front.key.press' ) : bound[ i ] === '' ? t( 'front.key.none' ) : keyName( bound[ i ] ) );
			flag( cell, 'at', here );
			flag( cell, 'waits', here && this.waits );
			flag( cell, 'empty', bound[ i ] === '' && ! ( here && this.waits ) );

		} );
		// (an action with no key left cannot be done from the keyboard)
		flag( this.element, 'unbound', bound[ 0 ] === '' && bound[ 1 ] === '' );
		attr( this.element, 'aria-label', `${ this.spec.label } ${ bound.filter( Boolean ).map( keyName ).join( t( 'list.and' ) ) }` );

	}

	key( e: KeyboardEvent ): boolean {

		if ( this.waits ) {

			if ( e.key === 'Escape' ) this.listen( false );
			else if ( ! e.repeat && this.spec.bind( this.slot, e.code ) ) this.listen( false );
			return true;

		}
		if ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) {

			this.slot = e.key === 'ArrowLeft' ? 0 : 1;
			this.refresh();

		} else if ( e.key === 'Enter' || e.key === ' ' ) this.listen( true );
		else if ( e.key === 'Backspace' || e.key === 'Delete' ) this.spec.bind( this.slot, '' );
		else return false;
		return true;

	}

}

/** The list's scroll stroke, at the list's right: where the shown part of the list is. */
export function scrollStroke( parent: Element, list: HTMLElement ): () => void {

	const svg = svgEl( 'svg', { class: 'pl-set-scroll', viewBox: '0 0 8 200', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, parent );
	svgEl( 'path', { d: upright( 4, 1, 199, 4.4, 0.6, { entry: 0.06, exit: 0.14 } ), fill: 'currentColor' }, svg );
	const place = () => {

		const { scrollTop, scrollHeight, clientHeight } = list;
		const over = scrollHeight > clientHeight + 1;
		css( svg, 'opacity', over ? '' : '0' );
		if ( over ) {

			css( svg, 'height', `${ Math.round( clientHeight * clientHeight / scrollHeight ) }px` );
			css( svg, 'top', `${ list.offsetTop + Math.round( clientHeight * scrollTop / scrollHeight ) }px` );

		}
		// the list fades where it goes on
		flag( list, 'above', over && scrollTop > 2 );
		flag( list, 'below', over && scrollTop + clientHeight < scrollHeight - 2 );

	};
	list.addEventListener( 'scroll', place, { passive: true } );
	return place;

}
