import { ATTRIBUTES, attributeNow } from '../sim/attributes.ts';
import { needs as needDefs } from '../sim/registry.ts';
import type { Villager } from '../sim/types.ts';
import { COLD_BODY, HOT_BODY, LOW_HEALTH, reading, troubles } from './Body.ts';
import { explainAge, explainAttribute, explainHealth, explainNeed, explainTemperature, type Explanation } from './data/explain.ts';
import { needLook, needName } from './data/needs.ts';
import { el, flag, text } from './dom.ts';
import type { Explain } from './Explain.ts';
import { iconSvg, setIcon } from './Icons.ts';
import { lookup, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// An islander's body on their page of the record: their age and every number of it, exact.
//
// An islander's body on their page of the record (docs/design/ui.md, 沧海录): the name, the age in
// years, then the numbers the card shows as bars, exact (health, the body's temperature, the needs),
// then the four attributes. Each is an icon, a word and a number, and explains itself under the
// pointer (Explain.ts). What is red on the card is red here. One who died keeps their name alone.

interface Row { id: string; root: HTMLElement; label: HTMLElement; value: HTMLElement }

export class PersonBody {

	private readonly shared: UiShared;
	private readonly name: HTMLElement;
	private readonly age: HTMLElement;
	private readonly rows: Row[] = [];
	private readonly blocks: HTMLElement[] = [];
	private who = '';

	constructor( parent: HTMLElement, shared: UiShared, explain: Explain ) {

		this.shared = shared;
		const head = el( 'div', 'head', parent );
		head.appendChild( iconSvg( 'figure', 62, 'pl-sh' ) ).setAttribute( 'height', '78' );
		const title = el( 'div', 'title', head );
		this.name = el( 'div', 'name pl-title pl-xb', title );
		this.age = el( 'div', 'age', title );
		explain.on( this.age, () => this.say( ( v ) => explainAge( v, Math.floor( shared.game.sim.age( v ) ) ) ) );
		const block = () => {

			const b = el( 'div', 'block', parent );
			this.blocks.push( b );
			return b;

		};
		const row = ( into: HTMLElement, id: string, icon: string | null, say: ( v: Villager ) => Explanation ) => {

			const root = el( 'div', 'row', into );
			root.appendChild( iconSvg( icon, 20, 'pl-sh' ) );
			const label = el( 'span', 'label', root ), value = el( 'span', 'value pl-num', root );
			this.rows.push( { id, root, label, value } );
			root.tabIndex = 0;
			explain.on( root, () => this.say( say ) );

		};
		const body = block();
		row( body, 'health', 'health', explainHealth );
		row( body, 'temperature', 'hot', explainTemperature );
		for ( const need of needDefs() ) row( body, need.id, needLook( need.id ).icon, ( v ) => explainNeed( v, need.id ) );
		const able = block();
		for ( const a of ATTRIBUTES ) row( able, a, a, ( v ) => explainAttribute( v, a, shared.game.sim.state.systems.clock.tick, shared.game.sim.age( v ) ) );

	}

	private say( of: ( v: Villager ) => Explanation ): Explanation | null {

		const v = this.shared.game.sim.villager( this.who );
		return v ? of( v ) : null;

	}

	show( who: string, name: string ): void {

		this.who = who;
		text( this.name, name );
		const { sim } = this.shared.game, v = sim.villager( who );
		for ( const b of this.blocks ) b.style.display = v ? '' : 'none';
		text( this.age, v ? t( 'person.age', { age: Math.floor( sim.age( v ) ) } ) : '' );
		if ( ! v ) return;
		const r = reading( v ), wrong = troubles( r ), attributes: readonly string[] = ATTRIBUTES;
		for ( const row of this.rows ) {

			const attribute = attributes.includes( row.id );
			text( row.label, row.id === 'health' ? t( 'person.health' ) : row.id === 'temperature' ? lookup( 'explain.temperature.name', '' ) : attribute ? lookup( `explain.attribute.${ row.id }.name`, row.id ) : needName( row.id ) );
			text( row.value, row.id === 'temperature' ? t( 'person.temperature', { value: r.temperature.toFixed( 1 ) } )
				: String( Math.round( row.id === 'health' ? r.health : attribute ? attributeNow( v, row.id as typeof ATTRIBUTES[ number ], sim.state.systems.clock.tick ) : r.needs[ row.id ] ) ) );
			if ( row.id === 'temperature' ) setIcon( row.root.firstElementChild as SVGSVGElement, r.temperature < COLD_BODY ? 'cold' : 'hot' );
			flag( row.root, 'alarm', row.id === 'health' ? r.health < LOW_HEALTH : row.id === 'temperature' ? r.temperature < COLD_BODY || r.temperature > HOT_BODY : wrong.includes( row.id ) );

		}

	}

}
