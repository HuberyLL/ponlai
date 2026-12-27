// Writes parts and pieces of buildings as raw arrays for Blender: export.mjs <out> [--variants <file.json>] <sample>[~<variant>]:<seed> …
//
// One folder a sample and seed: parts.bin with every array one after another, and parts.json: where
// each array lies in it (`kinds`: each part once, `lines`: the list of what stands where, as Build in
// packages/render/making/Build.ts lays it out), the materials it is made of, from game/content/materials, and their painted sheets. The sheets
// go to sheets/ as 16-bit PNGs: a painted one with its four channels (solid wood has two of them, its
// years and its fibres, glass none), the finest grain of stone and
// clay as its height (red: 0.5 is even, 0 and 1 the grain's `reach`, which stands with the material) and
// its tone (green: 0.5 leaves the colour as it is). A sample is one of a table's in game/content/buildings.
// A variant is that table with some numbers changed, for comparing several in one shot:
// { "wide": { "mat.wide": 0.03 } }. What is already written for the same seed, the same code and the same
// of those numbers its growing asked for is kept. A part that says which numbers it grows from ( `of` in
// Stock.kind, Build.ts ) lies in kinds/ by itself and serves every sample that asks for the same one, so
// that a change to how parts are laid grows none of them again; its entry in `kinds` names its `file`. A
// sample's parts are grown by several processes side by side.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import zlib from 'node:zlib';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { TABLES } = await import( `${ root }../game/content/buildings/index.ts` );
const { MATERIALS } = await import( `${ root }../game/content/materials/index.ts` );
const { Build, Stock } = await import( `${ root }render/making/Build.ts` );
const { paintPart } = await import( `${ root }render/making/Paint.ts` );
const { growGrain } = await import( `${ root }render/ground/Grain.ts` );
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
		for ( const k of keys ) if ( ( at = at[ k ] ) === undefined ) throw new Error( `no '${ path }' in its table` );
		if ( ! ( last in at ) ) throw new Error( `no '${ path }' in its table` );
		at[ last ] = value;

	}
	return out;

}

/** The share of a surface's area whose triangles agree with none of their three normals: these were wound the wrong way round, a renderer lights them from inside, and they come out black. (By area: where a sheet is cut to a rim there are always slivers folded over, many by number and too small to be seen.) */
function turnedIn( { position, normal, index } ) {

	let all = 0, bad = 0;
	for ( let t = 0; t < index.length; t += 3 ) {

		const a = 3 * index[ t ], b = 3 * index[ t + 1 ], c = 3 * index[ t + 2 ];
		const ex = position[ b ] - position[ a ], ey = position[ b + 1 ] - position[ a + 1 ], ez = position[ b + 2 ] - position[ a + 2 ], fx = position[ c ] - position[ a ], fy = position[ c + 1 ] - position[ a + 1 ], fz = position[ c + 2 ] - position[ a + 2 ];
		const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, area = Math.hypot( nx, ny, nz );
		all += area;
		if ( [ a, b, c ].every( ( v ) => nx * normal[ v ] + ny * normal[ v + 1 ] + nz * normal[ v + 2 ] < 0 ) ) bad += area;

	}
	return all && bad / all;

}

// (one of several that grow a sample's parts between them: which one, of how many)
const HANDS = 4, share = process.env.SHARE?.split( '/' ).map( Number ), args = process.argv.slice( 2 ), given = [ ...args ], out = args.shift(), at = args.indexOf( '--variants' ), variants = at < 0 ? {} : JSON.parse( readFileSync( args.splice( at, 2 )[ 1 ], 'utf8' ) );
const sheets = join( out, 'sheets' ), hash = ( ...parts ) => createHash( 'sha1' ).update( parts.join( '\n' ) ).digest( 'hex' ).slice( 0, 12 ), read = ( f ) => readFileSync( f, 'utf8' );
// (where a file takes something from is no part of what it does: a file that moves grows nothing anew)
const told = ( f ) => read( f ).replace( /^import [^;]*;$/gm, '' );
const folder = ( dir ) => readdirSync( dir ).filter( ( f ) => f.endsWith( '.ts' ) ).sort().map( ( f ) => join( dir, f ) );
const grown = join( root, 'render/vegetation/grown' ), made = join( root, 'render/making' ), built = join( root, 'render/building' ), ground = join( root, 'render/ground' );
// (what only its materials are made of changes no shape, nor does the list it stands in)
const engine = hash( ...[ ...folder( made ), ...folder( built ), ...folder( grown ), ...[ 'Mass', 'Relief', 'Skin' ].map( ( f ) => join( ground, `${ f }.ts` ) ) ].filter( ( f ) => ! /(Build|Paint|Material|Surface|Glow)\.ts$/.test( f ) ).map( told ) ), brush = hash( ...[ join( made, 'Paint.ts' ), join( grown, 'Paint.ts' ), join( grown, 'Tiled.ts' ), join( ground, 'Grain.ts' ) ].map( read ) );
const stored = join( out, 'kinds' );
mkdirSync( sheets, { recursive: true } );
mkdirSync( stored, { recursive: true } );

/** Writes arrays into a file one after another; `lay` says where each came to lie. */
function filed( path ) {

	const file = openSync( path, 'w' );
	let end = 0;
	const lay = ( array ) => {

		writeSync( file, array );
		end += array.byteLength;
		return [ end - array.byteLength, array.length ];

	};
	return { lay, surfaces: ( mesh ) => Object.fromEntries( Object.entries( mesh.arrays() ).map( ( [ surface, a ] ) => [ surface, Object.fromEntries( Object.entries( a ).filter( ( [ k ] ) => k !== 'sway' ).map( ( [ k, array ] ) => [ k, lay( array ) ] ) ) ] ) ), close: () => closeSync( file ) };

}

/** Says so where a part has faces that are wound the wrong way round. */
function judged( of, mesh ) {

	for ( const [ surface, a ] of Object.entries( mesh.arrays() ) ) {

		const share = turnedIn( a );
		if ( share > 0.001 ) console.warn( `${ of } ${ surface }: ${ ( 100 * share ).toFixed( 1 ) } % of its area faces the other way, and will be black` );

	}

}

/** The text a part's growing hangs on: the files that hold the functions it names, and every other of the render package these take something from. A way of growing that is new leaves what the others grew as it is. */
const growers = new Map(), shapes = [ ...folder( made ), ...folder( built ) ].filter( ( f ) => ! basename( f ).startsWith( 'Build' ) );
function growerOf( grow ) {

	const text = String( grow ), names = [ ...new Set( text.match( /\b(?:grow|lay|weave|hang|tie)[A-Z]\w*(?=\()/g ) ) ].sort(), key = names.join();
	if ( ! growers.has( key ) ) {

		const files = new Set( names.map( ( name ) => shapes.find( ( f ) => new RegExp( `^export function ${ name }\\(`, 'm' ).test( read( f ) ) ) ) );
		if ( files.size === 0 || files.has( undefined ) ) throw new Error( `no file of ${ made } or ${ built } grows a part by '${ text }'` );
		for ( const f of files ) for ( const [ , to ] of read( f ).matchAll( /^import (?!type )[^;]*from '(\.[^']+\.ts)'/gm ) ) files.add( join( dirname( f ), to ) );
		growers.set( key, hash( ...[ ...files ].sort( ( a, b ) => basename( a ) < basename( b ) ? - 1 : 1 ).map( told ) ) );

	}
	return hash( growers.get( key ), text );

}

/** A stock whose parts outlast the run. */
class Store extends Stock {

	grownNow = 0;
	/** what is still to be grown; `counts`: that is all one wants to know of it */
	missing = 0;

	constructor( counts = false ) {

		super();
		this.counts = counts;

	}

	grown( name, grow, numbers ) {

		if ( ! numbers ) return super.grown( name, grow );
		const key = hash( growerOf( grow ), name, numbers ), about = join( stored, `${ key }.json` ), again = () => super.grown( name, grow );
		let one;
		if ( ! existsSync( about ) && ( this.counts || share && parseInt( key.slice( 0, 6 ), 16 ) % share[ 1 ] !== share[ 0 ] ) ) {

			this.missing ++;
			return { surfaces: {}, get mesh() {

				return ( one ??= again() ).mesh;

			}, get about() {

				return ( one ??= again() ).about;

			} };

		}
		if ( ! existsSync( about ) ) {

			// (whole or not at all: several exports may run at once)
			const { mesh } = again(), part = `${ key }.${ process.pid }`, to = filed( join( stored, `${ part }.bin` ) ), surfaces = to.surfaces( mesh );
			to.close();
			judged( name, mesh );
			writeFileSync( join( stored, `${ part }.json` ), JSON.stringify( { name, surfaces } ) );
			renameSync( join( stored, `${ part }.bin` ), join( stored, `${ key }.bin` ) );
			renameSync( join( stored, `${ part }.json` ), about );
			this.grownNow ++;

		}
		// (few ask for the mesh itself; it is grown anew for them, and a large building need not hold all its parts)
		return { file: `kinds/${ key }.bin`, surfaces: JSON.parse( read( about ) ).surfaces, get mesh() {

			return ( one ??= again() ).mesh;

		}, get about() {

			return ( one ??= again() ).about;

		} };

	}

}

/** The file a sample is laid in, and every other of this folder that one takes something from, near or far. */
const tables = join( root, '../game/content/buildings' ), every = readdirSync( tables, { recursive: true } ).filter( ( f ) => f.endsWith( '.ts' ) ).sort().map( ( f ) => join( tables, f ) );
function filesOf( name ) {

	const lays = every.find( ( f ) => read( f ).includes( `\n\t${ name }: ( build` ) ) ?? every.find( ( f ) => read( f ).includes( `\nfunction ${ name }( build` ) );
	if ( ! lays ) throw new Error( `no file of ${ tables } lays '${ name }'` );
	// (the list of all the tables takes something from everywhere, and what is laid in it nothing from there)
	const files = new Set( [ lays ] );
	for ( const f of files ) if ( basename( f ) !== 'index.ts' ) for ( const [ , to ] of read( f ).matchAll( /from '(\.[^']+\.ts)'/g ) ) if ( every.includes( join( dirname( f ), to ) ) ) files.add( join( dirname( f ), to ) );
	return [ ...files ];

}

/** The text a sample's laying hangs on: its own piece of those files and every other that one names, so that work on one sample leaves the others as they were grown. */
function layingOf( name ) {

	const pieces = filesOf( name ).flatMap( ( f ) => read( f ).split( /\n(?=(?:export )?(?:const|function|interface|type|class) |\t\w+: \( build)/ ) ).map( ( text ) => ( { text, is: /^(?:export )?(?:const|function|interface|type|class) (\w+)|^\t(\w+): \( build/.exec( text )?.slice( 1 ).find( Boolean ) } ) ).filter( ( { is } ) => is );
	const taken = new Set( pieces.filter( ( { is } ) => is === name ) );
	for ( const { text } of taken ) for ( const other of pieces ) if ( ! /_SAMPLES$/.test( other.is ) && new RegExp( `\\b${ other.is }\\b` ).test( text ) ) taken.add( other );
	return [ ...taken ].map( ( { text } ) => text ).join( '\n' );

}

/** The most a grain can stand out or lie in, metres. */
const reachOf = ( { rough, grains, pits, cracks } ) => 2.5 * rough.high + grains.reduce( ( s, g ) => s + 1.5 * g.high, 0 ) + pits.reduce( ( s, p ) => s + p.radius[ 1 ] * p.deep, 0 ) + ( cracks?.deep ?? 0 );
function grained( numbers ) {

	const { texels, height, tone } = growGrain( numbers, 7 ), reach = reachOf( numbers ), data = new Float32Array( 4 * texels * texels ).fill( 1 ), share = ( x ) => Math.max( 0, Math.min( 1, x ) );
	for ( let i = 0; i < height.length; i ++ ) {

		data[ 4 * i ] = share( 0.5 + 0.5 * height[ i ] / reach );
		data[ 4 * i + 1 ] = share( 0.5 * tone[ i ] );

	}
	return { width: texels, height: texels, data };

}

function paint( paint, kind ) {

	const file = `${ paint.kind ?? kind }-${ hash( JSON.stringify( paint ), brush ) }.png`;
	if ( ! existsSync( join( sheets, file ) ) ) {

		// (whole or not at all: several exports may run at once)
		const part = join( sheets, `${ file }.${ process.pid }` );
		writeFileSync( part, png16( kind === 'mineral' ? grained( paint ) : paint.kind ? paintPart( paint, 7 ) : kind === 'sheet' ? paintBlade( paint, 7 ) : paintRind( paint, 7 ) ) );
		renameSync( part, join( sheets, file ) );

	}
	return file;

}

for ( const want of new Set( args ) ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), all = Object.values( TABLES ), table = all.find( ( t ) => name in t.samples ), t0 = performance.now();
	if ( ! table ) throw new Error( `no sample '${ name }' (${ all.flatMap( ( t ) => Object.keys( t.samples ) ).join( ', ' ) })` );
	if ( variant && ! variants[ variant ] ) throw new Error( `no variant ${ variant }` );
	const whole = { ...table.numbers, materials: MATERIALS }, { materials: made, ...numbers } = variant ? changed( whole, variants[ variant ] ) : whole;
	const code = hash( engine, layingOf( name ) ), stampOf = ( reads ) => hash( JSON.stringify( reads.map( ( k ) => numbers[ k ] ) ), code, seed ), dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'parts.json' ), before = existsSync( about ) ? JSON.parse( read( about ) ) : null;
	// (only what it is made of: the catalogue holds every material there is)
	const described = ( kinds ) => {

		const names = [ ...new Set( kinds.flatMap( ( k ) => Object.keys( k.surfaces ) ) ) ].sort(), each = ( of ) => Object.fromEntries( names.map( ( k ) => [ k, of( made[ k ] ) ] ) );
		for ( const k of names ) if ( ! ( k in made ) ) throw new Error( `${ want } has a surface '${ k }' that the catalogue of materials does not name` );
		return { materials: each( ( m ) => m.grain ? { ...m, reach: reachOf( m.grain ) } : m ), sheets: each( ( m ) => m.kind === 'glass' ? null : m.kind === 'wood' ? [ paint( m.paint ), paint( m.fibre ) ] : paint( m.paint ?? m.grain, m.kind ) ) };

	};
	if ( before?.reads && before.stamp === stampOf( before.reads ) ) {

		writeFileSync( about, JSON.stringify( { ...before, ...described( before.kinds ) } ) );
		continue;

	}
	// (many parts at once are grown by several of these programs side by side; this one then finds them)
	let lacked = 0;
	if ( ! share ) {

		const first = new Store( true );
		table.samples[ name ]( new Build( first ), numbers, Number( seed ) );
		lacked = first.missing;
		if ( lacked > 2 * HANDS ) await Promise.all( Array.from( { length: HANDS }, ( _, k ) => new Promise( ( done, fail ) => spawn( process.execPath, [ process.argv[ 1 ], out, ...at < 0 ? [] : given.slice( at + 1, at + 3 ), want ], { env: { ...process.env, SHARE: `${ k }/${ HANDS }` }, stdio: [ 'ignore', 'ignore', 'inherit' ] } ).on( 'exit', ( code ) => code ? fail( new Error( `growing ${ want } side by side stopped with ${ code }` ) ) : done() ) ) ) );

	}
	const stock = new Store(), build = new Build( stock ), asked = new Set();
	table.samples[ name ]( build, new Proxy( numbers, { get: ( of, k ) => {

		if ( typeof k === 'string' ) asked.add( k );
		return of[ k ];

	} } ), Number( seed ) );
	if ( share ) continue;
	const reads = [ ...asked ].sort();
	mkdirSync( dir, { recursive: true } );
	// (a part that was grown and stands nowhere is left out)
	const stands = [ ...new Set( build.lines.map( ( l ) => l.kind ) ) ].sort( ( a, b ) => a - b ), place = new Map( stands.map( ( k, i ) => [ k, i ] ) );
	for ( const l of build.lines ) l.kind = place.get( l.kind );
	const own = filed( join( dir, 'parts.bin' ) ), kinds = stands.map( ( i ) => stock.kinds[ i ] ).map( ( k ) => {

		if ( k.file ) return { part: k.part, file: k.file, surfaces: k.surfaces };
		judged( `${ want } ${ k.part }`, k.mesh );
		return { part: k.part, surfaces: own.surfaces( k.mesh ) };

	} ), lines = own.lay( build.array() );
	own.close();
	// (what grows on it, for whoever grows the plants: a list of its own, and none where nothing does)
	if ( build.plants.length ) writeFileSync( join( dir, 'plants.json' ), JSON.stringify( build.plants ) );
	const triangles = kinds.reduce( ( sum, k ) => sum + Object.values( k.surfaces ).reduce( ( a, s ) => a + s.index[ 1 ] / 3, 0 ), 0 );
	writeFileSync( about, JSON.stringify( { name, seed: Number( seed ), reads, stamp: stampOf( reads ), kinds, lines, ...described( kinds ) } ) );
	console.log( `${ want } ${ build.lines.length } lines of ${ kinds.length } parts, ${ lacked + kinds.filter( ( k ) => ! k.file ).length } of them grown now, ${ Math.round( triangles / 1000 ) }k triangles, ${ Math.round( performance.now() - t0 ) } ms` );

}
