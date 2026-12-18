import { register } from '../registry.ts';
import { DONE, at, go } from './carrying.ts';

// Going somewhere as an activity: over to a building, or beside someone in sight.
//
// `goto` (place): a walk to a building, wherever it stands, or to a person in sight, done once
// beside it. It is there for any of them the islander is not at already.

register( { activities: [ {
	id: 'goto', args: [ 'place' ],
	list: ( p ) => p.seen.filter( ( s ) => ( s.kind === 'person' || s.offers !== undefined ) && ! p.atHand.some( ( h ) => h.place === s.place ) ).map( ( s ) => ( { args: { place: s.place } } ) ),
	step: ( sim, body, { args: { place } } ) => at( sim, body, place ) ? DONE : go( place ),
} ] } );
