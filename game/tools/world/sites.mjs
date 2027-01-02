#!/usr/bin/env node
// Works out who lives where in a cooked world: node game/tools/world/sites.mjs <world> [--seed=7] [--picture=<png>] [--dry]
//
// How much spirit energy there is and which of the five phases leads comes from the land, and from both who takes which ground:
// sects, cities, capitals, countries, towns, villages, hidden places and the beasts ( game/content/places/sites.ts ). Nothing is built
// and no ground is moved. Writes into artifacts/world/<world>/: lived.json and lived.bin with the places and nothing that stands
// there ( packages/world/lived/format.ts ), spirit.bin and haunts.json; the page then sows what grows round the eye and has the beasts
// live at their haunts. `--picture` draws the map: violet where there is much energy, a mark for each place, its colour by what it
// is, and a small dot for each haunt. `--dry` writes nothing but that. Takes some seconds, and needs no graphics card.
import '../../../tools/kit/help.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { encodePng } from '../../../tools/kit/png.mjs';
import { MAP } from '../../../packages/world/data.ts';
import { written } from '../../../packages/world/lived/format.ts';
import { sitesOf } from '../../content/places/sites.ts';

const args = process.argv.slice( 2 ), name = args.find( ( a ) => ! a.startsWith( '--' ) ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => [ ...a.slice( 2 ).split( '=' ), '' ].slice( 0, 2 ) ) );
if ( ! name ) { console.error( 'sites: which world? --help' ); process.exit( 1 ); }
const dir = path.join( path.resolve( new URL( '../../../', import.meta.url ).pathname ), 'artifacts/world', name ), floats = ( file ) => { const b = readFileSync( path.join( dir, file ) ); return new Float32Array( b.buffer.slice( b.byteOffset, b.byteOffset + b.length ) ); };
const { size, sea = - 1e4 } = JSON.parse( readFileSync( path.join( dir, 'world.json' ), 'utf8' ) ), maps = floats( 'maps.bin' ), layer = ( k ) => maps.slice( k * MAP * MAP, ( k + 1 ) * MAP * MAP ), height = layer( 0 );
const { sites, spirit, haunts } = sitesOf( { side: MAP, size, sea, height: layer( 0 ), flow: layer( 1 ), loose: layer( 2 ), climate: layer( 3 ), water: floats( 'rivers.bin' ) }, Number( given.seed || 7 ) );
const many = {};
for ( const { kind } of sites ) many[ kind ] = ( many[ kind ] ?? 0 ) + 1;
console.log( `${ sites.length } places: ${ Object.entries( many ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).map( ( [ kind, n ] ) => `${ n } ${ kind }` ).join( ', ' ) }; ${ haunts.length } haunts` );
for ( const { kind, name: called = '', x, z, qi } of sites ) if ( [ 'city', 'sect', 'capital' ].includes( kind ) ) console.log( `  ${ kind.padEnd( 8 ) } ${ called.padEnd( 10 ) } at ${ x } ${ z }, energy ${ qi.toFixed( 2 ) }` );

if ( given.dry === undefined ) {

	const { told, bytes } = written( [], sites );
	writeFileSync( path.join( dir, 'lived.bin' ), new Uint8Array( bytes.buffer ) );
	writeFileSync( path.join( dir, 'spirit.bin' ), spirit );
	writeFileSync( path.join( dir, 'haunts.json' ), JSON.stringify( haunts ) );
	writeFileSync( path.join( dir, 'lived.json' ), JSON.stringify( told ) );

}

if ( given.picture ) {

	// ( the bytes that spirit.bin has for a cell: how much energy there is, then the five shares )
	const CELL = 6;
	const data = new Uint8Array( MAP * MAP * 3 ), side = Math.round( Math.sqrt( spirit.length / CELL ) ), on = ( v ) => Math.round( ( v / size + 0.5 ) * MAP );
	for ( let j = 0; j < MAP; j ++ ) for ( let i = 0; i < MAP; i ++ ) {

		// ( lit from the north-west )
		const o = j * MAP + i, h = height[ o ], lit = Math.min( 1.3, Math.max( 0.3, 0.85 + ( h - height[ Math.max( 0, j - 1 ) * MAP + Math.max( 0, i - 1 ) ] ) / 60 ) ), q = spirit[ ( Math.floor( j * side / MAP ) * side + Math.floor( i * side / MAP ) ) * CELL ] / 255;
		for ( let k = 0; k < 3; k ++ ) data[ o * 3 + k ] = h < sea ? [ 48, 74, 92 ][ k ] : Math.min( 255, lit * ( [ 128, 124, 108 ][ k ] * ( 1 - q ) + [ 176, 70, 255 ][ k ] * q ) );

	}
	const dot = ( x, z, r, colour ) => { for ( let b = - r; b <= r; b ++ ) for ( let a = - r; a <= r; a ++ ) { const i = on( x ) + a, j = on( z ) + b; if ( a * a + b * b <= r * r && i >= 0 && j >= 0 && i < MAP && j < MAP ) data.set( colour, ( j * MAP + i ) * 3 ); } };
	const MARKS = { city: [ 11, [ 50, 110, 240 ] ], capital: [ 11, [ 225, 40, 40 ] ], sect: [ 9, [ 240, 90, 210 ] ], nation: [ 7, [ 90, 230, 200 ] ], town: [ 5, [ 250, 160, 60 ] ], market: [ 4, [ 250, 200, 90 ] ], village: [ 4, [ 250, 240, 120 ] ], hidden: [ 5, [ 255, 255, 255 ] ] };
	for ( const { x, z } of haunts ) dot( x, z, 1, [ 30, 30, 30 ] );
	for ( const { kind, x, z } of sites ) dot( x, z, ...( MARKS[ kind ] ?? [ 2, [ 210, 210, 210 ] ] ) );
	writeFileSync( path.resolve( given.picture ), encodePng( { width: MAP, height: MAP, data } ) );

}
