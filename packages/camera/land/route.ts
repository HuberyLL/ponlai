// A way through the air from one place to another that goes round what is high instead of over it.
//
// The land is taken in squares, and the way is the cheapest through them (A*: P. Hart, N. Nilsson, B. Raphael, 1968),
// where a square costs its width and more the higher it stands over the straight line between the two ends. So
// a flight between two valleys goes over the pass between them, not over the summit.
import { vec, type Vec3 } from '../Vec.ts';
import type { Land } from './Land.ts';

const WIDE = 64;

/** Places from `a` to `b`, both among them, `clear` metres over what stands there, about `apart` metres from each other. */
export function route( land: Land, a: Readonly<Vec3>, b: Readonly<Vec3>, clear: number, apart = 150 ): Vec3[] {

	const n = Math.floor( 2 * land.half / WIDE ), cellOf = ( v: number ) => Math.min( Math.max( Math.floor( ( v + land.half ) / WIDE ), 0 ), n - 1 ), middle = ( i: number ) => ( i + 0.5 ) * WIDE - land.half;
	const ai = cellOf( a.x ), aj = cellOf( a.z ), bi = cellOf( b.x ), bj = cellOf( b.z ), begin = aj * n + ai, end = bj * n + bi, long = Math.max( Math.hypot( b.x - a.x, b.z - a.z ), 1 );
	const cost = new Float32Array( n * n ).fill( Infinity ), came = new Int32Array( n * n ).fill( - 1 ), done = new Uint8Array( n * n ), rest = ( k: number ) => Math.hypot( k % n - bi, Math.floor( k / n ) - bj ) * WIDE;
	// what is open, in a heap by its cost and what is left at least
	const heap: number[] = [], worth = new Float32Array( n * n ), push = ( k: number ): void => {

		heap.push( k );
		for ( let i = heap.length - 1; i > 0; ) { const p = ( i - 1 ) >> 1; if ( worth[ heap[ p ] ] <= worth[ heap[ i ] ] ) break; [ heap[ p ], heap[ i ] ] = [ heap[ i ], heap[ p ] ]; i = p; }

	}, pop = (): number => {

		const top = heap[ 0 ], last = heap.pop()!;
		if ( heap.length ) {

			heap[ 0 ] = last;
			for ( let i = 0; ; ) { let m = i; for ( const c of [ 2 * i + 1, 2 * i + 2 ] ) if ( c < heap.length && worth[ heap[ c ] ] < worth[ heap[ m ] ] ) m = c; if ( m === i ) break; [ heap[ m ], heap[ i ] ] = [ heap[ i ], heap[ m ] ]; i = m; }

		}
		return top;

	};
	cost[ begin ] = 0;
	worth[ begin ] = rest( begin );
	push( begin );
	while ( heap.length ) {

		const k = pop();
		if ( k === end ) break;
		if ( done[ k ] ) continue;
		done[ k ] = 1;
		const i = k % n, j = Math.floor( k / n );
		for ( let q = 0; q < 9; q ++ ) {

			const u = i + q % 3 - 1, v = j + Math.floor( q / 3 ) - 1, m = v * n + u;
			if ( q === 4 || u < 0 || v < 0 || u >= n || v >= n || done[ m ] ) continue;
			const x = middle( u ), z = middle( v ), t = Math.min( Math.hypot( x - a.x, z - a.z ) / long, 1 ), over = Math.max( land.above( x, z, WIDE / 2 ) + clear - ( a.y + ( b.y - a.y ) * t ), 0 );
			const c = cost[ k ] + ( q % 2 ? 1 : Math.SQRT2 ) * WIDE * ( 1 + over / 25 );
			if ( c >= cost[ m ] ) continue;
			cost[ m ] = c;
			came[ m ] = k;
			worth[ m ] = c + rest( m );
			push( m );

		}

	}
	const cells: number[] = [];
	for ( let k = end; k >= 0 && cells.length < n * n; k = came[ k ] ) cells.push( k );
	cells.reverse();
	// (its corners are cut, then it is told in even steps)
	let line = cells.map( ( k ) => vec( middle( k % n ), 0, middle( Math.floor( k / n ) ) ) );
	line[ 0 ] = vec( a.x, 0, a.z );
	line[ line.length - 1 ] = vec( b.x, 0, b.z );
	for ( let round = 0; round < 12; round ++ ) line = line.map( ( p, k ) => k === 0 || k === line.length - 1 ? p : vec( ( line[ k - 1 ].x + 2 * p.x + line[ k + 1 ].x ) / 4, 0, ( line[ k - 1 ].z + 2 * p.z + line[ k + 1 ].z ) / 4 ) );
	const count = Math.max( Math.round( ( line.length - 1 ) * WIDE / apart ), 1 );
	return Array.from( { length: count + 1 }, ( _, q ) => {

		if ( q === 0 ) return { ...a };
		if ( q === count ) return { ...b };
		const u = q / count * ( line.length - 1 ), k = Math.min( Math.floor( u ), line.length - 2 ), f = u - k, x = line[ k ].x + ( line[ k + 1 ].x - line[ k ].x ) * f, z = line[ k ].z + ( line[ k + 1 ].z - line[ k ].z ) * f;
		return vec( x, Math.max( a.y + ( b.y - a.y ) * q / count, land.above( x, z, apart / 3 ) + clear ), z );

	} );

}
