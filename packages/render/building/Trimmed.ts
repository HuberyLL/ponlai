// A thin sheet with openings cut clean through it: a wall of lime with a field of round lights, the side of a train, a
// plate that comes to an opening.
//
// It is a sheet as in Sheet.ts, laid out flat and bent by a function, with one side. What differs is its rim: there a
// cell of the mesh is cut where the opening's edge runs through it, not drawn onto it, so that an edge is as clean
// where it turns round a corner as where it runs straight, however wide the mesh is. Whoever closes the edge
// ( Swept.ts ) then finds nothing that stands over it.
import { mulberry32, noise3 } from '../util/noise.ts';
import type { Vec } from '../vegetation/grown/Axis.ts';
import type { GrownMesh } from '../vegetation/grown/GrownMesh.ts';
import type { Laid, Sheet } from './Sheet.ts';
import { growSolid } from './Solid.ts';

/** `size`, `laid`: as a sheet's; `hole`: how far inside an opening a place lies, metres, below 0 outside. With `back` its border goes straight back so far; its sheet has no thickness else. */
export function growTrimmed( mesh: GrownMesh, n: Sheet, [ long, wide ]: readonly [ number, number ], laid: Laid, seed: number, hole: ( u: number, v: number ) => number ): void {

	const rng = mulberry32( seed ), own = rng() * 200, nu = Math.max( 2, Math.round( long / ( n.along ?? n.fine ) ) ), nv = Math.max( 2, Math.round( wide / n.fine ) ), du = long / nu, dv = wide / nv, m = nu + 1, points: number[] = [], normals: number[] = [], faces: number[] = [], places: number[] = [], rim: Array<readonly [ number, number ]> = [];
	const off = ( u: number, v: number ) => n.waves.reduce( ( h, w, k ) => h + w.high * noise3( u / w.long + own, v / w.wide, 5.1 * k ), 0 ), depth = Array.from( { length: m * ( nv + 1 ) }, ( _, k ) => { const h = hole( ( k % m ) * du - long / 2, Math.floor( k / m ) * dv - wide / 2 ); return Math.abs( h ) < 0.02 * n.fine ? 0 : h; } ), known = new Map<number, number>();
	// ( every corner of the mesh is laid once: its neighbours say which way it looks )
	const spots = new Map<number, Readonly<Vec>>(), spot = ( i: number, j: number ): Readonly<Vec> => { const k = i + j * m; let p = spots.get( k ); if ( ! p ) spots.set( k, p = laid( i * du - long / 2, j * dv - wide / 2 ) ); return p; };
	const point = ( u: number, v: number, at: Readonly<Vec>, [ a, b, c, d ]: ReadonlyArray<Readonly<Vec>> ): number => {

		const U = [ b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ], b[ 2 ] - a[ 2 ] ], V = [ d[ 0 ] - c[ 0 ], d[ 1 ] - c[ 1 ], d[ 2 ] - c[ 2 ] ];
		// ( along x and across toward z it looks up )
		const x = V[ 1 ] * U[ 2 ] - V[ 2 ] * U[ 1 ], y = V[ 2 ] * U[ 0 ] - V[ 0 ] * U[ 2 ], z = V[ 0 ] * U[ 1 ] - V[ 1 ] * U[ 0 ], l = Math.hypot( x, y, z ) || 1, h = off( u, v );
		points.push( at[ 0 ] + h * x / l, at[ 1 ] + h * y / l, at[ 2 ] + h * z / l );
		normals.push( x / l, y / l, z / l );
		places.push( u, v, 1 );
		return points.length / 3 - 1;

	}, on = ( k: number ) => { let p = known.get( k ); if ( p === undefined ) { const i = k % m, j = Math.floor( k / m ); known.set( k, p = point( i * du - long / 2, j * dv - wide / 2, spot( i, j ), [ spot( Math.max( 0, i - 1 ), j ), spot( Math.min( nu, i + 1 ), j ), spot( i, Math.max( 0, j - 1 ) ), spot( i, Math.min( nv, j + 1 ) ) ] ) ); } return p; };
	/** where the opening's edge crosses from a corner that is kept to one that is not */
	const crossing = ( a: number, b: number ): number => {

		const name = - 1 - ( 2 * Math.min( a, b ) + ( Math.abs( a - b ) === 1 ? 0 : 1 ) );
		let p = known.get( name );
		if ( p !== undefined ) return p;
		const flat = ( k: number ) => [ ( k % m ) * du - long / 2, Math.floor( k / m ) * dv - wide / 2 ], [ [ ua, va ], [ ub, vb ] ] = [ flat( a ), flat( b ) ], e = 0.25 * Math.min( du, dv );
		let low = 0, high = 1, l = depth[ a ], h = depth[ b ], t = 0.5;
		for ( let i = 0; i < 6; i ++ ) { t = low + ( high - low ) * Math.max( 0.1, Math.min( 0.9, l / ( l - h ) ) ); const d = hole( ua + ( ub - ua ) * t, va + ( vb - va ) * t ); if ( Math.abs( d ) < 0.01 * n.fine ) break; if ( d > 0 ) { high = t; h = d; } else { low = t; l = d; } }
		const u = ua + ( ub - ua ) * t, v = va + ( vb - va ) * t;
		known.set( name, p = point( u, v, laid( u, v ), [ laid( u - e, v ), laid( u + e, v ), laid( u, v - e ), laid( u, v + e ) ] ) );
		return p;

	};
	for ( let j = 0; j < nv; j ++ ) for ( let i = 0; i < nu; i ++ ) {

		const a = i + j * m, four = [ a, a + 1, a + 1 + m, a + m ], sides = [ j === 0, i === nu - 1, j === nv - 1, i === 0 ];
		if ( four.every( ( k ) => depth[ k ] >= 0 ) ) continue;
		// ( the corners that are kept and the crossings between them, the way round; and which of the sides that makes is a border )
		const round: Array<readonly [ point: number, border: boolean ]> = [];
		four.forEach( ( k, q ) => {

			const next = four[ ( q + 1 ) % 4 ], [ here, there ] = [ depth[ k ] <= 0, depth[ next ] <= 0 ];
			if ( here ) round.push( [ on( k ), here && there && sides[ q ] ] );
			if ( here && ! there ) { if ( depth[ k ] < 0 ) { round[ round.length - 1 ] = [ round[ round.length - 1 ][ 0 ], sides[ q ] ]; round.push( [ crossing( k, next ), true ] ); } else round[ round.length - 1 ] = [ round[ round.length - 1 ][ 0 ], true ]; }
			if ( ! here && there && depth[ next ] < 0 ) round.push( [ crossing( next, k ), sides[ q ] ] );

		} );
		if ( round.length < 3 ) continue;
		const back = [ ...round ].reverse().map( ( [ p ] ) => p );
		for ( let k = 1; k < back.length - 1; k += 2 ) faces.push( back[ 0 ], back[ k ], back[ k + 1 ], back[ Math.min( back.length - 1, k + 2 ) ] );
		if ( n.back ) round.forEach( ( [ p, border ], k ) => { if ( border ) rim.push( [ p, round[ ( k + 1 ) % round.length ][ 0 ] ] ); } );

	}
	if ( ! faces.length ) return;
	if ( n.back ) {

		const way = [ 0, 0, 0 ], add = ( p: number, deep: number, look: readonly number[] ) => { points.push( points[ 3 * p ] - deep * X, points[ 3 * p + 1 ] - deep * Y, points[ 3 * p + 2 ] - deep * Z ); normals.push( ...look ); places.push( places[ 3 * p ], places[ 3 * p + 1 ], - 1 ); return points.length / 3 - 1; };
		normals.forEach( ( v, p ) => ( way[ p % 3 ] += v ) );
		const l = Math.hypot( ...way ) || 1, [ X, Y, Z ] = way.map( ( v ) => v / l );
		for ( const [ p, q ] of rim ) {

			// ( square to the edge and to the way the whole looks, outward )
			const [ ex, ey, ez ] = [ 0, 1, 2 ].map( ( e ) => points[ 3 * q + e ] - points[ 3 * p + e ] ), x = ez * Y - ey * Z, y = ex * Z - ez * X, z = ey * X - ex * Y, e = Math.hypot( x, y, z ) || 1, look = [ x / e, y / e, z / e ];
			faces.push( add( p, 0, look ), add( q, 0, look ), add( q, n.back, look ), add( p, n.back, look ) );

		}

	}
	growSolid( mesh, n, { net: { points: Float64Array.from( points ), normals: Float64Array.from( normals ), faces: Uint32Array.from( faces ) }, half: [ long / 2, 0.0005, wide / 2 ], at: ( _x, _y, _z, _way, to, p ) => { to.fill( 0 ); to[ 0 ] = places[ 3 * p ]; to[ 2 ] = places[ 3 * p + 1 ]; to[ 4 ] = places[ 3 * p + 2 ]; } }, seed );

}
