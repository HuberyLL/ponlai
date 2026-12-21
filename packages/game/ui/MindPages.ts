import { mindPages } from '../brain/Reading.ts';
import { perceive } from '../sim/agent.ts';
import { flag, el } from './dom.ts';
import { t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// The six things on an islander's mind, folded on their page of the record.
//
// What is on an islander's mind, on their page of the record (docs/design/ui.md, 纪事): a row of six
// words under who they are, each folding open one part in the place of the attributes, and folding
// it again on a second click: 记忆 (what they remember, a line each, the newest first), 感知 (how
// things are for them now), 行动 (what they can do now), 自我 (who they are and how they see
// themselves), 理想 and 今天的规划. One part is open at a time; a new page opens none.
//
// Rules: a part is word for word what the islander's own mind reads (brain/Reading.ts `mindPages`),
// in the islander's language, put together from what they perceive as the part opens and as the
// record redraws the page (Record.ts: when the record changed). It is read-only: the mind writes
// it, the player reads it.

const PARTS = [ 'memory', 'now', 'actions', 'self', 'dream', 'plan' ] as const;
type Part = typeof PARTS[ number ];

export class MindPages {

	private readonly shared: UiShared;
	private readonly tabs: Map<Part, HTMLButtonElement> = new Map();
	private readonly body: HTMLElement;
	private readonly hidden: HTMLElement;
	private open: Part | null = null;
	private who = '';

	/** `hidden`: what an open part takes the place of (the attributes) */
	constructor( parent: HTMLElement, shared: UiShared, hidden: HTMLElement ) {

		this.shared = shared;
		this.hidden = hidden;
		const row = el( 'div', 'mind', parent );
		for ( const part of PARTS ) {

			const b = el( 'button', 'pl-btn', row, () => t( `record.mind.${ part }` ) );
			b.type = 'button';
			b.addEventListener( 'click', ( e ) => {

				this.open = this.open === part ? null : part;
				this.draw();
				if ( e.detail > 0 ) b.blur();

			} );
			this.tabs.set( part, b );

		}
		this.body = el( 'div', 'mind-body', parent );

	}

	/** A page shown: a new islander's opens folded; the same one's redraws what is open. */
	show( who: string ): void {

		if ( who !== this.who ) this.open = null;
		this.who = who;
		this.draw();

	}

	private draw(): void {

		const { sim } = this.shared.game, v = sim.villager( this.who );
		for ( const [ part, b ] of this.tabs ) {

			flag( b, 'current', part === this.open );
			b.setAttribute( 'aria-expanded', String( part === this.open ) );

		}
		this.hidden.style.display = this.open || ! v ? 'none' : '';
		this.body.textContent = '';
		this.body.style.display = this.open && v ? '' : 'none';
		if ( ! this.open || ! v ) return;
		const page = mindPages( perceive( sim, v ) )[ this.open ];
		const lines = Array.isArray( page ) ? page.reverse() : page.split( '\n' );
		if ( lines.length === 0 ) el( 'div', 'none', this.body, t( 'record.mind.empty' ) );
		for ( const line of lines ) el( 'div', 'w', this.body, line );

	}

}
