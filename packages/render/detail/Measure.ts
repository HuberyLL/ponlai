// How much a handful of triangles hides, seen from all round: the number that every coarser level must keep.
//
// The triangles are drawn as small black and white pictures, one from each of a dozen ways, and the
// squares that are covered are counted. A sheet hides from both sides, anything else only with the side
// that faces the viewer, as the renderer draws them.
//
// And which of a whole thing's triangles anyone sees who stands outside it ( `outermost` ).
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

/** Ways to look at a whole thing from. */
const ROUND = 96;
/** The most pixels along one side of such a picture. */
const WIDEST = 2048;

/** For each triangle of a thing in how many pixels it is seen, from all round and by one who stands outside of it. `places`: three
 * corners each, nine numbers; `sheet`: seen from both sides; `pixel`: how wide one is, metres. */
export function outermost( places: Float32Array, sheet: Uint8Array, pixel: number ): Uint32Array {

	const n = sheet.length, seen = new Uint32Array( n ), lo = [ Infinity, Infinity, Infinity ], hi = [ - Infinity, - Infinity, - Infinity ];
	for ( let i = 0; i < places.length; i ++ ) {

		const k = i % 3, v = places[ i ];
		if ( v < lo[ k ] ) lo[ k ] = v;
		if ( v > hi[ k ] ) hi[ k ] = v;

	}
	const wide = Math.hypot( hi[ 0 ] - lo[ 0 ], hi[ 1 ] - lo[ 1 ], hi[ 2 ] - lo[ 2 ] ), h = Math.max( pixel, wide / ( WIDEST - 2 ) ), side = Math.ceil( wide / h ) + 2, half = side / 2;
	const mx = ( lo[ 0 ] + hi[ 0 ] ) / 2, my = ( lo[ 1 ] + hi[ 1 ] ) / 2, mz = ( lo[ 2 ] + hi[ 2 ] ) / 2, deep = new Float32Array( side * side ), who = new Int32Array( side * side );
	for ( let w = 0; w < ROUND; w ++ ) {

		// ( the way towards the viewer, and the picture's two sides )
		const up = 1 - ( w + 0.5 ) / ROUND * 2, r = Math.sqrt( 1 - up * up ), a = w * 2.399963, dx = r * Math.cos( a ), dz = r * Math.sin( a ), ux = dz / r, uz = - dx / r;
		const vx = up * uz, vy = dz * ux - dx * uz, vz = - up * ux;
		deep.fill( - Infinity );
		who.fill( - 1 );
		for ( let t = 0, o = 0; t < n; t ++, o += 9 ) {

			const ax = places[ o ] - mx, ay = places[ o + 1 ] - my, az = places[ o + 2 ] - mz, bx = places[ o + 3 ] - mx, by = places[ o + 4 ] - my, bz = places[ o + 5 ] - mz, cx = places[ o + 6 ] - mx, cy = places[ o + 7 ] - my, cz = places[ o + 8 ] - mz;
			const x0 = ( ax * ux + az * uz ) / h + half, x1 = ( bx * ux + bz * uz ) / h + half, x2 = ( cx * ux + cz * uz ) / h + half;
			const left = Math.ceil( Math.min( x0, x1, x2 ) - 0.5 ), right = Math.floor( Math.max( x0, x1, x2 ) - 0.5 );
			if ( left > right ) continue;
			const y0 = ( ax * vx + ay * vy + az * vz ) / h + half, y1 = ( bx * vx + by * vy + bz * vz ) / h + half, y2 = ( cx * vx + cy * vy + cz * vz ) / h + half;
			const low = Math.ceil( Math.min( y0, y1, y2 ) - 0.5 ), high = Math.floor( Math.max( y0, y1, y2 ) - 0.5 );
			if ( low > high ) continue;
			const area = ( x1 - x0 ) * ( y2 - y0 ) - ( x2 - x0 ) * ( y1 - y0 );
			if ( area === 0 || ( area < 0 && ! sheet[ t ] ) ) continue;
			const z0 = ax * dx + ay * up + az * dz, z1 = bx * dx + by * up + bz * dz, z2 = cx * dx + cy * up + cz * dz;
			for ( let j = low; j <= high; j ++ ) for ( let i = left; i <= right; i ++ ) {

				const x = i + 0.5, y = j + 0.5, p = ( ( x1 - x ) * ( y2 - y ) - ( x2 - x ) * ( y1 - y ) ) / area, q = ( ( x2 - x ) * ( y0 - y ) - ( x0 - x ) * ( y2 - y ) ) / area;
				if ( p < 0 || q < 0 || p + q > 1 ) continue;
				const z = p * z0 + q * z1 + ( 1 - p - q ) * z2, k = j * side + i;
				if ( z <= deep[ k ] ) continue;
				deep[ k ] = z;
				who[ k ] = t;

			}

		}
		for ( let k = 0; k < who.length; k ++ ) if ( who[ k ] >= 0 ) seen[ who[ k ] ] ++;

	}
	return seen;

}
