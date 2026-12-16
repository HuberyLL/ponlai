import { weightOf } from '../../sim/items.ts';
import { attributeNow, PEAK, type Attribute } from '../../sim/attributes.ts';
import { needs as needDefs } from '../../sim/registry.ts';
import type { Villager } from '../../sim/types.ts';
import { lookup, t } from '../i18n/i18n.ts';
import { HOT_BODY, COLD_BODY, LOW_HEALTH, reading, troubles } from '../Body.ts';
import type { UiShared } from '../Shared.ts';
import { itemName } from './words.ts';

// What the interface explains of a reading: how it stands now and, when it is wrong, what puts it right.
//
// What the interface explains of a reading under the pointer (docs/design/ui.md, Explanations): a
// name with its exact value beside it, then one or two short sentences in everyday words: how it
// stands now (how long it will last, never a rate) and, only when something is wrong, what puts it
// right. The words are the catalogue's (i18n `explain`); a term written there as [words](key) has
// an explanation of its own (`explain.term`), which Explain.ts opens from it.

export interface Explanation { name: string; value?: string; lines: string[] }

const CRITICAL = 20;
const say = ( key: string, values?: Record<string, unknown> ) => lookup( `explain.${ key }`, '', values );
const lines = ( ...all: string[] ) => all.filter( Boolean );
const amount = ( key: 'amount' | 'about', item: string, count: number ) => say( key, { count, unit: lookup( `unit.${ item }`, '' ) } ).trim();

/** A length of time in words: about 5 hours, about 2 days. */
export function span( hours: number ): string {

	if ( hours < 1.5 ) return t( 'card.span.soon' );
	if ( hours < 20 ) return t( 'card.span.hours', { count: Math.round( hours ) } );
	if ( hours < 36 ) return t( 'card.span.day' );
	if ( hours > 24 * 30 ) return t( 'card.span.long' );
	return t( 'card.span.days', { count: Math.round( hours / 24 ) } );

}

export function explainNeed( v: Villager, need: string ): Explanation {

	const value = reading( v ).needs[ need ], perDay = needDefs().find( ( n ) => n.id === need )!.perDay;
	const state = value <= 0 ? 'out' : value <= CRITICAL ? 'low' : 'fine';
	const hours = ( state === 'fine' ? value - CRITICAL : value ) / perDay * 24;
	return {
		name: say( `need.${ need }.name` ), value: String( Math.round( value ) ),
		lines: lines( say( `need.${ need }.${ state }`, { time: span( hours ) } ), state === 'fine' ? '' : say( `need.${ need }.do` ) ),
	};

}

export function explainHealth( v: Villager ): Explanation {

	const r = reading( v ), weak = r.health < LOW_HEALTH, causes = troubles( r ).filter( ( x ) => x !== 'health' ).map( ( x ) => say( `cause.${ x }` ) );
	const now = ! weak ? say( r.health >= 99.5 ? 'health.fine' : 'health.mending' ) : causes.length > 0 ? say( 'health.harmed', { causes: causes.join( t( 'list.and' ) ) } ) : say( 'health.weak' );
	return { name: say( 'health.name' ), value: String( Math.round( r.health ) ), lines: lines( now, weak ? say( 'health.do' ) : '' ) };

}

/** Cold, hot or ill. */
export function explainState( v: Villager, state: string ): Explanation {

	return {
		name: say( `${ state }.name` ), value: state === 'sick' ? undefined : t( 'person.temperature', { value: reading( v ).temperature.toFixed( 1 ) } ),
		lines: lines( say( `${ state }.now` ), say( `${ state }.do` ) ),
	};

}

/** Any trouble of a body, by its id. */
export function explainTrouble( v: Villager, trouble: string ): Explanation {

	return trouble === 'health' ? explainHealth( v ) : needDefs().some( ( n ) => n.id === trouble ) ? explainNeed( v, trouble ) : explainState( v, trouble );

}

export function explainCarried( shared: UiShared, v: Villager, item: string, count: number ): Explanation {

	const share = weightOf( reading( v ).bag ) / Math.max( shared.game.sim.loadLimit( v ), 1 );
	return { name: itemName( item ), value: amount( 'amount', item, count ), lines: lines( say( `bag.${ share > 0.85 ? 'full' : share > 0.45 ? 'half' : 'light' }` ) ) };

}

export function explainAttribute( v: Villager, attribute: Attribute, tick: number, age: number ): Explanation {

	const now = attributeNow( v, attribute, tick );
	return {
		name: say( `attribute.${ attribute }.name` ), value: String( Math.round( now ) ),
		lines: lines( say( `attribute.${ attribute }.what` ), age < 20 ? say( 'attribute.growing' ) : age > 40 ? say( 'attribute.fading' ) : now > PEAK + 8 ? say( 'attribute.high' ) : now < PEAK - 8 ? say( 'attribute.low' ) : '' ),
	};

}

export function explainAge( age: number ): Explanation {

	return { name: say( 'age.name' ), lines: lines( say( 'age.what' ), age < 16 ? say( 'age.young' ) : age > 55 ? say( 'age.old' ) : '' ) };

}

export function explainTemperature( v: Villager ): Explanation {

	const { temperature } = reading( v );
	if ( temperature < COLD_BODY ) return explainState( v, 'cold' );
	if ( temperature > HOT_BODY ) return explainState( v, 'hot' );
	return { name: say( 'temperature.name' ), value: t( 'person.temperature', { value: temperature.toFixed( 1 ) } ), lines: lines( say( 'temperature.what' ) ) };

}

/** What the air means for people, in one sentence. */
export const airWords = ( air: number ): string => say( `air.${ air < 22 ? 'cool' : air > 28 ? 'warm' : 'mild' }` );

/** Items that lie in a thing, stand on it or come of it: `about` a count that is an estimate. */
export function explainItems( item: string, count: number, line: 'yield.what' | 'left.what' | 'pile.what' | 'chest.item', values: Record<string, unknown> = {}, about = false ): Explanation {

	return { name: itemName( item ), value: amount( about ? 'about' : 'amount', item, count ), lines: lines( say( line, values ) ) };

}

/** A thing's reading, by the catalogue's key and the sentences of it that hold now. */
export function explainThing( thing: string, keys: readonly string[], values: Record<string, unknown> = {} ): Explanation {

	return { name: say( `${ thing }.name` ), lines: lines( ...keys.map( ( k ) => say( `${ thing }.${ k }`, values ) ) ) };

}

export function explainTerm( term: string ): Explanation {

	return { name: say( `term.${ term }.name` ), lines: lines( say( `term.${ term }.text` ) ) };

}
