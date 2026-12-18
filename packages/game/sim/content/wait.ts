import { register } from '../registry.ts';
import { DONE } from './carrying.ts';

// Waiting as an activity: standing where one is, for a short or a long while.
//
// `wait` (length): always on the list. An event that concerns the islander has its agent asked
// meanwhile (senses.ts), so a long wait is no deafness. The lengths are on the player's screen ten
// seconds and a minute.

/** how long a short and a long wait are (game seconds; first values) */
export const WAITS: Readonly<Record<string, number>> = { short: 10 * 60, long: 60 * 60 };

register( { activities: [ {
	id: 'wait', args: [ 'length' ], always: true,
	list: () => Object.keys( WAITS ).map( ( length ) => ( { args: { length } } ) ),
	step: ( _sim, _body, { args: { length }, did } ) => did.wait ? DONE : { tool: 'wait', args: { seconds: WAITS[ length ] } },
} ] } );
