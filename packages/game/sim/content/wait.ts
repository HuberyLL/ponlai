import { register } from '../registry.ts';
import { DONE } from './carrying.ts';

// Waiting as an activity: standing where one is, for a short or a long while.
//
// `wait`: always on the list. An event that concerns the islander has its agent asked meanwhile
// (senses.ts), so a wait is no deafness. It is a minute on the player's screen.

/** how long a wait is (game seconds; first value) */
export const A_REST = 60 * 60;

register( { activities: [ {
	id: 'wait', args: [], always: true,
	list: () => [ { args: {} } ],
	plans: () => [ [] ],
	step: ( _sim, _body, { did } ) => did.wait ? DONE : { tool: 'wait', args: { seconds: A_REST } },
} ] } );
