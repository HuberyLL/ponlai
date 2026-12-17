import { siteNeeds } from '../../sim/buildings.ts';
import { count } from '../../sim/items.ts';
import { pileKind } from '../../sim/piles.ts';
import { yieldOf } from '../../sim/registry.ts';
import type { Sim } from '../../sim/Sim.ts';
import type { Villager } from '../../sim/types.ts';
import { isHeavy } from '../../sim/work.ts';
import { lookup, t } from '../i18n/i18n.ts';
import type { UiShared } from '../Shared.ts';

// What the interface says in words for the simulation's states, places, items and refusals.
//
// What the interface says in words for the simulation's states: what an islander is doing (the
// card's line), the names of places (an islander, as a place, by their name) and items, and
// the reasons a placement is refused. The simulation speaks English to the agent (its tools,
// reasons and ids); the player reads the catalogue's words for them (i18n/zh-CN.json `doing`,
// `place`, `item`, `build.refusal`), and anything without a row there shows as the simulation
// says it. A place is named by what it is: a building by its kind's name, an islander by their name,
// a resource of the land by its kind (`place_kind`), a pile by what lies there.

/** the simulation's refusals of a placement (sim/buildings.ts blueprintRefusal), by the catalogue's key */
const REFUSALS: Readonly<Record<string, string>> = { 'Not enough open ground there': 'noGround', 'Someone stands there': 'occupied' };

/** An item's name; with a count, the form for that many (en: `item.log_one`). */
export const itemName = ( kind: string, count?: number ) => lookup( `item.${ kind }`, kind, count === undefined ? undefined : { count } );
export const refusalWords = ( reason: string ) => REFUSALS[ reason ] ? lookup( `build.refusal.${ REFUSALS[ reason ] }`, reason ) : reason;

/** The name of a place by its id: a building by its kind's name (`building`), an islander by
 * their name, a resource of the land by its kind, a pile by what lies there, else the place's own. */
export function placeName( sim: Sim, id: unknown, building: ( kind: string ) => string ): string {

	if ( typeof id !== 'string' ) return '';
	const b = sim.state.buildings.find( ( x ) => x.id === id );
	if ( b ) return building( b.kind );
	const name = sim.nameOf( id );
	if ( name !== undefined ) return name;
	const r = sim.resources.get( id );
	if ( r ) return lookup( `place_kind.${ r.kind }`, r.kind );
	const pile = sim.state.piles.find( ( p ) => p.id === id );
	if ( pile ) return t( 'place_kind.pile', { item: itemName( pileKind( pile ) ) } );
	return id;

}

// an unbuilt site with an id, and what it still needs
const siteOf = ( sim: Sim, id: unknown ) => {

	const b = sim.state.buildings.find( ( x ) => x.id === id );
	const needs = b ? siteNeeds( b ) : {};
	return b && Object.keys( needs ).length > 0 ? needs : null;

};

/** What an islander is doing, in a few words: the action under way, walking, thinking or resting. */
export function doingWords( sim: Sim, v: Villager, building: ( kind: string ) => string ): string {

	const call = v.action?.call;
	const args = ( typeof call?.args === 'object' && call.args !== null ? call.args : {} ) as Record<string, unknown>;
	const place = () => placeName( sim, args.place, building );
	if ( call?.tool === 'go' ) {

		// carrying what a site needs to it: bringing it
		const needs = siteOf( sim, args.place ), brought = needs && Object.keys( needs ).find( ( k ) => count( v.bag, k ) > 0 );
		if ( brought ) return t( 'doing.bring', { item: itemName( brought ), place: place() } );
		// carrying something heavy (sim/work.ts isHeavy: a log, a culm) in the arms, to a store or anywhere
		const heavy = Object.keys( v.bag ).find( ( k ) => count( v.bag, k ) > 0 && isHeavy( k ) );
		if ( heavy ) {

			const into = sim.state.buildings.some( ( b ) => b.id === args.place );
			return t( into ? 'doing.carryTo' : 'doing.carry', { item: itemName( heavy ), place: place() } );

		}
		// to a person: 前往小禾处
		return t( sim.nameOf( String( args.place ) ) !== undefined ? 'doing.goTo' : 'doing.go', { place: place() } );

	}
	if ( call?.tool === 'do' ) {

		const action = String( args.action ), item = typeof args.item === 'string' ? itemName( args.item ) : '';
		// what is brought to a site, put down on the ground, picked up from a pile
		if ( action === 'put' && siteOf( sim, args.place ) && item ) return t( 'doing.bring', { item, place: place() } );
		if ( action === 'put' && args.place === 'ground' && item ) return t( 'doing.drop', { item } );
		if ( action === 'take' && sim.state.piles.some( ( p ) => p.id === args.place ) && item ) return t( 'doing.pickUp', { item } );
		// asleep in a bed rather than on the ground
		if ( action === 'sleep' && sim.state.buildings.some( ( b ) => b.id === args.place ) ) return t( 'doing.do.sleepIn', { place: place() } );
		// a way of taking at a resource names what it gives
		const r = typeof args.place === 'string' ? sim.resources.get( args.place ) : undefined, way = r && yieldOf( r.kind, action );
		// the place a `do` runs at is in its call (sim/actions.ts): for `follow`, the one followed
		return lookup( `doing.do.${ action }`, action, { place: place(), item: way ? itemName( way.item ) : item } );

	}
	if ( call?.tool === 'wait' ) return t( 'doing.wait' );
	if ( v.path ) return t( 'doing.walk' );
	if ( sim.thinking( v.id ) ) return t( 'doing.think' );
	return t( 'doing.idle' );

}

/** Who is building at a place, else who brings what a site needs, else who is on their way to it,
 * in a few words; empty when nobody is. */
export function comingWords( shared: UiShared, place: string ): string {

	const sim = shared.game.sim, needs = siteOf( sim, place ), building: string[] = [], bringing: string[] = [], coming: string[] = [];
	for ( const v of sim.state.villagers ) {

		const call = v.action?.call, args = call?.args as { place?: unknown; action?: unknown } | undefined;
		if ( args?.place !== place ) continue;
		if ( call!.tool === 'do' && args.action === 'build' ) building.push( v.name );
		else if ( needs && ( ( call!.tool === 'do' && args.action === 'put' ) || Object.keys( needs ).some( ( k ) => count( v.bag, k ) > 0 ) ) ) bringing.push( v.name );
		else if ( call!.tool === 'go' ) coming.push( v.name );

	}
	const names = ( list: string[] ) => list.join( t( 'list.and' ) );
	return building.length > 0 ? t( 'card.building', { name: names( building ) } ) : bringing.length > 0 ? t( 'card.bringing', { name: names( bringing ) } ) : coming.length > 0 ? t( 'card.coming', { name: names( coming ) } ) : '';

}
