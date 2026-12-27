// Writes things people hold as raw arrays for Blender: export.mjs <out> [--with <file.ts>] <item>[~<pose>][:<seed>] …
//
// One folder an item, in the format of the buildings' export ( ../buildings/export.mjs ), whose lab puts them up: each of
// its pieces is a part and stands there once. Beside these stand its `item`: how it lies when it is put down, what it
// weighs, its grips and what of it shines. A pose is given after the name: box~lid=1, bow~drawn=0.5, several with a comma
// between them. `--with`: a file with more ITEMS beside the game's, for what is only on trial. What is already written for
// the same code and the same numbers is kept. Several items are grown side by side: give them in one call. HANDS and
// THIN: ../parts.mjs.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { isMainThread, workerData } from 'node:worker_threads';
import { THINNED_HELD } from '../../../packages/render/making/Thin.ts';
import { filed, hands, hash, helps, judged, painter, read, thinBy } from '../parts.mjs';

const root = new URL( '../../../', import.meta.url ).pathname, content = join( root, 'game/content' ), render = join( root, 'packages/render' );
const { ITEM_MATERIALS, ITEMS: OURS, grown } = await import( `${ content }/items/index.ts` );

const given = isMainThread ? process.argv.slice( 2 ) : workerData, [ out, ...wants ] = given, at = wants.indexOf( '--with' ), ITEMS = at < 0 ? OURS : { ...OURS, ...( await import( resolve( wants.splice( at, 2 )[ 1 ] ) ) ).ITEMS };
const { described, painted } = painter( join( out, 'sheets' ) ), { helped, rest } = hands( import.meta.url, given ), THIN = thinBy( THINNED_HELD ), folder = ( dir ) => readdirSync( dir ).filter( ( f ) => f.endsWith( '.ts' ) ).sort().map( ( f ) => read( join( dir, f ) ) );
const engine = hash( String( THIN ), ...folder( join( render, 'making' ) ), ...folder( join( render, 'vegetation/grown' ) ), ...[ 'Mass', 'Relief', 'Skin' ].map( ( f ) => read( join( render, `ground/${ f }.ts` ) ) ) );

/** What is wanted: which item in which pose, where it goes and what it hangs on. */
const items = [ ...new Set( wants ) ].map( ( want ) => {

	const [ key, seed = '1' ] = want.split( ':' ), [ name, told ] = key.split( '~' );
	if ( ! ( name in ITEMS ) ) throw new Error( `no item '${ name }' (${ Object.keys( ITEMS ).join( ', ' ) })` );
	const pose = Object.fromEntries( ( told?.split( ',' ) ?? [] ).map( ( s ) => { const [ k, v ] = s.split( '=' ); return [ k, Number( v ) ]; } ) ), dir = join( out, `${ key }-${ seed }` );
	return { want, name, seed: Number( seed ), pose, dir, about: join( dir, 'parts.json' ), stamp: hash( engine, JSON.stringify( [ ITEMS[ name ], pose, seed ] ) ) };

} );

/** Grows one and writes all of it but what its materials are. */
function written( { want, name, seed, pose, dir, about, stamp } ) {

	const { pieces, weight, grips, rests } = grown( ITEMS[ name ], seed, pose );
	mkdirSync( dir, { recursive: true } );
	const file = filed( join( dir, 'parts.bin' ) ), kinds = pieces.map( ( { name: part, mesh } ) => ( { part, surfaces: file.surfaces( judged( `${ want } ${ part }`, mesh, ITEM_MATERIALS, THIN ) ) } ) );
	const lines = file.lay( Float32Array.from( pieces.flatMap( ( { at, x, y, old }, k ) => [ ...at, ...x, ...y, k, old, 0, 0, 0, 0 ] ) ) );
	file.close();
	writeFileSync( about, JSON.stringify( { name, seed, stamp, kinds, lines, item: { weight, grips, rests, lights: ITEMS[ name ].lights ?? [] } } ) );

}

if ( ! isMainThread ) {

	helps( ( { lacking, paints, claims } ) => {

		if ( paints ) painted( paints, claims );
		else lacking.forEach( ( one, i ) => { if ( Atomics.compareExchange( claims, i, 0, 1 ) === 0 ) written( items[ one ] ); } );

	} );

} else {

	const t0 = performance.now(), told = ( { about } ) => JSON.parse( read( about ) );
	const lacking = items.flatMap( ( item, i ) => existsSync( item.about ) && told( item ).stamp === item.stamp ? [] : [ i ] );
	if ( lacking.length > 1 ) await helped( lacking.length, { lacking, of: lacking.length } );
	else for ( const one of lacking ) written( items[ one ] );
	for ( const item of items ) {

		const all = told( item );
		writeFileSync( item.about, JSON.stringify( { ...all, ...await described( item.want, all.kinds, ITEM_MATERIALS, helped ) } ) );
		console.log( `${ item.want } ${ all.kinds.length } pieces, ${ ( 1000 * all.item.weight.mass ).toFixed( 0 ) } g, ${ Math.round( all.kinds.reduce( ( sum, k ) => sum + Object.values( k.surfaces ).reduce( ( a, f ) => a + f.index[ 1 ] / 3, 0 ), 0 ) / 1000 ) }k triangles` );

	}
	console.log( `${ lacking.length } of ${ items.length } grown now, ${ Math.round( performance.now() - t0 ) } ms` );
	rest();

}
