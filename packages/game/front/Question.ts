import { el, flag, under, type Words } from '../ui/dom.ts';

// A question over a screen of the front end, and the front end's text button.

/** The faint stroke beneath shows on hover, 金 when chosen. */
export function textButton( label: Words, parent: Element, onClick: () => void ): HTMLButtonElement {

	const b = el( 'button', 'pl-btn text', parent );
	b.type = 'button';
	el( 'span', 'pl-face', b, label );
	under( b );
	b.addEventListener( 'click', onClick );
	return b;

}

export class Question {

	private readonly element: HTMLElement;
	private readonly behind: HTMLElement;
	private cancel: ( () => void ) | null = null;

	/** `behind` is made inert while the question is asked. */
	constructor( parent: Element, behind: HTMLElement ) {

		this.element = el( 'div', 'pl-confirm', parent );
		this.element.setAttribute( 'role', 'alertdialog' );
		this.behind = behind;

	}

	get open(): boolean {

		return this.cancel !== null;

	}

	/** Null `words` close it. The last answer is the one that changes nothing, which Esc takes;
	 * the focus starts on it when `safe` (the first cannot be undone, so a second Enter must not
	 * take it), else on the first. An answer closes the question, gives the focus back, then
	 * acts. */
	ask( words: string | null, answers: ReadonlyArray<readonly [ string, () => void ]> = [], safe = false ): void {

		const held = document.activeElement as HTMLElement | null;
		this.element.replaceChildren();
		flag( this.element, 'shown', words !== null );
		this.behind.inert = words !== null;
		this.cancel = null;
		if ( words === null ) return;
		this.element.setAttribute( 'aria-label', words );
		const box = el( 'div', 'pl-confirm-box', this.element );
		el( 'div', 'pl-confirm-words', box, words );
		const row = el( 'div', 'pl-confirm-row', box );
		const answer = ( act: () => void ) => {

			this.ask( null );
			held?.focus( { preventScroll: true } );
			act();

		};
		for ( const [ label, act ] of answers ) textButton( label, row, () => answer( act ) );
		this.cancel = () => answer( answers[ answers.length - 1 ][ 1 ] );
		const buttons = row.querySelectorAll<HTMLButtonElement>( '.pl-btn' );
		buttons[ safe ? buttons.length - 1 : 0 ]?.focus();

	}

	/** True when it took the key. */
	key( e: KeyboardEvent ): boolean {

		if ( e.key === 'Escape' ) this.cancel?.();
		else if ( e.key === 'ArrowLeft' || e.key === 'ArrowRight' ) {

			const buttons = [ ...this.element.querySelectorAll<HTMLButtonElement>( '.pl-btn' ) ];
			const at = buttons.indexOf( document.activeElement as HTMLButtonElement ) + ( e.key === 'ArrowLeft' ? - 1 : 1 );
			buttons[ Math.min( Math.max( at, 0 ), buttons.length - 1 ) ].focus();

		} else return false;
		return true;

	}

}
