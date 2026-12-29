#!/usr/bin/env node
// How the swell reaches a world's coast: node tools/world/tides.mjs <world>
//
// Reads how high the ground lies ( maps.bin ) and works out, for every place of the sea, how many seconds the swell takes to get
// there and how much of it does, and writes both to artifacts/world/tides/<world>.bin ( MAP x MAP, two numbers each ). A swell runs
// slower in shallow water, so that lines of the same second turn towards the shore and round headlands ( the eikonal equation, solved
// by sweeping: Zhao 2005 ). No swell crosses land: the seconds of dry places only go on from the shore before them. Needs no graphics card.
import '../kit/qos.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), name = process.argv[ 2 ];
if ( ! name || name === '--help' ) { console.log( readFileSync( new URL( import.meta.url ), 'utf8' ).split( '\n' ).slice( 1, 8 ).map( ( l ) => l.replace( /^\/\/ ?/, '' ) ).join( '\n' ) ); process.exit( 0 ); }
const { MAP } = await import( `${ root }/packages/world/land/format.ts` ), dir = path.join( root, 'artifacts/world', name ), { size, sea } = JSON.parse( readFileSync( path.join( dir, 'world.json' ), 'utf8' ) );
const bytes = readFileSync( path.join( dir, 'maps.bin' ) ), high = new Float32Array( bytes.buffer, bytes.byteOffset, MAP * MAP ), step = size / MAP;
/** the swell's way, how fast it runs where it is deep, m/s, and how fast its last water runs up what is dry */
const WAY = Math.PI * 1.5, DEEP = 11, UP = 3;
const speed = Float32Array.from( high, ( h ) => { const d = sea - h; return d <= 0 ? UP : Math.min( DEEP, Math.sqrt( 9.81 * Math.max( 0.25, d ) ) ); } ), wet = Uint8Array.from( high, ( h ) => sea - h > 0 ? 1 : 0 );
// it comes from outside: where it is deep, a plane wave from the open side; elsewhere, by the shortest way
const time = new Float32Array( MAP * MAP ).fill( 1e9 ), cx = Math.cos( WAY ), cz = Math.sin( WAY );
let first = Infinity;
for ( let k = 0; k < MAP * MAP; k ++ ) { const i = k % MAP, j = ( k - i ) / MAP; if ( ( i === 0 || j === 0 || i === MAP - 1 || j === MAP - 1 ) && sea - high[ k ] > 12 ) { time[ k ] = ( ( i - MAP / 2 ) * cx + ( j - MAP / 2 ) * cz ) * step / DEEP; first = Math.min( first, time[ k ] ); } }
for ( let k = 0; k < MAP * MAP; k ++ ) if ( time[ k ] < 1e8 ) time[ k ] -= first;
const at = ( i, j ) => i < 0 || j < 0 || i >= MAP || j >= MAP ? 1e9 : time[ j * MAP + i ];
// ( first the sea alone, round what is dry; then, from what is known there, what is dry )
for ( let round = 0; round < 6; round ++ ) for ( const [ si, sj ] of [ [ 1, 1 ], [ - 1, 1 ], [ - 1, - 1 ], [ 1, - 1 ] ] ) for ( let b = 0; b < MAP; b ++ ) {

	const j = sj > 0 ? b : MAP - 1 - b;
	for ( let a = 0; a < MAP; a ++ ) {

		const i = si > 0 ? a : MAP - 1 - a, k = j * MAP + i, x = Math.min( at( i - 1, j ), at( i + 1, j ) ), z = Math.min( at( i, j - 1 ), at( i, j + 1 ) );
		if ( x > 1e8 && z > 1e8 || ( wet[ k ] === 1 ) !== round < 4 ) continue;
		const f = step / speed[ k ], t = Math.abs( x - z ) >= f ? Math.min( x, z ) + f : ( x + z + Math.sqrt( 2 * f * f - ( x - z ) * ( x - z ) ) ) / 2;
		if ( t < time[ k ] ) time[ k ] = t;

	}

}
// how much of it gets there: what is open of the ways it may come from, 60 degrees to each side, the farther aside the less
const LESS = 4, M = MAP / LESS, much = new Float32Array( M * M );
for ( let j = 0; j < M; j ++ ) for ( let i = 0; i < M; i ++ ) {

	const x = i * LESS + LESS / 2, z = j * LESS + LESS / 2;
	let near = false;
	for ( let b = - 2; b <= 2 && ! near; b ++ ) for ( let a = - 2; a <= 2; a ++ ) { const u = Math.min( MAP - 1, Math.max( 0, x + a * LESS ) ), v = Math.min( MAP - 1, Math.max( 0, z + b * LESS ) ); if ( wet[ v * MAP + u ] ) { near = true; break; } }
	if ( ! near ) continue;
	let sum = 0, all = 0;
	for ( let r = - 8; r <= 8; r ++ ) {

		const turn = WAY + Math.PI + r / 8 * 1.25, w = Math.cos( r / 8 * 1.25 ) ** 1.5, dx = Math.cos( turn ), dz = Math.sin( turn );
		all += w;
		let open = 1;
		for ( let s = 12; s < 700; s += 3 + s * 0.02 ) { const u = Math.round( x + dx * s ), v = Math.round( z + dz * s ); if ( u < 0 || v < 0 || u >= MAP || v >= MAP ) break; if ( ! wet[ v * MAP + u ] ) { open = Math.min( 1, s / 700 ) * 0.4; break; } }
		sum += open * w;

	}
	much[ j * M + i ] = Math.min( 1, sum / all * 1.35 );

}
const out = new Float32Array( MAP * MAP * 2 );
for ( let j = 0; j < MAP; j ++ ) for ( let i = 0; i < MAP; i ++ ) {

	const u = Math.min( M - 1.001, Math.max( 0, ( i + 0.5 ) / LESS - 0.5 ) ), v = Math.min( M - 1.001, Math.max( 0, ( j + 0.5 ) / LESS - 0.5 ) ), a = Math.floor( u ), b = Math.floor( v ), f = u - a, g = v - b, k = j * MAP + i;
	out[ k * 2 ] = Math.min( 5000, time[ k ] );
	out[ k * 2 + 1 ] = time[ k ] > 1e8 ? 0 : ( much[ b * M + a ] * ( 1 - f ) + much[ b * M + a + 1 ] * f ) * ( 1 - g ) + ( much[ ( b + 1 ) * M + a ] * ( 1 - f ) + much[ ( b + 1 ) * M + a + 1 ] * f ) * g;

}
const into = path.join( root, 'artifacts/world/tides' );
mkdirSync( into, { recursive: true } );
writeFileSync( path.join( into, `${ name }.bin` ), out );
let wide = 0;
for ( let k = 0; k < MAP * MAP; k ++ ) if ( wet[ k ] && sea - high[ k ] < 3 ) wide ++;
console.log( `${ name }: ${ ( wide * step * step / 1e6 ).toFixed( 2 ) } km² of shallow water` );
