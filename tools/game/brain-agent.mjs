// The brain as play-game's agent: the models' clients, made with the player's own keys.
//
// `node tools/game/play-game.mjs --agent brain` loads it: packages/game/brain/Brain.ts over the
// network, every question and its cost told to the tool. The keys come from tools/game/model-keys.mjs
// and stay in the clients made here. This is no command of its own.
import { Brain } from '../../packages/game/brain/Brain.ts';
import { jev } from '../../packages/game/brain/Jev.ts';
import { models } from '../../packages/game/brain/Models.ts';
import { MODELS, defaultChoice, parseModel } from '../../packages/game/brain/Waking.ts';
import { wordsReading } from '../../packages/game/brain/Reading.ts';
import { KEY_NAMES, readKeys } from './model-keys.mjs';

export function createAgent( { asked, options } ) {

	// (an islander whose model --model does not name has the game's own, as the keys there are allow)
	const keys = readKeys(), own = MODELS[ defaultChoice( ( id ) => Boolean( keys[ parseModel( MODELS[ id ] ).vendor ] ) ) ];
	const needed = new Set( [ 'jev', ...[ ...'all' in options.model ? [] : [ own ], ...Object.values( options.model ) ].map( ( name ) => parseModel( name )?.vendor ) ] );
	const missing = [ ...needed ].filter( ( whose ) => ! keys[ whose ] ).map( ( whose ) => KEY_NAMES[ whose ] ?? 'a vendor of packages/game/brain/Waking.ts' );
	if ( missing.length > 0 ) throw new Error( `no value for ${ missing.join( ', ' ) } (copy .env.example to .env in the main checkout and fill it in)` );
	return new Brain( { decide: jev( { key: keys.jev, fetch } ), write: models( { keys, fetch } ), reading: wordsReading, model: () => own, asked } );

}
