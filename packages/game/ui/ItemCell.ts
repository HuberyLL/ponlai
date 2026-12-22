import { itemThumb } from '../view/ItemThumbs.ts';
import { el } from './dom.ts';

// An item as the interface shows it: its picture, its count in the corner, no frame.
//
// The picture is the heap the item lies in on the island, drawn small (view/ItemThumbs.ts), so a
// kind the rules add shows with no drawing of its own. One cell is one kind: what a holder can take
// is still its weight, not its cells.

/** The count (`.count`) starts empty. */
export function itemCell( kind: string, parent: Element, className = '' ): HTMLElement {

	const e = el( 'div', `pl-item ${ className }`.trim(), parent );
	itemPicture( kind, e );
	el( 'span', 'count pl-num', e );
	return e;

}

/** Without a count, for a line of text. */
export function itemPicture( kind: string, parent: Element ): HTMLImageElement {

	const img = el( 'img', 'thumb', parent ) as HTMLImageElement;
	img.src = itemThumb( kind );
	img.alt = '';
	img.draggable = false;
	return img;

}
