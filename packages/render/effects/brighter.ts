// The same effect with more light of its own. How bright an effect shines is told for the sun of a day and the moonlight of a
// plain night; a scene whose nights are lit more brightly, and shown no brighter, gives what shines in them as much more, or
// a fire would be but a tint there. What only turns light back is left alone: it has the scene's light.
import type { Vec } from '../light/Directions.ts';
import type { Energy } from './Energy.ts';
import type { Kind, Release, Stuff } from './Happening.ts';

/** What each element says its own light by, beside `gives` (elements/). */
const SHINES: Readonly<Record<string, readonly string[]>> = {
	blaze: [ 'bright' ], thunder: [ 'bright' ], metal: [ 'edge', 'trail' ], wood: [ 'sap', 'lights' ], water: [ 'glows' ], earth: [ 'shines', 'nights' ], wind: [ 'glows' ], ice: [ 'glows' ], poison: [ 'glow', 'smoulders' ],
};

/** `by`: so many times as bright. */
export function brighter( kind: Kind, by: number ): Kind {

	if ( by === 1 ) return kind;
	const times = ( light: Vec ): Vec => [ light[ 0 ] * by, light[ 1 ] * by, light[ 2 ] * by ];
	const stuff = ( of: Stuff ): Stuff => ( {
		...of, ...( of.hot && { hot: { ...of.hot, light: times( of.hot.light ) } } ),
		...( of.glows && { glows: { ...of.glows, light: times( of.glows.light ), ...( of.glows.last && { last: times( of.glows.last ) } ), ...( of.glows.gives && { gives: times( of.glows.gives ) } ) } } ),
	} );
	const release = <T extends Release>( one: T ): T => ( { ...one, of: stuff( one.of ), ...( one.then && { then: one.then.map( release ) } ) } );
	const energy = ( what: Energy ): Energy => {

		const own = what as unknown as Readonly<Record<string, number>>;
		return { ...what, gives: what.gives * by, ...( what.sparks && { sparks: what.sparks.map( release ) } ), ...Object.fromEntries( ( SHINES[ what.of ?? '' ] ?? [] ).filter( ( name ) => name in own ).map( ( name ) => [ name, own[ name ] * by ] ) ) };

	};
	return {
		...kind, ...( kind.plays && { plays: { ...kind.plays, bright: kind.plays.bright * by } } ), ...( kind.lets && { lets: kind.lets.map( release ) } ),
		...( kind.holds && { holds: kind.holds.map( ( held ) => ( { ...held, what: energy( held.what ), ...( held.lets && { lets: held.lets.map( release ) } ) } ) ) } ),
	};

}
