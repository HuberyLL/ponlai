import { activityDefs, itemKinds, yieldsOf } from '../sim/registry.ts';
import { perceive } from '../sim/agent.ts';
import { isEnabled } from '../sim/activities.ts';
import type { Villager } from '../sim/types.ts';
import { dayName } from './data/record.ts';
import { activityWords, contentName, itemName } from './data/words.ts';
import { flag, el } from './dom.ts';
import { t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// The parts of an islander's mind, folded on their page of the record.
//
// What an islander's mind keeps (sim/mind.ts), on their page of the record (docs/design/ui.md, 纪事):
// a row of four words under who they are, each folding open one part in the place of the
// attributes, and folding it again on a second click: 自述 (the three documents they write about
// themselves, each under its title), 日记 (what they made of the days they merged, then each entry
// since, by its day), 印象 (each note, by what it is of) and 行动池 (each row of their action pool in
// its own sentence, a disabled one dim and struck through). One part is open at a time; a new page
// opens none. What is empty says so. It is read-only: the mind writes it, the player reads it.
//
// Rules: it reads the islander's state when a part opens and when the record redraws the page
// (Record.ts: when the record changed); the pool is perceived as the islander perceives it
// (sim/agent.ts `perceive`, the same rows its mind may disable: sim/activities.ts `poolRows`).

/** A row of an islander's action pool by its key (sim/activities.ts `poolRows`: a content alone,
 * or a content and a kind of action, 'chest1 deposit'), in words: the row's sentence where the
 * islander's pool still has it, else what the content is. The record names past changes to the pool
 * so: a row the pool no longer has (its thing used up or out of sight, its islander dead, its kind
 * of action gone) reads as its content, which outlives it (a building, a resource, the dead keep
 * their names), never as an id. */
export function rowName( shared: UiShared, who: string, key: string ): string {

	const { sim } = shared.game, [ content, does ] = key.split( ' ' ), v = sim.villager( who );
	if ( does !== undefined && v ) {

		const p = perceive( sim, v );
		for ( const def of activityDefs() ) if ( def.id === does ) for ( const entry of def.pool?.( p ) ?? [] ) {

			if ( def.content( entry.args ) === content ) return activityWords( sim, { does, args: entry.args }, shared.buildingName );

		}

	}
	// (the islander itself and an item, as its own pool names them: brain/Reading.ts `content`)
	if ( content === 'self' ) return t( 'islander.pool.self' );
	if ( yieldsOf( content ).length === 0 && itemKinds().some( ( i ) => i.id === content ) ) return itemName( content );
	return contentName( sim, content, shared.buildingName );

}

const PARTS = [ 'self', 'diary', 'notes', 'pool' ] as const;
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

		const v = this.shared.game.sim.villager( this.who );
		for ( const [ part, b ] of this.tabs ) {

			flag( b, 'current', part === this.open );
			b.setAttribute( 'aria-expanded', String( part === this.open ) );

		}
		this.hidden.style.display = this.open || ! v ? 'none' : '';
		this.body.textContent = '';
		this.body.style.display = this.open && v ? '' : 'none';
		if ( ! this.open || ! v ) return;
		const lines = this[ this.open ]( v );
		if ( lines === 0 ) el( 'div', 'none', this.body, t( 'record.mind.empty' ) );

	}

	// a part's lines, under a title where it has one; how many
	private item( title: string, words: string, className = '' ): void {

		const e = el( 'div', `item ${ className }`.trim(), this.body );
		if ( title ) el( 'div', 'k', e, title );
		el( 'div', 'w', e, words );

	}

	private self( v: Villager ): number {

		let n = 0;
		for ( const key of [ 'self', 'origin', 'aim' ] as const ) {

			const words = v.mind.documents[ key ].trim();
			if ( ! words ) continue;
			this.item( t( `record.document.${ key }` ), words );
			n ++;

		}
		return n;

	}

	private diary( v: Villager ): number {

		const { diary } = v.mind, record = this.shared.game.record;
		if ( diary.earlier.trim() ) this.item( t( 'record.mind.earlier' ), diary.earlier.trim() );
		for ( const entry of diary.entries ) this.item( dayName( record.timeOf( entry.tick ).day ), entry.text );
		return diary.entries.length + ( diary.earlier.trim() ? 1 : 0 );

	}

	private notes( v: Villager ): number {

		const { sim } = this.shared.game, notes = Object.entries( v.mind.notes ).sort( ( a, b ) => b[ 1 ].tick - a[ 1 ].tick );
		for ( const [ key, note ] of notes ) this.item( contentName( sim, key, this.shared.buildingName ), note.text );
		return notes.length;

	}

	private pool( v: Villager ): number {

		const { sim } = this.shared.game, p = perceive( sim, v ), told = new Set<string>();
		let n = 0;
		for ( const def of activityDefs() ) for ( const entry of def.pool?.( p ) ?? [] ) {

			const words = activityWords( sim, { does: def.id, args: entry.args }, this.shared.buildingName );
			if ( told.has( words ) ) continue;
			told.add( words );
			const on = isEnabled( v.mind.disabled, def.content( entry.args ), def.id );
			this.item( '', on ? words : t( 'record.mind.off', { row: words } ), on ? 'row' : 'row off' );
			n ++;

		}
		return n;

	}

}
