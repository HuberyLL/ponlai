// Runs a check part by part and, with `--faults`, again with the source's lines changed one at a time.
//
// Each part is a set of promises, and each planted fault a line of the source changed, which its part must fail for with the message
// named. So no promise is checked by something never seen to fail. A module; it is no command of its own.
//
//   const parts = { name: async ( rules, fault ) => 'what it measured', ... };
//   await checkParts( { tool: 'game/tools/npc/verify-npc.mjs', source: new URL( '../../npc/', import.meta.url ), files, faults, parts } );
//
// `source` is the package's folder and `files` are its modules the parts use; a part gets all their exports in one object. `ready` is
// called with each set of modules before a part uses it. `faults` are [ part, file, text, what stands in its place, message ]: the file
// under `source`, where the text stands once. A module asked for with `?fault=n` brings every module of the package it imports with the
// same mark, so each fault has a package of its own, loaded beside the sound ones.
//
// The faults prove the check, not the package, and take most of its time, so they run only with `--faults`, by hand, after a change to a
// part or its faults; no list of tools/check.mjs has them.
//
// It reads `--only part` and `--faults` ( with a number, that one alone ) from the command line and prints a line per part with what it
// measured, one for the faults and one for the assertions. A part without a fault (unless it is one of `own`, which show by themselves
// that they can fail), a fault whose text is not in its file once, and one that its part does not fail for are failures.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { assert, assertions } from './assert-count.mjs';

export const FAULTS_TOO = process.argv.includes( '--faults' );

/** The parts, or the one named on the command line, then the faults where asked. */
export async function checkParts( { tool: command, source, files, faults, parts, own = [], ready } ) {

	const tool = path.basename( command, '.mjs' ), home = source.href;
	let only = null, single = null;
	for ( let i = 2; i < process.argv.length; i ++ ) {

		if ( process.argv[ i ] === '--only' && Object.hasOwn( parts, process.argv[ i + 1 ] ?? '' ) ) only = process.argv[ ++ i ];
		else if ( process.argv[ i ] === '--faults' ) { if ( /^\d+$/.test( process.argv[ i + 1 ] ?? '' ) ) single = Number( process.argv[ ++ i ] ); }
		else {

			console.error( `${ tool }: bad option ${ process.argv.slice( i ).join( ' ' ) }\nusage: node ${ command } [--only part] [--faults [n]] (a part: ${ Object.keys( parts ).join( ', ' ) })` );
			process.exit( 2 );

		}

	}

	registerHooks( {
		resolve( specifier, context, next ) {

			const found = next( specifier, context ), mark = /\?fault=\d+$/.exec( context.parentURL ?? '' );
			return mark && found.url.startsWith( home ) && ! /\?|\.json$/.test( found.url ) ? { ...found, url: found.url + mark[ 0 ] } : found;

		},
		load( url, context, next ) {

			const [ file, n ] = url.split( '?fault=' ), loaded = next( n === undefined ? url : file, context );
			if ( n === undefined || file !== home + faults[ n ][ 1 ] ) return loaded;
			return { ...loaded, source: String( loaded.source ).replace( faults[ n ][ 2 ], () => faults[ n ][ 3 ] ) };

		},
	} );
	const rules = async ( fault ) => {

		const mark = fault === undefined ? '' : `?fault=${ fault }`, all = {};
		for ( const file of files ) Object.assign( all, await import( `${ home }${ file }${ mark }` ) );
		ready?.( all );
		return all;

	};

	if ( single !== null ) {

		assert.ok( faults[ single ], `there are ${ faults.length } planted faults` );
		only = faults[ single ][ 0 ];

	}
	const sound = await rules(), chosen = Object.keys( parts ).filter( ( part ) => ! only || part === only );
	for ( const part of chosen ) console.log( `${ part }: ${ await parts[ part ]( sound ) }` );

	if ( ! FAULTS_TOO ) {

		console.log( `${ tool }: all checks passed (${ assertions() } assertions; --faults proves them)` );
		return;

	}

	let caught = 0;
	for ( const [ n, [ part, file, text, , message ] ] of faults.entries() ) {

		assert.equal( readFileSync( new URL( home + file ), 'utf8' ).split( text ).length, 2, `the planted fault ${ n } of ${ part } finds its text in ${ file } once: ${ text.trim() }` );
		if ( ! chosen.includes( part ) || single !== null && n !== single ) continue;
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
	console.log( `planted faults: ${ caught } lines changed one at a time, each caught by its part` );
	console.log( `${ tool }: all checks passed (${ assertions() } assertions)` );

}
