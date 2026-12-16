import { weightOf } from '../../sim/items.ts';
import { attributeNow, PEAK, type Attribute } from '../../sim/attributes.ts';
import { needs as needDefs } from '../../sim/registry.ts';
import type { Villager } from '../../sim/types.ts';
import { lookup, t } from '../i18n/i18n.ts';
import { HOT_BODY, COLD_BODY, LOW_HEALTH, reading, troubles } from '../Body.ts';
import type { UiShared } from '../Shared.ts';
import { itemName } from './words.ts';

// What the interface explains of a reading: what it is, how it stands now, what can be done.
//
// What the interface explains of a reading under the pointer (docs/design/ui.md, Explanations): a
// name and at most three sentences, in this order: what it is, how this one stands now (how long it
// will last, never a rate), what the player can do. The words are the catalogue's (i18n `explain`);
// a term written there as [words](key) has an explanation of its own (`explain.term`), which
// Explain.ts opens from it.

export interface Explanation { name: string; lines: string[] }

const CRITICAL = 20;
const say = ( key: string, values?: Record<string, unknown> ) => lookup( `explain.${ key }`, '', values );
const lines = ( ...all: string[] ) => all.filter( Boolean );

/** A length of time in words: about 5 hours, about 2 days. */
export function span( hours: number ): string {

	if ( hours < 1.5 ) return t( 'card.span.soon' );
	if ( hours < 20 ) return t( 'card.span.hours', { count: Math.round( hours ) } );
	if ( hours < 36 ) return t( 'card.span.day' );
	return t( 'card.span.days', { count: Math.round( hours / 24 ) } );

}

export function explainNeed( v: Villager, need: string ): Explanation {

	const value = reading( v ).needs[ need ], perDay = needDefs().find( ( n ) => n.id === need )!.perDay;
	const state = value <= 0 ? 'out' : value <= CRITICAL ? 'low' : 'fine';
	const hours = ( state === 'fine' ? value - CRITICAL : value ) / perDay * 24;
	return { name: say( `need.${ need }.name` ), lines: lines( say( `need.${ need }.what` ), say( `need.${ need }.${ state }`, { name: v.name, time: span( hours ) } ), say( `need.${ need }.do` ) ) };

}

export function explainHealth( v: Villager ): Explanation {

	const r = reading( v ), causes = troubles( r ).filter( ( x ) => x !== 'health' ).map( ( x ) => say( `cause.${ x }` ) );
	const now = causes.length > 0 && r.health < LOW_HEALTH ? say( 'health.harmed', { name: v.name, causes: causes.join( t( 'list.and' ) ) } ) : say( r.health >= 99.5 ? 'health.fine' : 'health.mending', { name: v.name } );
	return { name: say( 'health.name' ), lines: lines( say( 'health.what' ), now, r.health < 99.5 ? say( 'health.do' ) : '' ) };

}

/** Cold, hot or ill. */
export function explainState( v: Villager, state: string ): Explanation {

	const values = { name: v.name, temperature: reading( v ).temperature.toFixed( 1 ) };
	return { name: say( `${ state }.name` ), lines: lines( say( `${ state }.what`, values ), say( `${ state }.now`, values ), say( `${ state }.do` ) ) };

}

/** Any trouble of a body, by its id. */
export function explainTrouble( v: Villager, trouble: string ): Explanation {

	return trouble === 'health' ? explainHealth( v ) : needDefs().some( ( n ) => n.id === trouble ) ? explainNeed( v, trouble ) : explainState( v, trouble );

}

export function explainCarried( shared: UiShared, v: Villager, item: string, count: number ): Explanation {

	const share = weightOf( reading( v ).bag ) / Math.max( shared.game.sim.loadLimit( v ), 1 );
	return {
		name: say( 'bag.name', { item: itemName( item ) } ),
		lines: lines( say( 'bag.what', { name: v.name, count, unit: lookup( `unit.${ item }`, '' ) } ), say( `bag.load.${ share > 0.85 ? 'full' : share > 0.45 ? 'half' : 'light' }` ), say( 'bag.do' ) ),
	};

}

export function explainAttribute( v: Villager, attribute: Attribute, tick: number, age: number ): Explanation {

	const now = attributeNow( v, attribute, tick );
	return {
		name: say( `attribute.${ attribute }.name` ),
		lines: lines( say( `attribute.${ attribute }.what` ), say( `attribute.now.${ now > PEAK + 8 ? 'high' : now < PEAK - 8 ? 'low' : 'even' }`, { name: v.name } ), say( `attribute.age.${ age < 20 ? 'growing' : age <= 40 ? 'prime' : 'fading' }` ) ),
	};

}

export function explainAge( v: Villager, age: number ): Explanation {

	return { name: say( 'age.name' ), lines: lines( say( 'age.what' ), say( `age.${ age < 16 ? 'young' : age <= 55 ? 'grown' : 'old' }`, { name: v.name } ) ) };

}

export function explainTemperature( v: Villager ): Explanation {

	const { temperature } = reading( v ), state = temperature < COLD_BODY ? 'cold' : temperature > HOT_BODY ? 'hot' : null;
	return { name: say( 'temperature.name' ), lines: lines( say( 'temperature.what' ), say( 'temperature.now', { name: v.name, temperature: temperature.toFixed( 1 ) } ), state ? say( `${ state }.do` ) : '' ) };

}

export function explainAir( air: number ): Explanation {

	return { name: say( 'air.name' ), lines: lines( say( 'air.what', { air: Math.round( air ) } ), say( `air.${ air < 22 ? 'cool' : air > 28 ? 'warm' : 'mild' }` ), say( 'air.do' ) ) };

}

/** A thing's reading, by the catalogue's key and the values its sentences take: those of `keys`
 * that have words. */
export function explainThing( thing: string, keys: readonly string[], values: Record<string, unknown> ): Explanation {

	return { name: say( `${ thing }.name`, values ), lines: lines( ...keys.map( ( k ) => say( `${ thing }.${ k }`, values ) ) ) };

}

export function explainTerm( term: string ): Explanation {

	return { name: say( `term.${ term }.name` ), lines: lines( say( `term.${ term }.text` ) ) };

}
