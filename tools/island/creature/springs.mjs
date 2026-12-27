// A skin as a net of springs, one along each edge: what is known at some of its points spreads over it to all
// the others ( the discrete Laplacian with the cotangents of the angles ).

/** Each edge once, and how much it weighs: by the angles over against it, so that the mesh's own density does not show. */
export function edgesOf( P, I ) {

	const n = P.length / 3, at = new Map(), a = [], b = [], w = [];
	for ( let t = 0; t < I.length; t += 3 ) for ( let k = 0; k < 3; k ++ ) {

		const i = I[ t + k ], j = I[ t + ( k + 1 ) % 3 ], o = I[ t + ( k + 2 ) % 3 ] * 3, key = i < j ? i * n + j : j * n + i, p = i * 3, q = j * 3;
		const ux = P[ p ] - P[ o ], uy = P[ p + 1 ] - P[ o + 1 ], uz = P[ p + 2 ] - P[ o + 2 ], vx = P[ q ] - P[ o ], vy = P[ q + 1 ] - P[ o + 1 ], vz = P[ q + 2 ] - P[ o + 2 ];
		const cot = ( ux * vx + uy * vy + uz * vz ) / Math.max( 1e-9, Math.hypot( uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx ) );
		if ( ! at.has( key ) ) { at.set( key, a.length ); a.push( Math.min( i, j ) ); b.push( Math.max( i, j ) ); w.push( 0 ); }
		w[ at.get( key ) ] += cot / 2;

	}
	return { a: Uint32Array.from( a ), b: Uint32Array.from( b ), w: Float64Array.from( w, ( v ) => Math.min( 4, Math.max( 0.05, v ) ) ) };

}

/** Solves ( D + the edges' springs ) x = r for one number a point ( conjugate gradients, eased by the diagonal ). */
export function solve( D, a, b, k, r0, x, close = 1e-6 ) {

	const n = D.length, m = a.length, r = r0.slice(), p = new Float64Array( n ), q = new Float64Array( n ), ease = new Float64Array( n );
	const times = ( u, out ) => { for ( let i = 0; i < n; i ++ ) out[ i ] = D[ i ] * u[ i ]; for ( let e = 0; e < m; e ++ ) { const f = k[ e ] * ( u[ a[ e ] ] - u[ b[ e ] ] ); out[ a[ e ] ] += f; out[ b[ e ] ] -= f; } };
	for ( let i = 0; i < n; i ++ ) ease[ i ] = D[ i ];
	for ( let e = 0; e < m; e ++ ) { ease[ a[ e ] ] += k[ e ]; ease[ b[ e ] ] += k[ e ]; }
	times( x, q );
	let now = 0, first = 0;
	for ( let i = 0; i < n; i ++ ) { r[ i ] -= q[ i ]; p[ i ] = r[ i ] / ease[ i ]; now += r[ i ] * p[ i ]; first += r0[ i ] ** 2 / ease[ i ]; }
	for ( let turn = 0; turn < 4000 && now > first * close * close && now > 1e-20; turn ++ ) {

		times( p, q );
		let pq = 0;
		for ( let i = 0; i < n; i ++ ) pq += p[ i ] * q[ i ];
		const step = now / pq;
		let next = 0;
		for ( let i = 0; i < n; i ++ ) { x[ i ] += step * p[ i ]; r[ i ] -= step * q[ i ]; next += r[ i ] * r[ i ] / ease[ i ]; }
		const beta = next / now;
		for ( let i = 0; i < n; i ++ ) p[ i ] = r[ i ] / ease[ i ] + beta * p[ i ];
		now = next;

	}
	return x;

}
