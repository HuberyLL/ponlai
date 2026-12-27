// Answers that cost nothing, in place of the models': for trying the NPCs' AI without a key.
//
// packages/npc/brain/Brain.ts takes `decide` and `write`; each answer is a function of what was read
// and as late as a real one might be (`now`: at once). What the NPCs do is of no interest: the
// answers mean nothing.
import { createHash } from 'node:crypto';
import { JEV } from '../../packages/npc/brain/Jev.ts';

/** a number 0..1 drawn from what was read, another for each `of` */
const drawn = ( read, of ) => createHash( 'sha256' ).update( JSON.stringify( read ) ).update( of ).digest().readUInt32BE() / 2 ** 32;
const pick = ( list, x ) => list[ Math.floor( x * list.length ) ];
const later = ( read ) => new Promise( ( resolve ) => setTimeout( resolve, 5 + 40 * drawn( read, 'late' ) ) );

export async function decide( request, now = false ) {

	if ( ! now ) await later( request );
	const { next } = request.questions, choice = pick( Object.keys( next.criteria ), drawn( request, 'next' ) );
	return { choices: { next: { choice, probabilities: { [ choice ]: 1 } } }, nouls: {}, model: JEV, usage: { input: 1000, output: 0 } };

}

export async function write( { model: _, ...read }, now = false ) {

	if ( ! now ) await later( read );
	const { tools: { speak, earlier, silent } } = read, kind = drawn( read, 'what' ), words = `words ${ Math.floor( drawn( read, 'words' ) * 1e6 ) }`, calls = [];
	if ( earlier ) return { calls: [ { tool: 'earlier', args: { text: words } } ], text: '', usage: { input: 6000, cached: 0, stored: 0, output: 300 } };
	// to everyone near, by the name its tool tells in quotation marks
	calls.push( { tool: 'speak', args: { to: [ speak.schema.properties.to.description.match( /[“"]([^”"]+)[”"]/ )[ 1 ] ], words } } );
	// in a talk: a line, silence, or going
	if ( silent && kind > 0.6 ) calls.splice( 0, 1, { tool: kind < 0.8 ? 'silent' : 'go', args: {} } );
	if ( kind > 0.3 ) calls.push( { tool: 'plan', args: { text: words } } );
	if ( kind > 0.8 ) calls.push( { tool: pick( [ 'self_add', 'want' ], drawn( read, 'which' ) ), args: { text: words } } );
	return { calls, text: '', usage: { input: silent ? 300 : 3000, cached: silent ? 3000 : 0, stored: 0, output: 100 } };

}
