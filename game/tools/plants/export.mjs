// Writes grown plants as raw arrays for Blender: export.mjs <out> [--variants <file.json>] [--jobs <n>] <plant>[~<variant>]:<seed> …
//
// One folder a plant and seed: plant.bin with every array one after another, and plant.json: where
// each array lies in it (`mesh`; `kinds` and `placed` for what repeats, as Repeats in GrownMesh.ts
// lays it out), the surfaces, height, footprint and triangles; `shines`: what a small patch of each
// surface that has a light of its own sends out on the mean, at each of the ages (Glow.ts). The
// surfaces' painted sheets go to sheets/ as 16-bit PNGs.
// A variant is a plant with some numbers changed, for comparing several in one shot:
// { "<plant>": { "<variant>": { "rings.0.member.count": 140 } } }. The path `detail` is a share of the
// rows, columns, steps and sides everything in it is built of, for a plant that only stands behind.
// What is already written for the same numbers, seed and code is kept; the rest is grown, `n` plants at
// once, each in a process of its own.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync, writeSync } from 'node:fs';
import zlib from 'node:zlib';
import { join } from 'node:path';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { FLORA } = await import( `${ root }../game/content/plants/index.ts` );
const { growPlant } = await import( `${ root }render/vegetation/grown/Grown.ts` );
const { PLACE } = await import( `${ root }render/vegetation/grown/GrownMesh.ts` );
const { paintBlade, paintRind } = await import( `${ root }render/vegetation/grown/Paint.ts` );
const { meanGlow } = await import( `${ root }render/vegetation/grown/Glow.ts` );
const { float32Of } = await import( `${ root }render/util/Growing.ts` );

function png16( { width, height, data } ) {

	const chunk = ( type, body ) => {

		const head = Buffer.alloc( 8 ), tail = Buffer.alloc( 4 );
		head.writeUInt32BE( body.length, 0 );
		head.write( type, 4, 'latin1' );
		tail.writeUInt32BE( zlib.crc32( Buffer.concat( [ Buffer.from( type, 'latin1' ), body ] ) ), 0 );
		return Buffer.concat( [ head, body, tail ] );

	};
	const ihdr = Buffer.alloc( 13 ), raw = Buffer.alloc( ( width * 8 + 1 ) * height );
	ihdr.writeUInt32BE( width, 0 );
	ihdr.writeUInt32BE( height, 4 );
	ihdr[ 8 ] = 16;
	ihdr[ 9 ] = 6;
	// (a sheet's rows run from the foot up, a PNG's from the top down)
	for ( let y = 0; y < height; y ++ ) for ( let x = 0; x < width * 4; x ++ ) raw.writeUInt16BE( Math.round( data[ ( height - 1 - y ) * width * 4 + x ] * 65535 ), y * ( width * 8 + 1 ) + 1 + x * 2 );
	return Buffer.concat( [ Buffer.from( [ 137, 80, 78, 71, 13, 10, 26, 10 ] ), chunk( 'IHDR', ihdr ), chunk( 'IDAT', zlib.deflateSync( raw, { level: 2 } ) ), chunk( 'IEND', Buffer.alloc( 0 ) ) ] );

}

/** Everything in `at` built of `share` of its rows, columns, steps and sides. */
function coarsen( at, share ) {

	if ( at === null || typeof at !== 'object' ) return;
	for ( const [ k, least, even ] of [ [ 'rows', 3 ], [ 'columns', 2, true ], [ 'steps', 5 ], [ 'sides', 4 ] ] ) if ( typeof at[ k ] === 'number' ) at[ k ] = Math.min( at[ k ], Math.max( least, even ? 2 * Math.round( at[ k ] * share / 2 ) : Math.round( at[ k ] * share ) ) );
	Object.values( at ).forEach( ( q ) => coarsen( q, share ) );

}

/** `numbers` with the values at the dotted paths replaced. */
function changed( numbers, changes ) {

	const out = structuredClone( numbers );
	for ( const [ path, value ] of Object.entries( changes ) ) {

		if ( path === 'detail' ) {

			coarsen( out, value );
			continue;

		}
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
const changes = option( '--variants' ), jobs = Number( option( '--jobs' ) ?? 1 ), variants = changes ? JSON.parse( readFileSync( changes, 'utf8' ) ) : {};
const sheets = join( out, 'sheets' ), hash = ( ...parts ) => createHash( 'sha1' ).update( parts.join( '\n' ) ).digest( 'hex' ).slice( 0, 12 );
const grown = join( root, 'render/vegetation/grown' ), files = readdirSync( grown ).filter( ( f ) => f.endsWith( '.ts' ) ).sort();
// (what only its surfaces are made of changes no shape)
const code = hash( ...files.filter( ( f ) => ! [ 'Paint.ts', 'Surface.ts', 'Glow.ts' ].includes( f ) ).map( ( f ) => readFileSync( join( grown, f ), 'utf8' ) ) ), brush = hash( ...[ 'Paint.ts', 'Tiled.ts' ].map( ( f ) => readFileSync( join( grown, f ), 'utf8' ) ) );
mkdirSync( sheets, { recursive: true } );

/** What a wanted plant takes: its numbers, its painted sheets, and whether what is written is still right. */
function known( want ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), base = FLORA[ name ];
	if ( ! base ) throw new Error( `no plant '${ name }' (${ Object.keys( FLORA ).join( ', ' ) })` );
	const numbers = variant ? changed( base, variants[ name ]?.[ variant ] ?? ( () => { throw new Error( `no variant ${ key }` ); } )() ) : base;
	const { surfaces, ...form } = numbers, dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'plant.json' );
	const painted = {}, shines = {}, paint = ( s ) => s.kind === 'sheet' ? paintBlade( s.paint, 7 ) : paintRind( s.paint, 7 );
	for ( const [ surface, s ] of Object.entries( surfaces ) ) {

		const file = `${ s.kind }-${ hash( JSON.stringify( s.paint ), brush ) }.png`;
		if ( ! existsSync( join( sheets, file ) ) ) {

			// (whole or not at all: several exports may run at once)
			const part = join( sheets, `${ file }.${ process.pid }` );
			writeFileSync( part, png16( paint( s ) ) );
			renameSync( part, join( sheets, file ) );

		}
		painted[ surface ] = file;
		if ( s.glow ) shines[ surface ] = meanGlow( s, paint( s ) );

	}
	const stamp = hash( JSON.stringify( form ), code, seed ), before = existsSync( about ) ? JSON.parse( readFileSync( about, 'utf8' ) ) : null, bin = join( dir, 'plant.bin' );
	return { want, name, seed, numbers, surfaces, painted, shines, dir, about, stamp, before, stale: before?.stamp !== stamp, size: existsSync( bin ) ? statSync( bin ).size : 0 };

}

/** Grows one plant and writes it. */
function write( { want, name, seed, numbers, surfaces, painted, shines, dir, about, stamp } ) {

	const t0 = performance.now(), plant = growPlant( numbers, Number( seed ) );
	mkdirSync( dir, { recursive: true } );
	for ( const old of readdirSync( dir ) ) if ( old.endsWith( '.bin' ) ) rmSync( join( dir, old ) );
	// (every array lies in one file, one after another; `plant.json` says where each begins, in bytes, and its length)
	const chunks = [];
	let end = 0;
	const lay = ( array ) => {

		chunks.push( array );
		end += array.byteLength;
		return [ end - array.byteLength, array.length ];

	};
	const lie = ( mesh ) => Object.fromEntries( Object.entries( mesh.arrays() ).map( ( [ surface, a ] ) => [ surface, Object.fromEntries( Object.entries( a ).map( ( [ k, array ] ) => [ k, lay( array ) ] ) ) ] ) );
	const count = ( laid ) => Object.fromEntries( Object.entries( laid ).map( ( [ surface, a ] ) => [ surface, a.index[ 1 ] / 3 ] ) );
	const { repeats } = plant.mesh, mesh = lie( plant.mesh ), kinds = repeats.kinds.map( lie ), placed = repeats.placed.length > 0 ? lay( float32Of( repeats.placed ) ) : null, triangles = count( mesh );
	const file = openSync( join( dir, 'plant.bin' ), 'w' );
	for ( const array of chunks ) writeSync( file, array );
	closeSync( file );
	writeFileSync( about, JSON.stringify( { name, seed: Number( seed ), stamp, height: plant.height, footprint: plant.footprint, triangles, mesh, kinds, placed, surfaces, sheets: painted, shines } ) );
	console.log( `${ want } ${ plant.height.toFixed( 2 ) } m high, ${ plant.footprint.toFixed( 2 ) } m round, ${ JSON.stringify( triangles ) }${ placed ? `, ${ placed[ 1 ] / PLACE } times one of ${ kinds.length } kinds (${ kinds.reduce( ( sum, k ) => sum + Object.values( count( k ) ).reduce( ( a, b ) => a + b, 0 ), 0 ) } triangles)` : '' }, ${ Math.round( performance.now() - t0 ) } ms` );

}

const all = [ ...new Set( args ) ].map( known ), stale = all.filter( ( q ) => q.stale ).sort( ( a, b ) => b.size - a.size );
for ( const q of all ) if ( ! q.stale ) writeFileSync( q.about, JSON.stringify( { ...q.before, surfaces: q.surfaces, sheets: q.painted, shines: q.shines } ) );
if ( jobs <= 1 || stale.length <= 1 ) stale.forEach( write );
else {

	// (the largest first, by what they weighed the last time)
	const next = () => stale.length === 0 ? null : new Promise( ( done, fail ) => {

		const { want } = stale.shift();
		spawn( process.execPath, [ ...process.execArgv, process.argv[ 1 ], out, ...( changes ? [ '--variants', changes ] : [] ), want ], { stdio: 'inherit' } ).on( 'exit', ( bad ) => bad ? fail( new Error( `${ want } did not grow` ) ) : done( next() ) );

	} );
	await Promise.all( Array.from( { length: jobs }, next ) );

}
