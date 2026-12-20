import type { Game } from '../Game.ts';
import type { MindsDown as Down } from '../LiveMinds.ts';
import { el, flag } from './dom.ts';
import { t } from './i18n/i18n.ts';

// The line that says the islanders' minds cannot be asked, why, and that the game waits for them.
//
// While the islanders' minds cannot be asked (Game.ts `mindsDown`: LiveMinds.ts), the game holds
// its pause and two short lines stand under the top row's middle, the first in 朱 as what is wrong
// is (docs/design/ui.md, Alerts): that the islanders cannot think and why (the models cannot be
// reached, or what they cost reached the server's limit, named), and that the game goes on by
// itself once they can. It goes as soon as they can again.
//
// Rules: DOM over the canvas, written only when it changes; it reads the game and changes nothing.

export class MindsDown {

	private readonly game: Game;
	private readonly root: HTMLElement;
	private readonly what: HTMLElement;
	private readonly then: HTMLElement;
	// why the lines say they cannot think, as last written (kept while they fade out)
	private why: Down = { why: 'unreachable' };

	constructor( parent: Element, game: Game ) {

		this.game = game;
		const root = this.root = el( 'div', 'pl-minds-down pl-mist', parent );
		root.setAttribute( 'role', 'status' );
		this.what = el( 'div', 'what pl-zhu', root, () => this.why.why === 'limit' ? t( 'minds.limit', { limit: this.why.limit } ) : t( 'minds.down' ) );
		this.then = el( 'div', 'then', root, () => t( this.why.why === 'limit' ? 'minds.waitingLimit' : 'minds.waiting' ) );

	}

	update(): void {

		const down = this.game.mindsDown;
		flag( this.root, 'shown', down !== null );
		if ( down === null || ( down.why === this.why.why && ( down.why !== 'limit' || this.why.why === 'limit' && down.limit === this.why.limit ) ) ) return;
		this.why = down;
		this.what.textContent = down.why === 'limit' ? t( 'minds.limit', { limit: down.limit } ) : t( 'minds.down' );
		this.then.textContent = t( down.why === 'limit' ? 'minds.waitingLimit' : 'minds.waiting' );

	}

}
