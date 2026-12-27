// Grows an area of a recipe with a pool of worker threads: the world once, then each part of the
// ground in whichever worker is free. The parts do not know of each other, so the order is no matter.
//
// `growArea( recipe, area, options )` gives { world, parts }; `area` is { x0, z0, x1, z1 } in metres.
// The first level is kept in artifacts/terrain/cache/ under a hash of the code and of the recipe's part in it.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { deserialize, serialize } from 'node:v8';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { growPart, growWorld, partsFor, settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { makers } from '../../packages/terrain/makers.ts';

const ROOT = new URL( '../../', import.meta.url ).pathname, CACHE = `${ ROOT }artifacts/terrain/cache`;

/** The same thing with every array of numbers in it in memory that worker threads share. */
export function share( v ) {

	if ( ArrayBuffer.isView( v ) ) {

		const s = new v.constructor( new SharedArrayBuffer( v.byteLength ) );
		s.set( v );
		return s;

	}
	if ( Array.isArray( v ) ) return v.map( share );
	return v && typeof v === 'object' ? Object.fromEntries( Object.entries( v ).map( ( [ k, e ] ) => [ k, share( e ) ] ) ) : v;

}

function keyOf( { seed, size, start, rock, lays, laws, levels } ) {

	const h = createHash( 'sha1' ).update( JSON.stringify( [ seed, size, start, rock, lays, laws.sea, levels[ 0 ] ] ) );
	for ( const d of [ 'kernel', 'processes', 'rocks' ] ) for ( const f of readdirSync( `${ ROOT }packages/terrain/${ d }` ).sort() ) h.update( readFileSync( `${ ROOT }packages/terrain/${ d }/${ f }` ) );
	return h.digest( 'hex' ).slice( 0, 12 );

}

export function growFirst( recipe ) {

	const file = `${ CACHE }/${ keyOf( recipe ) }.bin`;
	let kept;
	if ( existsSync( file ) ) kept = deserialize( readFileSync( file ) );
	else {

		const { chart, parts } = growWorld( recipe, makers );
		kept = { chart, parts };
		mkdirSync( CACHE, { recursive: true } );
		writeFileSync( file, serialize( kept ) );

	}
	const { chart, parts } = share( kept );
	return { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts };

}

export async function growArea( recipe, area, { threads = Math.max( 1, availableParallelism() - 1 ) } = {} ) {

	const world = growFirst( recipe ), parts = [], size = new Map();
	// the largest first, so that the last to finish is a small one
	for ( const id of world.parts ) size.set( id, ( size.get( id ) ?? 0 ) + 1 );
	const queue = partsFor( world, area ).sort( ( a, b ) => size.get( b ) - size.get( a ) );
	await Promise.all( Array.from( { length: Math.min( threads, queue.length ) }, () => new Promise( ( done, fail ) => {

		const w = new Worker( new URL( import.meta.url ), { workerData: { grow: recipe, chart: world.chart, parts: world.parts } } );
		const next = () => queue.length ? w.postMessage( queue.shift() ) : w.terminate().then( done );
		w.on( 'message', ( m ) => { if ( m.id !== undefined ) parts.push( m ); next(); } );
		w.on( 'error', fail );

	} ) ) );
	return { world, parts: parts.sort( ( a, b ) => a.id - b.id ) };

}

if ( ! isMainThread && workerData?.grow ) {

	const { grow: recipe, chart, parts } = workerData, world = { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts };
	parentPort.on( 'message', ( id ) => parentPort.postMessage( growPart( world, id ) ) );
	parentPort.postMessage( {} );

}
