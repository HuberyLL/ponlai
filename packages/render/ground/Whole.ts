// A rock's windows joined to one mesh, without what hangs loose. A block that cracks have cut off all round hangs in the
// air, and a hollow inside is seen by nobody; no window alone can tell either from a block that is held in the next one,
// so they are looked for on the whole rock.
import { type RockMesh, kept } from './Rock.ts';

/** The windows as one mesh; the points along their borders are in it twice. */
export function joined<T extends RockMesh>( parts: readonly T[] ): T {

	const all = {} as Record<string, Float32Array | Uint32Array>;
	for ( const k of Object.keys( parts[ 0 ] ) as ( keyof RockMesh )[] ) {

		const size = parts.reduce( ( s, m ) => s + m[ k ].length, 0 ), to = all[ k ] = k === 'index' ? new Uint32Array( size ) : new Float32Array( size );
		let at = 0, points = 0;
		for ( const m of parts ) {

			if ( k === 'index' ) for ( let i = 0; i < m.index.length; i ++ ) to[ at + i ] = m.index[ i ] + points;
			else to.set( m[ k ], at );
			at += m[ k ].length;
			points += m.position.length / 3;

		}

	}
	return all as unknown as T;

}

/** The mesh without its loose pieces: the largest stays, what comes within `near` metres of the sides of its `box`
 * ( x0, x1, y0, y1, z0, z1 ), as the rest of that may lie beyond them, and what has `least` triangles or more. */
export function unloosed( mesh: RockMesh, box: readonly number[], near: number, least = Infinity ): RockMesh {

	const { position: p, index } = mesh, count = p.length / 3, to = new Int32Array( count ).map( ( _, i ) => i );
	const root = ( i: number ): number => {

		while ( to[ i ] !== i ) i = to[ i ] = to[ to[ i ] ];
		return i;

	};
	const tie = ( a: number, b: number ): void => {

		a = root( a );
		b = root( b );
		if ( a !== b ) to[ Math.max( a, b ) ] = Math.min( a, b );

	};
	for ( let t = 0; t < index.length; t += 3 ) {

		tie( index[ t ], index[ t + 1 ] );
		tie( index[ t ], index[ t + 2 ] );

	}
	// (two windows give the points along their border the same numbers to the last bit)
	const bits = new Int32Array( p.buffer, p.byteOffset, p.length ), size = 2 ** Math.ceil( Math.log2( count * 2 + 2 ) ), table = new Int32Array( size ).fill( - 1 );
	for ( let i = 0; i < count; i ++ ) {

		const o = i * 3;
		let h = Math.imul( bits[ o ] ^ Math.imul( bits[ o + 1 ], 0x9E3779B1 ) ^ Math.imul( bits[ o + 2 ], 0x85EBCA6B ), 0xC2B2AE35 );
		h = ( h ^ ( h >>> 15 ) ) & ( size - 1 );
		for ( ; table[ h ] >= 0; h = ( h + 1 ) & ( size - 1 ) ) {

			const q = table[ h ] * 3;
			if ( bits[ q ] !== bits[ o ] || bits[ q + 1 ] !== bits[ o + 1 ] || bits[ q + 2 ] !== bits[ o + 2 ] ) continue;
			tie( i, table[ h ] );
			break;

		}
		if ( table[ h ] < 0 ) table[ h ] = i;

	}
	const faces = new Int32Array( count ), stays = new Uint8Array( count );
	let most = 0;
	for ( let t = 0; t < index.length; t += 3 ) if ( ++ faces[ root( index[ t ] ) ] > faces[ most ] ) most = root( index[ t ] );
	stays[ most ] = 1;
	for ( let i = 0; i < count; i ++ ) if ( faces[ i ] >= least ) stays[ i ] = 1;
	for ( let i = 0; i < count; i ++ ) for ( let k = 0; k < 3; k ++ ) if ( p[ i * 3 + k ] < box[ k * 2 ] + near || p[ i * 3 + k ] > box[ k * 2 + 1 ] - near ) stays[ root( i ) ] = 1;
	const left: number[] = [];
	for ( let i = 0; i < count; i ++ ) if ( to[ i ] === i && faces[ i ] > 0 && ! stays[ i ] ) left.push( i );
	if ( left.length === 0 ) return mesh;
	return kept( { ...mesh, index: index.filter( ( _, i ) => stays[ root( index[ i - i % 3 ] ) ] === 1 ) } );

}
