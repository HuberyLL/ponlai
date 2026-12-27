// What brings some places nearest to others: a turn, one size and a way ( Horn, Closed-form solution of absolute orientation using unit
// quaternions, 1987 ), or what brings them there exactly and bends all that lies between.
import { add, dot, size, sub, times } from '../../../packages/render/creature/Vec.ts';

/** The turn, as three rows, that leads `S` ( the sums of from × to ) best: the largest eigenvector of Horn's matrix, found by Jacobi's turns. */
function turnOf( [ xx, xy, xz, yx, yy, yz, zx, zy, zz ] ) {

	const A = [ [ xx + yy + zz, yz - zy, zx - xz, xy - yx ], [ yz - zy, xx - yy - zz, xy + yx, zx + xz ], [ zx - xz, xy + yx, yy - xx - zz, yz + zy ], [ xy - yx, zx + xz, yz + zy, zz - xx - yy ] ], V = [ [ 1, 0, 0, 0 ], [ 0, 1, 0, 0 ], [ 0, 0, 1, 0 ], [ 0, 0, 0, 1 ] ];
	for ( let sweep = 0; sweep < 12; sweep ++ ) {

		let off = 0, on = 0;
		for ( let p = 0; p < 4; p ++ ) for ( let q = 0; q < 4; q ++ ) if ( p === q ) on += A[ p ][ p ] ** 2; else off += A[ p ][ q ] ** 2;
		if ( off <= 1e-24 * on ) break;
		for ( let p = 0; p < 3; p ++ ) for ( let q = p + 1; q < 4; q ++ ) {

			if ( ! A[ p ][ q ] ) continue;
			const h = ( A[ q ][ q ] - A[ p ][ p ] ) / ( 2 * A[ p ][ q ] ), t = Math.sign( h || 1 ) / ( Math.abs( h ) + Math.sqrt( h * h + 1 ) ), c = 1 / Math.sqrt( t * t + 1 ), s = t * c;
			for ( let k = 0; k < 4; k ++ ) { const a = A[ k ][ p ], b = A[ k ][ q ]; A[ k ][ p ] = c * a - s * b; A[ k ][ q ] = s * a + c * b; }
			for ( let k = 0; k < 4; k ++ ) { const a = A[ p ][ k ], b = A[ q ][ k ]; A[ p ][ k ] = c * a - s * b; A[ q ][ k ] = s * a + c * b; }
			for ( let k = 0; k < 4; k ++ ) { const a = V[ k ][ p ], b = V[ k ][ q ]; V[ k ][ p ] = c * a - s * b; V[ k ][ q ] = s * a + c * b; }

		}

	}
	const best = [ 0, 1, 2, 3 ].reduce( ( m, k ) => A[ k ][ k ] > A[ m ][ m ] ? k : m ), [ w, x, y, z ] = V.map( ( r ) => r[ best ] );
	return [ [ 1 - 2 * ( y * y + z * z ), 2 * ( x * y - z * w ), 2 * ( x * z + y * w ) ], [ 2 * ( x * y + z * w ), 1 - 2 * ( x * x + z * z ), 2 * ( y * z - x * w ) ], [ 2 * ( x * z - y * w ), 2 * ( y * z + x * w ), 1 - 2 * ( x * x + y * y ) ] ];

}

/** What brings the places `from` nearest to the places `to`, each counted by its share `w`: a function of a place, with its `turn` and its `size`. */
export function alike( from, to, w = from.map( () => 1 ) ) {

	const all = w.reduce( ( s, v ) => s + v, 0 ), mid = ( P ) => times( P.reduce( ( s, v, i ) => add( s, v, w[ i ] ), [ 0, 0, 0 ] ), 1 / all ), a = mid( from ), b = mid( to ), S = new Float64Array( 9 );
	let p = 0, q = 0;
	from.forEach( ( v, i ) => { const x = sub( v, a ), y = sub( to[ i ], b ); p += w[ i ] * dot( x, x ); q += w[ i ] * dot( y, y ); for ( let r = 0; r < 3; r ++ ) for ( let c = 0; c < 3; c ++ ) S[ r * 3 + c ] += w[ i ] * x[ r ] * y[ c ]; } );
	const turn = turnOf( S ), size = p > 0 ? Math.sqrt( q / p ) : 1;
	return Object.assign( ( v ) => { const d = sub( v, a ); return b.map( ( m, r ) => m + size * dot( turn[ r ], d ) ); }, { turn, size } );

}

/**
 * What brings each of the places `from` to its fellow of `to`, and bends what lies between them as little as can be: a thin plate through space
 * ( Duchon 1977; in space its kernel is the distance itself ). `firm`: how far it may miss them for being smoother, one for all or one for each.
 */
export function bent( from, to, firm = 1e-3 ) {

	const n = from.length, m = n + 4, mid = times( from.reduce( ( s, v ) => add( s, v ), [ 0, 0, 0 ] ), 1 / n ), far = Math.max( ...from.map( ( v ) => Math.hypot( ...sub( v, mid ) ) ) ), at = from.map( ( v ) => times( sub( v, mid ), 1 / far ) ), A = Array.from( { length: m }, () => new Float64Array( m + 3 ) );
	for ( let i = 0; i < n; i ++ ) {

		for ( let j = 0; j < i; j ++ ) A[ i ][ j ] = A[ j ][ i ] = - Math.hypot( ...sub( at[ i ], at[ j ] ) );
		A[ i ][ i ] = firm[ i ] ?? firm;
		for ( let c = 0; c < 4; c ++ ) A[ i ][ n + c ] = A[ n + c ][ i ] = c < 3 ? at[ i ][ c ] : 1;
		for ( let c = 0; c < 3; c ++ ) A[ i ][ m + c ] = to[ i ][ c ];

	}
	for ( let k = 0; k < m; k ++ ) {

		let best = k;
		for ( let r = k + 1; r < m; r ++ ) if ( Math.abs( A[ r ][ k ] ) > Math.abs( A[ best ][ k ] ) ) best = r;
		[ A[ k ], A[ best ] ] = [ A[ best ], A[ k ] ];
		const row = A[ k ], d = 1 / row[ k ];
		for ( let r = k + 1; r < m; r ++ ) { const a = A[ r ], f = a[ k ] * d; if ( f ) for ( let c = k; c < m + 3; c ++ ) a[ c ] -= f * row[ c ]; }

	}
	const X = Array.from( { length: m }, () => [ 0, 0, 0 ] );
	for ( let k = m - 1; k >= 0; k -- ) for ( let c = 0; c < 3; c ++ ) { let v = A[ k ][ m + c ]; for ( let j = k + 1; j < m; j ++ ) v -= A[ k ][ j ] * X[ j ][ c ]; X[ k ][ c ] = v / A[ k ][ k ]; }
	return ( v ) => { const q = times( sub( v, mid ), 1 / far ), out = [ 0, 1, 2 ].map( ( c ) => X[ n + 3 ][ c ] + q[ 0 ] * X[ n ][ c ] + q[ 1 ] * X[ n + 1 ][ c ] + q[ 2 ] * X[ n + 2 ][ c ] ); for ( let i = 0; i < n; i ++ ) { const r = - Math.hypot( q[ 0 ] - at[ i ][ 0 ], q[ 1 ] - at[ i ][ 1 ], q[ 2 ] - at[ i ][ 2 ] ); for ( let c = 0; c < 3; c ++ ) out[ c ] += r * X[ i ][ c ]; } return out; };

}

/** Some of the points `ids`, as many as asked for, as far from one another as can be. */
export function apart( P, ids, many ) {

	const at = ( i ) => [ P[ i * 3 ], P[ i * 3 + 1 ], P[ i * 3 + 2 ] ], far = new Float64Array( ids.length ).fill( Infinity ), out = [];
	for ( let next = 0; out.length < Math.min( many, ids.length ); ) { const v = at( ids[ next ] ); out.push( ids[ next ] ); let most = - 1; ids.forEach( ( i, k ) => { far[ k ] = Math.min( far[ k ], size( sub( at( i ), v ) ) ); if ( far[ k ] > most ) { most = far[ k ]; next = k; } } ); }
	return out;

}
