// The body's real decision model with a brain that costs nothing: scene cards for when the body thinks.
//
// `node tools/game/play-game.mjs --agent tools/game/scripted-mind.mjs` (or play-cards.mjs's
// `--agent`) plays it: packages/game/brain/Brain.ts with the decision model over the network, as
// `--agent brain` has it (the key of .env: tools/game/model-keys.mjs), and the made-up answers of
// tools/game/scripted-brain.mjs in place of the language model. So when the bodies choose to think,
// and how the rules let the minds take their turns, is played with the real body for the decision
// model's few cents, and what the minds would say is of no interest. This is no command of its own.
import { Brain } from '../../packages/game/brain/Brain.ts';
import { jev } from '../../packages/game/brain/Jev.ts';
import { wordsReading } from '../../packages/game/brain/Reading.ts';
import { KEY_NAMES, readKeys } from './model-keys.mjs';
import { write } from './scripted-brain.mjs';

export function createAgent( { asked } ) {

	const keys = readKeys();
	if ( ! keys.jev ) throw new Error( `no value for ${ KEY_NAMES.jev } (copy .env.example to .env in the main checkout and fill it in)` );
	// (the made-up answers cost nothing, so they count no tokens)
	const free = async ( read ) => ( { ...await write( read ), usage: { input: 0, cached: 0, stored: 0, output: 0 } } );
	return new Brain( { decide: jev( { key: keys.jev, fetch } ), write: free, reading: wordsReading, asked } );

}
