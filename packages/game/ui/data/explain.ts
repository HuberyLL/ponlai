import { partsOf, workLeft } from '../../sim/buildings.ts';
import { attributeNow, PEAK, type Attribute } from '../../sim/attributes.ts';
import { CHILLED_BELOW, COLD_BELOW, FREEZING_BELOW, HEATED_ABOVE, HEATSTROKE_ABOVE, HOT_ABOVE, ILL_BELOW } from '../../sim/content/condition.ts';
import { HEALTH_MAX } from '../../sim/health.ts';
import { weightOf, weightOfKind, type Holder } from '../../sim/items.ts';
import { CRITICAL_NEED } from '../../sim/needs.ts';
import { buildingKind, buildingKinds, itemKind, needs as needDefs, restoredBy } from '../../sim/registry.ts';
import { storedOf } from '../../sim/supply.ts';
import { statesOf } from '../../sim/states.ts';
import type { BuildingState, Villager, Workload } from '../../sim/types.ts';
import { costFactor } from '../../sim/warmth.ts';
import { lookup, t } from '../i18n/i18n.ts';
import type { UiShared } from '../Shared.ts';
import { supplyWords } from './supplies.ts';
import { itemName } from './words.ts';

// What the interface explains of a reading: what the card does not show of it.
//
// What the interface explains of a reading under the pointer (docs/design/ui.md, Explanations): a
// name, then only what the player cannot see on the card or take for granted: how long it will last
// (never a rate), what it does to an islander, a number the card does not show; where there is
// nothing of the kind to say, the name alone. A bar's explanation has its exact value beside the
// name; what shows its number already does not repeat it. The words are the catalogue's
// (i18n `explain`); a term written there as [words](key) has an explanation of its own
// (`explain.term`), which Explain.ts opens from it.
//
// Rules: what it says is the rules' own, read from them (the lines from their constants, what harms
// from the states that do), and it says nothing of what the rules do not do yet.

export interface Explanation { name: string; value?: string; lines: string[] }

const say = ( key: string, values?: globalThis.Record<string, unknown> ) => lookup( `explain.${ key }`, '', values );
const lines = ( ...all: string[] ) => all.filter( Boolean );

/** A length of time in words: under 10 minutes, about 40 minutes, about 5 hours, about 2 days. */
export function span( hours: number ): string {

	if ( hours < 1 / 6 ) return t( 'card.span.moments' );
	if ( hours < 0.75 ) return t( 'card.span.minutes', { count: Math.round( hours * 6 ) * 10 } );
	if ( hours < 1.5 ) return t( 'card.span.hour' );
	if ( hours < 20 ) return t( 'card.span.hours', { count: Math.round( hours ) } );
	if ( hours < 36 ) return t( 'card.span.day' );
	return t( 'card.span.days', { count: Math.round( hours / 24 ) } );

}

/** A need: how long until it is felt, or until it harms, at the rate the air costs now; that it is
 * coming back, while what the islander does restores it; and no time where it does not fall (a world
 * where nothing answers it: sim/needs.ts `answeredNeeds`). */
export function explainNeed( shared: UiShared, v: Villager, need: string ): Explanation {

	const value = v.needs[ need ], def = needDefs().find( ( n ) => n.id === need )!, perHour = def.perDay * costFactor( shared.game.air(), def ) / 24;
	const call = v.action?.call, mending = call?.tool === 'do' && restoredBy( ( call.args as { action?: unknown } ).action ) === need, falls = shared.game.sim.falling.has( need );
	const told = { name: lookup( `need.${ need }`, need ), value: String( Math.round( value ) ) };
	if ( value <= 0 ) return { ...told, lines: lines( say( `need.${ need }.out` ) ) };
	const low = value <= CRITICAL_NEED, time = span( ( low ? value : value - CRITICAL_NEED ) / perHour );
	return { ...told, lines: lines( low ? say( `need.${ need }.low` ) : '', mending ? say( 'mending' ) : ! falls ? '' : low ? say( 'harms', { time } ) : say( `need.${ need }.fine`, { time } ) ) };

}

/** Health: what harms it now, or that it recovers. */
export function explainHealth( v: Villager ): Explanation {

	const harms = statesOf( v ).filter( ( s ) => s.harm?.while( v ) ).map( ( s ) => say( `cause.${ s.harm!.cause }` ) );
	const now = harms.length > 0 ? say( 'health.harmed', { causes: harms.join( t( 'list.and' ) ) } ) : v.health < HEALTH_MAX ? say( 'mending' ) : '';
	return { name: say( 'health.name' ), value: String( Math.round( v.health ) ), lines: lines( now ) };

}

export function explainIll(): Explanation {

	return { name: say( 'ill.name' ), lines: lines( say( 'ill.now' ), say( 'ill.do', { health: ILL_BELOW } ) ) };

}

export function explainTemperature( v: Villager ): Explanation {

	const { temperature: at } = v, value = t( 'person.temperature', { value: at.toFixed( 1 ) } );
	const side = at < COLD_BELOW ? 'cold' : at > HOT_ABOVE ? 'hot' : null;
	if ( side ) return { name: say( `${ side }.name` ), value, lines: lines( say( `${ side }.${ at < FREEZING_BELOW || at > HEATSTROKE_ABOVE ? 'harm' : 'now' }` ) ) };
	return { name: say( 'temperature.name' ), value, lines: lines( at < CHILLED_BELOW ? say( 'temperature.cool' ) : at > HEATED_ABOVE ? say( 'temperature.warm' ) : '' ) };

}

/** What the load an islander carries does to them: nothing while it is light. */
export function loadLines( shared: UiShared, v: Villager ): string[] {

	const share = weightOf( v.bag ) / Math.max( shared.game.sim.loadLimit( v ), 1 );
	return lines( share > 0.85 ? say( 'bag.full' ) : share > 0.45 ? say( 'bag.half' ) : '' );

}

export function explainAttribute( v: Villager, attribute: Attribute, tick: number, age: number ): Explanation {

	const now = attributeNow( v, attribute, tick ), aged = now < v.attributes[ attribute ];
	return {
		name: say( `attribute.${ attribute }.name` ),
		lines: lines( say( `attribute.${ attribute }.what` ), aged ? say( age < 30 ? 'attribute.growing' : 'attribute.fading' ) : now > PEAK + 8 ? say( 'attribute.high' ) : now < PEAK - 8 ? say( 'attribute.low' ) : '' ),
	};

}

export function explainAge(): Explanation {

	return { name: say( 'age.name' ), lines: lines( say( 'age.what' ) ) };

}

/** A store's room left. */
export function explainRoom( store: Holder ): Explanation {

	const left = Math.max( Math.floor( store.capacity - weightOf( store.items ) ), 0 );
	return { name: say( 'room.name' ), lines: lines( say( 'room.left', { weight: left } ) ) };

}

/** What a building holds of the supply it runs on: how long it lasts (the words by
 * supply: i18n `supply.<id>`). */
export function explainSupply( b: BuildingState ): Explanation {

	const runs = buildingKind( b.kind )?.runs, stored = storedOf( b );
	if ( ! runs ) return { name: '', lines: [] };
	const words = ( part: string, values?: globalThis.Record<string, unknown> ) => supplyWords( runs.supply, part, values );
	return { name: words( 'name' ), value: String( Math.floor( stored * 10 ) / 10 ), lines: lines( stored > 0 ? words( 'left', { most: runs.most, time: span( stored / runs.perHour ) } ) : '' ) };

}

/** One kind of the work on a building under way: how far it has come and how much of it is left. */
export function explainWork( b: BuildingState, of: keyof Workload ): Explanation {

	const left = workLeft( b )[ of ], done = partsOf( b ).find( ( part ) => part.of === of )?.done ?? 1;
	return { name: say( `progress.${ of }` ), value: `${ Math.floor( done * 100 ) }%`, lines: lines( left > 0 ? say( 'progress.left', { time: span( left / 3600 ) } ) : '' ) };

}

export function explainTerm( term: string ): Explanation {

	return { name: say( `term.${ term }.name` ), lines: lines( say( `term.${ term }.text`, { freezing: FREEZING_BELOW, heatstroke: HEATSTROKE_ABOVE } ) ) };

}

/** An item, after what holds it says of it (`about`: docs/design/ui.md, Items): what it is good
 * for (the needs eating it answers; how long a piece keeps a building that runs on what it gives
 * going) and what it weighs, `n` of them. The count shows on its cell, so it is not said again. */
export function explainItem( shared: UiShared, item: string, n: number, about: readonly string[] = [] ): Explanation {

	const def = itemKind( item ), uses: string[] = [];
	const answers = Object.keys( def?.answers ?? {} ).filter( ( need ) => ( def!.answers![ need ] ?? 0 ) > 0 );
	if ( answers.length > 0 ) uses.push( say( 'item.answers', { needs: answers.map( ( need ) => say( `item.need.${ need }` ) || need ).join( t( 'list.and' ) ) } ) );
	for ( const supply in def?.supplies ?? {} ) {

		// (the first kind of building that runs on it: how long a piece lasts there)
		const runs = buildingKinds().find( ( b ) => b.runs?.supply === supply ), each = def!.supplies![ supply ];
		if ( runs?.runs && each > 0 ) uses.push( supplyWords( supply, 'lasts', { building: shared.buildingName( runs.id ), time: span( each / runs.runs.perHour ) } ) );

	}
	const each = def ? weightOfKind( item ) : 0, kg = ( w: number ) => String( Math.round( w * 10 ) / 10 );
	const weight = ! def ? '' : n > 1 ? say( 'item.weights', { each: kg( each ), all: kg( each * n ) } ) : say( 'item.weight', { each: kg( each ) } );
	return { name: itemName( item ), lines: lines( ...about, ...uses, weight ) };

}
