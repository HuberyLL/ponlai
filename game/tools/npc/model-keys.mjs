// The models' keys, read from the one .env of the main checkout and handed to a model's client.
//
// `.env.example` names the keys; the player's own copy, `.env`, stands at the root of the main
// checkout, and every worktree reads that one. A variable of the environment with the same name
// goes before it. Nothing here prints a value, they are not put into `process.env` (a child process
// would inherit them), and a missing key is told by its name.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';
import { ROOT } from '../../../tools/kit/root.mjs';

/** whose key each name holds */
export const KEY_NAMES = { jev: 'TYPESAFE_API_KEY', openai: 'OPENAI_API_KEY', anthropic: 'ANTHROPIC_API_KEY', google: 'GOOGLE_GENERATIVE_AI_API_KEY', deepseek: 'DEEPSEEK_API_KEY' };

// asked of git once (a server reads the keys for every question)
let mainRoot = null;

/** .env is read again at each call, so an edit applies at once. */
export function readKeys() {

	const main = mainRoot ??= path.dirname( execFileSync( 'git', [ 'rev-parse', '--path-format=absolute', '--git-common-dir' ], { cwd: ROOT, encoding: 'utf8' } ).trim() );
	let file = {};
	try {

		file = parseEnv( readFileSync( path.join( main, '.env' ), 'utf8' ) );

	} catch ( error ) {

		if ( error.code !== 'ENOENT' ) throw new Error( `the .env of the main checkout cannot be read (${ error.code ?? 'not a list of names and values' })` );

	}
	const keys = {};
	for ( const [ whose, name ] of Object.entries( KEY_NAMES ) ) {

		const value = ( process.env[ name ] || file[ name ] || '' ).trim();
		if ( value ) keys[ whose ] = value;

	}
	return keys;

}
