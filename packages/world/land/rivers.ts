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
/** how deep a river of a width is cut in its middle, metres */
export const deepIn = ( width: number ): number => 0.3 + DEEP * width;
export const depthOf = ( flow: number ): number => deepIn( widthOf( flow ) );

type Place = readonly number[];
/** A stretch of a river as the terrain generator tells it ( packages/terrain/processes/water.ts ): a curve from a past q to b, joined to p where there is one, and the ground whose water runs in it, m². */
interface Stretch { p: Place | null; a: Place; q: Place; b: Place; flow: number }

/** Straight pieces of rivers, eight numbers each: from x, water level, z, half the width, to the same. A piece that is level and higher than the sea is water that stands, and reaches round its ends too. */
export const RIVER_PIECE = 8;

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

/** What the terrain generator's first level tells of the water that stands on it ( packages/terrain/kernel/types.ts `Chart` ). */
interface Stood { cell: number; i0: number; j0: number; w: number; h: number; rock: ArrayLike<number>; pool: ArrayLike<number>; part: ArrayLike<number> }

/** How high water stands over the sea on a cell of the first level; - Infinity where none does. */
const lakeOn = ( { rock, pool, part }: Stood, k: number, sea: number ): number => part[ k ] >= 0 && pool[ k ] > rock[ k ] + 0.01 && pool[ k ] > sea + 0.02 ? pool[ k ] : - Infinity;

/** The pieces of the lakes that lie higher than the sea. Each is covered with rounds of water, all at its level, that go no farther than to the nearest dry ground: where its shore is, the ground tells. */
export function lakesOf( chart: Stood, sea: number ): Float32Array {

	const { cell, i0, j0, w, h } = chart, n = w * h, seen = new Uint8Array( n ), far = new Map<number, number>(), out: number[] = [];
	for ( let s = 0; s < n; s ++ ) {

		const level = seen[ s ] ? - Infinity : lakeOn( chart, s, sea );
		if ( level === - Infinity ) continue;
		const cells = [ s ], shore: number[] = [];
		seen[ s ] = 1;
		for ( const k of cells ) {

			const i = k % w, j = ( k - i ) / w;
			let ends = false;
			for ( let d = 0; d < 9; d ++ ) {

				const a = i + d % 3 - 1, b = j + Math.floor( d / 3 ) - 1, o = b * w + a;
				if ( a < 0 || b < 0 || a >= w || b >= h || Math.abs( lakeOn( chart, o, sea ) - level ) > 0.01 ) { ends = true; continue; }
				if ( ! seen[ o ] ) { seen[ o ] = 1; cells.push( o ); }

			}
			if ( ends ) shore.push( k );

		}
		// how far each of its cells is from the nearest that is none of it, in cells: from the shore inwards, each asks those before it which that was
		far.clear();
		const from = new Map<number, [ number, number ]>(), own = new Set( cells );
		for ( const k of shore ) {

			const i = k % w, j = ( k - i ) / w;
			let least = Infinity, to: [ number, number ] = [ i, j ];
			for ( let d = 0; d < 9; d ++ ) { const a = d % 3 - 1, b = Math.floor( d / 3 ) - 1, r = a * a + b * b, o = ( j + b ) * w + i + a; if ( r && r < least && ( i + a < 0 || j + b < 0 || i + a >= w || j + b >= h || ! own.has( o ) ) ) { least = r; to = [ i + a, j + b ]; } }
			from.set( k, to );
			far.set( k, Math.sqrt( least ) );

		}
		for ( let front = shore; front.length; ) {

			const next = new Set<number>();
			for ( const k of front ) {

				const i = k % w, [ x, y ] = from.get( k )!;
				for ( const o of [ k - 1, k + 1, k - w, k + w, k - w - 1, k - w + 1, k + w - 1, k + w + 1 ] ) if ( own.has( o ) && Math.abs( o % w - i ) < 2 ) {

					const r = Math.hypot( o % w - x, Math.floor( o / w ) - y );
					if ( r < ( far.get( o ) ?? Infinity ) - 1e-9 ) { far.set( o, r ); from.set( o, [ x, y ] ); next.add( o ); }

				}

			}
			front = [ ...next ];

		}
		// ( the widest first: what one has covered needs no other )
		const open = new Set( cells.sort( ( a, b ) => far.get( b )! - far.get( a )! || a - b ) );
		for ( const k of open ) {

			const i = k % w, j = ( k - i ) / w, r = far.get( k )!, x = ( i0 + i + 0.5 ) * cell, z = ( j0 + j + 0.5 ) * cell, reach = Math.floor( r );
			out.push( x, level, z, r * cell, x + 1, level, z, r * cell );
			for ( let b = - reach; b <= reach; b ++ ) for ( let a = - reach; a <= reach; a ++ ) if ( Math.hypot( a, b ) + Math.SQRT1_2 <= r ) open.delete( ( j + b ) * w + i + a );
			open.delete( k );

		}

	}
	return Float32Array.from( out );

}

/** How high the water of a lake stands at a place or right beside it; - Infinity where there is none. */
export function lakeAt( chart: Stood, x: number, z: number, sea: number ): number {

	const { cell, i0, j0, w, h } = chart, i = Math.floor( x / cell - 0.5 ) - i0, j = Math.floor( z / cell - 0.5 ) - j0;
	let level = - Infinity;
	for ( let d = 0; d < 4; d ++ ) { const a = i + ( d & 1 ), b = j + ( d >> 1 ); if ( a >= 0 && b >= 0 && a < w && b < h ) level = Math.max( level, lakeOn( chart, b * w + a, sea ) ); }
	return level;

}

/** The nearest river to a place: how far its middle is, half its width and its level there; `far` when there is none so near. */
export interface Near { far: number; half: number; level: number }

/** how wide the squares of a wide stretch of ground are, each of which is looked through when it is first asked for, metres */
const SQUARE = 1024;

/** A quick way to ask for the nearest river, for the pieces round one stretch of ground. */
export function riversNear( pieces: Float32Array, x0: number, z0: number, x1: number, z1: number, reach: number ): ( x: number, z: number, out: Near ) => void {

	if ( ( x1 - x0 ) * ( z1 - z0 ) > 16 * SQUARE * SQUARE ) return inSquares( pieces, x0, z0, x1, z1, reach );
	const CELL = 16, w = Math.ceil( ( x1 - x0 ) / CELL ), h = Math.ceil( ( z1 - z0 ) / CELL ), lists: number[][] = Array.from( { length: w * h }, () => [] );
	for ( let o = 0; o < pieces.length; o += RIVER_PIECE ) {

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

/** The same for a land so wide that lists for all its cells would take seconds and gigabytes. */
function inSquares( pieces: Float32Array, x0: number, z0: number, x1: number, z1: number, reach: number ): ReturnType<typeof riversNear> {

	const w = Math.ceil( ( x1 - x0 ) / SQUARE ), h = Math.ceil( ( z1 - z0 ) / SQUARE ), within = new Map<number, number[]>(), made = new Map<number, ReturnType<typeof riversNear>>();
	for ( let o = 0; o < pieces.length; o += RIVER_PIECE ) {

		const r = reach + Math.max( pieces[ o + 3 ], pieces[ o + 7 ] ), low = ( a: number, from: number ): number => Math.max( 0, Math.floor( ( Math.min( pieces[ o + a ], pieces[ o + a + 4 ] ) - r - from ) / SQUARE ) ), high = ( a: number, from: number, most: number ): number => Math.min( most - 1, Math.floor( ( Math.max( pieces[ o + a ], pieces[ o + a + 4 ] ) + r - from ) / SQUARE ) );
		for ( let j = low( 2, z0 ); j <= high( 2, z0, h ); j ++ ) for ( let i = low( 0, x0 ); i <= high( 0, x0, w ); i ++ ) { const k = j * w + i, list = within.get( k ); if ( list ) list.push( o ); else within.set( k, [ o ] ); }

	}
	return ( x, z, out ) => {

		const i = Math.floor( ( x - x0 ) / SQUARE ), j = Math.floor( ( z - z0 ) / SQUARE ), k = j * w + i, list = i < 0 || j < 0 || i >= w || j >= h ? undefined : within.get( k );
		if ( ! list ) { out.far = Infinity; return; }
		let near = made.get( k );
		if ( ! near ) {

			const own = new Float32Array( list.length * RIVER_PIECE );
			list.forEach( ( o, n ) => own.set( pieces.subarray( o, o + RIVER_PIECE ), n * RIVER_PIECE ) );
			const ax = x0 + i * SQUARE, az = z0 + j * SQUARE;
			made.set( k, near = riversNear( own, ax, az, ax + SQUARE, az + SQUARE, reach ) );

		}
		near( x, z, out );

	};

}

/** How high the ground may reach beside a river: its bed is a bowl, and its banks rise from it. `more` is what makes them uneven, metres. */
export function bedAt( n: Near, more: number ): number {

	const deep = 0.3 + DEEP * 2 * n.half, d = n.far - more;
	if ( d < n.half ) return n.level - deep * ( 1 - ( Math.max( 0, d ) / n.half ) ** 2 );
	return n.level + ( d - n.half ) * BANK;

}
