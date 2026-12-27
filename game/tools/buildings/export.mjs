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
// sample's parts are grown by several threads side by side, which stay for the next sample: a thread takes the
// next part nobody has begun. HANDS: how many ( half of what the machine has ). THIN: how far a part's surface may
// lie from the grown one where its triangles are thinned, as a share of its cells ( packages/render/making/Thin.ts, which has a limit in metres too );
// 0 leaves them all.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, writeFileSync, writeSync } from 'node:fs';
import { once } from 'node:events';
import { availableParallelism } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { Worker, isMainThread, parentPort, threadId, workerData } from 'node:worker_threads';
import zlib from 'node:zlib';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { TABLES } = await import( `${ root }../game/content/buildings/index.ts` );
const { MATERIALS } = await import( `${ root }../game/content/materials/index.ts` );
const { Build, Stock } = await import( `${ root }render/making/Build.ts` );
const { THINNED, thinReady, thinned } = await import( `${ root }render/making/Thin.ts` );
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

await thinReady;
const HANDS = Number( process.env.HANDS ?? Math.max( 2, Math.floor( availableParallelism() / 2 ) ) ), THIN = Number( process.env.THIN ?? THINNED ), args = isMainThread ? process.argv.slice( 2 ) : [ ...workerData ], given = [ ...args ], out = args.shift(), at = args.indexOf( '--variants' ), variants = at < 0 ? {} : JSON.parse( readFileSync( args.splice( at, 2 )[ 1 ], 'utf8' ) );
const sheets = join( out, 'sheets' ), hash = ( ...parts ) => createHash( 'sha1' ).update( parts.join( '\n' ) ).digest( 'hex' ).slice( 0, 12 ), read = ( f ) => readFileSync( f, 'utf8' );
// (where a file takes something from is no part of what it does: a file that moves grows nothing anew)
const told = ( f ) => read( f ).replace( /^import [^;]*;$/gm, '' );
const folder = ( dir ) => readdirSync( dir ).filter( ( f ) => f.endsWith( '.ts' ) ).sort().map( ( f ) => join( dir, f ) );
const grown = join( root, 'render/vegetation/grown' ), made = join( root, 'render/making' ), built = join( root, 'render/building' ), ground = join( root, 'render/ground' );
// (what only its materials are made of changes no shape, nor does the list it stands in)
const engine = hash( String( THIN ), ...[ ...folder( made ), ...folder( built ), ...folder( grown ), ...[ 'Mass', 'Relief', 'Skin' ].map( ( f ) => join( ground, `${ f }.ts` ) ) ].filter( ( f ) => ! /(Build|Paint|Material|Surface|Glow)\.ts$/.test( f ) ).map( told ) ), brush = hash( ...[ join( made, 'Paint.ts' ), join( grown, 'Paint.ts' ), join( grown, 'Tiled.ts' ), join( ground, 'Grain.ts' ) ].map( read ) );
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
	return { lay, surfaces: ( arrays ) => Object.fromEntries( Object.entries( arrays ).map( ( [ surface, a ] ) => [ surface, Object.fromEntries( Object.entries( a ).filter( ( [ k ] ) => k !== 'sway' ).map( ( [ k, array ] ) => [ k, lay( array ) ] ) ) ] ) ), close: () => closeSync( file ) };

}

/** A part's arrays as they are written, thinned; it says so where some of its faces are wound the wrong way round. */
function judged( of, mesh ) {

	const arrays = Object.fromEntries( Object.entries( mesh.arrays() ).map( ( [ surface, a ] ) => [ surface, thinned( a, THIN ) ] ) );
	for ( const [ surface, a ] of Object.entries( arrays ) ) {

		const share = turnedIn( a );
		if ( share > 0.001 ) console.warn( `${ of } ${ surface }: ${ ( 100 * share ).toFixed( 1 ) } % of its area faces the other way, and will be black` );

	}
	return arrays;

}

/** The text a part's growing hangs on: the files that hold the functions it names, and every other of the render package these take something from. A way of growing that is new leaves what the others grew as it is. */
const thins = hash( told( join( made, 'Thin.ts' ) ), String( THIN ) ), growers = new Map(), shapes = [ ...folder( made ), ...folder( built ) ].filter( ( f ) => ! basename( f ).startsWith( 'Build' ) );
function growerOf( grow ) {

	const text = String( grow ), names = [ ...new Set( text.match( /\b(?:grow|lay|weave|hang|tie)[A-Z]\w*(?=\()/g ) ) ].sort(), key = names.join();
	if ( ! growers.has( key ) ) {

		const files = new Set( names.map( ( name ) => shapes.find( ( f ) => new RegExp( `^export function ${ name }\\(`, 'm' ).test( read( f ) ) ) ) );
		if ( files.size === 0 || files.has( undefined ) ) throw new Error( `no file of ${ made } or ${ built } grows a part by '${ text }'` );
		for ( const f of files ) for ( const [ , to ] of read( f ).matchAll( /^import (?!type )[^;]*from '(\.[^']+\.ts)'/gm ) ) files.add( join( dirname( f ), to ) );
		growers.set( key, hash( ...[ ...files ].sort( ( a, b ) => basename( a ) < basename( b ) ? - 1 : 1 ).map( told ) ) );

	}
	return hash( growers.get( key ), text, thins );

}

/** A stock whose parts outlast the run. */
class Store extends Stock {

	grownNow = 0;
	/** what is still to be grown, and how many parts were asked for that say what they grow from */
	missing = 0;
	asked = 0;

	/** `whole`: grows what is missing and gives all of it; `counts`: only counts what is missing; `shares`: grows what no other thread has begun. `claims`: a number for each part, in the order they are asked for, 1 once a thread has begun it. */
	constructor( as = 'whole', claims = null ) {

		super();
		this.as = as;
		this.claims = claims;

	}

	grown( name, grow, numbers ) {

		let one;
		const again = () => super.grown( name, grow ), later = { get mesh() {

			return ( one ??= again() ).mesh;

		}, get about() {

			return ( one ??= again() ).about;

		} };
		// (what does not say what it grows from lies with its sample, and is grown by who writes that)
		if ( ! numbers ) return this.as === 'whole' ? again() : Object.assign( later, { surfaces: {} } );
		const key = hash( growerOf( grow ), name, numbers ), about = join( stored, `${ key }.json` ), number = this.asked ++;
		if ( this.as !== 'whole' && ( existsSync( about ) || this.as === 'counts' || Atomics.compareExchange( this.claims, number, 0, 1 ) !== 0 ) ) {

			if ( this.as === 'counts' && ! existsSync( about ) ) this.missing ++;
			return Object.assign( later, { surfaces: {} } );

		}
		if ( ! existsSync( about ) ) {

			// (whole or not at all: several exports may run at once)
			const { mesh } = again(), part = `${ key }.${ process.pid }.${ threadId }`, to = filed( join( stored, `${ part }.bin` ) ), surfaces = to.surfaces( judged( name, mesh ) );
			to.close();
			writeFileSync( join( stored, `${ part }.json` ), JSON.stringify( { name, surfaces } ) );
			renameSync( join( stored, `${ part }.bin` ), join( stored, `${ key }.bin` ) );
			renameSync( join( stored, `${ part }.json` ), about );
			this.grownNow ++;

		}
		// (few ask for the mesh itself; it is grown anew for them, and a large building need not hold all its parts)
		return Object.assign( later, { file: `kinds/${ key }.bin`, surfaces: JSON.parse( read( about ) ).surfaces } );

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
	for ( const { text } of taken ) {

		const words = new Set( text.match( /\w+/g ) );
		for ( const other of pieces ) if ( words.has( other.is ) && ! other.is.endsWith( '_SAMPLES' ) ) taken.add( other );

	}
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

/** The file a painted sheet lies in. */
const sheetOf = ( paint, kind ) => `${ paint.kind ?? kind }-${ hash( JSON.stringify( paint ), brush ) }.png`;
/** The sheets a material needs: what each is painted from. */
const sheetsOf = ( m ) => m.kind === 'glass' ? [] : m.kind === 'wood' ? [ [ m.paint ], [ m.fibre ] ] : [ [ m.paint ?? m.grain, m.kind ] ];
function painted( paint, kind ) {

	const file = sheetOf( paint, kind );
	if ( existsSync( join( sheets, file ) ) ) return;
	// (whole or not at all: several exports may run at once)
	const part = join( sheets, `${ file }.${ process.pid }.${ threadId }` );
	writeFileSync( part, png16( kind === 'mineral' ? grained( paint ) : paint.kind ? paintPart( paint, 7 ) : kind === 'sheet' ? paintBlade( paint, 7 ) : paintRind( paint, 7 ) ) );
	renameSync( part, join( sheets, file ) );

}

/** The threads that help, kept from sample to sample. Each does what it is asked beside the others, and says when nothing is left or what went wrong. */
const hands = [];
async function helped( many, ask ) {

	while ( hands.length < Math.min( HANDS, many ) ) hands.push( new Worker( new URL( import.meta.url ), { workerData: given } ) );
	const claims = new Int32Array( new SharedArrayBuffer( 4 * ask.of ) );
	const said = await Promise.all( hands.slice( 0, many ).map( async ( hand ) => {

		const heard = once( hand, 'message' );
		hand.postMessage( { ...ask, claims } );
		return ( await heard )[ 0 ];

	} ) ), wrong = said.find( Boolean );
	if ( wrong ) throw new Error( wrong );

}

/** Paints what sheets are not there yet, several at once where there are several. */
async function paintedAll( all ) {

	const paints = [ ...new Map( all.map( ( of ) => [ sheetOf( ...of ), of ] ) ) ].filter( ( [ file ] ) => ! existsSync( join( sheets, file ) ) ).map( ( [ , of ] ) => of );
	if ( paints.length > 1 ) await helped( paints.length, { paints, of: paints.length } );
	else for ( const of of paints ) painted( ...of );

}

/** The sample that is wanted: its name, its seed, how it is laid and its numbers. */
function wanted( want ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), all = Object.values( TABLES ), table = all.find( ( t ) => name in t.samples );
	if ( ! table ) throw new Error( `no sample '${ name }' (${ all.flatMap( ( t ) => Object.keys( t.samples ) ).join( ', ' ) })` );
	if ( variant && ! variants[ variant ] ) throw new Error( `no variant ${ variant }` );
	const { materials, ...numbers } = variant ? changed( { ...table.numbers, materials: MATERIALS }, variants[ variant ] ) : { ...table.numbers, materials: MATERIALS };
	return { key, seed: Number( seed ), name, numbers, materials, lay: table.samples[ name ] };

}

if ( ! isMainThread ) {

	parentPort.on( 'message', ( { want, paints, claims } ) => {

		let wrong = '';
		try {

			if ( want ) {

				const { lay, numbers, seed } = wanted( want );
				lay( new Build( new Store( 'shares', claims ) ), numbers, seed );

			} else paints.forEach( ( [ paint, kind ], i ) => { if ( Atomics.compareExchange( claims, i, 0, 1 ) === 0 ) painted( paint, kind ); } );

		} catch ( e ) {

			wrong = e.stack;

		}
		parentPort.postMessage( wrong );

	} );

} else {

	// (one that does not grow is told, and the others grow all the same)
	for ( const want of new Set( args ) ) await written( want ).catch( ( e ) => {

		console.error( `${ want } did not grow: ${ e.stack }` );
		process.exitCode = 1;

	} );
	for ( const hand of hands ) hand.terminate();

}

async function written( want ) {

	const t0 = performance.now(), { key, seed, name, numbers, materials: made, lay } = wanted( want );
	const code = hash( engine, layingOf( name ) ), stampOf = ( reads ) => hash( JSON.stringify( reads.map( ( k ) => numbers[ k ] ) ), code, seed ), dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'parts.json' ), before = existsSync( about ) ? JSON.parse( read( about ) ) : null;
	// (only what it is made of: the catalogue holds every material there is)
	const described = async ( kinds ) => {

		const names = [ ...new Set( kinds.flatMap( ( k ) => Object.keys( k.surfaces ) ) ) ].sort(), each = ( of ) => Object.fromEntries( names.map( ( k ) => [ k, of( made[ k ] ) ] ) );
		for ( const k of names ) if ( ! ( k in made ) ) throw new Error( `${ want } has a surface '${ k }' that the catalogue of materials does not name` );
		await paintedAll( names.flatMap( ( k ) => sheetsOf( made[ k ] ) ) );
		return { materials: each( ( m ) => m.grain ? { ...m, reach: reachOf( m.grain ) } : m ), sheets: each( ( m ) => { const files = sheetsOf( m ).map( ( of ) => sheetOf( ...of ) ); return m.kind === 'glass' ? null : m.kind === 'wood' ? files : files[ 0 ]; } ) };

	};
	if ( before?.reads && before.stamp === stampOf( before.reads ) ) {

		writeFileSync( about, JSON.stringify( { ...before, ...await described( before.kinds ) } ) );
		return;

	}
	// (many parts at once are grown by several threads side by side; this one then finds them)
	const first = new Store( 'counts' );
	lay( new Build( first ), numbers, seed );
	const lacked = first.missing;
	if ( lacked > 4 ) await helped( Math.ceil( lacked / 4 ), { want, of: first.asked } );
	const stock = new Store(), build = new Build( stock ), asked = new Set();
	lay( build, new Proxy( numbers, { get: ( of, k ) => {

		if ( typeof k === 'string' ) asked.add( k );
		return of[ k ];

	} } ), seed );
	const reads = [ ...asked ].sort();
	mkdirSync( dir, { recursive: true } );
	// (a part that was grown and stands nowhere is left out)
	const stands = [ ...new Set( build.lines.map( ( l ) => l.kind ) ) ].sort( ( a, b ) => a - b ), place = new Map( stands.map( ( k, i ) => [ k, i ] ) );
	for ( const l of build.lines ) l.kind = place.get( l.kind );
	const own = filed( join( dir, 'parts.bin' ) ), kinds = stands.map( ( i ) => stock.kinds[ i ] ).map( ( k ) => {

		if ( k.file ) return { part: k.part, file: k.file, surfaces: k.surfaces };
		return { part: k.part, surfaces: own.surfaces( judged( `${ want } ${ k.part }`, k.mesh ) ) };

	} ), lines = own.lay( build.array() );
	own.close();
	// (what grows on it, for whoever grows the plants: a list of its own, and none where nothing does)
	if ( build.plants.length ) writeFileSync( join( dir, 'plants.json' ), JSON.stringify( build.plants ) );
	const triangles = kinds.reduce( ( sum, k ) => sum + Object.values( k.surfaces ).reduce( ( a, s ) => a + s.index[ 1 ] / 3, 0 ), 0 );
	writeFileSync( about, JSON.stringify( { name, seed, reads, stamp: stampOf( reads ), kinds, lines, ...await described( kinds ) } ) );
	console.log( `${ want } ${ build.lines.length } lines of ${ kinds.length } parts, ${ lacked + kinds.filter( ( k ) => ! k.file ).length } of them grown now, ${ Math.round( triangles / 1000 ) }k triangles, ${ Math.round( performance.now() - t0 ) } ms` );

}
