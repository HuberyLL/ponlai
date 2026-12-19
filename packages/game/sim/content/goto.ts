import type { SeenPlace } from '../agent.ts';
import { register } from '../registry.ts';
import { DONE, at, go } from './carrying.ts';

// Going somewhere as an activity: over to a building, or beside someone in sight.
//
// `goto` (place): a walk to a building, wherever it stands, or to a person in sight, done once
// beside it. It is there for any of them the islander is not at already.

const isGoal = ( s: SeenPlace ) => s.kind === 'person' || s.offers !== undefined;

register( { activities: [ {
	id: 'goto', args: [ 'place' ],
	plans: ( p ) => p.seen.filter( isGoal ).map( ( { place } ) => [ place ] ),
	list: ( p ) => p.seen.filter( ( s ) => isGoal( s ) && ! p.atHand.some( ( h ) => h.place === s.place ) ).map( ( s ) => ( { args: { place: s.place } } ) ),
	step: ( sim, body, { args: { place } } ) => at( sim, body, place ) ? DONE : go( place ),
} ] } );
