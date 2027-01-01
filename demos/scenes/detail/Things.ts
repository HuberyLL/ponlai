// What the detail page shows, handed to the detail system: grown plants and a rock as plain triangles, parts and tones.
//
// The system itself knows nothing of either; whatever is to be drawn by it needs a page like this one, once.
import { build, CORNER, PART, type Material, type Mesh, type Parts, type Thing } from '../../../packages/render/detail/data.ts';
import type { GrownMesh } from '../../../packages/render/plants.ts';

const PLACED = 12;

interface Plant { mesh: GrownMesh; surfaces: Readonly<Record<string, { kind: string }>> }

/** One list of corners and triangles for all the surfaces of a grown mesh. */
function meshOf( grown: GrownMesh, materials: readonly Material[] ): Mesh {

	const arrays = Object.entries( grown.arrays() );
	const corners = new Float32Array( arrays.reduce( ( n, [ , a ] ) => n + a.position.length / 3, 0 ) * CORNER.size );
	const index = new Uint32Array( arrays.reduce( ( n, [ , a ] ) => n + a.index.length, 0 ) ), material = new Uint8Array( index.length / 3 );
	let c = 0, i = 0;
	for ( const [ name, a ] of arrays ) {

		material.fill( materials.findIndex( ( m ) => m.name === name ), i / 3, ( i + a.index.length ) / 3 );
		for ( const k of a.index ) index[ i ++ ] = k + c;
		for ( let v = 0; v < a.position.length / 3; v ++, c ++ ) {

			const o = c * CORNER.size;
			corners.set( a.position.subarray( v * 3, v * 3 + 3 ), o );
			corners.set( a.normal.subarray( v * 3, v * 3 + 3 ), o + CORNER.normal );
			corners.set( a.uv.subarray( v * 2, v * 2 + 2 ), o + CORNER.uv );
			// (tones run from 0 to 1: the lightness is a factor up to 2, the warmth goes both ways)
			corners[ o + CORNER.tone ] = a.tone[ v * 4 ];
			corners[ o + CORNER.tone + 1 ] = a.tone[ v * 4 + 1 ] / 2;
			corners[ o + CORNER.tone + 2 ] = a.tone[ v * 4 + 2 ] / 2 + 0.5;
			corners[ o + CORNER.tone + 3 ] = a.tone[ v * 4 + 3 ];
			corners.set( a.sway.subarray( v * 3, v * 3 + 3 ), o + CORNER.sway );

		}

	}
	return { corners, index, material };

}

/** `least`: what is finer than this will not be kept, metres. */
export function plantThing( name: string, { mesh, surfaces }: Plant, seed = 1, least = 0 ): Thing {

	const materials = Object.entries( surfaces ).map( ( [ name, s ] ): Material => ( { name, sheet: s.kind === 'sheet' } ) );
	const { kinds, placed } = mesh.repeats, count = placed.length / PLACED;
	let parts: Parts<Thing> | undefined;
	if ( count > 0 ) {

		const at = new Float32Array( count * PART ), kind = new Uint16Array( count );
		for ( let p = 0; p < count; p ++ ) {

			const v = ( k: number ) => placed.get( p * PLACED + k ), x = [ v( 3 ), v( 4 ), v( 5 ) ], y = [ v( 6 ), v( 7 ), v( 8 ) ], size = Math.hypot( ...x );
			const z = [ x[ 1 ] * y[ 2 ] - x[ 2 ] * y[ 1 ], x[ 2 ] * y[ 0 ] - x[ 0 ] * y[ 2 ], x[ 0 ] * y[ 1 ] - x[ 1 ] * y[ 0 ] ].map( ( q ) => q / size );
			for ( let k = 0; k < 3; k ++ ) at.set( [ x[ k ], y[ k ], z[ k ], v( k ) ], p * PART + k * 4 );
			kind[ p ] = v( 9 );
			at[ p * PART + 12 ] = v( 10 );
			at[ p * PART + 13 ] = v( 11 );

		}
		// (only the kinds that stand somewhere)
		const used = [ ...new Set( kind ) ].sort( ( a, b ) => a - b );
		parts = { kinds: used.map( ( k, i ) => build( `${ name }/${ i }`, meshOf( kinds[ k ], materials ), materials, undefined, seed + k + 1, least ) ), kind: kind.map( ( k ) => used.indexOf( k ) ), at };

	}
	return build( name, meshOf( mesh, materials ), materials, parts, seed, least );

}

/** A rock: its places, the ways it faces, its triangles, and six numbers a corner, its colour, how rough it is, how wet, how mossy. */
export function rockThing( name: string, position: Float32Array, normal: Float32Array, index: Uint32Array, skin: Float32Array, seed = 1 ): Thing {

	const n = position.length / 3, corners = new Float32Array( n * CORNER.size );
	for ( let v = 0; v < n; v ++ ) {

		const o = v * CORNER.size;
		corners.set( position.subarray( v * 3, v * 3 + 3 ), o );
		corners.set( normal.subarray( v * 3, v * 3 + 3 ), o + CORNER.normal );
		for ( let k = 0; k < 3; k ++ ) corners[ o + CORNER.tone + k ] = Math.sqrt( skin[ v * 6 + k ] );
		corners[ o + CORNER.tone + 3 ] = skin[ v * 6 + 3 ];

	}
	return build( name, { corners, index, material: new Uint8Array( index.length / 3 ) }, [ { name: 'rock', sheet: false } ], undefined, seed );

}
