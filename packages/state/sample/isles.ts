// The other sample world, which has nothing of the village's rules or words: isles where people wrestle for what the other carries.
//
// It goes by days and not by hours. Who comes from elsewhere gets a strength of this world's making, and what they bring is a strange
// thing here, whatever it was at home.
import { type Edit, fact, id, type Id, lot, number, text, vocabulary, type World, WORLD } from '../index.ts';
import { ITEM, PERSON } from './shared.ts';

export const ISLES = vocabulary( 'isles', {
	day: fact( number, 0 ),
	isle: fact( id, '' ),
	strength: fact( number, 0 ),
	won: fact( number, 0 ),
	/** of a thing from elsewhere */
	strange: fact( text, '' ),
} );
const F = ISLES.facts, { memory, name } = PERSON.facts;

/** Lets days go by: on each, those on an isle wrestle two by two. */
export function wrestle( world: World, days: number ): void {

	for ( let n = 0; n < days; n ++ ) world.change( 'a day of wrestling', '', ( edit ) => {

		const day = world.get( WORLD, F.day ) + 1, isles = new Map<Id, Id[]>();
		for ( const who of world.having( F.isle ) ) isles.set( world.get( who, F.isle ), [ ...isles.get( world.get( who, F.isle ) ) ?? [], who ] );
		edit.set( WORLD, F.day, day );
		for ( const those of isles.values() ) for ( let i = 0; i + 1 < those.length; i += 2 ) {

			const [ a, b ] = [ those[ i ], those[ i + 1 ] ], chance = world.get( a, F.strength ) / ( world.get( a, F.strength ) + world.get( b, F.strength ) );
			const [ wins, loses ] = lot( day, a, b ) < chance ? [ a, b ] : [ b, a ], prize = world.holds( loses )[ 0 ];
			edit.set( wins, F.won, world.get( wins, F.won ) + 1 );
			edit.set( loses, memory, [ ...world.get( loses, memory ), `${ world.get( wins, name ) } threw me on day ${ day }` ].slice( - 8 ) );
			if ( prize ) edit.move( prize, wins );

		}

	} );

}

/** Lets somebody live on the isles. `worth` is what they are elsewhere, in strength: it counts when they first come. */
export function comeAshore( world: World, edit: Edit, who: Id, from: string, worth = 0 ): void {

	if ( ! world.get( who, F.strength ) ) edit.set( who, F.strength, 1 + Math.floor( 9 * lot( who, 'strength' ) ) + worth );
	edit.set( who, F.isle, 'isle/1' );
	edit.set( who, memory, [ ...world.get( who, memory ), 'I came to the isles' ] );
	for ( const thing of world.holds( who ) ) if ( ! world.get( thing, F.strange ) ) edit.set( thing, F.strange, `${ world.get( thing, ITEM.facts.what ) || 'a thing' } from ${ from }` );

}
