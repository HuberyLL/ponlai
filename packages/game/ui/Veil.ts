import { css, el, svgEl } from './dom.ts';

// The soft dimming under words that stand over the scene, which follows how bright the scene is.
//
// The soft dimming under words that stand over the scene (docs/design/ui.md, Veils): the scene behind
// them, its brightness put through a tone curve that holds the highlights down and leaves the
// darks as they are. The colour is scaled by the same share, never curved channel by channel, which
// turns sunlit sand green and moonlit sand brown. White sand comes down to a middle grey the words read on; a dark grove hardly
// changes, so no black patch shows in it. Over a card
// and an explanation it is blurred a little as well; at the screen's edges it is not (a blurred strip
// of meadow reads as fog). Its strength falls off to nothing over EDGE on every side
// (a smoothstep), wide enough that no shape is seen.
//
// Rules: an ancestor with an opacity, a filter or a mask would cut it off from the scene
// (backdrop-filter sees only what is inside such an ancestor), so whatever holds a veil fades the
// veil and its words each alone, never their parent. `tones` is called once, on the interface's root,
// before a veil shows: ui.css names its curves.

const LUMA = '0.2126 0.7152 0.0722';

// each curve's display value out for a value in of 0, 0.1, .. 1
const TONES: Readonly<Record<string, readonly number[]>> = {
	'pl-tone': [ 0, 0.088, 0.16, 0.22, 0.268, 0.308, 0.342, 0.37, 0.394, 0.414, 0.43 ],
	'pl-tone-deep': [ 0, 0.075, 0.13, 0.17, 0.202, 0.226, 0.246, 0.262, 0.275, 0.285, 0.292 ],
	'pl-tone-light': [ 0, 0.092, 0.175, 0.25, 0.315, 0.368, 0.41, 0.442, 0.466, 0.484, 0.496 ],
	'pl-tone-faint': [ 0, 0.095, 0.185, 0.27, 0.35, 0.42, 0.485, 0.54, 0.585, 0.62, 0.645 ],
};

/** The veils' tone curves, as filters of the page. */
export function tones( root: Element ): void {

	const svg = svgEl( 'svg', { width: 0, height: 0, 'aria-hidden': 'true', style: 'position:absolute' }, root );
	for ( const [ id, curve ] of Object.entries( TONES ) ) {

		// what share of its light each brightness keeps: the curve over its own input, laid over the colour
		const share = curve.map( ( out, i ) => out / ( i / 10 ) );
		share[ 0 ] = 2 * share[ 1 ] - share[ 2 ];
		const filter = svgEl( 'filter', { id, x: '0', y: '0', width: '1', height: '1', 'color-interpolation-filters': 'sRGB' }, svg );
		svgEl( 'feColorMatrix', { type: 'matrix', values: `${ `${ LUMA } 0 0 `.repeat( 3 ) }0 0 0 0 1`, result: 'light' }, filter );
		const transfer = svgEl( 'feComponentTransfer', { in: 'light', result: 'share' }, filter );
		for ( const c of [ 'R', 'G', 'B' ] as const ) svgEl( `feFunc${ c }`, { type: 'table', tableValues: share.map( ( v ) => v.toFixed( 3 ) ).join( ' ' ) }, transfer );
		svgEl( 'feBlend', { in: 'SourceGraphic', in2: 'share', mode: 'multiply' }, filter );

	}

}

/** how far the veil fades out beyond the words (interface px) */
export const EDGE = 76;

export class Veil {

	readonly root: HTMLElement;
	private readonly edge: number;
	private shown = '';

	constructor( parent: Element, className = '', edge = EDGE ) {

		this.edge = edge;
		this.root = el( 'div', `pl-veil ${ className }`.trim(), parent );
		css( this.root, '--edge', `${ edge }px` );

	}

	/** Under the rectangle ( x0, y0 )..( x1, y1 ) of the interface, at a strength. */
	set( x0: number, y0: number, x1: number, y1: number, strength: number ): void {

		const on = strength > 0.004;
		css( this.root, 'display', on ? '' : 'none' );
		if ( ! on ) return;
		css( this.root, 'opacity', strength.toFixed( 3 ) );
		const { edge } = this, at = [ x0 - edge, y0 - edge, x1 - x0 + 2 * edge, y1 - y0 + 2 * edge ].map( ( v ) => Math.round( v * 2 ) / 2 );
		if ( at.join() === this.shown ) return;
		this.shown = at.join();
		css( this.root, 'left', `${ at[ 0 ] }px` );
		css( this.root, 'top', `${ at[ 1 ] }px` );
		css( this.root, 'width', `${ at[ 2 ] }px` );
		css( this.root, 'height', `${ at[ 3 ] }px` );

	}

}
