// Writes grown plants as raw arrays for Blender: export.mjs <out> [--variants <file.json>] <plant>[~<variant>]:<seed> …
//
// One folder a plant and seed: plant.bin with every array one after another, and plant.json: where
// each array lies in it (`mesh`; `kinds` and `placed` for what repeats, as Repeats in GrownMesh.ts
// lays it out), the surfaces, height, footprint and triangles. The surfaces' painted sheets go to
// sheets/ as 16-bit PNGs.
// A variant is a plant with some numbers changed, for comparing several in one shot:
// { "<plant>": { "<variant>": { "rings.0.member.count": 140 } } }.
// What is already written for the same numbers, seed and code is kept.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import zlib from 'node:zlib';
import { join } from 'node:path';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { FLORA } = await import( `${ root }island/flora/index.ts` );
const { growPlant } = await import( `${ root }render/vegetation/grown/Grown.ts` );
const { PLACE } = await import( `${ root }render/vegetation/grown/GrownMesh.ts` );
const { paintBlade, paintRind } = await import( `${ root }render/vegetation/grown/Paint.ts` );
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

/** `numbers` with the values at the dotted paths replaced. */
function changed( numbers, changes ) {

	const out = structuredClone( numbers );
	for ( const [ path, value ] of Object.entries( changes ) ) {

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

const args = process.argv.slice( 2 ), out = args.shift(), variants = args[ 0 ] === '--variants' ? JSON.parse( readFileSync( args.splice( 0, 2 )[ 1 ], 'utf8' ) ) : {};
const sheets = join( out, 'sheets' ), hash = ( ...parts ) => createHash( 'sha1' ).update( parts.join( '\n' ) ).digest( 'hex' ).slice( 0, 12 );
const grown = join( root, 'render/vegetation/grown' ), files = readdirSync( grown ).filter( ( f ) => f.endsWith( '.ts' ) ).sort();
const code = hash( ...files.filter( ( f ) => f !== 'Paint.ts' && f !== 'Surface.ts' ).map( ( f ) => readFileSync( join( grown, f ), 'utf8' ) ) ), brush = hash( ...[ 'Paint.ts', 'Tiled.ts' ].map( ( f ) => readFileSync( join( grown, f ), 'utf8' ) ) );
mkdirSync( sheets, { recursive: true } );
for ( const want of args ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), base = FLORA[ name ];
	if ( ! base ) throw new Error( `no plant '${ name }' (${ Object.keys( FLORA ).join( ', ' ) })` );
	const numbers = variant ? changed( base, variants[ name ]?.[ variant ] ?? ( () => { throw new Error( `no variant ${ key }` ); } )() ) : base;
	const { surfaces, ...form } = numbers, dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'plant.json' );
	const painted = {};
	for ( const [ surface, s ] of Object.entries( surfaces ) ) {

		const file = `${ s.kind }-${ hash( JSON.stringify( s.paint ), brush ) }.png`;
		if ( ! existsSync( join( sheets, file ) ) ) {

			// (whole or not at all: several exports may run at once)
			const part = join( sheets, `${ file }.${ process.pid }` );
			writeFileSync( part, png16( s.kind === 'sheet' ? paintBlade( s.paint, 7 ) : paintRind( s.paint, 7 ) ) );
			renameSync( part, join( sheets, file ) );

		}
		painted[ surface ] = file;

	}
	const stamp = hash( JSON.stringify( form ), code, seed ), before = existsSync( about ) ? JSON.parse( readFileSync( about, 'utf8' ) ) : null;
	if ( before?.stamp === stamp ) {

		writeFileSync( about, JSON.stringify( { ...before, surfaces, sheets: painted } ) );
		continue;

	}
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
	writeFileSync( about, JSON.stringify( { name, seed: Number( seed ), stamp, height: plant.height, footprint: plant.footprint, triangles, mesh, kinds, placed, surfaces, sheets: painted } ) );
	console.log( `${ want } ${ plant.height.toFixed( 2 ) } m high, ${ plant.footprint.toFixed( 2 ) } m round, ${ JSON.stringify( triangles ) }${ placed ? `, ${ placed[ 1 ] / PLACE } times one of ${ kinds.length } kinds (${ kinds.reduce( ( sum, k ) => sum + Object.values( count( k ) ).reduce( ( a, b ) => a + b, 0 ), 0 ) } triangles)` : '' }, ${ Math.round( performance.now() - t0 ) } ms` );

}
