// A skin cut clean along the line where a number told of each of its points is nought.

/**
 * What of a skin lies where `value` is above nought, cut clean along that line. Every point of it is a mix of two of the skin's, [ a, b, the share of b ]; `rings`: the points
 * along each cut, one after the other as the triangles beside it go round.
 */
export function cutWhere( I, value ) {

	const n = value.length, V = Float64Array.from( value ), least = new Float64Array( n ).fill( Infinity );
	// ( a point that all but lies on the line is set on it, that no sliver is left )
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) { const a = I[ t + k ], b = I[ t + ( k + 1 ) % 3 ]; if ( V[ a ] * V[ b ] < 0 ) for ( const i of [ a, b ] ) least[ i ] = Math.min( least[ i ], Math.abs( V[ i ] / ( V[ a ] - V[ b ] ) ) ); }
	for ( let i = 0; i < n; i ++ ) if ( least[ i ] < 0.2 ) V[ i ] = 0;
	const id = new Map(), points = [], left = [], on = new Map(), keep = ( a, b ) => {

		const key = Math.min( a, b ) * n + Math.max( a, b );
		if ( ! id.has( key ) ) { id.set( key, points.length ); points.push( a === b ? [ a, a, 0 ] : [ Math.min( a, b ), Math.max( a, b ), V[ Math.min( a, b ) ] / ( V[ Math.min( a, b ) ] - V[ Math.max( a, b ) ] ) ] ); }
		return id.get( key );

	}, line = ( p ) => points[ p ][ 0 ] !== points[ p ][ 1 ] || V[ points[ p ][ 0 ] ] === 0;
	for ( let t = 0; t < I.length; t += 3 ) {

		const c = [ I[ t ], I[ t + 1 ], I[ t + 2 ] ], out = [];
		if ( ! c.some( ( i ) => V[ i ] > 0 ) ) continue;
		for ( let k = 0; k < 3; k ++ ) { const a = c[ k ], b = c[ ( k + 1 ) % 3 ]; if ( V[ a ] >= 0 ) out.push( keep( a, a ) ); if ( V[ a ] * V[ b ] < 0 ) out.push( keep( a, b ) ); }
		for ( let k = 2; k < out.length; k ++ ) left.push( out[ 0 ], out[ k - 1 ], out[ k ] );

	}
	for ( let t = 0; t < left.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) on.set( left[ t + k ] * points.length + left[ t + ( k + 1 ) % 3 ], true );
	const next = new Map();
	for ( const key of on.keys() ) { const a = Math.floor( key / points.length ), b = key % points.length; if ( ! on.has( b * points.length + a ) && line( a ) && line( b ) ) next.set( a, b ); }
	const rings = [];
	while ( next.size ) { const ring = [], [ first ] = next.keys(); for ( let i = first; next.has( i ); ) { const j = next.get( i ); ring.push( i ); next.delete( i ); i = j; } rings.push( ring ); }
	return { points, I: Uint32Array.from( left ), rings };

}

/** What a list of mixed points makes of a list of numbers, `wide` a point. */
export const mixOf = ( points, list, wide ) => { const out = new Float64Array( points.length * wide ); points.forEach( ( [ a, b, t ], i ) => { for ( let c = 0; c < wide; c ++ ) out[ i * wide + c ] = list[ a * wide + c ] * ( 1 - t ) + list[ b * wide + c ] * t; } ); return out; };
