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
import { nameable, wordsReading } from '../../packages/game/brain/Reading.ts';

/** a number 0..1 drawn from what was read, another for each `of` */
const drawn = ( read, of ) => createHash( 'sha256' ).update( JSON.stringify( read ) ).update( of ).digest().readUInt32BE() / 2 ** 32;
const pick = ( list, x ) => list[ Math.floor( x * list.length ) ];
const later = ( read ) => new Promise( ( resolve ) => setTimeout( resolve, 5 + 40 * drawn( read, 'late' ) ) );

/** how seldom each likelihood is high */
const OFTEN = { speak: 4, think: 8, drop: 4 };

export async function decide( request ) {

	await later( request );
	const { next, ...likely } = request.questions, choice = next && pick( Object.keys( next.criteria ), drawn( request, 'next' ) );
	const nouls = Object.fromEntries( Object.keys( likely ).map( ( name ) => [ name, drawn( request, name ) ** OFTEN[ name ] ] ) );
	return { choices: next ? { next: { choice, probabilities: { [ choice ]: 1 } } } : {}, nouls, model: JEV, usage: { input: 1000, output: 0 } };

}

export async function write( { model: _, ...read } ) {

	await later( read );
	const { may, tools: { write } } = read, kind = drawn( read, 'what' ), words = `words ${ Math.floor( drawn( read, 'words' ) * 1e6 ) }`, calls = [];
	calls.push( { tool: 'say', args: kind < 0.5 ? { words } : { words, to: pick( may.to, drawn( read, 'to' ) ) } } );
	if ( kind > 0.3 ) calls.push( { tool: 'plan', args: { text: words, tasks: [ 'first', 'second', 'third' ].map( ( n ) => ( { what: pick( may.entries, drawn( read, n ) ), amount: 1 + Math.floor( 9 * drawn( read, `${ n } many` ) ) } ) ) } } );
	if ( kind > 0.8 ) calls.push( { tool: 'write', args: { document: pick( write.schema.properties.document.enum, drawn( read, 'document' ) ), text: words } } );
	return { calls, text: '', usage: { input: 3000, cached: 0, stored: 0, output: 100 } };

}

// (what may be named is read off the page by a model; here it is handed over)
const reading = { ...wordsReading, write: ( p, why ) => ( { ...wordsReading.write( p, why ), may: nameable( p ) } ) };

export const createAgent = ( { asked } ) => new Brain( { decide, write, reading, asked } );
