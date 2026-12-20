import { pileKind } from '../../sim/piles.ts';
import { yieldOf } from '../../sim/registry.ts';
import type { Sim } from '../../sim/Sim.ts';
import type { Villager } from '../../sim/types.ts';
import { wordsIn } from '../i18n/catalogue.ts';
import { locale, lookup, t } from '../i18n/i18n.ts';
import type { UiShared } from '../Shared.ts';
import { activitySentence } from './activities.ts';

// What the interface says in words for the simulation's states, places, items and refusals.
//
// What the interface says in words for the simulation's states: what an islander is doing (the
// card's line), the names of places (an islander, as a place, by their name) and items, and the
// reasons a placement is refused. The simulation speaks English to the agent (its tools, reasons
// and ids); the player reads the catalogue's words for them (i18n/zh-CN.json `doing`, `place`,
// `item`, `build.refusal`), and anything without a row there shows as the simulation says it. What
// it can set out to do has a sentence too (`activityWords`: activities.ts), so whoever decides for
// the islanders reads the words the player does. A place is
// named by what it is: a building by its kind's name, an islander by their name, a resource of the
// land by its kind (`place_kind`), a pile by what lies there.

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

/** What a content of an islander's mind is (a note's, a pool row's: sim/mind.ts), by its key: the
 * player, an islander, a building or a resource as a place, an item on the ground, a kind of
 * place. */
export function contentName( sim: Sim, key: string, building: ( kind: string ) => string ): string {

	if ( key === 'player' ) return sim.state.systems.names.player;
	// (an item on the ground: `ground:log`, sim/content/actions.ts)
	const item = key.split( ':' )[ 1 ];
	if ( item !== undefined ) return t( 'place_kind.ground', { item: itemName( item ) } );
	return oneOf( sim, key, building );

}

/** An activity (sim/activities.ts) in a sentence, the same words wherever one is told: what an
 * islander is doing, what it can do (activities.ts `activitySentence`). */
export function activityWords( sim: Sim, { does, args }: { does: string; args: Readonly<Record<string, string>> }, building: ( kind: string ) => string ): string {

	return activitySentence( wordsIn( locale ), { does, args }, {
		resource: ( place ) => sim.resources.get( place )?.kind,
		marked: ( place, way ) => markedName( sim, sim.resources.get( place )!, way ),
		place: ( place ) => oneOf( sim, place, building ),
	} );

}

// what a mark on a resource covers, the patch it grows in or itself, numbered in the order marked
// where several of its kind are
function markedName( sim: Sim, r: { id: string; kind: string }, way: string | undefined ): string {

	const name = lookup( `${ sim.resources.patchOf( r.id ) ? 'patch' : 'place_kind' }.${ r.kind }`, r.kind );
	const same = sim.state.systems.marks.list.filter( ( m ) => m.action === way && sim.resources.get( m.place )?.kind === r.kind ), n = same.findIndex( ( m ) => m.place === r.id );
	return same.length > 1 && n >= 0 ? t( 'build.copy', { name, n: n + 1 } ) : name;

}

// a place's name, or a resource kind's, numbered where there are several buildings of its kind; a
// marked resource by its mark, numbered as marks are
function oneOf( sim: Sim, id: string | undefined, building: ( kind: string ) => string ): string {

	if ( id === undefined ) return '';
	const b = sim.state.buildings.find( ( x ) => x.id === id ), r = sim.resources.get( id ), mark = r && sim.state.systems.marks.list.find( ( m ) => m.place === id );
	if ( r && mark ) return markedName( sim, r, mark.action );
	if ( ! b ) return lookup( `place_kind.${ id }`, placeName( sim, id, building ) );
	const same = sim.state.buildings.filter( ( x ) => x.kind === b.kind );
	return same.length > 1 ? t( 'build.copy', { name: building( b.kind ), n: same.indexOf( b ) + 1 } ) : building( b.kind );

}

/** What an islander is doing, in a few words: what it set out to do, else the action under way,
 * walking, thinking or resting. */
export function doingWords( sim: Sim, v: Villager, building: ( kind: string ) => string ): string {

	if ( v.activity ) return activityWords( sim, v.activity, building );
	// an action from outside any activity (the debug panel's, the console's)
	const call = v.action?.call, args = ( call?.args ?? {} ) as Record<string, unknown>, place = placeName( sim, args.place, building );
	if ( call?.tool === 'go' ) return t( sim.nameOf( String( args.place ) ) !== undefined ? 'doing.goTo' : 'doing.go', { place } );
	if ( call?.tool === 'do' ) {

		// a way of taking at a resource names what it gives
		const r = typeof args.place === 'string' ? sim.resources.get( args.place ) : undefined, way = r && yieldOf( r.kind, args.action );
		return lookup( `doing.do.${ args.action }`, String( args.action ), { place, item: way ? itemName( way.item ) : typeof args.item === 'string' ? itemName( args.item ) : '' } );

	}
	if ( call?.tool === 'wait' ) return t( 'doing.wait' );
	if ( v.path ) return t( 'doing.walk' );
	if ( sim.thinking( v.id ) ) return t( 'doing.think' );
	return t( 'doing.idle' );

}

/** Who is building at a place, else who puts something into it (an action about it and an item),
 * else who is on their way to it, in a few words; empty when nobody is. */
export function comingWords( shared: UiShared, place: string ): string {

	const building: string[] = [], bringing: string[] = [], coming: string[] = [];
	for ( const v of shared.game.sim.state.villagers ) {

		const call = v.action?.call, args = call?.args as { place?: unknown; action?: unknown } | undefined;
		if ( args?.place !== place && v.activity?.args.place !== place ) continue;
		if ( call?.tool === 'do' && args!.action === 'build' ) building.push( v.name );
		else if ( v.activity?.args.place === place && v.activity.args.item !== undefined ) bringing.push( v.name );
		else if ( call?.tool === 'go' && args!.place === place ) coming.push( v.name );

	}
	const names = ( list: string[] ) => list.join( t( 'list.and' ) );
	return building.length > 0 ? t( 'card.building', { name: names( building ) } ) : bringing.length > 0 ? t( 'card.bringing', { name: names( bringing ) } ) : coming.length > 0 ? t( 'card.coming', { name: names( coming ) } ) : '';

}
