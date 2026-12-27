// The rivers of a world as its water knows them ( rivers.wgsl ): straight pieces that turn alike where they meet, each with how fast its
// water runs, and a net over the world by which the nearest is found for any place.
import type { GpuBuffer, Kit } from '../../render/detail/index.ts';
import { PIECE } from '../land/rivers.ts';

/** how wide a square of the net is, metres ( rivers.wgsl ), and how far beyond its water a river is asked for */
const NET = 16, REACH = 6;
/** numbers to a piece: rivers.wgsl's `Piece` */
export const NUMBERS = 20;

export class Rivers {

	readonly lies: Record<'pieces' | 'squares_of' | 'lists', GpuBuffer>;
	readonly count: number;
	/** the pieces, NUMBERS each */
	readonly told: readonly number[];

	/** `pieces`: land/rivers.ts; `half`: half the world's side; `sea`: a river that has come down to it is the sea. */
	constructor( kit: Kit, pieces: Float32Array, half: number, sea: number ) {

		const all = joined( pieces ), kept: number[] = [];
		for ( let o = 0; o < all.length; o += NUMBERS ) if ( all[ o + 1 ] > sea + 0.02 || all[ o + 9 ] > sea + 0.02 ) for ( let k = 0; k < NUMBERS; k ++ ) kept.push( all[ o + k ] );
		this.count = kept.length / NUMBERS;
		this.told = kept;
		const n = 2 * half / NET, lists: number[][] = Array.from( { length: n * n }, () => [] ), inside = ( v: number ): number => Math.min( n - 1, Math.max( 0, Math.floor( ( v + half ) / NET ) ) );
		for ( let k = 0; k < this.count; k ++ ) {

			const [ ax, , az, ah ] = kept.slice( k * NUMBERS, k * NUMBERS + 4 ), [ bx, , bz, bh ] = kept.slice( k * NUMBERS + 8, k * NUMBERS + 12 ), r = Math.max( ah, bh ) + REACH;
			for ( let j = inside( Math.min( az, bz ) - r ); j <= inside( Math.max( az, bz ) + r ); j ++ ) for ( let i = inside( Math.min( ax, bx ) - r ); i <= inside( Math.max( ax, bx ) + r ); i ++ ) lists[ j * n + i ].push( k );

		}
		const begins = new Uint32Array( n * n + 1 );
		lists.forEach( ( l, k ) => { begins[ k + 1 ] = begins[ k ] + l.length; } );
		this.lies = { pieces: kit.filled( 'river pieces', Float32Array.from( this.count ? kept : new Array<number>( NUMBERS ).fill( 0 ) ) ), squares_of: kit.filled( 'river net', begins ), lists: kit.filled( 'river lists', Uint32Array.from( begins[ n * n ] ? lists.flat() : [ 0 ] ) ) };

	}

}

/** The pieces with all that is told of them. Two that meet turn alike there: else a gap would open at the outer bank, a white spike as seen from above. */
function joined( pieces: Float32Array ): Float32Array {

	const count = pieces.length / PIECE, out = new Float32Array( count * NUMBERS ), long = new Float32Array( count ), starts = new Map<string, number>(), key = ( x: number, z: number ): string => `${ Math.round( x * 10 ) } ${ Math.round( z * 10 ) }`;
	for ( let k = 0; k < count; k ++ ) {

		const [ ax, ay, az, ah, bx, by, bz, bh ] = pieces.subarray( k * PIECE, ( k + 1 ) * PIECE ), l = long[ k ] = Math.max( 1e-3, Math.hypot( bx - ax, bz - az ) ), falls = Math.max( 0, ay - by ) / l;
		// ( Manning: as fast as it is steep and deep )
		const fast = Math.min( 5, 14 * Math.sqrt( Math.max( 0.0004, falls ) ) * Math.cbrt( ah * 0.24 ) ** 2 ), way = [ ( bx - ax ) / l, ( bz - az ) / l, fast, 0 ];
		out.set( [ ax, ay, az, ah, ...way, bx, by, bz, bh, ...way, falls, 0, 0, 0 ], k * NUMBERS );
		starts.set( key( ax, az ), k );

	}
	// what comes before each: of several that run together the widest, the others run into it
	const before = new Int32Array( count ).fill( - 1 );
	for ( let k = 0; k < count; k ++ ) {

		const next = starts.get( key( pieces[ k * PIECE + 4 ], pieces[ k * PIECE + 6 ] ) );
		if ( next !== undefined && next !== k && ( before[ next ] < 0 || pieces[ before[ next ] * PIECE + 3 ] < pieces[ k * PIECE + 3 ] ) ) before[ next ] = k;

	}
	const after = new Int32Array( count ).fill( - 1 );
	before.forEach( ( k, next ) => { if ( k >= 0 ) after[ k ] = next; } );
	for ( let first = 0; first < count; first ++ ) {

		if ( before[ first ] >= 0 ) continue;
		for ( let k = first, along = 0; k >= 0; k = after[ k ] ) {

			const o = k * NUMBERS, next = after[ k ];
			out[ o + 7 ] = along;
			out[ o + 15 ] = along += long[ k ];
			if ( next < 0 ) continue;
			const p = next * NUMBERS, [ ax, az ] = [ out[ o + 12 ], out[ o + 13 ] ], [ bx, bz ] = [ out[ p + 12 ], out[ p + 13 ] ], x = ax + bx, z = az + bz, l = Math.hypot( x, z ) || 1, fast = ( out[ o + 14 ] + out[ p + 14 ] ) / 2;
			const bends = Math.asin( Math.max( - 1, Math.min( 1, ax * bz - az * bx ) ) ) / ( ( long[ k ] + long[ next ] ) / 2 );
			for ( const at of [ o + 12, p + 4 ] ) { out[ at ] = x / l; out[ at + 1 ] = z / l; out[ at + 2 ] = fast; }
			out[ o + 18 ] = out[ p + 17 ] = bends;

		}

	}
	return out;

}
