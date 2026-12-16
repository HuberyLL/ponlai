import { css, el } from './dom.ts';

// The soft dimming under words that stand over the scene, which follows how bright the scene is.
//
// The soft dimming under words that stand over the scene (docs/design/ui.md, Veils): the scene behind
// them blurred a little and its brightness scaled down, so it takes much from white sand and nearly
// nothing from a dark grove, and the same words read on both. Its strength falls off to nothing over
// EDGE on every side (a smoothstep), wide enough that no shape is seen.
//
// Rules: an ancestor with an opacity, a filter or a mask would cut it off from the scene
// (backdrop-filter sees only what is inside such an ancestor), so whatever holds a veil fades the
// veil and its words each alone, never their parent.

/** how far the veil fades out beyond the words (interface px) */
export const EDGE = 54;

export class Veil {

	readonly root: HTMLElement;
	private shown = '';

	constructor( parent: Element, className = '' ) {

		this.root = el( 'div', `pl-veil ${ className }`.trim(), parent );
		css( this.root, '--edge', `${ EDGE }px` );

	}

	/** Under the rectangle ( x0, y0 )..( x1, y1 ) of the interface, at a strength. */
	set( x0: number, y0: number, x1: number, y1: number, strength: number ): void {

		const on = strength > 0.004;
		css( this.root, 'display', on ? '' : 'none' );
		if ( ! on ) return;
		css( this.root, 'opacity', strength.toFixed( 3 ) );
		const at = [ x0 - EDGE, y0 - EDGE, x1 - x0 + 2 * EDGE, y1 - y0 + 2 * EDGE ].map( ( v ) => Math.round( v * 2 ) / 2 );
		if ( at.join() === this.shown ) return;
		this.shown = at.join();
		css( this.root, 'left', `${ at[ 0 ] }px` );
		css( this.root, 'top', `${ at[ 1 ] }px` );
		css( this.root, 'width', `${ at[ 2 ] }px` );
		css( this.root, 'height', `${ at[ 3 ] }px` );

	}

}
