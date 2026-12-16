import { weightOf } from '../sim/items.ts';
import { needs as needDefs } from '../sim/registry.ts';
import type { Items } from '../sim/types.ts';
import { healthColour, lean, needColour, reading, temperatureColour, troubles } from './Body.ts';
import { explainCarried, explainHealth, explainItems, explainNeed, explainState, explainTemperature, explainThing, type Explanation } from './data/explain.ts';
import { needLook, needName } from './data/needs.ts';
import { doingWords, itemName } from './data/words.ts';
import type { Subject } from './Focus.ts';
import { lookup, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// What the information card says of what is selected: one shape for a person and for a thing.
//
// What the information card says of what is selected (docs/design/ui.md, The information card): a
// name with what is wrong now and has no bar beside it, a line, gauges (an icon and a bar each; the
// body's temperature, a bar between cold and hot), and what it holds (icons with counts). A person and a thing take the same shape, so Card.ts draws one card. Bars carry
// no numbers and icons no words: each has its explanation instead (data/explain.ts), which gives the
// exact value.

/** A bar: `value` fills it (0..1) or, with an icon at its `far` end too, leans from its middle toward
 * one end or the other (-1..1). */
export interface Gauge { id: string; icon: string | null; far?: string; label: string; value: number; colour: string; thick?: boolean; explain(): Explanation }
export interface Token { id: string; icon: string | null; label: string; count: string; explain(): Explanation }
export interface CardContent {
	key: string;
	name: string;
	line: string;
	/** what is wrong now that no gauge shows */
	states: Token[];
	gauges: Gauge[];
	held: Token[];
	/** the icon that leads what it holds: a person's load */
	lead: string | null;
	/** the islander whose page in the record its name opens */
	page: string | null;
}

/** A pile's items, and who is coming for a thing: the prototype's, until the rules have them. */
export const staged = { piles: new Map<string, Items>(), coming: new Map<string, { who: string; to: 'cut' | 'dig' | 'take' }>() };
// what a piece weighs (kg) where the rules register no such item yet
const WEIGHTS: Readonly<Record<string, number>> = { wood: 6, bamboo: 3, stone: 8, leaf: 0.5, fruit: 0.3, rope: 1, fish: 1 };
export const pileWeight = ( items: Items ): number => Object.entries( items ).reduce( ( kg, [ kind, n ] ) => kg + n * ( WEIGHTS[ kind ] ?? 1 ), 0 );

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
		key: `person:${ id }`, name: v.name, line: doingWords( sim, v, shared.buildingName ), page: id, lead: 'bag',
		states: [ 'sick' ].filter( ( x ) => wrong.includes( x ) ).map( ( x ) => ( { id: x, icon: x, label: lookup( `explain.${ x }.name`, x ), count: '', explain: () => explainState( v, x ) } ) ),
		gauges: [
			{ id: 'health', icon: 'health', label: t( 'person.health' ), value: r.health / 100, colour: healthColour( palette, r.health ), thick: true, explain: () => explainHealth( v ) },
			...needDefs().map( ( { id: need } ) => ( { id: need, icon: needLook( need ).icon, label: needName( need ), value: r.needs[ need ] / 100, colour: needColour( palette, need, r.needs[ need ] ), explain: () => explainNeed( v, need ) } ) ),
			{ id: 'temperature', icon: 'cold', far: 'hot', label: lookup( 'explain.temperature.name', '' ), value: lean( r.temperature ), colour: temperatureColour( palette, r.temperature ), explain: () => explainTemperature( v ) },
		],
		held: Object.keys( r.bag ).sort().map( ( item ) => token( item, r.bag[ item ], () => explainCarried( shared, v, item, r.bag[ item ] ) ) ),
	};

}

const token = ( item: string, count: number, explain: () => Explanation ): Token => ( { id: item, icon: item, label: itemName( item ), count: String( count ), explain } );

// what cutting a plant gives, until the rules say
const YIELD: Readonly<Record<string, { item: string; each: number; full: number }>> = {
	pine: { item: 'wood', each: 5, full: 1.15 }, palm: { item: 'wood', each: 3, full: 1.1 }, shrub: { item: 'leaf', each: 4, full: 1.2 }, bamboo: { item: 'bamboo', each: 1, full: 9 },
};

function resource( shared: UiShared, s: Subject ): CardContent | null {

	const r = s.resource;
	if ( ! r ) return null;
	const left = shared.game.sim.resources.left( r.id );
	const base = { key: s.key, name: lookup( `resource_kind.${ r.kind }`, r.kind ), line: '', page: null, lead: null, states: [] };
	if ( r.kind === 'stone' ) return {
		...base, held: [],
		gauges: [ { id: 'left', icon: 'stone', label: itemName( 'stone' ), value: left / Math.max( r.full, 1 ), colour: shared.palette.gao, explain: () => explainItems( 'stone', left, 'left.what' ) } ],
	};
	const gives = YIELD[ r.kind ] ?? YIELD.shrub, grown = Math.min( r.size / gives.full, 1 ), count = Math.max( Math.round( gives.each * ( r.kind === 'bamboo' ? left : r.size ) ), 1 );
	return {
		...base,
		gauges: [ { id: 'grown', icon: 'born', label: lookup( 'explain.grown.name', '' ), value: grown, colour: shared.palette.zhuqing, explain: () => explainThing( 'grown', [ r.kind === 'bamboo' ? 'bamboo' : grown < 0.5 ? 'young' : grown < 0.9 ? 'half' : 'full' ], { count: left } ) } ],
		held: [ token( gives.item, count, () => explainItems( gives.item, count, 'yield.what', {}, true ) ) ],
	};

}

function pile( s: Subject ): CardContent | null {

	const items = staged.piles.get( s.id );
	if ( ! items ) return null;
	const [ item, count ] = Object.entries( items )[ 0 ], weight = Math.round( pileWeight( items ) );
	return {
		key: s.key, name: t( 'card.pile', { item: itemName( item ) } ), line: '', page: null, lead: null, states: [], gauges: [],
		held: [ token( item, count, () => explainItems( item, count, 'pile.what', { weight } ) ) ],
	};

}

function building( shared: UiShared, s: Subject ): CardContent | null {

	const b = shared.game.sim.state.buildings.find( ( x ) => x.id === s.id );
	if ( ! b ) return null;
	const items = { ...b.items, ...staged.piles.get( s.id ) }, limit = 100, held = Math.max( pileWeight( items ), weightOf( b.items ) );
	return {
		key: s.key, name: shared.buildingName( b.kind ), line: '', page: null, lead: null, states: [],
		gauges: [ {
			id: 'room', icon: 'b_chest', label: shared.buildingName( b.kind ), value: Math.min( held / limit, 1 ), colour: shared.palette.gao,
			explain: () => explainThing( 'chest', [ 'what', held > limit * 0.8 ? 'tight' : 'room' ], { weight: Math.max( Math.round( limit - held ), 0 ) } ),
		} ],
		held: Object.keys( items ).sort().map( ( item ) => token( item, items[ item ], () => explainItems( item, items[ item ], 'chest.item' ) ) ),
	};

}
