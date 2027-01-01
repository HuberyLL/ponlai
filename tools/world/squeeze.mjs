#!/usr/bin/env node
// Makes a cooked world small enough to be sent over a network.
//
// Usage:
//   node tools/world/squeeze.mjs <world> [--threads=n]     the world is a folder of artifacts/world
//   node tools/world/squeeze.mjs <world> --lists           only what a page reads whole, anew: enough when another tool has written one of those files again
//   node tools/world/squeeze.mjs <world> --check=n         undoes n tiles spread over one that is squeezed already, and says how far each is from what it was
//
// Reads artifacts/world/<world>/ and writes beside it tiles.small, where each tile stands by itself ( packages/world/land/squeezed.ts ), and what a page
// reads whole, each file as <name>.small ( packages/world/land/sent.ts ); places.list, one of these, tells where each tile lies and how long it is, in the
// order of tiles.list. A page asks for the tiles round its eye by that, a part of the file at a time, from any host that answers such
// requests. To be called when all else of the world is there ( cook.mjs, plant.mjs, tides.mjs, soil.mjs ). Needs no graphics card.
import '../kit/help.mjs';
import '../kit/qos.mjs';
import { closeSync, createWriteStream, existsSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { bytesOf, readTiles, riseOf, VERTEX } from '../../packages/world/land/format.ts';
import { got, sent } from '../../packages/world/land/sent.ts';
import { opened, squeezed } from '../../packages/world/land/squeezed.ts';

const listOf = ( dir ) => readTiles( new Float64Array( new Uint8Array( readFileSync( `${ dir }tiles.list` ) ).buffer ) ), plainOf = ( { level } ) => riseOf( { level, low: 0, high: 0 } );
/** the files that a page reads whole, but the list of the tiles' places that is made here */
const filesOf = ( dir, name ) => ( { maps: `${ dir }maps.bin`, above: `${ dir }above.bin`, rivers: `${ dir }rivers.bin`, 'tiles.list': `${ dir }tiles.list`, soil: `${ dir }soil.bin`, tides: new URL( `../../artifacts/world/tides/${ name }.bin`, import.meta.url ).pathname } ), bytesIn = ( f ) => new Uint8Array( readFileSync( f ) ).buffer;
const placesIn = ( dir ) => new Float64Array( got( 'places.list', new Uint8Array( inflateRawSync( readFileSync( `${ dir }places.list.small` ) ) ).buffer ) );
const tileAt = ( file, t ) => { const b = new Uint8Array( bytesOf( t ) ); readSync( file, b, 0, b.length, t.at ); return b.buffer; };

if ( ! isMainThread ) {

	const { dir } = workerData, file = openSync( `${ dir }tiles.bin` ), tiles = listOf( dir );
	parentPort.on( 'message', ( k ) => {

		if ( k < 0 ) { closeSync( file ); process.exit( 0 ); }
		const t = tiles[ k ], out = new Uint8Array( deflateRawSync( squeezed( t, tileAt( file, t ) ), { level: 7 } ) );
		parentPort.postMessage( { k, out }, [ out.buffer ] );

	} );

} else {

	const args = process.argv.slice( 2 ), name = args.find( ( a ) => ! a.startsWith( '--' ) ), given = Object.fromEntries( args.filter( ( a ) => a.startsWith( '--' ) ).map( ( a ) => a.slice( 2 ).split( '=' ) ) );
	if ( ! name ) { console.error( 'squeeze: which world? ( --help )' ); process.exit( 1 ); }
	const dir = new URL( `../../artifacts/world/${ name }/`, import.meta.url ).pathname, tiles = listOf( dir ), t0 = performance.now(), since = () => `${ ( ( performance.now() - t0 ) / 1000 ).toFixed( 1 ) } s`;
	if ( given.check ) {

		const places = placesIn( dir ), was = openSync( `${ dir }tiles.bin` ), is = openSync( `${ dir }tiles.small` ), many = Number( given.check );
		let far = 0, turned = 0, ms = 0, wrong = 0;
		for ( let q = 0; q < many; q ++ ) {

			const k = Math.floor( ( q + 0.5 ) / many * tiles.length ), t = tiles[ k ], own = tileAt( was, t ), small = new Uint8Array( places[ k * 2 + 1 ] );
			readSync( is, small, 0, small.length, places[ k * 2 ] );
			const packed = new Uint8Array( inflateRawSync( small ) ).buffer, t1 = performance.now(), got = opened( t, packed );
			ms += performance.now() - t1;
			// corner for corner, as the quads ask for them
			const a = new Uint32Array( own ), b = new Uint32Array( got ), p = new Uint16Array( own, t.vertices * VERTEX * 4 ), r = new Uint16Array( got, t.vertices * VERTEX * 4 ), up = riseOf( t ), step = plainOf( t ) / 4;
			for ( let c = 0; c < t.quads * 4; c ++ ) for ( const o of [ 0, 3 ] ) {

				const x = p[ c ] * VERTEX + o, y = r[ c ] * VERTEX + o, off = ( s, m, by ) => Math.abs( ( a[ x + s ] >>> m & 65535 ) - ( b[ y + s ] >>> m & 65535 ) ) * by;
				far = Math.max( far, ( off( 0, 0, step ) + off( 1, 0, step ) + off( 0, 16, up ) ) / ( 512 * step ) );
				turned = Math.max( turned, Math.abs( ( a[ x + 1 ] >>> 16 & 255 ) - ( b[ y + 1 ] >>> 16 & 255 ) ), Math.abs( ( a[ x + 1 ] >>> 24 ) - ( b[ y + 1 ] >>> 24 ) ) );
				if ( a[ x + 2 ] !== b[ y + 2 ] ) wrong ++;

			}

		}
		for ( const [ n, f ] of Object.entries( filesOf( dir, name ) ).filter( ( [ , f ] ) => existsSync( f ) ) ) {

			const a = bytesIn( f ), b = got( n, new Uint8Array( inflateRawSync( readFileSync( `${ dir }${ n }.small` ) ) ).buffer ), map = n === 'maps' || n === 'tides', p = map ? new Float32Array( a, 0, b.byteLength / 4 ) : new Uint8Array( a ), r = map ? new Float32Array( b ) : new Uint8Array( b );
			if ( r.length !== p.length || p.some( ( v, k ) => Math.abs( v - r[ k ] ) > ( map ? 1 / 63 : 0 ) ) ) { wrong ++; console.log( `${ n } is not the same` ); }

		}
		console.log( `${ many } tiles: no corner farther off than ${ far.toFixed( 3 ) } of a cell, nor turned by more than ${ turned } of 255; ${ wrong } wrong; ${ ( ms / many ).toFixed( 2 ) } ms each` );
		process.exit( wrong || far > 0.1 || turned > 2 ? 1 : 0 );

	}
	const lists = 'lists' in given, places = lists ? placesIn( dir ) : new Float64Array( tiles.length * 2 );
	if ( places.length !== tiles.length * 2 ) { console.error( `squeeze: ${ places.length / 2 } tiles are squeezed and ${ tiles.length } are there: without --lists` ); process.exit( 1 ); }
	const file = lists ? null : createWriteStream( `${ dir }tiles.small` );
	let next = 0, at = lists ? places.reduce( ( s, v, k ) => k % 2 ? s + v : s, 0 ) : 0;
	if ( file ) await Promise.all( Array.from( { length: Number( given.threads ?? Math.max( 1, availableParallelism() - 4 ) ) }, () => new Promise( ( done, fail ) => {

		const w = new Worker( new URL( import.meta.url ), { workerData: { dir } } ), ask = () => w.postMessage( next < tiles.length ? next ++ : - 1 );
		w.on( 'message', async ( { k, out } ) => {

			places[ k * 2 ] = at;
			places[ k * 2 + 1 ] = out.length;
			at += out.length;
			if ( ! file.write( out ) ) await new Promise( ( on ) => file.once( 'drain', on ) );
			ask();

		} );
		w.on( 'error', fail );
		w.on( 'exit', done );
		ask();

	} ) ) );
	if ( file ) await new Promise( ( done ) => file.end( done ) );
	let whole = 0;
	for ( const [ n, bytes ] of [ ...Object.entries( filesOf( dir, name ) ).filter( ( [ , f ] ) => existsSync( f ) ).map( ( [ n, f ] ) => [ n, bytesIn( f ) ] ), [ 'places.list', places.buffer ] ] ) {

		const small = deflateRawSync( sent( n, bytes ), { level: 9 } );
		whole += small.length;
		writeFileSync( `${ dir }${ n }.small`, small );

	}
	// ( from now on a page reads these )
	const world = JSON.parse( readFileSync( `${ dir }world.json`, 'utf8' ) );
	writeFileSync( `${ dir }world.json`, JSON.stringify( { ...world, squeezed: true }, null, '\t' ) );
	const was = tiles.reduce( ( s, t ) => s + bytesOf( t ), 0 );
	console.log( `${ since() }: ${ tiles.length } tiles, ${ ( was / 1e6 ).toFixed( 0 ) } MB are now ${ ( at / 1e6 ).toFixed( 0 ) }, ${ ( at / tiles.length / 1e3 ).toFixed( 1 ) } KB each; and ${ ( whole / 1e6 ).toFixed( 1 ) } MB are read first` );

}
