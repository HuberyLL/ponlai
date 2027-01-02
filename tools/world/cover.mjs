#!/usr/bin/env node
// What the small plants of a world look like from where they are no longer drawn: node tools/world/cover.mjs [world]
//
// From some way off a fern is smaller than a few pixels and is not drawn any more ( packages/world/things/Things.ts ); the ground
// has its colour from there on ( land/ground.wgsl ). How much of the ground the small ones hide, and in what colour, is asked of
// what stands there, not of the rules it was planted by: so the ground from afar is as green as the ferns are from near by.
// Reads what tools/world/plant.mjs has planted and what tools/world/strew.mjs has strewn over the things, and writes
// artifacts/world/<world>/cover.bin: COVER by COVER places ( packages/world/things/format.ts ), four bytes each, row by row along x and then z: the colour as sRGB has
// it, and what share of the ground is hidden. Needs no graphics card.
import '../kit/help.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { WORLD } from '../../packages/world/data.ts';
import { COVER, ENTRY, LEAST, MOST, ONE } from '../../packages/world/things/format.ts';

const root = path.resolve( new URL( '../../', import.meta.url ).pathname ), name = process.argv[ 2 ] ?? WORLD, world = path.join( root, 'artifacts/world', name ), light = path.join( root, 'artifacts/world/light' );
const wordsOf = ( file ) => { const b = readFileSync( file ); return new Uint32Array( b.buffer, b.byteOffset, b.length / 4 ); }, told = ( file ) => JSON.parse( readFileSync( file, 'utf8' ) );
const { size } = told( path.join( world, 'world.json' ) ), { things } = told( path.join( root, 'artifacts/world/things/things.json' ) ), { sets, materials } = told( path.join( light, 'points.json' ) );
/** the crowd that only the near needs ( format.ts ) */
const SMALL = 2;

// ---- what one of each kind hides of the ground, at size 1, square metres; and in what colour
const words = wordsOf( path.join( light, 'points.bin' ) ), points = new Float32Array( words.buffer, words.byteOffset, words.length ), kinds = things.map( () => ( { hides: 0, colour: [ 0, 0, 0 ], wide: 0 } ) );
for ( const { thing, material, firstPoint, points: many } of sets ) {

	const kind = kinds[ thing ], { front } = materials[ material ];
	for ( let k = firstPoint; k < firstPoint + many; k ++ ) {

		const hides = Math.abs( points[ k * 8 + 4 ] ) * points[ k * 8 + 6 ];
		kind.hides += hides;
		kind.wide += hides * Math.hypot( points[ k * 8 ], points[ k * 8 + 2 ] );
		front.forEach( ( v, c ) => { kind.colour[ c ] += v * hides; } );

	}

}
for ( const kind of kinds ) if ( kind.hides ) {

	kind.colour = kind.colour.map( ( v ) => v / kind.hides );
	// ( leaves lie over one another: of a round as wide as it is on average, half again, so much is hidden by leaves strewn in it at random )
	const round = Math.PI * ( 1.5 * kind.wide / kind.hides ) ** 2;
	kind.hides = round * ( 1 - Math.exp( - kind.hides / round ) );

}

// ---- all that stand there
const list = wordsOf( path.join( world, 'things.list' ) ), all = wordsOf( path.join( world, 'things.bin' ) ), at = new Float32Array( all.buffer, all.byteOffset, all.length ), sums = new Float32Array( COVER * COVER * 4 ), step = size / COVER, stand = [];
for ( let e = 0; e < list.length; e += ENTRY ) if ( list[ e + 2 ] === SMALL ) for ( let o = list[ e + 3 ] * ONE, end = o + list[ e + 4 ] * ONE; o < end; o += ONE ) {

	const word = all[ o + 3 ], thing = word & 255 | all[ o + 4 ] >>> 24 << 8;
	stand[ thing ] = true;
	const { hides, colour } = kinds[ thing ], much = hides * ( LEAST + ( word >>> 16 & 255 ) / 255 * ( MOST - LEAST ) ) ** 2 / step ** 2;
	const x = ( at[ o ] + size / 2 ) / step - 0.5, z = ( at[ o + 2 ] + size / 2 ) / step - 0.5, i = Math.floor( x ), j = Math.floor( z );
	for ( let k = 0; k < 4; k ++ ) {

		const a = i + ( k & 1 ), b = j + ( k >> 1 );
		if ( a < 0 || b < 0 || a >= COVER || b >= COVER ) continue;
		const share = much * ( k & 1 ? x - i : 1 - x + i ) * ( k >> 1 ? z - j : 1 - z + j ), to = ( b * COVER + a ) * 4;
		for ( let c = 0; c < 3; c ++ ) sums[ to + c ] += colour[ c ] * share;
		sums[ to + 3 ] += share;

	}

}
const out = new Uint8Array( COVER * COVER * 4 ), byte = ( v ) => Math.round( Math.min( 1, Math.max( 0, v ) ) * 255 ), written = ( v ) => v <= 0.0031308 ? v * 12.92 : 1.055 * v ** ( 1 / 2.4 ) - 0.055;
// ( where there is none lies the mean colour: what is blended on the way to such a place is of the right green to the last )
const total = [ 0, 1, 2, 3 ].map( ( c ) => { let sum = 0; for ( let o = c; o < sums.length; o += 4 ) sum += sums[ o ]; return sum; } );
let green = 0, covered = 0;
for ( let o = 0; o < out.length; o += 4 ) {

	const much = sums[ o + 3 ];
	for ( let c = 0; c < 3; c ++ ) out[ o + c ] = byte( written( much ? sums[ o + c ] / much : total[ c ] / total[ 3 ] ) );
	if ( ! much ) continue;
	out[ o + 3 ] = byte( 1 - Math.exp( - much ) );
	green ++;
	covered += out[ o + 3 ] / 255;

}
writeFileSync( path.join( world, 'cover.bin' ), out );
console.log( things.map( ( t, k ) => [ t.name, kinds[ k ] ] ).filter( ( [ , k ], i ) => k.hides && stand[ i ] ).map( ( [ n, k ] ) => `${ n } hides ${ k.hides.toFixed( 2 ) } m2` ).join( ', ' ) );
console.log( `${ name }: small plants on ${ ( 100 * green / COVER ** 2 ).toFixed( 1 ) } % of the places, hiding ${ ( 100 * covered / green ).toFixed( 0 ) } % of the ground there` );
