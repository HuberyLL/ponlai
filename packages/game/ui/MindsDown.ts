import type { Game } from '../Game.ts';
import type { MindsDown as Down } from '../LiveMinds.ts';
import { el, flag } from './dom.ts';
import { t } from './i18n/i18n.ts';

// The line that says the islanders' minds cannot be asked, why, and that the game waits for them.
//
// The game holds its pause meanwhile (Game.ts `mindsDown`) and goes on by itself once the minds can
// be asked.

export class MindsDown {

	private readonly game: Game;
	private readonly root: HTMLElement;
	private readonly what: HTMLElement;
	private readonly then: HTMLElement;
	// as last written, kept while the lines fade out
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
