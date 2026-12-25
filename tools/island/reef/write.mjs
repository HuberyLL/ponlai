// Writes a grown colony as raw arrays: one file with every array one after another, and one that says
// where each lies in it. export.mjs and scene.mjs share it.
import { closeSync, mkdirSync, openSync, writeFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL( '../../../packages/', import.meta.url ).pathname;
const { PLACED } = await import( `${ root }render/reef/Colony.ts` );
const { float32Of } = await import( `${ root }render/util/Growing.ts` );
const { givesOff } = await import( `${ root }render/reef/Glow.ts` );

/**
 * Writes `colony` to the folder `dir`. `lit( x, y, z )`: how far each place of it is lit by night, for a
 * thing so large that this changes over it. `gives`: if given, gives.json beside it says how much light each
 * patch of it so many metres across gives off by night, for whoever carries light from place to place:
 * a list of [ x, y, z, the way it faces x, y, z, square metres, red, green, blue ], those that give none left out.
 */
export function writeColony( colony, { name, seed, dir, stamp, surfaces, lit, gives } ) {

	mkdirSync( dir, { recursive: true } );
	const chunks = [];
	let end = 0;
	const lay = ( array ) => {

		chunks.push( array );
		end += array.byteLength;
		return [ end - array.byteLength, array.length ];

	};
	/** the light at each of a list of places, `every` numbers from one to the next */
	const litOf = ( array, every ) => lay( Float32Array.from( { length: array.length / every }, ( _, i ) => lit( array[ i * every ], array[ i * every + 1 ], array[ i * every + 2 ] ) ) );
	const lie = ( mesh, own = false ) => Object.fromEntries( Object.entries( mesh.arrays() ).map( ( [ surface, a ] ) => [ surface, { ...Object.fromEntries( Object.entries( a ).map( ( [ k, array ] ) => [ k, lay( array ) ] ) ), ...own && lit && { lit: litOf( a.position, 3 ) } } ] ) );
	const count = ( laid ) => Object.fromEntries( Object.entries( laid ).map( ( [ surface, a ] ) => [ surface, a.index[ 1 ] / 3 ] ) );
	const mesh = lie( colony.mesh, true ), kinds = colony.kinds.map( ( kind ) => lie( kind ) ), set = float32Of( colony.placed ), placed = set.length > 0 ? lay( set ) : null, placedLit = lit && placed ? litOf( set, PLACED ) : null, triangles = count( mesh );
	let height = 0, footprint = 0;
	for ( const s of colony.mesh.surfaces.values() ) for ( let i = 0; i < s.position.length; i += 3 ) {

		height = Math.max( height, s.position.get( i + 1 ) );
		footprint = Math.max( footprint, Math.hypot( s.position.get( i ), s.position.get( i + 2 ) ) );

	}
	const file = openSync( join( dir, 'plant.bin' ), 'w' );
	for ( const array of chunks ) writeSync( file, array );
	closeSync( file );
	writeFileSync( join( dir, 'plant.json' ), JSON.stringify( { name, seed: Number( seed ), stamp, height, footprint, triangles, mesh, kinds, placed, placedLit, surfaces } ) );
	if ( gives ) writeFileSync( join( dir, 'gives.json' ), JSON.stringify( givesOff( colony, surfaces, gives, lit ).filter( ( p ) => Math.max( ...p.light ) > 0 ).map( ( { at, faces, area, light } ) => [ ...at, ...faces, area, ...light ].map( ( v ) => Number( v.toPrecision( 4 ) ) ) ) ) );
	console.log( `${ name }:${ seed } ${ height.toFixed( 2 ) } m high, ${ footprint.toFixed( 2 ) } m round, ${ JSON.stringify( triangles ) }${ placed ? `, ${ placed[ 1 ] / PLACED } times one of ${ kinds.length } kinds (${ kinds.reduce( ( sum, k ) => sum + Object.values( count( k ) ).reduce( ( a, b ) => a + b, 0 ), 0 ) } triangles)` : '' }, ${ ( end / 1048576 ).toFixed( 0 ) } MB` );

}
