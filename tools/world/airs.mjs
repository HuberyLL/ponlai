#!/usr/bin/env node
// Where the places of a world lie that have an air of their own: node tools/world/airs.mjs <world> [--recipe=name]
//
// Writes artifacts/world/<world>/airs.bin, for each of the recipe's `airs` a map of how much of it a place has, and their names into
// world.json ( packages/world/land/format.ts ). The cook does the same: this is for a world that is there already, after a change
// to where they lie. What such an air is like is told in packages/world/air/Airs.ts. Takes a second and needs no graphics card.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { weigh } from '../../packages/terrain/kernel/sketch.ts';
import { AIRED } from '../../packages/world/land/format.ts';

/** `dir`: the folder of a cooked world, with its last stroke. */
export function airsInto( dir, { airs = {}, size, seed } ) {

	const names = Object.keys( airs ), at = ( k ) => ( ( k + 0.5 ) / AIRED - 0.5 ) * size, file = `${ dir }world.json`, { airs: _, ...told } = JSON.parse( readFileSync( file, 'utf8' ) );
	if ( names.length ) writeFileSync( `${ dir }airs.bin`, Uint8Array.from( { length: names.length * AIRED * AIRED }, ( _, k ) => { const q = k % ( AIRED * AIRED ); return Math.round( 255 * weigh( airs[ names[ ( k - q ) / ( AIRED * AIRED ) ] ], at( q % AIRED ), at( Math.floor( q / AIRED ) ), seed ) ); } ) );
	writeFileSync( file, JSON.stringify( names.length ? { ...told, airs: names } : told, null, '\t' ) );
	return names;

}

if ( import.meta.url === pathToFileURL( process.argv[ 1 ] ?? '' ).href ) {

	const args = process.argv.slice( 2 ), name = args.find( ( a ) => ! a.startsWith( '--' ) ), given = args.find( ( a ) => a.startsWith( '--recipe=' ) )?.slice( 9 ) ?? name, dir = `${ path.resolve( new URL( '../../', import.meta.url ).pathname ) }/artifacts/world/${ name }/`;
	if ( ! name || args.includes( '--help' ) ) { console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 6 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) ); process.exit( name || args.length ? 0 : 1 ); }
	const recipe = ( await import( '../../packages/terrain/recipes/index.ts' ) )[ given ];
	if ( ! recipe || ! existsSync( `${ dir }world.json` ) ) { console.error( recipe ? `airs: there is no world ${ name }` : `airs: there is no recipe ${ given }` ); process.exit( 1 ); }
	console.log( `airs of ${ name }: ${ airsInto( dir, recipe ).join( ', ' ) || 'none' }` );

}
