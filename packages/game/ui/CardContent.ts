import { progressOf, stageOf, storeOf } from '../sim/buildings.ts';
import { weightOf } from '../sim/items.ts';
import { pileKind } from '../sim/piles.ts';
import { needs as needDefs } from '../sim/registry.ts';
import { HEALTH_MAX } from '../sim/health.ts';
import { NEED_MAX } from '../sim/needs.ts';
import type { BuildingState, Items, PileState, Villager } from '../sim/types.ts';
import { healthColour, isIll, lean, needColour, temperatureScale } from './Body.ts';
import { explainCarried, explainHealth, explainIll, explainNeed, explainProgress, explainRoom, explainStored, explainTemperature, explainThing, type Explanation } from './data/explain.ts';
import { needLook, needName } from './data/needs.ts';
import { comingWords, doingWords, itemName } from './data/words.ts';
import type { Subject } from './Focus.ts';
import { lookup, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// What the information card says of what is selected: one shape for a person and for a thing.
//
// What the information card says of what is selected (docs/design/ui.md, The information card): a
// name with what is wrong now and has no bar beside it, a line, gauges (an icon and a bar each; the
// body's temperature, a mark on a scale from cold to hot), and what it holds (icons with counts). A
// person and a thing take the same shape, so Card.ts draws one card. Bars carry
// no numbers and icons no words: each has its explanation instead (data/explain.ts), which gives a
// bar's exact value.
//
// Everything is the simulation's, read each frame: a thing the rules do not do yet (what cutting a
// tree gives) is not said.

/** A bar: `value` fills it with its colour (0..1) or, where it has a `scale` of colours, marks a place
 * on it, from its middle toward one end or the other (-1..1). */
export interface Gauge { id: string; icon: string | null; label: string; value: number; colour: string; scale?: readonly string[]; thick?: boolean; explain(): Explanation }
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

export function cardContent( shared: UiShared, s: Subject ): CardContent | null {

	const { sim } = shared.game, { state } = sim;
	const find = <T extends { id: string }>( list: readonly T[] ) => list.find( ( x ) => x.id === s.id );
	if ( s.kind === 'person' ) {

		const v = sim.villager( s.id );
		return v ? person( shared, v ) : null;

	}
	if ( s.kind === 'resource' ) return resource( shared, s );
	if ( s.kind === 'pile' ) {

		const p = find( state.piles );
		return p ? pile( shared, s.key, p ) : null;

	}
	const b = find( state.buildings );
	return b ? building( shared, s.key, b ) : null;

}

/** What something under the pointer is called and one line on it, before it is selected. */
export function brief( shared: UiShared, s: Subject ): { name: string; line: string } | null {

	const c = cardContent( shared, s );
	return c && { name: c.name, line: c.line };

}

function person( shared: UiShared, v: Villager ): CardContent {

	const { sim } = shared.game, { palette } = shared;
	return {
		key: `person:${ v.id }`, name: v.name, line: doingWords( sim, v, shared.buildingName ), page: v.id, lead: 'bag',
		states: isIll( v ) ? [ { id: 'ill', icon: 'ill', label: lookup( 'explain.ill.name', '' ), count: '', explain: explainIll } ] : [],
		gauges: [
			{ id: 'health', icon: 'health', label: t( 'person.health' ), value: v.health / HEALTH_MAX, colour: healthColour( palette, v.health ), thick: true, explain: () => explainHealth( v ) },
			...needDefs().map( ( { id } ) => ( { id, icon: needLook( id ).icon, label: needName( id ), value: v.needs[ id ] / NEED_MAX, colour: needColour( palette, id, v.needs[ id ] ), explain: () => explainNeed( shared, v, id ) } ) ),
			{ id: 'temperature', icon: 'temperature', label: lookup( 'explain.temperature.name', '' ), value: lean( v.temperature ), colour: palette.gao, scale: temperatureScale( palette ), explain: () => explainTemperature( v ) },
		],
		held: tokens( v.bag, ( item ) => explainCarried( shared, v, item ) ),
	};

}

const tokens = ( items: Items, explain: ( item: string ) => Explanation ): Token[] => Object.keys( items ).sort().map( ( item ) => ( { id: item, icon: item, label: itemName( item ), count: String( items[ item ] ), explain: () => explain( item ) } ) );

// A tree or a shrub by how large it is among its kind on the island, a clump by its culms, an
// outcrop by how much of it is left.
function resource( shared: UiShared, s: Subject ): CardContent | null {

	const r = s.resource, { resources } = shared.game.sim;
	if ( ! r ) return null;
	const left = resources.left( r.id ), { gao, zhuqing } = shared.palette;
	const base = { key: s.key, name: lookup( `resource_kind.${ r.kind }`, r.kind ), line: '', page: null, lead: null, states: [], gauges: [], held: [] };
	if ( r.kind === 'stone' ) return { ...base, gauges: [ { id: 'left', icon: 'stone', label: lookup( 'explain.left.name', '' ), value: left / r.full, colour: gao, explain: () => explainThing( 'left' ) } ] };
	if ( r.kind === 'bamboo' ) return { ...base, held: [ { id: 'culms', icon: 'bamboo', label: lookup( 'explain.culms.name', '' ), count: String( left ), explain: () => explainThing( 'culms' ) } ] };
	return { ...base, gauges: [ { id: 'size', icon: 'sprout', label: lookup( 'explain.size.name', '' ), value: r.size / shared.largest( r.kind ), colour: zhuqing, explain: () => explainThing( 'size' ) } ] };

}

function pile( shared: UiShared, key: string, p: PileState ): CardContent {

	const kg = Math.round( weightOf( p.items ) );
	return { key, name: itemName( pileKind( p ) ), line: comingWords( shared, p.id ), page: null, lead: null, states: [], gauges: [], held: tokens( p.items, ( item ) => explainStored( item, 'pile', kg ) ) };

}

// A building under way by its progress, one that stores by the room taken in it.
function building( shared: UiShared, key: string, b: BuildingState ): CardContent {

	const stage = stageOf( b ), { gao } = shared.palette, name = shared.buildingName( b.kind );
	const base = { key, name, line: comingWords( shared, b.id ), page: null, lead: null, states: [], gauges: [], held: [] };
	if ( stage !== 'built' ) return {
		...base, line: base.line || t( `card.stage.${ stage }` ),
		gauges: [ { id: 'progress', icon: 'build', label: lookup( 'explain.progress.name', '' ), value: progressOf( b ), colour: gao, explain: () => explainProgress( b ) } ],
	};
	const store = storeOf( b );
	if ( store.capacity === 0 ) return base;
	return {
		...base,
		gauges: [ { id: 'room', icon: `b_${ b.kind }`, label: lookup( 'explain.room.name', '' ), value: Math.min( weightOf( store.items ) / store.capacity, 1 ), colour: gao, explain: () => explainRoom( store ) } ],
		held: tokens( b.items, ( item ) => explainStored( item, 'store' ) ),
	};

}
