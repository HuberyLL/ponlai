// Grows an area of a recipe with a pool of worker threads: the world once, then each part of the
// ground in whichever worker is free. The parts do not know of each other, so the order is no matter.
//
// `growArea( recipe, area, options )` gives { world, parts }; `area` is { x0, z0, x1, z1 } in metres.
// The first level is kept in artifacts/terrain/cache/ under a hash of the code and of the recipe's part in it, and so are the
// parts of a world that is grown bit by bit, by `partsOf( world )`. Where a world has lands ( packages/terrain/kernel/lands.ts )
// each is kept by itself, under a hash of what has to do with it: what is changed in one leaves the others' as they are. The
// threads that are over help those that grow the lands ( crew.mjs ), and what took a process long is kept as well, as `.done`.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { deserialize, serialize } from 'node:v8';
import { isMainThread, parentPort, threadId, Worker, workerData } from 'node:worker_threads';
import { growLand, growPart, growWorld, partsFor, settingOf } from '../../packages/terrain/kernel/evaluate.ts';
import { joinLands } from '../../packages/terrain/kernel/joined.ts';
import { chartOfLand, recipeOf } from '../../packages/terrain/kernel/lands.ts';
import { makers } from '../../packages/terrain/makers.ts';
import { newCrew } from './crew.mjs';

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

const code = ( d, f ) => readFileSync( `${ ROOT }packages/terrain/${ d }/${ f }` );
/** What the first so many levels of a recipe come from: its part in them, and the code but for the processes that they do not name. */
function keyOf( { seed, size, start, rock, lays, laws, levels }, many = 1 ) {

	const h = createHash( 'sha1' ).update( JSON.stringify( [ seed, size, start, rock, lays, laws.sea, ...( laws.dry ? [ laws.dry ] : [] ), ...levels.slice( 0, many ) ] ) ), acts = ( some ) => new Set( some.flatMap( ( l ) => l.eras.flatMap( ( e ) => e.acts.map( ( a ) => `${ a.do }.ts` ) ) ) ), own = acts( levels.slice( 0, many ) );
	// ( with a process goes what it has from others )
	for ( const f of own ) for ( const [ , more ] of code( 'processes', f ).toString().matchAll( /from '\.\/(\w+\.ts)'/g ) ) own.add( more );
	// ( nor is it asked how what they leave is put together and looked at place by place )
	for ( const d of [ 'kernel', 'processes', 'rocks' ] ) for ( const f of readdirSync( `${ ROOT }packages/terrain/${ d }` ).sort() ) if ( d === 'processes' ? own.has( f ) : f !== 'ground.ts' && f !== 'joined.ts' ) h.update( code( d, f ) );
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

/**
 * Keeps on the disk what a process took long over ( Keeper in packages/terrain/kernel/types.ts ), under a hash of all that it was
 * done from and of the code: the first of `from` is the name of the process.
 */
const keeper = {
	again( from, work ) {

		const h = createHash( 'sha1' );
		for ( const f of readdirSync( `${ ROOT }packages/terrain/kernel` ).sort() ) h.update( code( 'kernel', f ) );
		h.update( code( 'processes', `${ from[ 0 ] }.ts` ) );
		for ( const v of from ) h.update( ArrayBuffer.isView( v ) ? new Uint8Array( v.buffer, v.byteOffset, v.byteLength ) : JSON.stringify( v ) );
		const file = `${ CACHE }/${ h.digest( 'hex' ).slice( 0, 12 ) }.done`;
		if ( existsSync( file ) ) return kept( file );
		const done = work();
		keep( file, done );
		return done;

	},
};

/** What the lands of a recipe are kept under. Where the cells of one lie hangs on the outlines up to its own. */
export function keysOfLands( recipe, lands = recipe.lands.map( ( _, k ) => recipeOf( recipe, makers, k ) ) ) {

	return lands.map( ( near, k ) => createHash( 'sha1' ).update( keyOf( near ) + JSON.stringify( recipe.lands.slice( 0, k + 1 ).map( ( l ) => l.within ?? null ) ) ).digest( 'hex' ).slice( 0, 12 ) );

}

/** how many threads a land is worth at the least where there are many to grow, and at the most where there is one: a part of the work has to be done one cell after another */
const WORTH = [ 3, 8 ];
/** Has the lands of a recipe that are not kept yet grown by worker threads, and puts them together: all of them, or `only` those of some names. `told` hears of each once it is there. */
async function growLands( recipe, { threads = Math.max( 1, availableParallelism() - 2 ), told = () => {}, only = null } ) {

	const lands = recipe.lands.map( ( _, k ) => recipeOf( recipe, makers, k ) ), keys = keysOfLands( recipe, lands ), files = keys.map( ( key ) => `${ CACHE }/${ key }.land` ), wanted = ( k ) => ! only || only.includes( recipe.lands[ k ].name ), t0 = Date.now(), wide = lands.map( ( _, k ) => existsSync( files[ k ] ) || ! wanted( k ) ? 0 : chartOfLand( recipe, k, 1024 ).part.reduce( ( n, p ) => n + ( p === 0 ), 0 ) );
	// ( the widest first, so that none is left to be waited for at the end )
	const queue = [ ...wide.keys() ].filter( ( k ) => wide[ k ] ).sort( ( a, b ) => wide[ b ] - wide[ a ] ), side = Math.min( queue.length, Math.max( 1, Math.floor( threads / WORTH[ 0 ] ) ) ), helpers = Math.max( 0, Math.min( WORTH[ 1 ], Math.floor( threads / side ) ) - 1 );
	mkdirSync( CACHE, { recursive: true } );
	await Promise.all( Array.from( { length: side }, () => new Promise( ( done, fail ) => {

		const w = new Worker( new URL( import.meta.url ), { workerData: { land: recipe, lands, files, helpers } } );
		const next = () => queue.length ? w.postMessage( queue.shift() ) : w.terminate().then( done );
		w.on( 'message', ( k ) => { if ( k !== null ) told( recipe.lands[ k ].name, ( Date.now() - t0 ) / 1000 ); next(); } );
		w.on( 'error', fail );

	} ) ) );
	// ( of a few lands no more of the world is put together than the square that they lie in )
	let square = null;
	if ( only ) {

		const all = files.filter( ( _, k ) => wanted( k ) ).map( ( file ) => kept( file ).chart ), i0 = Math.min( ...all.map( ( c ) => c.i0 ) ), j0 = Math.min( ...all.map( ( c ) => c.j0 ) );
		square = [ i0, j0, Math.max( ...all.map( ( c ) => Math.max( c.i0 + c.w - i0, c.j0 + c.h - j0 ) ) ) ];

	}
	const { chart, parts, of } = joinLands( recipe, lands.length, ( k ) => wanted( k ) ? kept( files[ k ] ) : null, ( bytes ) => new SharedArrayBuffer( bytes ), square );
	return { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts, of, lands, keys };

}

/** The first level of a recipe, from the disk if it has been grown before. */
export async function growFirst( recipe, options = {} ) {

	if ( recipe.lands ) return growLands( recipe, options );
	const file = `${ CACHE }/${ keyOf( recipe ) }.first`;
	if ( ! existsSync( file ) ) {

		const { chart, parts } = growWorld( recipe, makers );
		mkdirSync( CACHE, { recursive: true } );
		keep( file, { chart, parts } );

	}
	const { chart, parts } = kept( file );
	return { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts };

}

/** how many cells round one that has changed its parts may tell of it */
const TOLD = 3;
/** a heap of names of what a first level tells of each cell */
const TELLS = [ 'rock', 'flow', 'pool', 'loose', 'fixed', 'sinks', 'to' ];
/**
 * Where a world's first level is another than one of the same lands that was kept under `keys`: 1 for each cell of a part that is
 * no longer the same. Null where that cannot be told, as nothing is kept of it any more.
 */
export function changedSince( { keys, chart: { cell, i0, j0, w, h }, parts }, was ) {

	const changed = new Uint8Array( w * h ), old = was.map( ( key, k ) => key === keys[ k ] ? null : `${ CACHE }/${ key }.land` );
	if ( was.length !== keys.length || old.some( ( file ) => file && ! existsSync( file ) ) ) return null;
	const mark = ( i, j ) => { for ( let b = Math.max( 0, j - TOLD ); b <= Math.min( h - 1, j + TOLD ); b ++ ) for ( let a = Math.max( 0, i - TOLD ); a <= Math.min( w - 1, i + TOLD ); a ++ ) changed[ b * w + a ] = 1; };
	old.forEach( ( file, k ) => {

		if ( ! file ) return;
		const a = kept( file ), b = kept( `${ CACHE }/${ keys[ k ] }.land` ), { chart: c } = b, di = c.i0 - i0, dj = c.j0 - j0;
		if ( [ 'i0', 'j0', 'w', 'h' ].some( ( n ) => a.chart[ n ] !== c[ n ] ) || a.owns.some( ( o, q ) => o !== b.owns[ q ] ) || a.chart.laid.length !== c.laid.length ) { for ( const { chart: { i0: u, j0: v, w: m }, owns } of [ a, b ] ) owns.forEach( ( o, q ) => { if ( o ) changed[ ( Math.floor( q / m ) + v - j0 ) * w + q % m + u - i0 ] = 1; } ); return; }
		const pairs = [ ...TELLS.map( ( n ) => [ a.chart[ n ], c[ n ] ] ), ...c.laid.map( ( l, q ) => [ a.chart.laid[ q ].floor, l.floor ] ) ];
		for ( let q = 0; q < b.owns.length; q ++ ) if ( b.owns[ q ] && pairs.some( ( [ p, r ] ) => p[ q ] !== r[ q ] ) ) mark( q % c.w + di, Math.floor( q / c.w ) + dj );
		// ( and what lies in the rock or stands in bowls, by where it is )
		const lines = ( { hollows, bowls } ) => new Map( [ ...hollows.map( ( { line } ) => [ line.join(), Array.from( { length: line.length / 6 }, ( _, p ) => [ line[ p * 6 ], line[ p * 6 + 2 ], line[ p * 6 + 3 ] ] ) ] ), ...bowls.map( ( b ) => [ JSON.stringify( b ), [ b.a, b.b, b.out, b.to ].map( ( [ x, z ] ) => [ x, z, b.half ] ) ] ) ] );
		const [ own, now ] = [ lines( a.chart ), lines( c ) ];
		for ( const [ one, other ] of [ [ own, now ], [ now, own ] ] ) for ( const [ key, at ] of one ) if ( ! other.has( key ) ) for ( const [ x, z, r ] of at ) for ( let v = z - r; v <= z + r + cell; v += cell ) for ( let u = x - r; u <= x + r + cell; u += cell ) mark( Math.floor( u / cell ) - i0, Math.floor( v / cell ) - j0 );

	} );
	const ids = new Set();
	changed.forEach( ( c, q ) => { if ( c ) ids.add( parts[ q ] ); } );
	parts.forEach( ( id, q ) => { if ( ids.has( id ) ) changed[ q ] = 1; } );
	return changed;

}

/** how many cells over the border of a land its parts look at most */
const OVER = 24;
/** What the parts of a world are kept under, one name for each of its lands. They see a little of what lies over the border, at the bottom of the water there: that is in the name too. */
export function keysOfParts( world ) {

	if ( ! world.lands ) return [ keyOf( world.recipe, 2 ) ];
	const { of, keys, chart: { w, h, rock } } = world, hashes = world.lands.map( ( near, k ) => createHash( 'sha1' ).update( keyOf( near, 2 ) + keys[ k ] ) ), beyond = keys.map( () => [] );
	for ( let j = 0; j < h; j ++ ) for ( let i = 0; i < w; i ++ ) {

		// ( along the rows and down the columns, from each cell where one land goes over into another )
		const q = j * w + i;
		if ( i && of[ q ] !== of[ q - 1 ] ) for ( let d = 0; d < OVER; d ++ ) { if ( i + d < w ) beyond[ of[ q - 1 ] ].push( rock[ q + d ] ); if ( i - 1 - d >= 0 ) beyond[ of[ q ] ].push( rock[ q - 1 - d ] ); }
		if ( j && of[ q ] !== of[ q - w ] ) for ( let d = 0; d < OVER; d ++ ) { if ( j + d < h ) beyond[ of[ q - w ] ].push( rock[ q + d * w ] ); if ( j - 1 - d >= 0 ) beyond[ of[ q ] ].push( rock[ q - ( 1 + d ) * w ] ); }

	}
	return hashes.map( ( h, k ) => h.update( new Uint8Array( Float64Array.from( beyond[ k ] ).buffer ) ).digest( 'hex' ).slice( 0, 12 ) );

}

/**
 * The parts of a world, each grown when it is first asked for and kept on the disk beside the first level: for one so large that all
 * of them at once are too much to hold. Workers may ask side by side; a part comes out the same whoever grows it.
 */
export function partsOf( world, most = 48 ) {

	const held = new Map();
	let dirs = null;
	return ( id ) => {

		// ( not before one is asked for: it takes a look at every border of the world )
		if ( ! dirs ) { dirs = keysOfParts( world ).map( ( key ) => `${ CACHE }/${ key }` ); for ( const dir of dirs ) mkdirSync( dir, { recursive: true } ); }
		let part = held.get( id );
		if ( part ) held.delete( id );
		else {

			const file = `${ dirs[ world.of?.[ id ] ?? 0 ] }/${ id }.bin`;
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

/** An area's ground. Of a world of lands `only` those of some names are grown, if the area lies in them. */
export async function growArea( recipe, area, { threads = Math.max( 1, availableParallelism() - 1 ), only = null } = {} ) {

	const world = await growFirst( recipe, { threads, only } ), parts = [], size = new Map();
	// the largest first, so that the last to finish is a small one
	for ( const id of world.parts ) size.set( id, ( size.get( id ) ?? 0 ) + 1 );
	const queue = partsFor( world, area ).sort( ( a, b ) => size.get( b ) - size.get( a ) );
	await Promise.all( Array.from( { length: Math.min( threads, queue.length ) }, () => new Promise( ( done, fail ) => {

		const w = new Worker( new URL( import.meta.url ), { workerData: { grow: recipe, chart: world.chart, parts: world.parts, of: world.of, lands: world.lands } } );
		const next = () => queue.length ? w.postMessage( queue.shift() ) : w.terminate().then( done );
		w.on( 'message', ( m ) => { if ( m.id !== undefined ) parts.push( m ); next(); } );
		w.on( 'error', fail );

	} ) ) );
	return { world, parts: parts.sort( ( a, b ) => a.id - b.id ) };

}

if ( ! isMainThread && workerData?.grow ) {

	const { grow: recipe, chart, parts, of, lands } = workerData, world = { recipe, makers, set: settingOf( recipe, makers, chart ), chart, parts, of, lands };
	parentPort.on( 'message', ( id ) => parentPort.postMessage( growPart( world, id ) ) );
	parentPort.postMessage( {} );

}

if ( ! isMainThread && workerData?.land ) {

	const { land: recipe, lands, files, helpers } = workerData, crew = helpers ? newCrew( helpers ) : undefined;
	parentPort.on( 'message', ( k ) => { crew?.knows( lands[ k ] ); const { chart, parts, owns } = growLand( recipe, lands[ k ], makers, k, crew, keeper ); keep( files[ k ], { chart: { ...chart, order: null, low: null, tired: null }, parts, owns } ); parentPort.postMessage( k ); } );
	parentPort.postMessage( null );

}
