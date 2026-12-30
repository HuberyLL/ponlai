// The rivers of a world: the beds they have cut into the ground they run over, and the water in them.
//
// The generator says where water runs and how much. How wide and deep a river is follows from that alone:
// its width goes with the root of the ground it drains, and it is about a tenth as deep ( Leopold and Maddock 1953 ).

/** the ground whose water makes a stream that one sees as one, m² */
export const RIVER = 5e5;
/** how wide a river with 1 km² behind it is, metres, how deep against that, and how far its water lies under the ground beside it */
const WIDE = 4.2, DEEP = 0.12, UNDER = 0.45;
/** how steep its banks are */
const BANK = 0.8;
/** straight pieces to a stretch */
const PIECES = 8;

export const widthOf = ( flow: number ): number => WIDE * Math.sqrt( flow / 1e6 );
export const depthOf = ( flow: number ): number => 0.3 + DEEP * widthOf( flow );

type Place = readonly number[];
/** A stretch of a river as the terrain generator tells it ( packages/terrain/processes/water.ts ): a curve from a past q to b, joined to p where there is one, and the ground whose water runs in it, m². */
interface Stretch { p: Place | null; a: Place; q: Place; b: Place; flow: number }

/** Straight pieces of rivers, eight numbers each: from x, water level, z, half the width, to the same. A piece that is level and higher than the sea is water that stands, and reaches round its ends too. */
export const PIECE = 8;

export function piecesOf( stretches: readonly Stretch[], sea: number ): Float32Array {

	const out: number[] = [];
	for ( const { p, a, q, b, flow } of stretches ) {

		if ( flow < RIVER ) continue;
		const half = widthOf( flow ) / 2, level = ( y: number ): number => Math.max( sea, y - UNDER );
		let last = p ? [ p[ 0 ], level( p[ 1 ] ), p[ 2 ], half ] : null;
		for ( let k = 0; k <= PIECES; k ++ ) {

			const t = k / PIECES, at = ( e: number ): number => ( 1 - t ) * ( 1 - t ) * a[ e ] + 2 * t * ( 1 - t ) * q[ e ] + t * t * b[ e ];
			const now = [ at( 0 ), level( at( 1 ) ), at( 2 ), half ];
			if ( last ) out.push( ...last, ...now );
			last = now;

		}

	}
	return Float32Array.from( out );

}

/** Water that stands in a bowl of its own, round a line from a to b, and where it runs over into the next one ( packages/terrain/kernel/bowls.ts ). */
interface Bowl { a: Place; b: Place; half: number; level: number; out: Place; to: Place; wide: number }

/** The pieces of such water; `levelAt`: how high it stands at a place. */
export function standing( bowls: readonly Bowl[], levelAt: ( x: number, z: number ) => number | null ): Float32Array {

	const out: number[] = [];
	for ( const { a, b, half, level, out: from, to, wide } of bowls ) {

		// ( one that is round is told by a line all the same )
		const short = Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ) < 1 ? 1 : 0, next = wide ? levelAt( to[ 0 ], to[ 1 ] ) : null;
		out.push( a[ 0 ], level, a[ 1 ], half, b[ 0 ] + short, level, b[ 1 ], half );
		if ( next !== null && next < level ) out.push( from[ 0 ], level, from[ 1 ], wide / 2, to[ 0 ], next, to[ 1 ], wide / 2 );

	}
	return Float32Array.from( out );

}

/** The nearest river to a place: how far its middle is, half its width and its level there; `far` when there is none so near. */
export interface Near { far: number; half: number; level: number }

/** A quick way to ask for the nearest river, for the pieces round one stretch of ground. */
export function riversNear( pieces: Float32Array, x0: number, z0: number, x1: number, z1: number, reach: number ): ( x: number, z: number, out: Near ) => void {

	const CELL = 16, w = Math.ceil( ( x1 - x0 ) / CELL ), h = Math.ceil( ( z1 - z0 ) / CELL ), lists: number[][] = Array.from( { length: w * h }, () => [] );
	for ( let o = 0; o < pieces.length; o += PIECE ) {

		const ax = pieces[ o ], az = pieces[ o + 2 ], bx = pieces[ o + 4 ], bz = pieces[ o + 6 ], r = reach + pieces[ o + 3 ];
		const i0 = Math.max( 0, Math.floor( ( Math.min( ax, bx ) - r - x0 ) / CELL ) ), i1 = Math.min( w - 1, Math.floor( ( Math.max( ax, bx ) + r - x0 ) / CELL ) );
		const j0 = Math.max( 0, Math.floor( ( Math.min( az, bz ) - r - z0 ) / CELL ) ), j1 = Math.min( h - 1, Math.floor( ( Math.max( az, bz ) + r - z0 ) / CELL ) );
		for ( let j = j0; j <= j1; j ++ ) for ( let i = i0; i <= i1; i ++ ) lists[ j * w + i ].push( o );

	}
	return ( x, z, out ) => {

		out.far = Infinity;
		const i = Math.floor( ( x - x0 ) / CELL ), j = Math.floor( ( z - z0 ) / CELL );
		if ( i < 0 || j < 0 || i >= w || j >= h ) return;
		let best = Infinity;
		for ( const o of lists[ j * w + i ] ) {

			const ax = pieces[ o ], az = pieces[ o + 2 ], dx = pieces[ o + 4 ] - ax, dz = pieces[ o + 6 ] - az, t = Math.max( 0, Math.min( 1, ( ( x - ax ) * dx + ( z - az ) * dz ) / ( dx * dx + dz * dz || 1 ) ) );
			const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt( ex * ex + ez * ez ), half = pieces[ o + 3 ] + ( pieces[ o + 7 ] - pieces[ o + 3 ] ) * t;
			if ( d - half >= best ) continue;
			best = d - half;
			out.far = d;
			out.half = half;
			out.level = pieces[ o + 1 ] + ( pieces[ o + 5 ] - pieces[ o + 1 ] ) * t;

		}

	};

}

/** How high the ground may reach beside a river: its bed is a bowl, and its banks rise from it. `more` is what makes them uneven, metres. */
export function bedAt( n: Near, more: number ): number {

	const deep = 0.3 + DEEP * 2 * n.half, d = n.far - more;
	if ( d < n.half ) return n.level - deep * ( 1 - ( Math.max( 0, d ) / n.half ) ** 2 );
	return n.level + ( d - n.half ) * BANK;

}
