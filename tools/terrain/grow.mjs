// Grows an area of a recipe with a pool of worker threads: the world once, then each part of the
// ground in whichever worker is free. The parts do not know of each other, so the order is no matter.
//
// `growArea( recipe, area, options )` gives { world, parts }; `area` is { x0, z0, x1, z1 } in metres.
// The first level is kept in artifacts/terrain/cache/ under a hash of the code and of the recipe's part in it, and so are the
// parts of a world that is grown bit by bit, by `partsOf( world )`.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { deserialize, serialize } from 'node:v8';
import { isMainThread, parentPort, threadId, Worker, workerData } from 'node:worker_threads';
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

/** What the first so many levels of a recipe come from: its part in them, and the code but for the processes that only a later level has. */
function keyOf( { seed, size, start, rock, lays, laws, levels }, many = 1 ) {

	const h = createHash( 'sha1' ).update( JSON.stringify( [ seed, size, start, rock, lays, laws.sea, ...( laws.dry ? [ laws.dry ] : [] ), ...levels.slice( 0, many ) ] ) ), acts = ( some ) => new Set( some.flatMap( ( l ) => l.eras.flatMap( ( e ) => e.acts.map( ( a ) => `${ a.do }.ts` ) ) ) ), own = acts( levels.slice( 0, many ) ), later = acts( levels.slice( many ) );
	// ( nor is it asked how what they leave is put together and looked at place by place )
	for ( const d of [ 'kernel', 'processes', 'rocks' ] ) for ( const f of readdirSync( `${ ROOT }packages/terrain/${ d }` ).sort() ) if ( d === 'processes' ? own.has( f ) || ! later.has( f ) : f !== 'ground.ts' ) h.update( readFileSync( `${ ROOT }packages/terrain/${ d }/${ f }` ) );
	return h.digest( 'hex' ).slice( 0, 12 );

}

/** how much of a file is read or written at a time: no more than 2 GiB can be */
const PIECE = 2 ** 28;
/** A first level on the disk: how it is put together, with a number in place of each array, and then the arrays one after another. A wide world's are more than one file read or one buffer can hold. */
function keep( file, all ) {

	const arrays = [], numbered = ( v ) => {

		if ( ArrayBuffer.isView( v ) ) { arrays.push( v ); return { kept: v.constructor.name, length: v.length }; }
		if ( Array.isArray( v ) ) return v.map( numbered );
		return v && typeof v === 'object' ? Object.fromEntries( Object.entries( v ).map( ( [ k, e ] ) => [ k, numbered( e ) ] ) ) : v;

	};
	const head = serialize( numbered( all ) ), size = Buffer.alloc( 8 ), own = `${ file }.${ process.pid }`, to = openSync( own, 'w' );
	size.writeDoubleLE( head.length );
	for ( const a of [ size, head, ...arrays ] ) for ( let at = 0; at < a.byteLength; at += PIECE ) {

		const bytes = Buffer.from( a.buffer, a.byteOffset + at, Math.min( PIECE, a.byteLength - at ) );
		for ( let done = 0; done < bytes.length; ) done += writeSync( to, bytes, done );

	}
	closeSync( to );
	renameSync( own, file );

}
/** The same read again, its arrays at once in memory that worker threads share. */
function kept( file ) {

	const from = openSync( file, 'r' ), read = ( to ) => { for ( let at = 0; at < to.byteLength; ) { const n = readSync( from, to, at, Math.min( PIECE, to.byteLength - at ), null ); if ( ! n ) throw new Error( `${ file } ends too soon` ); at += n; } return to; };
	const filled = ( v ) => {

		if ( Array.isArray( v ) ) return v.map( filled );
		if ( ! v || typeof v !== 'object' ) return v;
		if ( ! ( 'kept' in v ) ) return Object.fromEntries( Object.entries( v ).map( ( [ k, e ] ) => [ k, filled( e ) ] ) );
		const of = globalThis[ v.kept ], memory = new SharedArrayBuffer( v.length * of.BYTES_PER_ELEMENT );
		read( new Uint8Array( memory ) );
		return new of( memory );

	};
	const all = filled( deserialize( read( Buffer.alloc( read( Buffer.alloc( 8 ) ).readDoubleLE() ) ) ) );
	closeSync( from );
	return all;

}

export function growFirst( recipe ) {

	const file = `${ CACHE }/${ keyOf( recipe ) }.first`;
	if ( ! existsSync( file ) ) {

		const { chart, parts } = growWorld( recipe, makers );
		mkdirSync( CACHE, { recursive: true } );
		keep( file, { chart, parts } );

	}
	const { chart, parts } = kept( file );
	return { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts };

}

/**
 * The parts of a world, each grown when it is first asked for and kept on the disk beside the first level: for one so large that all
 * of them at once are too much to hold. Workers may ask side by side; a part comes out the same whoever grows it.
 */
export function partsOf( world, most = 48 ) {

	const dir = `${ CACHE }/${ keyOf( world.recipe, 2 ) }`, held = new Map();
	mkdirSync( dir, { recursive: true } );
	return ( id ) => {

		let part = held.get( id );
		if ( part ) held.delete( id );
		else {

			const file = `${ dir }/${ id }.bin`;
			if ( existsSync( file ) ) part = deserialize( readFileSync( file ) );
			else {

				part = growPart( world, id );
				// ( under its name only once all of it is there )
				const own = `${ file }.${ process.pid }-${ threadId }`;
				writeFileSync( own, serialize( part ) );
				renameSync( own, file );

			}

		}
		held.set( id, part );
		if ( held.size > most ) held.delete( held.keys().next().value );
		return part;

	};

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
