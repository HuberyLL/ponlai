import { css, el, flag, svgEl } from './dom.ts';
import { level } from './Brush.ts';
import { explainTerm, type Explanation } from './data/explain.ts';
import type { UiShared } from './Shared.ts';
import { Veil } from './Veil.ts';

// The explanation of what is under the pointer: one flat box for the whole interface.
//
// The explanation of what is under the pointer (docs/design/ui.md, Explanations): a name, a
// bar's exact value, and a short sentence or two where there is something to tell, flat on the screen beside the thing explained,
// whatever part of the interface it is in. A term with a fine stroke under it has an explanation of its own, which opens over the first
// when the pointer rests on it, so depth is reached by pointing and nothing is listed.
//
// `on` gives an element its explanation. It opens after DELAY, at once when another was open just
// before (moving along a row of bars reads them one after another), and stays GRACE after the
// pointer leaves, so the pointer can cross to the box and its terms.

const DELAY = 140, GRACE = 220, WIDTH = 270, GAP = 38, EDGE = 46;

interface Box { root: HTMLElement; veil: Veil; body: HTMLElement; from: Element; left: number; top: number; width: number; height: number; gone: boolean }

export class Explain {

	readonly root: HTMLElement;
	private readonly shared: UiShared;
	private boxes: Box[] = [];
	private readonly parts = new WeakMap<Element, Element>();
	private timer = 0;
	private closing = 0;

	constructor( parent: Element, shared: UiShared ) {

		this.root = el( 'div', 'pl-explains', parent );
		this.shared = shared;
		this.root.addEventListener( 'pointerenter', () => clearTimeout( this.closing ) );
		this.root.addEventListener( 'pointerleave', () => this.leave() );

	}

	/** Whether the pointer reads an explanation opened from inside `part`. */
	holds( part: Element ): boolean {

		return this.boxes.length > 0 && part.contains( this.boxes[ 0 ].from );

	}

	/** Gives an element its explanation, taken as it opens; it stands beside the element, or beside
	 * the part it belongs to. */
	on( e: HTMLElement, say: () => Explanation | null, part?: Element ): void {

		if ( part ) this.parts.set( e, part );
		e.addEventListener( 'pointerenter', () => this.enter( e, say, 0 ) );
		e.addEventListener( 'pointerleave', () => this.leave() );
		e.addEventListener( 'focus', () => e.matches( ':focus-visible' ) && this.enter( e, say, 0 ) );
		e.addEventListener( 'blur', () => this.leave() );

	}

	/** Close everything at once (the part it explains is gone). */
	close(): void {

		clearTimeout( this.timer );
		clearTimeout( this.closing );
		while ( this.boxes.length > 0 ) this.drop( this.boxes.pop()! );

	}

	private enter( e: HTMLElement, say: () => Explanation | null, depth: number ): void {

		clearTimeout( this.timer );
		clearTimeout( this.closing );
		if ( this.boxes[ depth ]?.from === e ) return;
		const open = () => {

			while ( this.boxes.length > depth ) this.drop( this.boxes.pop()! );
			const what = say();
			if ( what && e.isConnected ) this.open( e, what, depth );

		};
		this.timer = window.setTimeout( open, this.boxes.length > depth ? 60 : DELAY );

	}

	private leave(): void {

		clearTimeout( this.timer );
		clearTimeout( this.closing );
		this.closing = window.setTimeout( () => this.close(), GRACE );

	}

	private open( from: HTMLElement, what: Explanation, depth: number ): void {

		const root = el( 'div', 'pl-explain', this.root );
		const veil = new Veil( root, 'deep', EDGE );
		const body = el( 'div', 'body', root );
		const title = el( 'div', 'title', body );
		el( 'span', 'name pl-title', title, what.name );
		if ( what.value ) el( 'span', 'value pl-num', title, what.value );
		for ( const line of what.lines ) this.write( el( 'p', '', body ), line, depth );
		css( body, 'max-width', `${ WIDTH }px` );
		const { k } = this.shared, r = from.getBoundingClientRect(), part = ( this.parts.get( from ) ?? from ).getBoundingClientRect(), w = innerWidth / k, h = innerHeight / k;
		const width = body.offsetWidth, height = body.offsetHeight;
		const a = { left: part.left / k, right: part.right / k, top: r.top / k, bottom: r.bottom / k };
		// beside what it explains, on the side with room; a term's beside the box it is in, or over it
		let left = a.right + GAP, top = ( a.top + a.bottom ) / 2 - 26;
		if ( depth > 0 ) {

			const under = this.boxes[ depth - 1 ];
			left = under.left + under.width + GAP;
			top = ( a.top + a.bottom ) / 2 - 14;
			if ( left + width > w - 24 ) {

				left = under.left;
				top = under.top - height - GAP > 16 ? under.top - height - GAP : under.top + under.height + GAP;

			}

		} else if ( from.dataset.below !== undefined ) {

			left = a.left - 12;
			top = a.bottom + 14;

		} else if ( left + width > w - 24 ) left = a.left - GAP - width;
		left = Math.min( Math.max( left, 24 ), w - width - 24 );
		top = Math.min( Math.max( top, 16 ), h - height - 24 );
		css( body, 'left', `${ left.toFixed( 1 ) }px` );
		css( body, 'top', `${ top.toFixed( 1 ) }px` );
		const box: Box = { root, veil, body, from, left, top, width, height, gone: false };
		veil.set( left - 4, top - 2, left + width + 4, top + height + 2, 1 );
		this.boxes.push( box );
		flag( from, 'explained', true );
		// (a frame on, so the transition runs from its hidden state)
		requestAnimationFrame( () => flag( root, 'in', true ) );

	}

	private drop( box: Box ): void {

		flag( box.from, 'explained', false );
		flag( box.root, 'in', false );
		box.root.style.pointerEvents = 'none';
		setTimeout( () => box.root.remove(), 180 );

	}

	// a sentence of the catalogue, its [words](term) as terms
	private write( p: HTMLElement, line: string, depth: number ): void {

		let at = 0;
		for ( const m of line.matchAll( /\[([^\]]+)\]\((\w+)\)/g ) ) {

			p.append( line.slice( at, m.index ) );
			at = m.index + m[ 0 ].length;
			const term = el( 'span', 'term', p, m[ 1 ] ), key = m[ 2 ];
			const svg = svgEl( 'svg', { viewBox: '0 0 40 4', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, term );
			svgEl( 'path', { d: level( 0.5, 39.5, 2, 1.5, 0.4, { entry: 0.1, exit: 0.35 } ), fill: 'currentColor' }, svg );
			term.addEventListener( 'pointerenter', () => this.enter( term, () => explainTerm( key ), depth + 1 ) );
			term.addEventListener( 'pointerleave', () => clearTimeout( this.timer ) );

		}
		p.append( line.slice( at ) );

	}

}
