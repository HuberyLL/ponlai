// Glass cut to any four corners and put where it belongs: a pane of a window, the side of a balcony, a stair's.
//
// A pane is never quite flat, so no two mirror the same picture, and dust gathers where the rain dries: along its
// lower edge and in its corners.
import { type Structure, type BuildingVec as Vec, seedOf } from '../../../packages/render/building.ts';
import { noise3 } from '../../../packages/render/data.ts';
import { coarseOf } from './Drawn.ts';
import { clamped, threads } from './Wear.ts';

type Mesh = Parameters<Parameters<Structure[ 'kind' ]>[ 3 ]>[ 0 ];
/** `surface`: which glass; `thick`: metres; `dust`: how much of it lies on the pane; `bow`: how far it is bent, metres; `tilt`: how far out of true it may be set, radians. */
export interface Glazing { surface: string; thick: number; dust?: number; bow?: number; tilt?: number }

/** Grows a pane between four corners, seen from in front: lower left, lower right, upper right, upper left; `z` of each is where its middle lies. Its face looks toward z. */
export function growQuad( mesh: Mesh, { surface, thick, dust = 0.5, bow = 0.0006, tilt = 0.0015 }: Glazing, [ a, b, c, d ]: readonly Vec[], cell: number, own: number ): void {

	const out = mesh.surface( surface ), wide = Math.max( Math.hypot( b[ 0 ] - a[ 0 ], b[ 1 ] - a[ 1 ] ), 0.01 ), high = Math.max( Math.hypot( d[ 0 ] - a[ 0 ], d[ 1 ] - a[ 1 ] ), 0.01 ), nx = Math.max( 4, Math.min( 60, Math.ceil( wide / cell ) ) ), ny = Math.max( 6, Math.min( 90, Math.ceil( high / cell ) ) ), o = own % 97;
	// ( more points near the rim, where the dust ends within a finger's breadth )
	const eased = ( t: number ) => 0.5 - 0.5 * Math.cos( Math.PI * t ) * ( 1 - 0.25 * Math.sin( Math.PI * t ) ), at = ( u: number, v: number ): Vec => [ 0, 1, 2 ].map( ( e ) => ( a[ e ] * ( 1 - u ) + b[ e ] * u ) * ( 1 - v ) + ( d[ e ] * ( 1 - u ) + c[ e ] * u ) * v ) as Vec;
	const ta = tilt * Math.sin( 7.1 * o ), tb = tilt * Math.cos( 5.3 * o ), bent = ( u: number, v: number ) => ta * ( u - 0.5 ) * wide + tb * ( v - 0.5 ) * high + bow * ( 16 * u * ( 1 - u ) * v * ( 1 - v ) * noise3( o, 1.7, 3.1 ) * 2 + noise3( u * wide / 0.5 + o, v * high / 0.6, 2 ) ), dirt = ( u: number, v: number ) => { const x = u * wide, y = v * high, wave = 1 + 0.5 * noise3( x / 0.06 + o, 1.3, o ); return clamped( dust * ( 0.9 * Math.exp( - y / ( 0.03 * wave ) ) + 0.5 * Math.exp( - Math.min( x, wide - x, high - y ) / 0.01 ) + 0.35 * threads( x, y, o, 0.03 ) + 0.1 ) ); };
	for ( const side of [ 1, - 1 ] ) {

		const first = out.count;
		for ( let j = 0; j <= ny; j ++ ) for ( let i = 0; i <= nx; i ++ ) {

			const u = eased( side > 0 ? i / nx : 1 - i / nx ), v = eased( j / ny ), p = at( u, v ), e = 0.01, gx = ( bent( u + e, v ) - bent( u - e, v ) ) / ( 2 * e * wide ), gy = ( bent( u, v + e ) - bent( u, v - e ) ) / ( 2 * e * high ), l = side * Math.hypot( gx, gy, 1 );
			out.vertex( [ p[ 0 ], p[ 1 ], p[ 2 ] + bent( u, v ) + side * thick / 2 ], [ - gx / l, - gy / l, 1 / l ], p[ 0 ], p[ 1 ], [ dirt( u, v ), 1, 0, o ], 0, 0, o );

		}
		out.grid( first, ny, nx );

	}
	[ [ a, b ], [ b, c ], [ c, d ], [ d, a ] ].forEach( ( [ p, q ] ) => {

		const first = out.count, l = Math.hypot( q[ 0 ] - p[ 0 ], q[ 1 ] - p[ 1 ] ) || 1, n: Vec = [ ( q[ 1 ] - p[ 1 ] ) / l, - ( q[ 0 ] - p[ 0 ] ) / l, 0 ];
		for ( const e of [ thick / 2, - thick / 2 ] ) for ( const r of [ p, q ] ) out.vertex( [ r[ 0 ], r[ 1 ], r[ 2 ] + e ], n, r[ 0 ], r[ 1 ], [ 1, 1, 0, o ], 0, 0, o );
		out.index.push( first, first + 2, first + 1, first + 1, first + 2, first + 3 );

	} );

}
/** Puts a pane between four places, seen from in front: lower left, lower right, upper right, upper left. */
export function glazed( s: Structure, n: Glazing, [ a, b, c, d ]: readonly Vec[], variants = 4 ): void {

	const minus = ( p: Vec, q: Vec ): Vec => [ p[ 0 ] - q[ 0 ], p[ 1 ] - q[ 1 ], p[ 2 ] - q[ 2 ] ], unit = ( v: Vec ): Vec => { const l = Math.hypot( ...v ) || 1; return [ v[ 0 ] / l, v[ 1 ] / l, v[ 2 ] / l ]; }, cross = ( p: Vec, q: Vec ): Vec => [ p[ 1 ] * q[ 2 ] - p[ 2 ] * q[ 1 ], p[ 2 ] * q[ 0 ] - p[ 0 ] * q[ 2 ], p[ 0 ] * q[ 1 ] - p[ 1 ] * q[ 0 ] ], dot = ( p: Vec, q: Vec ) => p[ 0 ] * q[ 0 ] + p[ 1 ] * q[ 1 ] + p[ 2 ] * q[ 2 ];
	const rise = minus( d, a ), wide = minus( b, a );
	if ( Math.hypot( ...rise ) < 0.02 || Math.hypot( ...wide ) < 0.02 ) return;
	const out = unit( cross( wide, rise ) ), level = Math.abs( out[ 1 ] ) < 0.99, x = level ? unit( [ out[ 2 ], 0, - out[ 0 ] ] ) : unit( wide ), y = cross( out, x ), mid = [ 0, 1, 2 ].map( ( e ) => ( a[ e ] + b[ e ] + c[ e ] + d[ e ] ) / 4 ) as Vec, tidy = ( v: number ) => Math.round( v * 500 ) / 500, quad = [ a, b, c, d ].map( ( p ): Vec => { const q = minus( p, mid ); return [ tidy( dot( q, x ) ), tidy( dot( q, y ) ), 0 ]; } );
	s.place( s.kind( 'pane', [ n.surface, seedOf( JSON.stringify( [ n, quad ] ) ), coarseOf( s ) ], variants, ( mesh, own ) => growQuad( mesh, n, quad, 0.035 * coarseOf( s ), own ) ), mid, x, y );

}
