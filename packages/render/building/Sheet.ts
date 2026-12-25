// A thin sheet in any form: iron rolled into waves, lead dressed over a roof, copper folded to a seam,
// paper stretched over the bars of a window.
//
// It is laid out flat first, `u` along it and `v` across, and a function says where each place of it
// comes to lie. Its two sides lie half its thickness off that; one with no thickness has one side only,
// which light comes through (Material.ts, `through`). What is cut or torn out of it is given as how far a
// place lies inside a hole; the points along a rim are drawn onto it, so that a round hole is round.
//
// Its face is that of every part without a grain (Solid.ts): marks, wear, cracks and coats lie on it as
// it was when it was flat.
import { mulberry32, noise3 } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Net } from './Net.ts';
import { type Face, growSolid } from './Solid.ts';

export interface Sheet extends Face {
	/** metres; 0 for paper and cloth */
	thick: number;
	/** how far it is bent, dented and wrinkled off its form: over what length along it and across it, and how high, metres */
	waves: readonly { long: number; wide: number; high: number }[];
	/** metres between two points of its mesh along it, where that may be more than across it ( `fine` ) */
	along?: number;
}

/** Where a place of the sheet comes to lie. */
export type Laid = ( u: number, v: number ) => Vec;

/** `size`: along it and across it, metres; `hole`: how far inside a hole a place lies, metres, below 0 outside. */
export function growSheet( mesh: GrownMesh, n: Sheet, [ long, wide ]: readonly [ number, number ], laid: Laid, seed: number, hole?: ( u: number, v: number ) => number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, nu = Math.max( 2, Math.round( long / ( n.along ?? n.fine ) ) ), nv = Math.max( 2, Math.round( wide / n.fine ) ), du = long / nu, dv = wide / nv, m = nu + 1, count = m * ( nv + 1 );
	const lies = new Float64Array( count * 3 ), look = new Float64Array( count * 3 ), at = new Float64Array( count * 2 ), out = new Float32Array( count );
	const off = ( u: number, v: number ) => n.waves.reduce( ( h, w, k ) => h + w.high * noise3( u / w.long + own, v / w.wide, 5.1 * k ), 0 );
	for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i <= nu; i ++ ) {

		const p = i + j * m;
		let u = i * du - long / 2, v = j * dv - wide / 2;
		if ( hole ) {

			const h = hole( u, v ), e = 0.1 * n.fine, gu = ( hole( u + e, v ) - hole( u - e, v ) ) / ( 2 * e ), gv = ( hole( u, v + e ) - hole( u, v - e ) ) / ( 2 * e ), g2 = gu * gu + gv * gv;
			out[ p ] = h;
			// (a point close by a rim goes to lie on it)
			if ( g2 > 1e-6 && Math.abs( h ) < 0.6 * n.fine * Math.sqrt( g2 ) ) {

				u = Math.max( - long / 2, Math.min( long / 2, u - h * gu / g2 ) );
				v = Math.max( - wide / 2, Math.min( wide / 2, v - h * gv / g2 ) );
				out[ p ] = 0;

			}

		}
		at[ 2 * p ] = u;
		at[ 2 * p + 1 ] = v;
		lies.set( laid( u, v ), 3 * p );

	}
	for ( let j = 0; j <= nv; j ++ ) for ( let i = 0; i <= nu; i ++ ) {

		const p = 3 * ( i + j * m ), a = 3 * ( Math.max( 0, i - 1 ) + j * m ), b = 3 * ( Math.min( nu, i + 1 ) + j * m ), c = 3 * ( i + Math.max( 0, j - 1 ) * m ), d = 3 * ( i + Math.min( nv, j + 1 ) * m );
		const ux = lies[ b ] - lies[ a ], uy = lies[ b + 1 ] - lies[ a + 1 ], uz = lies[ b + 2 ] - lies[ a + 2 ], vx = lies[ d ] - lies[ c ], vy = lies[ d + 1 ] - lies[ c + 1 ], vz = lies[ d + 2 ] - lies[ c + 2 ];
		// (along x and across toward z it looks up)
		const x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = Math.hypot( x, y, z ) || 1;
		look[ p ] = x / l;
		look[ p + 1 ] = y / l;
		look[ p + 2 ] = z / l;

	}
	// (a cell whose middle lies in a hole is gone)
	const there = ( i: number, j: number ) => i >= 0 && j >= 0 && i < nu && j < nv && ! ( hole && out[ i + j * m ] + out[ i + 1 + j * m ] + out[ i + ( j + 1 ) * m ] + out[ i + 1 + ( j + 1 ) * m ] > 0 );
	const sides = n.thick > 0 ? 2 : 1, known = new Int32Array( count * sides ).fill( - 1 ), points: number[] = [], normals: number[] = [], faces: number[] = [], places: number[] = [];
	const point = ( p: number, side: number ): number => {

		const q = p + side * count;
		if ( known[ q ] >= 0 ) return known[ q ];
		const s = side ? - 1 : 1, u = at[ 2 * p ], v = at[ 2 * p + 1 ], h = off( u, v ) + s * n.thick / 2;
		for ( let k = 0; k < 3; k ++ ) {

			points.push( lies[ 3 * p + k ] + h * look[ 3 * p + k ] );
			normals.push( s * look[ 3 * p + k ] );

		}
		places.push( u, v, s );
		return known[ q ] = points.length / 3 - 1;

	};
	for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) {

		if ( ! there( i, j ) ) continue;
		const a = i + j * m, b = a + 1, c = b + m, d = a + m;
		faces.push( point( a, 0 ), point( d, 0 ), point( c, 0 ), point( b, 0 ) );
		if ( sides === 1 ) continue;
		faces.push( point( a, 1 ), point( b, 1 ), point( c, 1 ), point( d, 1 ) );
		for ( const [ p, q, x, y ] of [ [ a, b, 0, - 1 ], [ b, c, 1, 0 ], [ c, d, 0, 1 ], [ d, a, - 1, 0 ] ] ) if ( ! there( i + x, j + y ) ) faces.push( point( p, 0 ), point( q, 0 ), point( q, 1 ), point( p, 1 ) );

	}
	const net: Net = { points: Float64Array.from( points ), normals: Float64Array.from( normals ), faces: Uint32Array.from( faces ) };
	growSolid( mesh, n, { net, half: [ long / 2, Math.max( 0.0005, n.thick / 2 ), wide / 2 ], at: ( _x, _y, _z, _way, to, p ) => {

		to[ 0 ] = places[ 3 * p ];
		to[ 1 ] = places[ 3 * p + 2 ] * n.thick / 2;
		to[ 2 ] = places[ 3 * p + 1 ];
		to[ 3 ] = 0;
		to[ 4 ] = places[ 3 * p + 2 ];
		to[ 5 ] = 0;
		to[ 6 ] = 0;
		to[ 7 ] = 0;

	} }, seed );

}
