// A brain that costs nothing: the islanders' own, with made-up answers in place of the models'.
//
// `node tools/game/play-game.mjs --agent tools/game/scripted-brain.mjs --latency real` plays it:
// packages/game/brain/Brain.ts and what it gives the models to read, every answer a function of what
// was read and as late as a real one might be. So the way from what an islander perceives to what
// the game does, the recording and the replay are tried without a key or a cost (verify-brain.mjs
// does). What the islanders do is of no interest: the answers mean nothing. This is no command of
// its own.
import { createHash } from 'node:crypto';
import { Brain } from '../../packages/game/brain/Brain.ts';
import { JEV } from '../../packages/game/brain/Jev.ts';
import { wordsReading } from '../../packages/game/brain/Reading.ts';

/** a number 0..1 drawn from what was read, another for each `of` */
const drawn = ( read, of ) => createHash( 'sha256' ).update( JSON.stringify( read ) ).update( of ).digest().readUInt32BE() / 2 ** 32;
const pick = ( list, x ) => list[ Math.floor( x * list.length ) ];
const later = ( read ) => new Promise( ( resolve ) => setTimeout( resolve, 5 + 40 * drawn( read, 'late' ) ) );

export async function decide( request ) {

	await later( request );
	const { next } = request.questions, choice = pick( Object.keys( next.criteria ), drawn( request, 'next' ) );
	return { choices: { next: { choice, probabilities: { [ choice ]: 1 } } }, nouls: {}, model: JEV, usage: { input: 1000, output: 0 } };

}

export async function write( { model: _, ...read } ) {

	await later( read );
	const { tools: { speak, earlier, silent } } = read, kind = drawn( read, 'what' ), words = `words ${ Math.floor( drawn( read, 'words' ) * 1e6 ) }`, calls = [];
	if ( earlier ) return { calls: [ { tool: 'earlier', args: { text: words } } ], text: '', usage: { input: 6000, cached: 0, stored: 0, output: 300 } };
	// (to everyone near, by the name its tool tells in quotation marks; once a talk is over it has none)
	if ( speak ) calls.push( { tool: 'speak', args: { to: [ speak.schema.properties.to.description.match( /[“"]([^”"]+)[”"]/ )[ 1 ] ], words } } );
	// (in a talk: a line, silence, or going)
	if ( silent ) return { calls: kind < 0.6 ? calls : [ { tool: kind < 0.8 ? 'silent' : 'go', args: {} } ], text: '', usage: { input: 300, cached: 3000, stored: 0, output: 20 } };
	if ( kind > 0.3 ) calls.push( { tool: 'plan', args: { text: words } } );
	if ( kind > 0.8 ) calls.push( { tool: pick( [ 'self_add', 'want' ], drawn( read, 'which' ) ), args: { text: words } } );
	return { calls, text: '', usage: { input: 3000, cached: 0, stored: 0, output: 100 } };

}

export const createAgent = ( { asked } ) => new Brain( { decide, write, reading: wordsReading, asked } );
