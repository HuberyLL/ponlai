// Writes parts and pieces of buildings as raw arrays for Blender: export.mjs <out> [--variants <file.json>] <sample>[~<variant>]:<seed> …
//
// One folder a sample and seed: parts.bin with every array one after another, and parts.json: where
// each array lies in it (`kinds`: each part once, `lines`: the list of what stands where, as Build in
// packages/render/making/Build.ts lays it out), the materials it is made of, from game/content/materials, and their
// painted sheets, which go to sheets/ ( ../parts.mjs ). A sample is one of a table's in game/content/buildings.
// A variant is that table with some numbers changed, for comparing several in one shot:
// { "wide": { "mat.wide": 0.03 } }. What is already written for the same seed, the same code and the same
// of those numbers its growing asked for is kept. A part that says which numbers it grows from ( `of` in
// Stock.kind, Build.ts ) lies in kinds/ by itself and serves every sample that asks for the same one, so
// that a change to how parts are laid grows none of them again; its entry in `kinds` names its `file`. A
// sample's parts are grown by several threads side by side, which stay for the next sample: a thread takes the
// next part nobody has begun. HANDS and THIN: ../parts.mjs.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { isMainThread, threadId, workerData } from 'node:worker_threads';
import { filed, hands, hash, helps, judged, painter, read, thinBy } from '../parts.mjs';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { TABLES } = await import( `${ root }../game/content/buildings/index.ts` );
const { MATERIALS } = await import( `${ root }../game/content/materials/index.ts` );
const { Build, Stock } = await import( `${ root }render/making/Build.ts` );
const { THINNED } = await import( `${ root }render/making/Thin.ts` );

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

const args = isMainThread ? process.argv.slice( 2 ) : [ ...workerData ], given = [ ...args ], out = args.shift(), at = args.indexOf( '--variants' ), variants = at < 0 ? {} : JSON.parse( readFileSync( args.splice( at, 2 )[ 1 ], 'utf8' ) ), THIN = thinBy( THINNED );
const { described, painted } = painter( join( out, 'sheets' ) ), { helped, rest } = hands( import.meta.url, given );
// (where a file takes something from is no part of what it does: a file that moves grows nothing anew)
const told = ( f ) => read( f ).replace( /^import [^;]*;$/gm, '' );
const folder = ( dir ) => readdirSync( dir ).filter( ( f ) => f.endsWith( '.ts' ) ).sort().map( ( f ) => join( dir, f ) );
const grown = join( root, 'render/vegetation/grown' ), made = join( root, 'render/making' ), built = join( root, 'render/building' ), ground = join( root, 'render/ground' );
// (what only its materials are made of changes no shape, nor does the list it stands in)
const engine = hash( String( THIN ), ...[ ...folder( made ), ...folder( built ), ...folder( grown ), ...[ 'Mass', 'Relief', 'Skin' ].map( ( f ) => join( ground, `${ f }.ts` ) ) ].filter( ( f ) => ! /(Build|Paint|Material|Surface|Glow)\.ts$/.test( f ) ).map( told ) );
const stored = join( out, 'kinds' );
mkdirSync( stored, { recursive: true } );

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
			const { mesh } = again(), part = `${ key }.${ process.pid }.${ threadId }`, to = filed( join( stored, `${ part }.bin` ) ), surfaces = to.surfaces( judged( name, mesh, MATERIALS, THIN ) );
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

/** The sample that is wanted: its name, its seed, how it is laid and its numbers. */
function wanted( want ) {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, variant ] = key.split( '~' ), all = Object.values( TABLES ), table = all.find( ( t ) => name in t.samples );
	if ( ! table ) throw new Error( `no sample '${ name }' (${ all.flatMap( ( t ) => Object.keys( t.samples ) ).join( ', ' ) })` );
	if ( variant && ! variants[ variant ] ) throw new Error( `no variant ${ variant }` );
	const { materials, ...numbers } = variant ? changed( { ...table.numbers, materials: MATERIALS }, variants[ variant ] ) : { ...table.numbers, materials: MATERIALS };
	return { key, seed: Number( seed ), name, numbers, materials, lay: table.samples[ name ] };

}

if ( ! isMainThread ) {

	helps( ( { want, paints, claims } ) => {

		if ( want ) {

			const { lay, numbers, seed } = wanted( want );
			lay( new Build( new Store( 'shares', claims ) ), numbers, seed );

		} else painted( paints, claims );

	} );

} else {

	// (one that does not grow is told, and the others grow all the same)
	for ( const want of new Set( args ) ) await written( want ).catch( ( e ) => {

		console.error( `${ want } did not grow: ${ e.stack }` );
		process.exitCode = 1;

	} );
	rest();

}

async function written( want ) {

	const t0 = performance.now(), { key, seed, name, numbers, materials: made, lay } = wanted( want );
	const code = hash( engine, layingOf( name ) ), stampOf = ( reads ) => hash( JSON.stringify( reads.map( ( k ) => numbers[ k ] ) ), code, seed ), dir = join( out, `${ key }-${ seed }` ), about = join( dir, 'parts.json' ), before = existsSync( about ) ? JSON.parse( read( about ) ) : null;
	if ( before?.reads && before.stamp === stampOf( before.reads ) ) {

		writeFileSync( about, JSON.stringify( { ...before, ...await described( want, before.kinds, made, helped ) } ) );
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
		return { part: k.part, surfaces: own.surfaces( judged( `${ want } ${ k.part }`, k.mesh, made, THIN ) ) };

	} ), lines = own.lay( build.array() );
	own.close();
	// (what grows on it, for whoever grows the plants: a list of its own, and none where nothing does)
	if ( build.plants.length ) writeFileSync( join( dir, 'plants.json' ), JSON.stringify( build.plants ) );
	const triangles = kinds.reduce( ( sum, k ) => sum + Object.values( k.surfaces ).reduce( ( a, s ) => a + s.index[ 1 ] / 3, 0 ), 0 );
	writeFileSync( about, JSON.stringify( { name, seed, reads, stamp: stampOf( reads ), kinds, lines, ...await described( want, kinds, made, helped ) } ) );
	console.log( `${ want } ${ build.lines.length } lines of ${ kinds.length } parts, ${ lacked + kinds.filter( ( k ) => ! k.file ).length } of them grown now, ${ Math.round( triangles / 1000 ) }k triangles, ${ Math.round( performance.now() - t0 ) } ms` );

}
