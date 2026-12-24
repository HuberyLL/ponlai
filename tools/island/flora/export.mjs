// Writes grown plants as raw arrays for Blender: export.mjs <out> [--variants <file.json>] <plant>[~<variant>]:<seed> …
//
// One folder a plant and seed: <surface>-<attribute>.bin for each surface, a tree's leafy twigs as
// spray<k>-<surface>-<attribute>.bin with their places in placed.bin, and plant.json (surfaces,
// height, footprint, triangles). The surfaces' painted sheets go to sheets/ as 16-bit PNGs.
// A variant is a plant with some numbers changed, for comparing several in one shot:
// { "<plant>": { "<variant>": { "rings.0.member.count": 140 } } }.
// What is already written for the same numbers, seed and code is kept.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import zlib from 'node:zlib';
import { join } from 'node:path';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { FLORA } = await import( `${ root }island/flora/index.ts` );
const { growPlant } = await import( `${ root }render/vegetation/grown/Grown.ts` );
const { paintBlade, paintRind } = await import( `${ root }render/vegetation/grown/Paint.ts` );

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
const code = hash( ...files.filter( ( f ) => f !== 'Paint.ts' && f !== 'Surface.ts' ).map( ( f ) => readFileSync( join( grown, f ), 'utf8' ) ) ), brush = hash( readFileSync( join( grown, 'Paint.ts' ), 'utf8' ) );
mkdirSync( sheets, { recursive: true } );
for ( const want of args ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), base = FLORA[ name ];
	if ( ! base ) throw new Error( `no plant '${ name }' (${ Object.keys( FLORA ).join( ', ' ) })` );
	const numbers = variant ? changed( base, variants[ name ]?.[ variant ] ?? ( () => { throw new Error( `no variant ${ key }` ); } )() ) : base;
	const { surfaces, ...form } = numbers, dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'plant.json' );
	const painted = {};
	for ( const [ surface, s ] of Object.entries( surfaces ) ) {

		const file = `${ s.kind }-${ hash( JSON.stringify( s.paint ), brush ) }.png`;
		if ( ! existsSync( join( sheets, file ) ) ) writeFileSync( join( sheets, file ), png16( s.kind === 'sheet' ? paintBlade( s.paint, 7 ) : paintRind( s.paint, 7 ) ) );
		painted[ surface ] = file;

	}
	const stamp = hash( JSON.stringify( form ), code, seed ), before = existsSync( about ) ? JSON.parse( readFileSync( about, 'utf8' ) ) : null;
	if ( before?.stamp === stamp ) {

		writeFileSync( about, JSON.stringify( { ...before, surfaces, sheets: painted } ) );
		continue;

	}
	const t0 = performance.now(), plant = growPlant( numbers, Number( seed ) );
	mkdirSync( dir, { recursive: true } );
	const write = ( mesh, prefix ) => {

		const counts = {};
		for ( const [ surface, a ] of Object.entries( mesh.arrays() ) ) {

			for ( const [ k, array ] of Object.entries( a ) ) writeFileSync( join( dir, `${ prefix }${ surface }-${ k }.bin` ), array );
			counts[ surface ] = a.index.length / 3;

		}
		return counts;

	};
	const triangles = write( plant.mesh, '' ), sprays = plant.sprays ? plant.sprays.kinds.map( ( k, i ) => write( k, `spray${ i }-` ) ) : null;
	if ( plant.sprays ) writeFileSync( join( dir, 'placed.bin' ), plant.sprays.placed );
	writeFileSync( about, JSON.stringify( { name, seed: Number( seed ), stamp, height: plant.height, footprint: plant.footprint, triangles, sprays, surfaces, sheets: painted } ) );
	console.log( `${ want } ${ plant.height.toFixed( 2 ) } m high, ${ plant.footprint.toFixed( 2 ) } m round, ${ JSON.stringify( triangles ) }${ sprays ? `, ${ plant.sprays.placed.length / 12 } twigs of ${ JSON.stringify( sprays[ 0 ] ) }` : '' }, ${ Math.round( performance.now() - t0 ) } ms` );

}
