// The rivers of a world as its water knows them ( rivers.wgsl ): straight pieces that turn alike where they meet, each with how fast its
// water runs, and a net over the world by which the nearest is found for any place.
import type { GpuBuffer, Kit } from '../../render/detail/index.ts';
import { RIVER_PIECE } from '../land/rivers.ts';

/** how wide a square of the net is, metres ( rivers.wgsl ), and how far beyond its water a river is asked for */
const NET = 16, REACH = 6;
/** how fast water goes that stands ( land/rivers.ts `PIECE` ), metres a second: hardly */
const STILL = 0.02;
/** numbers to a piece: rivers.wgsl's `Piece` */
export const NUMBERS = 20;

export class Rivers {

	readonly lies: Record<'pieces' | 'squares_of' | 'lists', GpuBuffer>;
	readonly count: number;
	/** the pieces, NUMBERS each, and which comes after each, or - 1 */
	readonly told: Float32Array;
	readonly after: Int32Array;

	/** `pieces`: land/rivers.ts; `half`: half the world's side; `sea`: a river that has come down to it is the sea. */
	constructor( kit: Kit, pieces: Float32Array, half: number, sea: number ) {

		const { all, after } = joined( pieces, sea ), seat = new Int32Array( after.length ).fill( - 1 ), own: number[] = [];
		for ( let k = 0; k < after.length; k ++ ) if ( all[ k * NUMBERS + 1 ] > sea + 0.02 || all[ k * NUMBERS + 9 ] > sea + 0.02 ) seat[ k ] = own.push( k ) - 1;
		this.count = own.length;
		this.after = Int32Array.from( own, ( k ) => after[ k ] < 0 ? - 1 : seat[ after[ k ] ] );
		const told = this.told = new Float32Array( Math.max( 1, this.count ) * NUMBERS );
		own.forEach( ( k, to ) => told.set( all.subarray( k * NUMBERS, ( k + 1 ) * NUMBERS ), to * NUMBERS ) );
		// which of them each square of the world has to ask: first how many, then which ( a great world has millions of squares )
		const n = 2 * half / NET, inside = ( v: number ): number => Math.min( n - 1, Math.max( 0, Math.floor( ( v + half ) / NET ) ) ), begins = new Uint32Array( n * n + 1 );
		const each = ( act: ( square: number, k: number ) => void ): void => {

			for ( let k = 0, o = 0; k < this.count; k ++, o += NUMBERS ) {

				const r = Math.max( told[ o + 3 ], told[ o + 11 ] ) + REACH, right = inside( Math.max( told[ o ], told[ o + 8 ] ) + r ), down = inside( Math.max( told[ o + 2 ], told[ o + 10 ] ) + r );
				for ( let j = inside( Math.min( told[ o + 2 ], told[ o + 10 ] ) - r ); j <= down; j ++ ) for ( let i = inside( Math.min( told[ o ], told[ o + 8 ] ) - r ); i <= right; i ++ ) act( j * n + i, k );

			}

		};
		each( ( square ) => { begins[ square + 1 ] ++; } );
		for ( let k = 0; k < n * n; k ++ ) begins[ k + 1 ] += begins[ k ];
		const lists = new Uint32Array( Math.max( 1, begins[ n * n ] ) ), next = begins.slice( 0, n * n );
		each( ( square, k ) => { lists[ next[ square ] ++ ] = k; } );
		this.lies = { pieces: kit.filled( 'river pieces', told ), squares_of: kit.filled( 'river net', begins ), lists: kit.filled( 'river lists', lists ) };

	}

}

/** The pieces with all that is told of them, and which comes after which. Two that meet turn alike there: else a gap would open at the outer bank, a white spike as seen from above. */
function joined( pieces: Float32Array, sea: number ): { all: Float32Array; after: Int32Array } {

	const count = pieces.length / RIVER_PIECE, out = new Float32Array( count * NUMBERS ), long = new Float32Array( count ), starts = new Map<number, number>(), key = ( x: number, z: number ): number => Math.round( x * 10 ) * 2 ** 22 + Math.round( z * 10 );
	for ( let k = 0; k < count; k ++ ) {

		const [ ax, ay, az, ah, bx, by, bz, bh ] = pieces.subarray( k * RIVER_PIECE, ( k + 1 ) * RIVER_PIECE ), l = long[ k ] = Math.max( 1e-3, Math.hypot( bx - ax, bz - az ) ), falls = Math.max( 0, ay - by ) / l;
		// ( Manning: as fast as it is steep and deep )
		const fast = Math.min( 5, 14 * Math.sqrt( Math.max( 0.0004, falls ) ) * Math.cbrt( ah * 0.24 ) ** 2 ), still = ay === by && ay > sea, way = [ ( bx - ax ) / l, ( bz - az ) / l, still ? STILL : fast, 0 ];
		out.set( [ ax, ay, az, ah, ...way, bx, by, bz, bh, ...way, falls, 0, 0, still ? 1 : 0 ], k * NUMBERS );
		starts.set( key( ax, az ), k );

	}
	// what comes before each: of several that run together the widest, the others run into it
	const before = new Int32Array( count ).fill( - 1 );
	for ( let k = 0; k < count; k ++ ) {

		const next = starts.get( key( pieces[ k * RIVER_PIECE + 4 ], pieces[ k * RIVER_PIECE + 6 ] ) );
		if ( next !== undefined && next !== k && ( before[ next ] < 0 || pieces[ before[ next ] * RIVER_PIECE + 3 ] < pieces[ k * RIVER_PIECE + 3 ] ) ) before[ next ] = k;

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
	return { all: out, after };

}
