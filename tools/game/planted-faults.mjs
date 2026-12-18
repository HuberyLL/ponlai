// Runs a game check part by part, then again with the rules' lines changed one at a time.
//
// What verify-agent.mjs and verify-brain.mjs share: a check made of parts, each a set of promises,
// and of planted faults, each a line of the game's source changed, which its part must fail for
// with the message named. So no promise is checked by something never seen to fail. A module; it is
// no command of its own.
//
//   const parts = { name: async ( rules, fault ) => 'what it measured', ... };
//   await checkParts( { tool: 'verify-agent', files, faults, parts } );
//
// `files` are the modules of packages/game/ the parts play with, in the order they are to load
// (the simulation first: it registers the content); a part gets all their exports in one object.
// `faults` are [ part, file, text, what stands in its place, message ]: the file under
// packages/game/, where the text stands once. A module asked for with `?fault=n` brings every
// module of the game it imports with the same mark, so each fault has rules of its own, loaded
// beside the sound ones.
//
// It reads the option `--only part` from the command line, prints a line per part with what it
// measured, one for the faults, and `<tool>: all checks passed` with the count of assertions. A
// part without a fault (unless it is one of `own`, which show by themselves that they can fail), a
// fault whose text is not in its file once, and one that its part does not
// fail for are failures.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { assert, assertions } from '../kit/assert-count.mjs';
import { importCatalogues } from './game-fixture.mjs';

const GAME = new URL( '../../packages/game/', import.meta.url ).href;

/** Plays the parts, or the one named on the command line, then the faults (see the header). */
export async function checkParts( { tool, files, faults, parts, own = [] } ) {

	let only = null;
	for ( let i = 2; i < process.argv.length; i ++ ) {

		if ( process.argv[ i ] === '--only' && Object.hasOwn( parts, process.argv[ i + 1 ] ?? '' ) ) only = process.argv[ ++ i ];
		else {

			console.error( `${ tool }: bad option ${ process.argv.slice( i ).join( ' ' ) }\nusage: node tools/game/${ tool }.mjs [--only part] (a part: ${ Object.keys( parts ).join( ', ' ) })` );
			process.exit( 2 );

		}

	}

	registerHooks( {
		resolve( specifier, context, next ) {

			const found = next( specifier, context ), mark = /\?fault=\d+$/.exec( context.parentURL ?? '' );
			return mark && found.url.startsWith( GAME ) && ! /\?|\.json$/.test( found.url ) ? { ...found, url: found.url + mark[ 0 ] } : found;

		},
		load( url, context, next ) {

			const [ file, n ] = url.split( '?fault=' ), loaded = next( n === undefined ? url : file, context );
			if ( n === undefined || file !== GAME + faults[ n ][ 1 ] ) return loaded;
			return { ...loaded, source: String( loaded.source ).replace( faults[ n ][ 2 ], () => faults[ n ][ 3 ] ) };

		},
	} );
	importCatalogues();
	const rules = async ( fault ) => {

		const mark = fault === undefined ? '' : `?fault=${ fault }`, all = {};
		for ( const file of files ) Object.assign( all, await import( `${ GAME }${ file }${ mark }` ) );
		return all;

	};

	const sound = await rules(), chosen = Object.keys( parts ).filter( ( part ) => ! only || part === only );
	for ( const part of chosen ) console.log( `${ part }: ${ await parts[ part ]( sound ) }` );

	let caught = 0;
	for ( const [ n, [ part, file, text, , message ] ] of faults.entries() ) {

		assert.equal( readFileSync( new URL( GAME + file ), 'utf8' ).split( text ).length, 2, `the planted fault ${ n } of ${ part } finds its text in ${ file } once: ${ text.trim() }` );
		if ( ! chosen.includes( part ) ) continue;
		let failure = null;
		try {

			await parts[ part ]( await rules( n ), n );

		} catch ( error ) {

			failure = error;

		}
		assert.match( failure ? failure.message : 'nothing', message, `the planted fault ${ n } (${ file }: ${ text.trim() }) fails ${ part } for it` );
		caught ++;

	}
	assert.deepEqual( Object.keys( parts ).filter( ( part ) => ! own.includes( part ) && ! faults.some( ( [ of ] ) => of === part ) ), [], 'every part has a planted fault' );
	console.log( `planted faults: ${ caught } lines of the rules changed one at a time, each caught by its part` );
	console.log( `${ tool }: all checks passed (${ assertions() } assertions)` );

}
