// Writes parts and pieces of buildings as raw arrays for Blender: export.mjs <out> [--variants <file.json>] <sample>[~<variant>]:<seed> …
//
// One folder a sample and seed: parts.bin with every array one after another, and parts.json: where
// each array lies in it (`kinds`: each part once, `lines`: the list of what stands where, as Build in
// packages/render/building/Build.ts lays it out), the materials and their painted sheets. The sheets
// go to sheets/ as 16-bit PNGs. A sample is one of `SAMPLES` in packages/island/building.
// A variant is the age's table with some numbers changed, for comparing several in one shot:
// { "wide": { "mat.wide": 0.03 } }. What is already written for the same numbers, seed and code is kept.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import zlib from 'node:zlib';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { ERAS, SAMPLES } = await import( `${ root }island/building/index.ts` );
const { Build } = await import( `${ root }render/building.ts` );
const { paintPart } = await import( `${ root }render/building/Paint.ts` );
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
		for ( const k of keys ) if ( ( at = at[ k ] ) === undefined ) throw new Error( `no '${ path }' in the age's table` );
		if ( ! ( last in at ) ) throw new Error( `no '${ path }' in the age's table` );
		at[ last ] = value;

	}
	return out;

}

/** The share of a surface's vertices whose normal none of the triangles round them agrees with: these were wound the wrong way round, a renderer lights them from inside, and they come out black. */
function turnedIn( { position, normal, index } ) {

	const seen = new Uint8Array( position.length / 3 );
	for ( let t = 0; t < index.length; t += 3 ) {

		const a = 3 * index[ t ], b = 3 * index[ t + 1 ], c = 3 * index[ t + 2 ];
		const ex = position[ b ] - position[ a ], ey = position[ b + 1 ] - position[ a + 1 ], ez = position[ b + 2 ] - position[ a + 2 ], fx = position[ c ] - position[ a ], fy = position[ c + 1 ] - position[ a + 1 ], fz = position[ c + 2 ] - position[ a + 2 ];
		const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
		for ( const v of [ a, b, c ] ) seen[ v / 3 ] |= nx * normal[ v ] + ny * normal[ v + 1 ] + nz * normal[ v + 2 ] >= 0 ? 3 : 1;

	}
	let all = 0, bad = 0;
	for ( const k of seen ) {

		all += k & 1;
		bad += k === 1 ? 1 : 0;

	}
	return all && bad / all;

}

const args = process.argv.slice( 2 ), out = args.shift(), at = args.indexOf( '--variants' ), variants = at < 0 ? {} : JSON.parse( readFileSync( args.splice( at, 2 )[ 1 ], 'utf8' ) );
const sheets = join( out, 'sheets' ), hash = ( ...parts ) => createHash( 'sha1' ).update( parts.join( '\n' ) ).digest( 'hex' ).slice( 0, 12 ), read = ( f ) => readFileSync( f, 'utf8' );
const folder = ( dir ) => readdirSync( dir ).filter( ( f ) => f.endsWith( '.ts' ) ).sort().map( ( f ) => join( dir, f ) );
const grown = join( root, 'render/vegetation/grown' ), built = join( root, 'render/building' );
// (what only its materials are made of changes no shape)
const code = hash( ...[ ...folder( built ), ...folder( grown ), join( root, 'island/building/index.ts' ) ].filter( ( f ) => ! /(Paint|Material|Surface|Glow)\.ts$/.test( f ) ).map( read ) ), brush = hash( ...[ join( built, 'Paint.ts' ), join( grown, 'Paint.ts' ), join( grown, 'Tiled.ts' ) ].map( read ) );
mkdirSync( sheets, { recursive: true } );

function paint( paint, kind ) {

	const file = `${ paint.kind ?? kind }-${ hash( JSON.stringify( paint ), brush ) }.png`;
	if ( ! existsSync( join( sheets, file ) ) ) {

		// (whole or not at all: several exports may run at once)
		const part = join( sheets, `${ file }.${ process.pid }` );
		writeFileSync( part, png16( paint.kind ? paintPart( paint, 7 ) : kind === 'sheet' ? paintBlade( paint, 7 ) : paintRind( paint, 7 ) ) );
		renameSync( part, join( sheets, file ) );

	}
	return file;

}

for ( const want of new Set( args ) ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), sample = SAMPLES[ name ], t0 = performance.now();
	if ( ! sample ) throw new Error( `no sample '${ name }' (${ Object.keys( SAMPLES ).join( ', ' ) })` );
	if ( variant && ! variants[ variant ] ) throw new Error( `no variant ${ variant }` );
	const era = variant ? changed( ERAS.tribe, variants[ variant ] ) : ERAS.tribe, { materials, ...form } = era, dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'parts.json' ), stamp = hash( JSON.stringify( form ), code, seed );
	const painted = Object.fromEntries( Object.entries( materials ).map( ( [ k, m ] ) => [ k, paint( m.paint, m.kind ) ] ) ), before = existsSync( about ) ? JSON.parse( read( about ) ) : null;
	if ( before?.stamp === stamp ) {

		writeFileSync( about, JSON.stringify( { ...before, materials, sheets: painted } ) );
		continue;

	}
	const build = new Build();
	sample( build, era, Number( seed ) );
	mkdirSync( dir, { recursive: true } );
	const file = openSync( join( dir, 'parts.bin' ), 'w' );
	let end = 0;
	const lay = ( array ) => {

		writeSync( file, array );
		end += array.byteLength;
		return [ end - array.byteLength, array.length ];

	};
	const worst = new Map();
	for ( const { part, mesh } of build.stock.kinds ) for ( const [ surface, a ] of Object.entries( mesh.arrays() ) ) worst.set( `${ part } ${ surface }`, Math.max( worst.get( `${ part } ${ surface }` ) ?? 0, turnedIn( a ) ) );
	for ( const [ of, share ] of worst ) if ( share > 0.005 ) console.warn( `${ want } ${ of }: ${ ( 100 * share ).toFixed( 1 ) } % of its vertices have only triangles that face the other way, and will be black` );
	const kinds = build.stock.kinds.map( ( { part, mesh } ) => ( { part, surfaces: Object.fromEntries( Object.entries( mesh.arrays() ).map( ( [ surface, a ] ) => [ surface, Object.fromEntries( Object.entries( a ).filter( ( [ k ] ) => k !== 'sway' ).map( ( [ k, array ] ) => [ k, lay( array ) ] ) ) ] ) ) } ) );
	const lines = lay( build.array() );
	closeSync( file );
	const triangles = kinds.reduce( ( sum, k ) => sum + Object.values( k.surfaces ).reduce( ( a, s ) => a + s.index[ 1 ] / 3, 0 ), 0 );
	writeFileSync( about, JSON.stringify( { name, seed: Number( seed ), stamp, kinds, lines, materials, sheets: painted } ) );
	console.log( `${ want } ${ build.lines.length } lines of ${ kinds.length } parts, ${ Math.round( triangles / 1000 ) }k triangles, ${ Math.round( performance.now() - t0 ) } ms` );

}
