import { ATTRIBUTES, attributeNow, type Attribute } from '../sim/attributes.ts';
import type { Villager } from '../sim/types.ts';
import { explainAge, explainAttribute, type Explanation } from './data/explain.ts';
import { el, text } from './dom.ts';
import type { Explain } from './Explain.ts';
import { MindPages } from './MindPages.ts';
import { iconSvg } from './Icons.ts';
import { lookup, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// Who an islander is, on their page of the record: their name, their age and their four attributes.
//
// Who an islander is, on their page of the record (docs/design/ui.md, 日志): the name, the age in
// years and the four attributes, each a word and a number, which explain themselves under the
// pointer (Explain.ts). What changes by the hour (the needs, health, warmth) is the card's alone,
// since the record is what lasts; and only what can turn urgent has an icon, so the attributes have
// none. One who died keeps their name alone. Under the attributes, what their mind keeps, folded
// (MindPages.ts).

export class PersonBody {

	private readonly shared: UiShared;
	private readonly name: HTMLElement;
	private readonly age: HTMLElement;
	private readonly able: HTMLElement;
	private readonly rows: { id: Attribute; label: HTMLElement; value: HTMLElement }[] = [];
	private readonly mind: MindPages;
	private who = '';

	constructor( parent: HTMLElement, shared: UiShared, explain: Explain ) {

		this.shared = shared;
		const head = el( 'div', 'head', parent );
		head.appendChild( iconSvg( 'figure', 62, 'pl-sh' ) ).setAttribute( 'height', '78' );
		const title = el( 'div', 'title', head );
		this.name = el( 'div', 'name pl-title pl-xb', title );
		this.age = el( 'div', 'age', title );
		explain.on( this.age, () => this.say( explainAge ) );
		this.able = el( 'div', 'able', parent );
		for ( const id of ATTRIBUTES ) {

			const root = el( 'div', 'row', this.able );
			this.rows.push( { id, label: el( 'span', 'label', root ), value: el( 'span', 'value pl-num', root ) } );
			root.tabIndex = 0;
			explain.on( root, () => this.say( ( v ) => explainAttribute( v, id, shared.game.sim.state.systems.clock.tick, shared.game.sim.age( v ) ) ) );

		}
		this.mind = new MindPages( parent, shared, this.able );

	}

	private say( of: ( v: Villager ) => Explanation ): Explanation | null {

		const v = this.shared.game.sim.villager( this.who );
		return v ? of( v ) : null;

	}

	show( who: string, name: string ): void {

		this.who = who;
		text( this.name, name );
		const { sim } = this.shared.game, v = sim.villager( who );
		this.able.style.display = v ? '' : 'none';
		text( this.age, v ? t( 'person.age', { age: Math.floor( sim.age( v ) ) } ) : '' );
		this.mind.show( who );
		if ( ! v ) return;
		for ( const row of this.rows ) {

			text( row.label, lookup( `explain.attribute.${ row.id }.name`, row.id ) );
			text( row.value, String( Math.round( attributeNow( v, row.id, sim.state.systems.clock.tick ) ) ) );

		}

	}

}
