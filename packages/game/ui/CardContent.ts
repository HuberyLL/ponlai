import { partsOf, siteNeeds, stageOf, storeOf } from '../sim/buildings.ts';
import { weightOf } from '../sim/items.ts';
import { isMarked, markOver, markRefusal } from '../sim/marks.ts';
import { pileKind } from '../sim/piles.ts';
import { buildingKind, needs as needDefs, optionsAt, yieldsOf } from '../sim/registry.ts';
import { eachOf, reachable } from '../sim/resources.ts';
import { shortfall } from '../sim/stock.ts';
import { isRunning, storedOf, suppliesKnown } from '../sim/supply.ts';
import { onPlaces } from '../sim/work.ts';
import { HEALTH_MAX } from '../sim/health.ts';
import { NEED_MAX } from '../sim/needs.ts';
import type { BuildingState, Items, PileState, Villager } from '../sim/types.ts';
import { healthColour, isIll, lean, needColour, temperatureScale } from './Body.ts';
import { explainCarried, explainGives, explainItem, explainSupplier, explainHealth, explainIll, explainNeed, explainNeeds, explainWork, explainRoom, explainStored, explainSupply, explainTemperature, explainThing, type Explanation } from './data/explain.ts';
import { needLook, needName } from './data/needs.ts';
import { landReading } from './data/resources.ts';
import { supplyLook, supplyWords } from './data/supplies.ts';
import { wayIcon, wayWords } from './data/ways.ts';
import { comingWords, doingWords, itemName } from './data/words.ts';
import type { Subject } from './Focus.ts';
import { lookup, t } from './i18n/i18n.ts';
import type { UiShared } from './Shared.ts';

// What the information card says of what is selected: one shape for a person and for a thing.
//
// What the information card says of what is selected (docs/design/ui.md, The information card): a
// name with what is wrong now and has no bar beside it, a line, a person's plan (what their mind
// last wrote it means to do: sim/mind.ts, whole; empty until it first writes one), gauges (an icon and a bar each; the
// body's temperature, a mark on a scale from cold to hot), what it holds (items, each with its count:
// the card draws an item as its picture; a count short of what is needed, 朱), and
// what the player can do with it: its actions, or the reason there is none. A person and a thing
// take the same shape, so Card.ts draws one card. Bars carry
// no numbers and icons no words: each has its explanation instead (data/explain.ts), which gives a
// bar's exact value.
//
// Everything is the simulation's, read each frame: a thing the rules do not do yet is not said.
//
// A resource of the land shows what each of its ways of taking gives now (sim/registry.ts YieldDef:
// the item and its count) and, per way, one action: marking it to be taken (the way's name), or,
// once marked, clearing the mark (取消); where the rules refuse a mark (sim/marks.ts markRefusal), no
// action shows, and the reason does where it is one the player can read in a few words: nothing
// left to take, no way there. What grows in a patch (sim/resources.ts `patchOf`: a bamboo grove) is
// one thing to the player, pointed at and selected whole (Focus.ts): its card has the patch's name,
// what all its clumps give and hold together, and whoever works at any of them. The ways come from
// the rules and their words and icons from data/ways.ts, so a way the rules add (felling a tree)
// shows with no change here. A site waiting for its materials shows what it still needs, each kind
// with its count (needed less brought); once it needs nothing, how far its work has come, a bar for
// the heavy and one for the fine (sim/buildings.ts `partsOf`). A tree growing back after it was felled (sim/resources.ts
// ResourceAmount `size`) says so in place of a reason, and its size bar reads the size it has now,
// not its grown one. A built place one sleeps in (a bed) says who is asleep in it, else what it is
// for. A built building that runs on a supply (sim/supply.ts; a campfire on fuel) is drawn by the
// supply (data/supplies.ts: its icons and words): what it holds of it on a bar, whether it runs
// (while out, the supply's out icon beside the name), the items that give it with what the island
// has of each, and one action: marking it to be fed (the option `feed`, sim/content/feed.ts; 添加燃料 for
// fuel), or, once marked, clearing the mark; the mark ends by itself once it holds all it takes. An
// item's explanation is what its place says of it, then its own lines (data/explain.ts explainItem:
// what it is good for, its weight).

/** A bar: `value` fills it with its colour (0..1) or, where it has a `scale` of colours, marks a place
 * on it, from its middle toward one end or the other (-1..1). */
export interface Gauge { id: string; icon: string | null; label: string; value: number; colour: string; scale?: readonly string[]; thick?: boolean; explain(): Explanation }
export interface Token { id: string; icon: string | null; label: string; count: string; explain(): Explanation; aside?: string;
	/** an item's kind: drawn as its picture in a cell (ItemThumbs.ts), not as a line icon */
	item?: string;
	/** short of it: the count in 朱 */
	short?: boolean;
	/** someone in danger by it: in danger's 朱 (a state beside the name) */
	danger?: boolean }
/** Something the player can do with what the card speaks of: a button with an icon and a word. */
export interface CardAction { id: string; icon: string | null; label: string; aria: string; run(): void }
export interface CardContent {
	key: string;
	name: string;
	line: string;
	/** a person's plan, whole (empty: none, or a thing) */
	plan: string;
	/** what is wrong now that no gauge shows */
	states: Token[];
	gauges: Gauge[];
	held: Token[];
	/** the icon that leads what it holds: a person's load */
	lead: string | null;
	/** the islander whose page in the record its name opens */
	page: string | null;
	/** what the player can do with it, and why not where the rules refuse (empty: nothing to say) */
	actions: CardAction[];
	note: string;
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
		key: `person:${ v.id }`, name: v.name, line: doingWords( sim, v, shared.buildingName ), plan: v.mind.plan.trim(), page: v.id, lead: 'bag', actions: [], note: '',
		states: isIll( v ) ? [ { id: 'ill', icon: 'ill', label: lookup( 'explain.ill.name', '' ), count: '', explain: explainIll, danger: true } ] : [],
		gauges: [
			{ id: 'health', icon: 'health', label: t( 'person.health' ), value: v.health / HEALTH_MAX, colour: healthColour( palette, v.health ), thick: true, explain: () => explainHealth( v ) },
			...needDefs().map( ( { id } ) => ( { id, icon: needLook( id ).icon, label: needName( id ), value: v.needs[ id ] / NEED_MAX, colour: needColour( palette, id, v.needs[ id ] ), explain: () => explainNeed( shared, v, id ) } ) ),
			{ id: 'temperature', icon: 'temperature', label: lookup( 'explain.temperature.name', '' ), value: lean( v.temperature ), colour: palette.gao, scale: temperatureScale( palette ), explain: () => explainTemperature( v ) },
		],
		held: tokens( shared, v.bag, ( item ) => explainCarried( shared, v, item ) ),
	};

}

// (an item's explanation: what its place says of it, then its own lines)
const tokens = ( shared: UiShared, items: Items, explain: ( item: string ) => Explanation ): Token[] => Object.keys( items ).sort().map( ( item ) => ( { id: item, icon: item, item, label: itemName( item ), count: String( items[ item ] ), explain: () => explainItem( shared, item, items[ item ], explain( item ) ) } ) );

// A resource: what its ways give and the actions on them (the header), and a reading of its kind.
function resource( shared: UiShared, s: Subject ): CardContent | null {

	const r = s.resource, whole = s.whole, game = shared.game, { sim } = game, { resources } = sim;
	if ( ! r || ! whole ) return null;
	const { zhuqing } = shared.palette, reading = landReading( r.kind ), places = onPlaces( sim ), on = [ ...new Set( whole.flatMap( ( one ) => places.get( one.id ) ?? [] ) ) ];
	const held: Token[] = [], actions: CardAction[] = [], gauges: Gauge[] = [];
	let note = '', line = '';
	for ( const y of yieldsOf( r.kind ) ) {

		const units = whole.reduce( ( sum, one ) => sum + resources.available( one, y ), 0 );
		const n = whole.reduce( ( sum, one ) => sum + resources.available( one, y ) * eachOf( y, one ), 0 );
		if ( n > 0 ) held.push( { id: y.id, icon: y.item, item: y.item, label: itemName( y.item ), count: String( n ), explain: () => explainItem( shared, y.item, n, explainGives( y.item, y.id ) ) } );
		const name = wayWords( y.id, 'name' );
		if ( markOver( sim, r.id, y.id ) ) {

			actions.push( { id: y.id, icon: 'close', label: t( 'card.cancel' ), aria: t( 'card.unmark', { way: name } ), run: () => game.unmark( r.id, y.id ) } );
			// who is at it or on the way, else that it waits
			const at = on.filter( ( id ) => sim.villager( id )?.action?.call.tool === 'do' );
			line ||= at.length > 0 ? wayWords( y.id, 'by', { name: names( shared, at ) } ) : on.length > 0 ? t( 'card.coming', { name: names( shared, on ) } ) : wayWords( y.id, 'marked' );

		} else if ( markRefusal( sim, r.id, y.id ) === null ) {

			// (what grows in a patch is marked whole: the button says so)
			const label = resources.patchOf( r.id ) ? t( 'card.whole', { way: name } ) : name;
			actions.push( { id: y.id, icon: wayIcon( y.id ), label, aria: label, run: () => game.mark( r.id, y.id ) } );

		} else note ||= units === 0 ? wayWords( y.id, 'spent' ) : ! whole.some( ( one ) => reachable( sim, one ) ) ? t( 'card.unreachable' ) : '';

	}
	// (taking unmarked: an islander at it for their own reasons)
	if ( ! line ) {

		const at = on.filter( ( id ) => sim.villager( id )?.action?.call.tool === 'do' ), way = at.length > 0 ? String( ( sim.villager( at[ 0 ] )!.action!.call.args as { action?: unknown } ).action ) : '';
		if ( way ) line = wayWords( way, 'by', { name: names( shared, at ) } );

	}
	if ( reading === 'culms' ) held.unshift( { id: 'culms', icon: 'bamboo', label: lookup( 'explain.culms.name', '' ), count: String( whole.reduce( ( sum, one ) => sum + resources.left( one.id ), 0 ) ), explain: () => explainThing( 'culms' ) } );
	// (a share of grown while it grows back)
	const growing = resources.amounts[ r.id ]?.size;
	if ( reading === 'size' ) gauges.push( { id: 'size', icon: 'sprout', label: lookup( 'explain.size.name', '' ), value: r.size * ( growing ?? 1 ) / shared.largest( r.kind ), colour: zhuqing, explain: () => explainThing( 'size' ) } );
	if ( growing !== undefined ) note = t( 'card.growing' );
	return { key: s.key, plan: '', name: lookup( `${ whole.length > 1 ? 'patch_kind' : 'resource_kind' }.${ r.kind }`, r.kind ), line, page: null, lead: null, states: [], gauges, held, actions, note: actions.length > 0 ? '' : note };

}

// names joined as a list: 小禾、阿岩
const names = ( shared: UiShared, ids: readonly string[] ) => ids.map( shared.personName ).join( t( 'list.and' ) );

function pile( shared: UiShared, key: string, p: PileState ): CardContent {

	return { key, plan: '', name: itemName( pileKind( p ) ), line: comingWords( shared, p.id ), page: null, lead: null, states: [], gauges: [], held: tokens( shared, p.items, ( item ) => explainStored( item, 'pile' ) ), actions: [], note: '' };

}

// A site by what it still needs brought (the header), then by how far its heavy and
// its fine work have come; one that stores by the
// room taken in it.
function building( shared: UiShared, key: string, b: BuildingState ): CardContent {

	const stage = stageOf( b ), { gao } = shared.palette, name = shared.buildingName( b.kind ), sim = shared.game.sim;
	const base = { key, plan: '', name, line: comingWords( shared, b.id ), page: null, lead: null, states: [], gauges: [], held: [], actions: [], note: '' };
	if ( stage !== 'built' ) {

		const needs = siteNeeds( b );
		if ( Object.keys( needs ).length > 0 ) {

			// (against what lies on the island: sim/stock.ts shortfall)
			const lacks = shortfall( needs, shared.game.stock() );
			return {
				...base, line: base.line || t( 'card.stage.supplies' ),
				held: Object.keys( needs ).map( ( item ) => ( { id: item, icon: item, item, label: itemName( item ), count: String( needs[ item ] ), short: Object.hasOwn( lacks, item ), explain: () => explainItem( shared, item, needs[ item ], explainNeeds( item, Object.hasOwn( lacks, item ) ) ) } ) ),
			};

		}
		return {
			...base, line: base.line || t( `card.stage.${ stage }` ),
			gauges: partsOf( b ).map( ( { of, done } ) => ( { id: of, icon: of === 'heavy' ? 'build' : 'fine', label: lookup( `explain.progress.${ of }`, '' ), value: done, colour: gao, explain: () => explainWork( b, of ) } ) ),
		};

	}
	const runs = buildingKind( b.kind )?.runs;
	if ( runs ) return supplied( shared, base, b, runs.supply, runs.most );
	const store = storeOf( b );
	if ( Object.hasOwn( optionsAt( b.kind, b ), 'sleep' ) ) {

		const sleeper = sim.state.villagers.find( ( v ) => v.action?.call.tool === 'do' && ( v.action.call.args as { action?: unknown; place?: unknown } ).place === b.id && ( v.action.call.args as { action?: unknown } ).action === 'sleep' );
		return { ...base, line: sleeper ? t( 'card.asleep', { name: shared.personName( sleeper.id ) } ) : base.line || shared.buildingUse( b.kind ) };

	}
	if ( store.capacity === 0 ) return base;
	return {
		...base,
		gauges: [ { id: 'room', icon: `b_${ b.kind }`, label: lookup( 'explain.room.name', '' ), value: Math.min( weightOf( store.items ) / store.capacity, 1 ), colour: gao, explain: () => explainRoom( store ) } ],
		held: tokens( shared, b.items, ( item ) => explainStored( item, 'store' ) ),
	};

}

// A built building that runs on a supply (the header).
function supplied( shared: UiShared, base: CardContent, b: BuildingState, supply: string, most: number ): CardContent {

	const game = shared.game, { sim } = game, on = onPlaces( sim ).get( b.id ) ?? [], actions: CardAction[] = [], look = supplyLook( supply );
	const words = ( part: string, values?: Record<string, unknown> ) => supplyWords( supply, part, values );
	let line = '';
	if ( isMarked( sim, b.id, 'feed' ) ) {

		actions.push( { id: 'feed', icon: 'close', label: t( 'card.cancel' ), aria: t( 'card.unmark', { way: words( 'feed' ) } ), run: () => game.unmark( b.id, 'feed' ) } );
		const at = on.filter( ( id ) => sim.villager( id )?.action?.call.tool === 'do' );
		line = at.length > 0 ? words( 'by', { name: names( shared, at ) } ) : on.length > 0 ? t( 'card.coming', { name: names( shared, on ) } ) : words( 'marked' );

	} else if ( markRefusal( sim, b.id, 'feed' ) === null ) actions.push( { id: 'feed', icon: look.feed, label: words( 'feed' ), aria: words( 'feed' ), run: () => game.mark( b.id, 'feed' ) } );
	// what gives the supply, each kind with what the island has of it for anyone to fetch
	const stock = game.stock();
	const held = Object.keys( suppliesKnown()[ supply ] ?? {} ).map( ( item ): Token => ( { id: item, icon: item, item, label: itemName( item ), count: String( stock[ item ] ?? 0 ), explain: () => explainItem( shared, item, 1, explainSupplier( item, supply ) ) } ) );
	return {
		...base, line: line || words( isRunning( b ) ? 'running' : 'out' ), actions, held,
		states: isRunning( b ) ? [] : [ { id: 'out', icon: look.out, label: words( 'out' ), count: '', explain: () => explainSupply( b ) } ],
		gauges: [ { id: 'supply', icon: look.icon, label: words( 'name' ), value: Math.min( storedOf( b ) / most, 1 ), colour: shared.palette[ look.colour ], explain: () => explainSupply( b ) } ],
	};

}
