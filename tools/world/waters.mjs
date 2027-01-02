#!/usr/bin/env node
// Which liquids the waters of a world are, and where: node tools/world/waters.mjs <world> [--recipe=name]
//
// Writes artifacts/world/<world>/waters.bin, for each of the recipe's `liquids` a map of how much of it a place has, and their names into world.json
// ( packages/world/land/format.ts ). The cook does the same: this is for a world that is there already, after a change to where they lie. What a liquid is
// like is told in packages/world/water/Liquids.ts. Takes a second and needs no graphics card.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { weigh } from '../../packages/terrain/kernel/sketch.ts';
import { POURED } from '../../packages/world/land/format.ts';

/** `dir`: the folder of a cooked world, with its last stroke. */
export function watersInto( dir, { liquids: { sea = {}, land = {} } = {}, size, seed } ) {

	const waters = { sea: Object.keys( sea ), land: Object.keys( land ) }, sketches = [ ...Object.values( sea ), ...Object.values( land ) ], file = `${ dir }world.json`, { waters: _, ...told } = JSON.parse( readFileSync( file, 'utf8' ) );
	const at = ( k ) => ( ( k + 0.5 ) / POURED - 0.5 ) * size, all = POURED * POURED;
	if ( sketches.length ) writeFileSync( `${ dir }waters.bin`, Uint8Array.from( { length: sketches.length * all }, ( _, k ) => { const q = k % all; return Math.round( 255 * weigh( sketches[ ( k - q ) / all ], at( q % POURED ), at( Math.floor( q / POURED ) ), seed ) ); } ) );
	writeFileSync( file, JSON.stringify( sketches.length ? { ...told, waters } : told, null, '\t' ) );
	return waters;

}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ?? '' ).href ) {

	const args = process.argv.slice( 2 ), name = args.find( ( a ) => ! a.startsWith( '--' ) ), given = args.find( ( a ) => a.startsWith( '--recipe=' ) )?.slice( 9 ) ?? name, dir = `${ path.resolve( new URL( '../../', import.meta.url ).pathname ) }/artifacts/world/${ name }/`;
	if ( ! name || args.includes( '--help' ) ) { console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 6 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) ); process.exit( name || args.length ? 0 : 1 ); }
	const recipe = ( await import( '../../packages/terrain/recipes/index.ts' ) )[ given ];
	if ( ! recipe || ! existsSync( `${ dir }world.json` ) ) { console.error( recipe ? `waters: there is no world ${ name }` : `waters: there is no recipe ${ given }` ); process.exit( 1 ); }
	for ( const [ kind, names ] of Object.entries( watersInto( dir, recipe ) ) ) console.log( `${ kind } of ${ name }: ${ names.join( ', ' ) || 'none' }` );

}
