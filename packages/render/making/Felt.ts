// How a thing that has grown feels from outside: how far any place lies from its face, and which way is out. A cord
// finds its way round it by this, a strap lies down on it, a hand closes round it, whatever it was made by: only its
// mesh is asked.
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Solid } from './Tie.ts';

export interface Felt {
	/** how far outside its face a place lies, metres, below 0 inside, with the way out. What is further off than `reach` is only known to be that far */
	solid: Solid;
	reach: number;
	low: Vec;
	high: Vec;
	/** The first place of its face that is met on the way from `from` along `way`, a unit vector, or null where it is missed: how far off that is, metres. */
	met: ( from: Readonly<Vec>, way: Readonly<Vec>, far: number ) => number | null;
}

/** `cell`: how far apart the places of its face are that are asked, metres; `loose`: surfaces that nothing bears on, as the hairs that stand off a cord; `box`: only what lies in that is felt. */
export function feltOf( meshes: readonly GrownMesh[], cell = 0.0012, loose: ReadonlySet<string> = new Set(), box?: { low: Vec; high: Vec } ): Felt {

	const side = 3 * cell, reach = 4 * side, P: number[] = [], N: number[] = [], low: Vec = [ Infinity, Infinity, Infinity ], high: Vec = [ - Infinity, - Infinity, - Infinity ];
	const key = ( x: number, y: number, z: number ) => ( ( x + 8192 ) * 16384 + y + 8192 ) * 16384 + z + 8192, taken = new Set<number>(), cells = new Map<number, number[]>();
	for ( const mesh of meshes ) for ( const [ surface, { position, normal, count } ] of mesh.surfaces ) if ( ! loose.has( surface ) ) for ( let i = 0; i < count; i ++ ) {

		const x = position.get( 3 * i ), y = position.get( 3 * i + 1 ), z = position.get( 3 * i + 2 );
		if ( box && ( x < box.low[ 0 ] || y < box.low[ 1 ] || z < box.low[ 2 ] || x > box.high[ 0 ] || y > box.high[ 1 ] || z > box.high[ 2 ] ) ) continue;
		// (two faces back to back, as a sheet's, are both kept: which side a place looks to is part of what it is)
		const nx = normal.get( 3 * i ), ny = normal.get( 3 * i + 1 ), nz = normal.get( 3 * i + 2 ), own = key( Math.floor( x / cell ), Math.floor( y / cell ), Math.floor( z / cell ) ) * 8 + ( nx > 0 ? 4 : 0 ) + ( ny > 0 ? 2 : 0 ) + ( nz > 0 ? 1 : 0 );
		if ( taken.has( own ) ) continue;
		taken.add( own );
		const k = key( Math.floor( x / side ), Math.floor( y / side ), Math.floor( z / side ) ), c = cells.get( k );
		if ( c ) c.push( P.length );
		else cells.set( k, [ P.length ] );
		[ x, y, z ].forEach( ( v, a ) => {

			low[ a ] = Math.min( low[ a ], v );
			high[ a ] = Math.max( high[ a ], v );

		} );
		P.push( x, y, z );
		N.push( nx, ny, nz );

	}
	// (how many cells it is from each to the nearest with anything in it, up to 5: most places that are asked for are far off, and are answered by that alone)
	const far = 5, from = low.map( ( v ) => Math.floor( v / side ) - far ), size = high.map( ( v, a ) => Math.floor( v / side ) + far + 1 - from[ a ] ), off = new Uint8Array( size[ 0 ] * size[ 1 ] * size[ 2 ] ).fill( far );
	for ( const k of cells.keys() ) off[ Math.floor( k / 16384 / 16384 ) - 8192 - from[ 0 ] + size[ 0 ] * ( Math.floor( k / 16384 ) % 16384 - 8192 - from[ 1 ] + size[ 1 ] * ( k % 16384 - 8192 - from[ 2 ] ) ) ] = 0;
	// (along one way after the other: the larger of three distances is the least over one way of the larger of it and that along the other two)
	[ 1, size[ 0 ], size[ 0 ] * size[ 1 ] ].forEach( ( step, a ) => {

		const was = off.slice();
		for ( let i = 0; i < off.length; i ++ ) {

			const at = Math.floor( i / step ) % size[ a ];
			for ( let d = 1; d < off[ i ]; d ++ ) off[ i ] = Math.min( off[ i ], at >= d ? Math.max( d, was[ i - d * step ] ) : far, at + d < size[ a ] ? Math.max( d, was[ i + d * step ] ) : far );

		}

	} );
	const solid: Solid = ( x, y, z, out ) => {

		const X = Math.floor( x / side ), Y = Math.floor( y / side ), Z = Math.floor( z / side );
		const X0 = X - from[ 0 ], Y0 = Y - from[ 1 ], Z0 = Z - from[ 2 ], nearest = X0 < 0 || Y0 < 0 || Z0 < 0 || X0 >= size[ 0 ] || Y0 >= size[ 1 ] || Z0 >= size[ 2 ] ? far : off[ X0 + size[ 0 ] * ( Y0 + size[ 1 ] * Z0 ) ];
		let best = Infinity, at = - 1;
		for ( let r = nearest; r <= 4 && best > ( ( r - 1 ) * side ) ** 2; r ++ ) for ( let i = - r; i <= r; i ++ ) for ( let j = - r; j <= r; j ++ ) for ( let k = - r; k <= r; k += Math.abs( i ) === r || Math.abs( j ) === r || r === 0 ? 1 : 2 * r ) for ( const p of cells.get( key( X + i, Y + j, Z + k ) ) ?? [] ) {

			const d = ( P[ p ] - x ) ** 2 + ( P[ p + 1 ] - y ) ** 2 + ( P[ p + 2 ] - z ) ** 2;
			if ( d < best ) {

				best = d;
				at = p;

			}

		}
		out[ 0 ] = 0;
		out[ 1 ] = 1;
		out[ 2 ] = 0;
		if ( at < 0 || best > reach * reach ) return reach;
		const dx = x - P[ at ], dy = y - P[ at + 1 ], dz = z - P[ at + 2 ], up = dx * N[ at ] + dy * N[ at + 1 ] + dz * N[ at + 2 ], aside = Math.sqrt( Math.max( 0, best - up * up ) );
		// (over its face it is as far off as it is high above it; past an edge, as far as the edge is)
		if ( aside < 1.5 * cell || up < 0 ) {

			out[ 0 ] = N[ at ];
			out[ 1 ] = N[ at + 1 ];
			out[ 2 ] = N[ at + 2 ];
			return up;

		}
		const d = Math.sqrt( best );
		out[ 0 ] = dx / d;
		out[ 1 ] = dy / d;
		out[ 2 ] = dz / d;
		return d;

	};
	const way: Vec = [ 0, 0, 0 ];
	return { solid, reach, low, high, met: ( from, toward, far ) => {

		// (nothing is met before it comes to where the thing is)
		let s = 0;
		for ( let a = 0; a < 3; a ++ ) if ( Math.abs( toward[ a ] ) > 1e-6 ) s = Math.max( s, Math.min( ( low[ a ] - reach - from[ a ] ) / toward[ a ], ( high[ a ] + reach - from[ a ] ) / toward[ a ] ) );
		while ( s < far ) {

			const d = solid( from[ 0 ] + toward[ 0 ] * s, from[ 1 ] + toward[ 1 ] * s, from[ 2 ] + toward[ 2 ] * s, way );
			if ( d < 0.15 * cell ) return s;
			s += Math.max( 0.15 * cell, 0.8 * d );

		}
		return null;

	} };

}
