// Notes every file of the repository a node process reads, with a hash of what it held.
//
// A preload (`NODE_OPTIONS=--import <this file>`, set by tools/repo/read-passes.mjs), never imported: it
// notes the modules the process loads, and the files and folders it opens, lists or asks for through
// node:fs, and those of the node processes and workers it starts. Each line of the file the variable
// <prefix>READS names (the configuration's `machine.envPrefix`) is a path from the repository's top, a tab
// and its state (`stateOf` in read-passes.mjs). What lies outside the repository, in node_modules or in
// the tools' own output is left out. What reads files unseen by this (a program other than node, a bundler,
// which reads them in native code) is noted as a line `!`, and such a run is never kept as a pass.
import programs from 'node:child_process';
import fs from 'node:fs';
import { registerHooks, syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';
import PROJECT from '../project.mjs';
import { inRepository, stateOf } from '../repo/read-passes.mjs';

const READS = `${ PROJECT.machine.envPrefix }READS`, out = process.env[ READS ], append = fs.appendFileSync, seen = new Set();

function note( file ) {

	if ( file instanceof URL || ( typeof file === 'string' && file.startsWith( 'file:' ) ) ) {

		try { file = fileURLToPath( file ); } catch { return; }

	}
	const name = typeof file === 'string' && ! file.startsWith( 'node:' ) ? inRepository( file ) : null;
	if ( name === null || seen.has( name ) ) return;
	seen.add( name );
	// (at once, since a worker that is stopped runs nothing at its end)
	append( out, `${ name }\t${ stateOf( name ) }\n` );

}

const unseen = ( what ) => append( out, `!\t${ what }\n` );
// (where the main checkout is, which decides nothing)
const seenThrough = ( program, args ) => program === process.execPath || ( program === 'git' && args?.[ 0 ] === 'rev-parse' );

if ( out ) {

	for ( const of of [ fs, fs.promises ] ) for ( const name of [ 'readFile', 'readdir', 'stat', 'lstat', 'access', 'open', 'opendir', 'exists', 'createReadStream', 'readFileSync', 'readdirSync', 'statSync', 'lstatSync', 'accessSync', 'openSync', 'opendirSync', 'existsSync' ] ) {

		const read = of[ name ];
		if ( read ) of[ name ] = function ( file, ...rest ) { note( file ); return read.call( this, file, ...rest ); };

	}
	for ( const name of [ 'spawn', 'spawnSync', 'execFile', 'execFileSync', 'exec', 'execSync', 'fork' ] ) {

		const start = programs[ name ];
		programs[ name ] = function ( program, args, ...rest ) {

			if ( ( name !== 'fork' && ! seenThrough( program, args ) ) || [ args, ...rest ].some( ( o ) => o?.env && ! o.env[ READS ] ) ) unseen( program );
			return start.call( this, program, args, ...rest );

		};

	}
	syncBuiltinESMExports();
	registerHooks( { resolve( specifier, context, next ) {

		const found = next( specifier, context );
		note( found.url );
		if ( /\/node_modules\/(vite|rolldown|esbuild|sharp)\//.test( found.url ) && ! /\/node_modules\//.test( context.parentURL ?? '' ) ) unseen( specifier );
		return found;

	} } );

}
