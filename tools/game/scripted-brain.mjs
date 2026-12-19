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
	const choice = pick( Object.keys( request.questions.next.criteria ), drawn( request, 'next' ) );
	return { choices: { next: { choice, probabilities: { [ choice ]: 1 } } }, nouls: { speak: drawn( request, 'speak' ) ** 4, think: drawn( request, 'think' ) ** 8 }, model: JEV, usage: { input: 1000, output: 0 } };

}

export async function write( { model: _, ...read } ) {

	await later( read );
	const { say, plan, write } = read.tools, kind = drawn( read, 'what' ), words = `words ${ Math.floor( drawn( read, 'words' ) * 1e6 ) }`, calls = [];
	calls.push( { tool: 'say', args: kind < 0.5 ? { words } : { words, to: pick( say.schema.properties.to.enum, drawn( read, 'to' ) ) } } );
	if ( kind > 0.6 ) calls.push( { tool: 'plan', args: { text: words, first: [ pick( plan.schema.properties.first.items.enum, kind ) ], not: [ pick( plan.schema.properties.not.items.enum, drawn( read, 'not' ) ) ] } } );
	if ( kind > 0.8 ) calls.push( { tool: 'write', args: { document: pick( write.schema.properties.document.enum, drawn( read, 'document' ) ), text: words } } );
	return { calls, text: '', usage: { input: 3000, cached: 0, stored: 0, output: 100 } };

}

export const createAgent = ( { asked } ) => new Brain( { decide, write, reading: wordsReading, asked } );
