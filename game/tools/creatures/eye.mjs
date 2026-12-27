// An eye as lids.ts draws one, from the edge of an animal's lids, and that edge back from such an eye.
import { add, cross, dot, size, squareTo, sub, times, unit } from '../../../packages/render/creature/Vec.ts';
import { lidLines } from './lids.ts';

/** How far from the ball's middle the lids arch, and how large the ball is, against half the way between the two corners of the lids. */
const LID = 1.11, BALL = 1.055;

/** An eye from the edge of its lids, eight places from the inner corner over the top to the outer one and back below: what lids.ts draws it by. */
export function eyeOf( rim ) {

	const [ a, b ] = [ rim[ 0 ], rim[ 4 ] ], half = size( sub( b, a ) ) / 2, across = unit( sub( b, a ) ), mid = times( add( a, b ), 0.5 );
	// ( the way it looks: square to the edge as a whole )
	let n = [ 0, 0, 0 ];
	rim.forEach( ( p, i ) => { n = add( n, cross( sub( p, mid ), sub( rim[ ( i + 1 ) % rim.length ], mid ) ) ); } );
	let out = unit( squareTo( n, across ) );
	if ( out[ 0 ] + out[ 2 ] < 0 ) out = times( out, - 1 );
	const lid = LID * half, near = 0.73 * lid, high = Math.sqrt( lid ** 2 - near ** 2 ), deep = high - ( half - near ) * near / high, at = add( mid, out, - deep ), side = cross( out, across ), up = side[ 1 ] < 0 ? times( side, - 1 ) : side;
	const seen = ( p ) => { const d = sub( p, at ); return [ dot( d, across ), dot( d, up ) ]; }, line = ( ids ) => ids.map( ( i ) => seen( rim[ i ] ) ), above = line( [ 0, 1, 2, 3, 4 ] ), below = line( [ 0, 7, 6, 5, 4 ] );
	const high2 = ( l, x ) => { let k = 0; while ( k < l.length - 2 && l[ k + 1 ][ 0 ] < x ) k ++; const t = Math.max( 0, Math.min( 1, ( x - l[ k ][ 0 ] ) / ( l[ k + 1 ][ 0 ] - l[ k ][ 0 ] || 1 ) ) ); return l[ k ][ 1 ] + ( l[ k + 1 ][ 1 ] - l[ k ][ 1 ] ) * t; };
	return { at, ball: BALL * half, lid, out, across, up, edge: [ - 1, - 0.72, - 0.38, 0, 0.38, 0.72, 1 ].map( ( s ) => ( { at: s * half, top: high2( above, s * half ), bottom: high2( below, s * half ) } ) ) };

}

/** The same eight places from an eye that is told by its ball and its lids' lines. */
export const rimOf = ( eye ) => { const { above, below } = lidLines( { across: [ 1, 0, 0 ], out: [ 0, 0, 1 ], ...eye } ), on = ( line, s ) => { const g = s * ( line.length - 1 ), i = Math.min( line.length - 2, Math.floor( g ) ); return add( line[ i ], sub( line[ i + 1 ], line[ i ] ), g - i ); }; return [ ...[ 0, 0.25, 0.5, 0.75, 1 ].map( ( s ) => on( above, s ) ), ...[ 0.75, 0.5, 0.25 ].map( ( s ) => on( below, s ) ) ]; };
