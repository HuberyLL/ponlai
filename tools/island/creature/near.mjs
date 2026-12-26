// Finds the nearest point of a skin, and what a ray meets: its triangles in a tree of boxes.

/** `P`: the points, `I`: the triangles; `use`: which of them count ( all, if left out ). */
export function treeOf( P, I, use ) {

	const all = Int32Array.from( use ?? { length: I.length / 3 }, use ? ( t ) => t : ( _, t ) => t ), box = [], kids = [], span = [];
	const middle = new Float64Array( I.length );
	for ( const t of all ) for ( let c = 0; c < 3; c ++ ) middle[ t * 3 + c ] = ( P[ I[ t * 3 ] * 3 + c ] + P[ I[ t * 3 + 1 ] * 3 + c ] + P[ I[ t * 3 + 2 ] * 3 + c ] ) / 3;
	const build = ( from, to ) => {

		const b = [ Infinity, Infinity, Infinity, - Infinity, - Infinity, - Infinity ], me = box.push( b ) - 1;
		for ( let i = from; i < to; i ++ ) for ( let k = 0; k < 3; k ++ ) for ( let c = 0; c < 3; c ++ ) { const v = P[ I[ all[ i ] * 3 + k ] * 3 + c ]; if ( v < b[ c ] ) b[ c ] = v; if ( v > b[ c + 3 ] ) b[ c + 3 ] = v; }
		span.push( [ from, to ] );
		kids.push( null );
		if ( to - from <= 6 ) return me;
		const wide = [ 0, 1, 2 ].map( ( c ) => b[ c + 3 ] - b[ c ] ), c = wide.indexOf( Math.max( ...wide ) );
		all.subarray( from, to ).sort( ( p, q ) => middle[ p * 3 + c ] - middle[ q * 3 + c ] );
		const half = ( from + to ) >> 1, a = build( from, half );
		kids[ me ] = [ a, build( half, to ) ];
		return me;

	};
	build( 0, all.length );

	const off = ( b, x, y, z ) => Math.max( b[ 0 ] - x, 0, x - b[ 3 ] ) ** 2 + Math.max( b[ 1 ] - y, 0, y - b[ 4 ] ) ** 2 + Math.max( b[ 2 ] - z, 0, z - b[ 5 ] ) ** 2;
	/** The nearest point of the skin: its triangle `t`, how much of each corner ( `of` ), and how far. `fits( t )`: whether a triangle counts. */
	const nearest = ( x, y, z, fits, limit = Infinity ) => {

		let best = null, least = limit * limit;
		const open = [ 0 ];
		while ( open.length ) {

			const n = open.pop();
			if ( off( box[ n ], x, y, z ) >= least ) continue;
			const k = kids[ n ];
			if ( k ) { const a = off( box[ k[ 0 ] ], x, y, z ), b = off( box[ k[ 1 ] ], x, y, z ); if ( a < b ) open.push( k[ 1 ], k[ 0 ] ); else open.push( k[ 0 ], k[ 1 ] ); continue; }
			for ( let i = span[ n ][ 0 ]; i < span[ n ][ 1 ]; i ++ ) {

				const t = all[ i ];
				if ( fits && ! fits( t ) ) continue;
				const q = onTriangle( P, I[ t * 3 ] * 3, I[ t * 3 + 1 ] * 3, I[ t * 3 + 2 ] * 3, x, y, z );
				if ( q[ 3 ] < least ) { least = q[ 3 ]; best = { t, of: [ q[ 0 ], q[ 1 ], q[ 2 ] ] }; }

			}

		}
		return best && { ...best, far: Math.sqrt( least ) };

	};
	/** The first triangle a ray from `o` along the unit `d` meets, beyond `from` and within `limit`. */
	const met = ( o, d, from, limit ) => {

		let best = null, least = limit;
		const open = [ 0 ];
		while ( open.length ) {

			const n = open.pop(), b = box[ n ];
			let a = from, e = least;
			for ( let c = 0; c < 3 && a <= e; c ++ ) {

				if ( Math.abs( d[ c ] ) < 1e-12 ) { if ( o[ c ] < b[ c ] || o[ c ] > b[ c + 3 ] ) a = Infinity; continue; }
				const p = ( b[ c ] - o[ c ] ) / d[ c ], q = ( b[ c + 3 ] - o[ c ] ) / d[ c ];
				a = Math.max( a, Math.min( p, q ) );
				e = Math.min( e, Math.max( p, q ) );

			}
			if ( a > e ) continue;
			if ( kids[ n ] ) { open.push( ...kids[ n ] ); continue; }
			for ( let i = span[ n ][ 0 ]; i < span[ n ][ 1 ]; i ++ ) {

				const t = all[ i ], A = I[ t * 3 ] * 3, B = I[ t * 3 + 1 ] * 3, C = I[ t * 3 + 2 ] * 3;
				const ux = P[ B ] - P[ A ], uy = P[ B + 1 ] - P[ A + 1 ], uz = P[ B + 2 ] - P[ A + 2 ], vx = P[ C ] - P[ A ], vy = P[ C + 1 ] - P[ A + 1 ], vz = P[ C + 2 ] - P[ A + 2 ];
				const px = d[ 1 ] * vz - d[ 2 ] * vy, py = d[ 2 ] * vx - d[ 0 ] * vz, pz = d[ 0 ] * vy - d[ 1 ] * vx, det = ux * px + uy * py + uz * pz;
				if ( Math.abs( det ) < 1e-14 ) continue;
				const sx = o[ 0 ] - P[ A ], sy = o[ 1 ] - P[ A + 1 ], sz = o[ 2 ] - P[ A + 2 ], u = ( sx * px + sy * py + sz * pz ) / det;
				if ( u < 0 || u > 1 ) continue;
				const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = ( d[ 0 ] * qx + d[ 1 ] * qy + d[ 2 ] * qz ) / det;
				if ( v < 0 || u + v > 1 ) continue;
				const far = ( vx * qx + vy * qy + vz * qz ) / det;
				if ( far > from && far < least ) { least = far; best = { t, of: [ 1 - u - v, u, v ], far }; }

			}

		}
		return best;

	};
	return { nearest, met };

}

/** The point of a triangle nearest to x, y, z: how much of each corner, and the square of how far ( Ericson 2005, 5.1.5 ). */
export function onTriangle( P, A, B, C, x, y, z ) {

	const ax = P[ A ], ay = P[ A + 1 ], az = P[ A + 2 ], ux = P[ B ] - ax, uy = P[ B + 1 ] - ay, uz = P[ B + 2 ] - az, vx = P[ C ] - ax, vy = P[ C + 1 ] - ay, vz = P[ C + 2 ] - az;
	const px = x - ax, py = y - ay, pz = z - az, d1 = ux * px + uy * py + uz * pz, d2 = vx * px + vy * py + vz * pz;
	const end = ( b, c ) => [ 1 - b - c, b, c, ( px - ux * b - vx * c ) ** 2 + ( py - uy * b - vy * c ) ** 2 + ( pz - uz * b - vz * c ) ** 2 ];
	if ( d1 <= 0 && d2 <= 0 ) return end( 0, 0 );
	const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz;
	const d3 = d1 - uu, d4 = d2 - uv, d5 = d1 - uv, d6 = d2 - vv;
	if ( d3 >= 0 && d4 <= d3 ) return end( 1, 0 );
	const c = d1 * d4 - d3 * d2;
	if ( c <= 0 && d1 >= 0 && d3 <= 0 ) return end( d1 / ( d1 - d3 ), 0 );
	if ( d6 >= 0 && d5 <= d6 ) return end( 0, 1 );
	const b = d5 * d2 - d1 * d6;
	if ( b <= 0 && d2 >= 0 && d6 <= 0 ) return end( 0, d2 / ( d2 - d6 ) );
	const a = d3 * d6 - d5 * d4;
	if ( a <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0 ) { const w = ( d4 - d3 ) / ( d4 - d3 + d5 - d6 ); return end( 1 - w, w ); }
	const k = 1 / ( a + b + c );
	return end( b * k, c * k );

}
