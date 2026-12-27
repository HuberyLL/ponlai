// Writes grown corals as raw arrays for Blender: export.mjs <out> [--variants <file.json>] [--jobs <n>] [--gives <metres>] <coral>[~<variant>]:<seed> …
//
// One folder a coral and seed: plant.bin with every array one after another, and plant.json: where
// each array lies in it ( `mesh`; `kinds` and `placed` as render/reef/Colony.ts lays them out ), the
// surfaces' numbers, height, footprint and triangles. With --gives, gives.json too ( write.mjs ): how much
// light each patch of it, so many metres across, gives off by night.
// A variant is a coral with some numbers changed, for comparing several in one shot:
// { "<coral>": { "<variant>": { "radius.tip": 0.004 } } }.
// What is already written for the same numbers, seed and code is kept; the rest is grown, `n` at
// once, each in a process of its own.
import '../../../tools/kit/qos.mjs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeColony } from './write.mjs';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { REEF } = await import( `${ root }../game/content/reef/index.ts` );
const { growCoral } = await import( `${ root }render/reef/Coral.ts` );

/** `numbers` with the values at the dotted paths replaced. */
function changed( numbers, changes ) {

	const out = structuredClone( numbers );
	for ( const [ path, value ] of Object.entries( changes ) ) {

		const keys = path.split( '.' ), last = keys.pop();
		let at = out;
		for ( const k of keys ) {

			if ( at[ k ] === undefined ) throw new Error( `no '${ path }' in ${ numbers.name }` );
			at = at[ k ];

		}
		at[ last ] = value;

	}
	return out;

}

const args = process.argv.slice( 2 ), out = args.shift(), option = ( name ) => args.includes( name ) ? args.splice( args.indexOf( name ), 2 )[ 1 ] : null;
const changes = option( '--variants' ), jobs = Number( option( '--jobs' ) ?? 1 ), gives = option( '--gives' ), variants = changes ? JSON.parse( readFileSync( changes, 'utf8' ) ) : {};
const hash = ( ...parts ) => createHash( 'sha1' ).update( parts.join( '\n' ) ).digest( 'hex' ).slice( 0, 12 );
// (what only a whole sea floor or a picture reads changes no coral)
const apart = new Set( [ 'Surface.ts', 'Glow.ts', 'Reef.ts', 'Rock.ts', 'Bed.ts', 'Rubble.ts', 'Sparks.ts' ] );
const grown = join( root, 'render/reef' ), code = hash( ...readdirSync( grown ).filter( ( f ) => f.endsWith( '.ts' ) && ! apart.has( f ) ).sort().map( ( f ) => readFileSync( join( grown, f ), 'utf8' ) ) );

/** What a wanted coral takes: its numbers, and whether what is written is still right. */
function known( want ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), base = REEF[ name ];
	if ( ! base ) throw new Error( `no coral '${ name }' (${ Object.keys( REEF ).join( ', ' ) })` );
	const numbers = variant ? changed( base, variants[ name ]?.[ variant ] ?? ( () => { throw new Error( `no variant ${ key }` ); } )() ) : base;
	const { surfaces, ...form } = numbers, dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'plant.json' ), bin = join( dir, 'plant.bin' );
	const stamp = hash( JSON.stringify( form ), code, seed ), before = existsSync( about ) ? JSON.parse( readFileSync( about, 'utf8' ) ) : null;
	return { want, name, seed, numbers, surfaces, dir, about, stamp, before, stale: before?.stamp !== stamp || ( gives !== null && ! existsSync( join( dir, 'gives.json' ) ) ), size: existsSync( bin ) ? statSync( bin ).size : 0 };

}

/** Grows one and writes it. */
function write( { name, seed, numbers, surfaces, dir, stamp, want } ) {

	const t0 = performance.now(), colony = growCoral( numbers, Number( seed ) );
	writeColony( colony, { name, seed, dir, stamp, surfaces, gives: Number( gives ?? 0 ) } );
	console.log( `${ want } took ${ Math.round( performance.now() - t0 ) } ms` );

}

const all = [ ...new Set( args ) ].map( known ), stale = all.filter( ( q ) => q.stale ).sort( ( a, b ) => b.size - a.size );
for ( const q of all ) if ( ! q.stale ) writeFileSync( q.about, JSON.stringify( { ...q.before, surfaces: q.surfaces } ) );
if ( jobs <= 1 || stale.length <= 1 ) stale.forEach( write );
else {

	// (the largest first, by what they weighed the last time)
	const next = () => stale.length === 0 ? null : new Promise( ( done, fail ) => {

		const { want } = stale.shift();
		spawn( process.execPath, [ ...process.execArgv, process.argv[ 1 ], out, ...( changes ? [ '--variants', changes ] : [] ), ...( gives ? [ '--gives', gives ] : [] ), want ], { stdio: 'inherit' } ).on( 'exit', ( bad ) => bad ? fail( new Error( `${ want } did not grow` ) ) : done( next() ) );

	} );
	await Promise.all( Array.from( { length: jobs }, next ) );

}
