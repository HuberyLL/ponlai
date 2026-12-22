import { itemThumb } from '../view/ItemThumbs.ts';
import { el } from './dom.ts';

// An item as the interface shows it: its picture, its count in the corner, no frame.
//
// An item (docs/design/ui.md, Items) is its own picture, the heap it lies in on the island drawn small
// (view/ItemThumbs.ts), so a kind the rules add shows with no drawing of its own. The picture stands
// on the mist under the text with no frame or ground of its own; the count sits at its lower right,
// in the brush numerals, 朱 when short of it. One cell is one kind: what a holder can take is still
// its weight (the card's room bar), not its cells. The states (hunger, thirst, cold, a fire out)
// stay line icons (Icons.ts): only items are pictures.

/** An item's cell in a parent: its picture and an empty count (`.count`), by class `pl-item`. */
export function itemCell( kind: string, parent: Element, className = '' ): HTMLElement {

	const e = el( 'div', `pl-item ${ className }`.trim(), parent );
	itemPicture( kind, e );
	el( 'span', 'count pl-num', e );
	return e;

}

/** An item's picture alone (`.thumb`), for a line of text (the build bar's costs). */
export function itemPicture( kind: string, parent: Element ): HTMLImageElement {

	const img = el( 'img', 'thumb', parent ) as HTMLImageElement;
	img.src = itemThumb( kind );
	img.alt = '';
	img.draggable = false;
	return img;

}
