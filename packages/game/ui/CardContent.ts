import { weightOf } from '../sim/items.ts';
import { needs as needDefs } from '../sim/registry.ts';
import type { Items } from '../sim/types.ts';
import { healthColour, LOW_HEALTH, needColour, reading, troubles } from './Body.ts';
import { explainCarried, explainHealth, explainNeed, explainState, explainThing, type Explanation } from './data/explain.ts';
import { needLook, needName } from './data/needs.ts';
import { doingWords, itemName } from './data/words.ts';
import type { Subject } from './Focus.ts';
import { lookup, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// What the information card says of what is selected: one shape for a person and for a thing.
//
// What the information card says of what is selected (docs/design/ui.md, The information card): a
// name, a line, a main gauge under the name, the other gauges, then icons with counts. A person and a
// thing take the same shape, so Card.ts draws one card. Bars carry no numbers and icons no words:
// each has its explanation instead (data/explain.ts), and a person's exact numbers are in the record.

export interface Gauge { id: string; icon: string | null; label: string; value: number; colour: string; alarm: boolean; explain(): Explanation }
export interface Token { id: string; icon: string | null; label: string; count: string; alarm: boolean; explain(): Explanation }
export interface CardContent {
	key: string;
	name: string;
	line: string;
	main: Gauge | null;
	gauges: Gauge[];
	tokens: Token[];
	/** the islander whose page in the record its name opens */
	page: string | null;
}

/** A pile's items, and who is coming for a thing: the prototype's, until the rules have them. */
export const staged = { piles: new Map<string, Items>(), coming: new Map<string, { who: string; to: 'cut' | 'dig' | 'take' }>() };
// what a piece weighs (kg) where the rules register no such item yet
const WEIGHTS: Readonly<Record<string, number>> = { wood: 6, bamboo: 3, stone: 8, leaf: 0.5, fruit: 0.3, rope: 1, fish: 1 };
export const pileWeight = ( items: Items ): number => Object.entries( items ).reduce( ( kg, [ kind, n ] ) => kg + n * ( WEIGHTS[ kind ] ?? 1 ), 0 );
const unit = ( item: string ) => lookup( `unit.${ item }`, '' );

export function cardContent( shared: UiShared, s: Subject ): CardContent | null {

	if ( s.kind === 'person' ) return person( shared, s.id );
	const content = s.kind === 'resource' ? resource( shared, s ) : s.kind === 'pile' ? pile( s ) : building( shared, s );
	const coming = staged.coming.get( s.key );
	if ( content && coming ) content.line = t( `card.coming.${ coming.to }`, { name: shared.personName( coming.who ) } );
	return content;

}

/** What something under the pointer is called and one line on it, before it is selected. */
export function brief( shared: UiShared, s: Subject ): { name: string; line: string } | null {

	const c = cardContent( shared, s );
	return c && { name: c.name, line: c.line };

}

function person( shared: UiShared, id: string ): CardContent | null {

	const sim = shared.game.sim, v = sim.villager( id );
	if ( ! v ) return null;
	const r = reading( v ), wrong = troubles( r ), { palette } = shared;
	return {
		key: `person:${ id }`, name: v.name, line: doingWords( sim, v, shared.buildingName ), page: id,
		main: { id: 'health', icon: null, label: t( 'person.health' ), value: r.health / 100, colour: healthColour( palette, r.health ), alarm: r.health < LOW_HEALTH, explain: () => explainHealth( v ) },
		gauges: needDefs().map( ( need ) => {

			const value = r.needs[ need.id ];
			return { id: need.id, icon: needLook( need.id ).icon, label: needName( need.id ), value: value / 100, colour: needColour( shared, need.id, value ), alarm: wrong.includes( need.id ), explain: () => explainNeed( v, need.id ) };

		} ),
		tokens: [
			...[ 'cold', 'hot', 'sick' ].filter( ( x ) => wrong.includes( x ) ).map( ( x ) => ( { id: x, icon: x, label: lookup( `explain.${ x }.name`, x ), count: '', alarm: true, explain: () => explainState( v, x ) } ) ),
			...Object.keys( r.bag ).sort().map( ( item ) => ( { id: `bag.${ item }`, icon: item, label: itemName( item ), count: String( r.bag[ item ] ), alarm: false, explain: () => explainCarried( shared, v, item, r.bag[ item ] ) } ) ),
		],
	};

}

// what cutting a plant gives, until the rules say
const YIELD: Readonly<Record<string, { item: string; each: number; full: number }>> = {
	pine: { item: 'wood', each: 5, full: 1.15 }, palm: { item: 'wood', each: 3, full: 1.1 }, shrub: { item: 'leaf', each: 4, full: 1.2 }, bamboo: { item: 'bamboo', each: 1, full: 9 },
};

function resource( shared: UiShared, s: Subject ): CardContent | null {

	const r = s.resource;
	if ( ! r ) return null;
	const left = shared.game.sim.resources.left( r.id ), gao = shared.palette.gao;
	const base = { key: s.key, name: lookup( `resource_kind.${ r.kind }`, r.kind ), line: '', gauges: [], page: null };
	if ( r.kind === 'stone' ) return {
		...base,
		main: { id: 'left', icon: null, label: '', value: left / Math.max( r.full, 1 ), colour: gao, alarm: false, explain: () => explainThing( 'left', [ 'what', 'do' ], { count: left } ) },
		tokens: [ { id: 'stone', icon: 'stone', label: itemName( 'stone' ), count: String( left ), alarm: false, explain: () => explainThing( 'left', [ 'what', 'do' ], { count: left } ) } ],
	};
	const gives = YIELD[ r.kind ] ?? YIELD.shrub, grown = Math.min( r.size / gives.full, 1 ), count = Math.max( Math.round( gives.each * ( r.kind === 'bamboo' ? left : r.size ) ), 1 );
	const growth = () => explainThing( 'grown', [ r.kind === 'bamboo' ? 'bamboo' : 'tree', 'do' ], { count: left, share: lookup( `explain.grown.share.${ grown < 0.5 ? 'young' : grown < 0.9 ? 'half' : 'full' }`, '' ) } );
	return {
		...base,
		main: { id: 'grown', icon: null, label: '', value: grown, colour: shared.palette.zhuqing, alarm: false, explain: growth },
		tokens: [ { id: gives.item, icon: gives.item, label: itemName( gives.item ), count: String( count ), alarm: false, explain: () => explainThing( 'yield', [ 'what', 'do' ], { item: itemName( gives.item ), count, unit: unit( gives.item ) } ) } ],
	};

}

function pile( s: Subject ): CardContent | null {

	const items = staged.piles.get( s.id );
	if ( ! items ) return null;
	const [ item, count ] = Object.entries( items )[ 0 ], weight = Math.round( pileWeight( items ) );
	const values = { item: itemName( item ), count, unit: unit( item ), weight };
	const explain = () => explainThing( 'pile', item === 'fish' || item === 'fruit' ? [ 'what', 'now', 'do' ] : [ 'what', 'do' ], values );
	return {
		key: s.key, name: t( 'card.pile', values ), line: '', page: null, gauges: [],
		// (a cell of the ground holds 50 kg of one kind: sim/piles.ts)
		main: { id: 'weight', icon: null, label: '', value: Math.min( weight / 50, 1 ), colour: '', alarm: false, explain },
		tokens: [ { id: item, icon: item, label: itemName( item ), count: String( count ), alarm: false, explain } ],
	};

}

function building( shared: UiShared, s: Subject ): CardContent | null {

	const b = shared.game.sim.state.buildings.find( ( x ) => x.id === s.id );
	if ( ! b ) return null;
	const items = { ...b.items, ...staged.piles.get( s.id ) }, limit = 100, held = Math.max( pileWeight( items ), weightOf( b.items ) );
	const explain = () => explainThing( 'chest', [ 'what', held > limit * 0.8 ? 'tight' : 'room', 'do' ], { weight: Math.max( Math.round( limit - held ), 0 ) } );
	return {
		key: s.key, name: shared.buildingName( b.kind ), line: '', page: null, gauges: [],
		main: { id: 'held', icon: null, label: '', value: Math.min( held / limit, 1 ), colour: '', alarm: false, explain },
		tokens: Object.keys( items ).sort().map( ( item ) => ( { id: item, icon: item, label: itemName( item ), count: String( items[ item ] ), alarm: false, explain } ) ),
	};

}
