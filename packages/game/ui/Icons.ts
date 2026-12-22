// The interface's icons: white line art drawn with the brush, as SVG bodies in `currentColor`.
//
// The art is IconArt.ts's. An icon takes the colour of the element that holds it, and a row without
// one of its own shows the 未绘 glyph (`b_none`) until it is drawn.
import { ICONS } from './IconArt.ts';

const SVG = 'http://www.w3.org/2000/svg';

/** `size` in CSS px. Hidden from screen readers: the control that holds it carries the label. */
export function iconSvg( id: string | null, size: number, className = '' ): SVGSVGElement {

	const svg = document.createElementNS( SVG, 'svg' );
	setIcon( svg, id );
	svg.setAttribute( 'width', String( size ) );
	svg.setAttribute( 'height', String( size ) );
	svg.setAttribute( 'aria-hidden', 'true' );
	if ( className ) svg.setAttribute( 'class', className );
	return svg;

}

export function setIcon( svg: SVGSVGElement, id: string | null ): void {

	const key = id !== null && Object.hasOwn( ICONS, id ) ? id : 'b_none';
	if ( svg.dataset.icon === key ) return;
	svg.dataset.icon = key;
	const [ viewBox, body ] = ICONS[ key ];
	svg.setAttribute( 'viewBox', viewBox );
	// (the bodies are IconArt.ts's own constants)
	svg.innerHTML = body;

}
