// A body given by how far outside it a point lies, turned into a mesh: a surface net.
//
// The body is asked on a lattice, and only near its face: a block of the lattice whose middle lies
// further off than its own reach is all outside or all inside. Each cell the face runs through gets one
// point, drawn onto the face along its slope, and the four cells round a step of the lattice that
// passes the face make one piece of it. So every piece is about as large as the next, whatever the
// shape: a block's flat side, its worn edge and the scoop a blow took out of it.
import type { Vec } from '../vegetation/grown/Axis.ts';

/** How far outside the body a point lies, metres, below 0 inside it: never more than 1.6 times the true distance, or pieces of the face are missed. */
export type Body = ( x: number, y: number, z: number ) => number;

export interface Net {
	/** three numbers a point: where it is, and the way the face looks there */
	points: Float64Array;
	normals: Float64Array;
	/** four points a piece, wound to face outward */
	faces: Uint32Array;
}

/** the lattice's steps in a block that is asked for as a whole */
const BLOCK = 6;
/** The steps of a lattice along the three axes, metres: one number where they are the same. */
export type Cell = number | Readonly<Vec>;
const stepsOf = ( cell: Cell ): Readonly<Vec> => typeof cell === 'number' ? [ cell, cell, cell ] : cell;
/** How far from a point of a lattice the net trusts what a body says there: what a body leaves out of an answer has to lie further off than this, metres. */
export const trusted = ( cell: Cell ): number => BLOCK / 2 * Math.hypot( ...stepsOf( cell ) );

export function netOf( body: Body, low: Readonly<Vec>, high: Readonly<Vec>, cell: Cell ): Net {

	const steps = stepsOf( cell ), [ cx, cy, cz ] = steps, [ nx, ny, nz ] = low.map( ( v, a ) => Math.ceil( ( high[ a ] - v ) / steps[ a ] ) + 3 ), nxy = nx * ny, [ ox, oy, oz ] = low.map( ( v, a ) => v - steps[ a ] ), reach = 1.6 * trusted( cell );
	// (only two rows of blocks and two layers of points are ever held: a lattice as fine as a painted line would not fit whole)
	const HELD = 2 * BLOCK, far = new Float32Array( nxy * HELD ), bx = Math.ceil( nx / BLOCK ), by = Math.ceil( ny / BLOCK ), asked = new Uint8Array( bx * by * 2 ), busy = new Uint8Array( bx * by );
	const fill = ( K: number ) => {

		const slot = K / BLOCK % 2 * bx * by;
		for ( let J = 0; J < ny; J += BLOCK ) for ( let I = 0; I < nx; I += BLOCK ) {

			const c = body( ox + ( I + BLOCK / 2 ) * cx, oy + ( J + BLOCK / 2 ) * cy, oz + ( K + BLOCK / 2 ) * cz ), near = Math.abs( c ) < reach;
			asked[ slot + I / BLOCK + J / BLOCK * bx ] = near ? 1 : 0;
			for ( let k = K; k < Math.min( nz, K + BLOCK ); k ++ ) for ( let j = J; j < Math.min( ny, J + BLOCK ); j ++ ) for ( let i = I; i < Math.min( nx, I + BLOCK ); i ++ ) far[ i + j * nx + k % HELD * nxy ] = near ? body( ox + i * cx, oy + j * cy, oz + k * cz ) : c;

		}

	};
	const layers = [ new Int32Array( nxy ), new Int32Array( nxy ) ], points: number[] = [], normals: number[] = [], faces: number[] = [], corner = new Float64Array( 8 ), held = ( v: number, most: number ) => Math.max( - most, Math.min( most, v ) );
	for ( let k = 0; k < nz - 1; k ++ ) {

		if ( k === 0 ) fill( 0 );
		if ( k % BLOCK === 0 && k + BLOCK < nz ) fill( k + BLOCK );
		// (a cell reaches into the blocks beside its own)
		if ( k % BLOCK === 0 ) for ( let J = 0; J < by; J ++ ) for ( let I = 0; I < bx; I ++ ) {

			let on = 0;
			for ( let j = J; j <= Math.min( by - 1, J + 1 ); j ++ ) for ( let i = I; i <= Math.min( bx - 1, I + 1 ); i ++ ) on |= asked[ i + j * bx ] | asked[ bx * by + i + j * bx ];
			busy[ I + J * bx ] = on;

		}
		const here = k % HELD * nxy, next = ( k + 1 ) % HELD * nxy, at = layers[ k % 2 ], under = layers[ 1 - k % 2 ];
		at.fill( - 1 );
		for ( let j = 0; j < ny - 1; j ++ ) for ( let i = 0; i < nx - 1; i ++ ) {

			if ( i % BLOCK === 0 && ! busy[ i / BLOCK + Math.floor( j / BLOCK ) * bx ] ) {

				i += BLOCK - 1;
				continue;

			}
			const m = i + j * nx, n = here + m, u = next + m, sign = far[ n ] < 0;
			if ( far[ n + 1 ] < 0 === sign && far[ n + nx ] < 0 === sign && far[ n + nx + 1 ] < 0 === sign && far[ u ] < 0 === sign && far[ u + 1 ] < 0 === sign && far[ u + nx ] < 0 === sign && far[ u + nx + 1 ] < 0 === sign ) continue;
			for ( let c = 0; c < 8; c ++ ) corner[ c ] = far[ ( c >> 2 ? u : n ) + ( c & 1 ) + ( c >> 1 & 1 ) * nx ];
			let x = 0, y = 0, z = 0, e = 0, gx = 0, gy = 0, gz = 0;
			for ( let c = 0; c < 8; c ++ ) for ( let a = 1; a < 8; a <<= 1 ) {

				if ( c & a ) continue;
				const p = corner[ c ], q = corner[ c | a ];
				if ( a === 1 ) gx += q - p;
				else if ( a === 2 ) gy += q - p;
				else gz += q - p;
				if ( p < 0 === q < 0 ) continue;
				const t = p / ( p - q );
				x += ( c & 1 ) + ( a === 1 ? t : 0 );
				y += ( c >> 1 & 1 ) + ( a === 2 ? t : 0 );
				z += ( c >> 2 ) + ( a === 4 ? t : 0 );
				e ++;

			}
			gx /= 4 * cx;
			gy /= 4 * cy;
			gz /= 4 * cz;
			const slope = Math.hypot( gx, gy, gz ) || 1;
			gx /= slope;
			gy /= slope;
			gz /= slope;
			const X = ox + ( i + x / e ) * cx, Y = oy + ( j + y / e ) * cy, Z = oz + ( k + z / e ) * cz, d = body( X, Y, Z ) / Math.max( 0.4, slope );
			at[ m ] = points.length / 3;
			// (onto the face, but never out of reach of its neighbours)
			points.push( X - held( gx * d, 0.6 * cx ), Y - held( gy * d, 0.6 * cy ), Z - held( gz * d, 0.6 * cz ) );
			normals.push( gx, gy, gz );

		}
		if ( k === 0 ) continue;
		for ( let j = 1; j < ny - 1; j ++ ) for ( let i = 1; i < nx - 1; i ++ ) {

			// (a step that passes the face lies on the rim of a cell that has a point)
			const m = i + j * nx, c = at[ m ];
			if ( c < 0 ) continue;
			const n = here + m, inside = far[ n ] < 0, piece = ( a: number, b: number, d: number ) => {

				if ( a < 0 || b < 0 || d < 0 ) return;
				if ( inside ) faces.push( a, b, c, d );
				else faces.push( a, d, c, b );

			};
			if ( far[ n + 1 ] < 0 !== inside ) piece( under[ m - nx ], under[ m ], at[ m - nx ] );
			if ( far[ n + nx ] < 0 !== inside ) piece( under[ m - 1 ], at[ m - 1 ], under[ m ] );
			if ( far[ next + m ] < 0 !== inside ) piece( at[ m - 1 - nx ], at[ m - nx ], at[ m - 1 ] );

		}

	}
	// (whoever asks for a part so thin is told so here, and not by an empty list somewhere further on)
	if ( faces.length === 0 ) throw new Error( `the net found no face: the part is thinner than two steps of its mesh, ${ steps.join( ' by ' ) } m ( fine )` );
	return { points: Float64Array.from( points ), normals: Float64Array.from( normals ), faces: Uint32Array.from( faces ) };

}

/** The way a net's face looks at each point, from its pieces as they lie. */
export function lookOf( points: ArrayLike<number>, faces: Uint32Array ): Float64Array {

	const out = new Float64Array( points.length );
	for ( let f = 0; f < faces.length; f += 4 ) {

		const a = 3 * faces[ f ], b = 3 * faces[ f + 1 ], c = 3 * faces[ f + 2 ], d = 3 * faces[ f + 3 ];
		const ux = points[ c ] - points[ a ], uy = points[ c + 1 ] - points[ a + 1 ], uz = points[ c + 2 ] - points[ a + 2 ], vx = points[ d ] - points[ b ], vy = points[ d + 1 ] - points[ b + 1 ], vz = points[ d + 2 ] - points[ b + 2 ];
		const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
		for ( const p of [ a, b, c, d ] ) {

			out[ p ] += x;
			out[ p + 1 ] += y;
			out[ p + 2 ] += z;

		}

	}
	for ( let p = 0; p < out.length; p += 3 ) {

		const l = Math.hypot( out[ p ], out[ p + 1 ], out[ p + 2 ] ) || 1;
		out[ p ] /= l;
		out[ p + 1 ] /= l;
		out[ p + 2 ] /= l;

	}
	return out;

}

/** How low each point lies against the face round it, as far as `reach` metres: above 0 in a hollow, below on a ridge, 0.5 the worst. */
export function sunkIn( points: Float64Array, normals: Float64Array, reach: number ): Float32Array {

	const low = [ Infinity, Infinity, Infinity ], high = [ - Infinity, - Infinity, - Infinity ], n = points.length / 3;
	for ( let p = 0; p < points.length; p ++ ) {

		low[ p % 3 ] = Math.min( low[ p % 3 ], points[ p ] );
		high[ p % 3 ] = Math.max( high[ p % 3 ], points[ p ] );

	}
	// (each point's place is shared out among the eight corners of a wide cell, and read back from them: the middle of what lies round it)
	const size = low.map( ( v, a ) => Math.floor( ( high[ a ] - v ) / reach ) + 2 ), stride = [ 4, 4 * size[ 0 ], 4 * size[ 0 ] * size[ 1 ] ], sum = new Float64Array( 4 * size[ 0 ] * size[ 1 ] * size[ 2 ] ), out = new Float32Array( n ), base = new Int32Array( n ), part = new Float32Array( n * 3 );
	for ( let p = 0; p < n; p ++ ) {

		let b = 0;
		for ( let a = 0; a < 3; a ++ ) {

			const v = ( points[ p * 3 + a ] - low[ a ] ) / reach, i = Math.floor( v );
			b += i * stride[ a ];
			part[ p * 3 + a ] = v - i;

		}
		base[ p ] = b;

	}
	const [ sx, sy, sz ] = stride;
	for ( let p = 0; p < n; p ++ ) {

		const u = part[ p * 3 ], v = part[ p * 3 + 1 ], w = part[ p * 3 + 2 ], x = points[ p * 3 ], y = points[ p * 3 + 1 ], z = points[ p * 3 + 2 ];
		for ( let c = 0; c < 8; c ++ ) {

			const at = base[ p ] + ( c & 1 ) * sx + ( c >> 1 & 1 ) * sy + ( c >> 2 ) * sz, share = ( c & 1 ? u : 1 - u ) * ( c & 2 ? v : 1 - v ) * ( c & 4 ? w : 1 - w );
			sum[ at ] += share * x;
			sum[ at + 1 ] += share * y;
			sum[ at + 2 ] += share * z;
			sum[ at + 3 ] += share;

		}

	}
	for ( let p = 0; p < n; p ++ ) {

		const u = part[ p * 3 ], v = part[ p * 3 + 1 ], w = part[ p * 3 + 2 ];
		let x = 0, y = 0, z = 0, m = 0;
		for ( let c = 0; c < 8; c ++ ) {

			const at = base[ p ] + ( c & 1 ) * sx + ( c >> 1 & 1 ) * sy + ( c >> 2 ) * sz, share = ( c & 1 ? u : 1 - u ) * ( c & 2 ? v : 1 - v ) * ( c & 4 ? w : 1 - w ), all = sum[ at + 3 ];
			if ( all === 0 ) continue;
			x += share * sum[ at ] / all;
			y += share * sum[ at + 1 ] / all;
			z += share * sum[ at + 2 ] / all;
			m += share;

		}
		out[ p ] = 1.4 * ( ( x / m - points[ p * 3 ] ) * normals[ p * 3 ] + ( y / m - points[ p * 3 + 1 ] ) * normals[ p * 3 + 1 ] + ( z / m - points[ p * 3 + 2 ] ) * normals[ p * 3 + 2 ] ) / reach;

	}
	return out;

}
