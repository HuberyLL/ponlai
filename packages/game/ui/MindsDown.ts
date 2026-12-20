import type { Game } from '../Game.ts';
import { el, flag } from './dom.ts';
import { t } from './i18n/i18n.ts';

// The line that says the islanders' minds cannot be reached, and the game waits for them.
//
// While the islanders' minds cannot be reached (Game.ts `mindsDown`: LiveMinds.ts), the game holds
// its pause and two short lines stand under the top row's middle, the first in 朱 as what is wrong
// is (docs/design/ui.md, Alerts): that the islanders cannot think, and that the game goes on by
// itself once they can. It goes as soon as they can again.
//
// Rules: DOM over the canvas, written only when it changes; it reads the game and changes nothing.

export class MindsDown {

	private readonly game: Game;
	private readonly root: HTMLElement;

	constructor( parent: Element, game: Game ) {

		this.game = game;
		const root = this.root = el( 'div', 'pl-minds-down pl-mist', parent );
		root.setAttribute( 'role', 'status' );
		el( 'div', 'what pl-zhu', root, () => t( 'minds.down' ) );
		el( 'div', 'then', root, () => t( 'minds.waiting' ) );

	}

	update(): void {

		flag( this.root, 'shown', this.game.mindsDown );

	}

}
