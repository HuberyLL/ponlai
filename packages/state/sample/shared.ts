// The words that the two sample worlds have in common: what somebody is, wherever they are.
import { fact, list, text, vocabulary } from '../index.ts';

export const PERSON = vocabulary( 'person', {
	name: fact( text, '' ),
	looks: fact( text, '' ),
	/** what they remember, oldest first, as they would say it: anybody can read it, whatever world it is from */
	memory: fact( list( text ), [] ),
} );

export const ITEM = vocabulary( 'item', {
	/** what a thing is, as one would say it */
	what: fact( text, '' ),
} );
