// How much a handful of triangles hides, seen from all round: the number that every coarser level must keep.
//
// The triangles are drawn as small black and white pictures, one from each of a dozen ways, and the
// squares that are covered are counted. A sheet hides from both sides, anything else only with the side
// that faces the viewer, as the renderer draws them.
import { CORNER } from './Mesh.ts';

/** Ways to look from, spread evenly over the ball, each with the two directions across it. */
const WAYS = Array.from( { length: 12 }, ( _, i ) => {

	const y = 1 - ( i + 0.5 ) / 6, r = Math.sqrt( 1 - y * y ), a = i * 2.399963, d = [ r * Math.cos( a ), y, r * Math.sin( a ) ];
	const l = Math.hypot( d[ 0 ], d[ 2 ] ), u = [ d[ 2 ] / l, 0, - d[ 0 ] / l ];
	return { u, v: [ d[ 1 ] * u[ 2 ] - d[ 2 ] * u[ 1 ], d[ 2 ] * u[ 0 ] - d[ 0 ] * u[ 2 ], d[ 0 ] * u[ 1 ] - d[ 1 ] * u[ 0 ] ] };

} );

/** The most squares along one side of a picture. */
const SIDE = 192;
const seen = new Int32Array( SIDE * SIDE );
let turn = 0;

/** The squares each way sees covered, all ways together. `cell` is a square's side, metres; the pictures are centred on `middle`. */
export function hidden( corners: Float32Array, index: Uint32Array, sheet: ( triangle: number ) => boolean, middle: ArrayLike<number>, reach: number, cell: number ): number {

	const side = Math.min( SIDE, Math.ceil( 2 * reach / cell ) + 2 ), h = Math.max( cell, 2 * reach / ( SIDE - 2 ) ), half = side / 2, S = CORNER.size;
	let count = 0;
	for ( const { u, v } of WAYS ) {

		turn ++;
		for ( let t = 0; t < index.length; t += 3 ) {

			const a = index[ t ] * S, b = index[ t + 1 ] * S, c = index[ t + 2 ] * S;
			const ax = corners[ a ] - middle[ 0 ], ay = corners[ a + 1 ] - middle[ 1 ], az = corners[ a + 2 ] - middle[ 2 ];
			const bx = corners[ b ] - middle[ 0 ], by = corners[ b + 1 ] - middle[ 1 ], bz = corners[ b + 2 ] - middle[ 2 ];
			const cx = corners[ c ] - middle[ 0 ], cy = corners[ c + 1 ] - middle[ 1 ], cz = corners[ c + 2 ] - middle[ 2 ];
			let x0 = ( ax * u[ 0 ] + ay * u[ 1 ] + az * u[ 2 ] ) / h + half, y0 = ( ax * v[ 0 ] + ay * v[ 1 ] + az * v[ 2 ] ) / h + half;
			let x1 = ( bx * u[ 0 ] + by * u[ 1 ] + bz * u[ 2 ] ) / h + half, y1 = ( bx * v[ 0 ] + by * v[ 1 ] + bz * v[ 2 ] ) / h + half;
			const x2 = ( cx * u[ 0 ] + cy * u[ 1 ] + cz * u[ 2 ] ) / h + half, y2 = ( cx * v[ 0 ] + cy * v[ 1 ] + cz * v[ 2 ] ) / h + half;
			const area = ( x1 - x0 ) * ( y2 - y0 ) - ( x2 - x0 ) * ( y1 - y0 );
			if ( area === 0 || ( area < 0 && ! sheet( t / 3 ) ) ) continue;
			if ( area < 0 ) {

				const x = x0, y = y0;
				x0 = x1;
				y0 = y1;
				x1 = x;
				y1 = y;

			}
			// (a square counts when its middle is covered, as a pixel does)
			const left = Math.max( 0, Math.ceil( Math.min( x0, x1, x2 ) - 0.5 ) ), right = Math.min( side - 1, Math.floor( Math.max( x0, x1, x2 ) - 0.5 ) );
			const low = Math.max( 0, Math.ceil( Math.min( y0, y1, y2 ) - 0.5 ) ), high = Math.min( side - 1, Math.floor( Math.max( y0, y1, y2 ) - 0.5 ) );
			for ( let j = low; j <= high; j ++ ) for ( let i = left; i <= right; i ++ ) {

				const x = i + 0.5, y = j + 0.5;
				if ( ( x1 - x0 ) * ( y - y0 ) - ( x - x0 ) * ( y1 - y0 ) < 0 || ( x2 - x1 ) * ( y - y1 ) - ( x - x1 ) * ( y2 - y1 ) < 0 || ( x0 - x2 ) * ( y - y2 ) - ( x - x2 ) * ( y0 - y2 ) < 0 ) continue;
				const k = j * SIDE + i;
				if ( seen[ k ] === turn ) continue;
				seen[ k ] = turn;
				count ++;

			}

		}

	}
	return count;

}
