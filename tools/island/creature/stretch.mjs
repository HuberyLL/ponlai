// Pulls a whole skin through given places at once. Every point carries where it goes and how its
// surroundings are stretched and turned there; neighbours are held alike in that, so that the skin passes
// evenly from one given place to the next and what was sculpted between them goes along, turned and
// scaled with it ( a thin plate over the surface, in the mixed form with the gradient as an unknown;
// solved by conjugate gradients ).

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

/**
 * `skin`: its points `P`, triangles `I` and which points lie in the `middle` ( they stay there ).
 * `pins`: a place on the skin ( its triangle's `corners`, how much `of` each ), where it goes ( `to` ) and the
 * `area` it stands for. `wave`: at each point, how short a wave of the pins' the skin follows; what is
 * shorter keeps the base's own form. `from`: an earlier answer to begin with.
 */
export function stretch( { P, I, middle, edges }, pins, wave, { from, turns = 4000, close = 1e-5 } = {} ) {

	const n = P.length / 3, { a, b, w } = edges, m = a.length, E = new Float64Array( m * 3 ), bend = new Float64Array( m ), tie = new Float64Array( m );
	for ( let e = 0; e < m; e ++ ) {

		for ( let c = 0; c < 3; c ++ ) E[ e * 3 + c ] = P[ b[ e ] * 3 + c ] - P[ a[ e ] * 3 + c ];
		// ( a wave's length over 2 pi: the plate gives half way there )
		const l = ( wave[ a[ e ] ] + wave[ b[ e ] ] ) / 4 / Math.PI;
		bend[ e ] = w[ e ] * l ** 4; tie[ e ] = w[ e ] * 6 * l * l;

	}
	// one place on the skin for each pin: three corners and their shares
	const N = n * 4, count = pins.length, corner = new Uint32Array( count * 3 ), share = new Float64Array( count * 3 ), area = new Float64Array( count );
	pins.forEach( ( p, k ) => { corner.set( p.corners, k * 3 ); share.set( p.of, k * 3 ); area[ k ] = p.area; } );

	// what is known: the pins' places. Unknown at each point, for each of x, y, z: where it goes, and how that changes along x, y, z
	const times = ( u, out ) => {

		out.fill( 0 );
		for ( let e = 0; e < m; e ++ ) {

			const i = a[ e ] * 4, j = b[ e ] * 4, x = E[ e * 3 ], y = E[ e * 3 + 1 ], z = E[ e * 3 + 2 ], d = u[ j ] - u[ i ], t = tie[ e ] / 2, s = bend[ e ];
			const p = ( d - u[ i + 1 ] * x - u[ i + 2 ] * y - u[ i + 3 ] * z ) * t, q = ( d - u[ j + 1 ] * x - u[ j + 2 ] * y - u[ j + 3 ] * z ) * t;
			const gx = ( u[ i + 1 ] - u[ j + 1 ] ) * s, gy = ( u[ i + 2 ] - u[ j + 2 ] ) * s, gz = ( u[ i + 3 ] - u[ j + 3 ] ) * s;
			out[ i ] -= p + q; out[ i + 1 ] += gx - p * x; out[ i + 2 ] += gy - p * y; out[ i + 3 ] += gz - p * z;
			out[ j ] += p + q; out[ j + 1 ] -= gx + q * x; out[ j + 2 ] -= gy + q * y; out[ j + 3 ] -= gz + q * z;

		}
		for ( let k = 0; k < count; k ++ ) {

			const o = k * 3, v = area[ k ] * ( u[ corner[ o ] * 4 ] * share[ o ] + u[ corner[ o + 1 ] * 4 ] * share[ o + 1 ] + u[ corner[ o + 2 ] * 4 ] * share[ o + 2 ] );
			for ( let c = 0; c < 3; c ++ ) out[ corner[ o + c ] * 4 ] += v * share[ o + c ];

		}

	};
	// each point's own block, turned round, is what the steps are measured by
	const D = new Float64Array( n * 16 ), put = ( i, r, c, v ) => { D[ i * 16 + r * 4 + c ] += v; };
	for ( let e = 0; e < m; e ++ ) {

		const v = [ E[ e * 3 ], E[ e * 3 + 1 ], E[ e * 3 + 2 ] ], t = tie[ e ] / 2;
		for ( const [ i, way ] of [ [ a[ e ], 1 ], [ b[ e ], - 1 ] ] ) {

			put( i, 0, 0, 2 * t );
			for ( let r = 0; r < 3; r ++ ) { put( i, 0, r + 1, way * t * v[ r ] ); put( i, r + 1, 0, way * t * v[ r ] ); put( i, r + 1, r + 1, bend[ e ] ); for ( let c = 0; c < 3; c ++ ) put( i, r + 1, c + 1, t * v[ r ] * v[ c ] ); }

		}

	}
	for ( let k = 0; k < count; k ++ ) for ( let c = 0; c < 3; c ++ ) put( corner[ k * 3 + c ], 0, 0, area[ k ] * share[ k * 3 + c ] ** 2 );
	// ( in the middle the skin is its own mirror: x stays nought there, and nothing else changes across )
	const fixed = [ [ 1, 0, 1, 1 ], [ 0, 1, 0, 0 ] ], solved = fixed.map( ( f ) => {

		const out = new Float64Array( n * 16 );
		for ( let i = 0; i < n; i ++ ) {

			const M = D.slice( i * 16, i * 16 + 16 );
			if ( middle[ i ] ) for ( let r = 0; r < 4; r ++ ) if ( f[ r ] ) for ( let c = 0; c < 4; c ++ ) M[ r * 4 + c ] = M[ c * 4 + r ] = r === c ? 1 : 0;
			out.set( inverse( M ), i * 16 );

		}
		return out;

	} );

	const answer = [];
	for ( let c = 0; c < 3; c ++ ) {

		const f = fixed[ c ? 1 : 0 ], M = solved[ c ? 1 : 0 ], u = from ? from[ c ].slice() : new Float64Array( N ), r = new Float64Array( N ), z = new Float64Array( N ), p = new Float64Array( N ), q = new Float64Array( N );
		if ( ! from ) for ( let i = 0; i < n; i ++ ) { u[ i * 4 ] = P[ i * 3 + c ]; u[ i * 4 + 1 + c ] = 1; }
		const hold = ( v ) => { for ( let i = 0; i < n; i ++ ) if ( middle[ i ] ) for ( let k = 0; k < 4; k ++ ) if ( f[ k ] ) v[ i * 4 + k ] = 0; };
		hold( u );
		times( u, q );
		for ( let k = 0; k < N; k ++ ) r[ k ] = - q[ k ];
		let size = 0;
		for ( let k = 0; k < count; k ++ ) for ( let v = 0; v < 3; v ++ ) r[ corner[ k * 3 + v ] * 4 ] += area[ k ] * share[ k * 3 + v ] * pins[ k ].to[ c ];
		hold( r );
		const ease = () => { let s = 0; for ( let i = 0; i < n; i ++ ) for ( let k = 0; k < 4; k ++ ) { const o = i * 16 + k * 4, j = i * 4, v = M[ o ] * r[ j ] + M[ o + 1 ] * r[ j + 1 ] + M[ o + 2 ] * r[ j + 2 ] + M[ o + 3 ] * r[ j + 3 ]; z[ j + k ] = v; s += v * r[ j + k ]; } return s; };
		let now = ease();
		size = now;
		p.set( z );
		let turn = 0;
		for ( ; turn < turns && now > size * close * close && now > 1e-12; turn ++ ) {

			times( p, q );
			hold( q );
			let pq = 0;
			for ( let k = 0; k < N; k ++ ) pq += p[ k ] * q[ k ];
			const step = now / pq;
			for ( let k = 0; k < N; k ++ ) { u[ k ] += step * p[ k ]; r[ k ] -= step * q[ k ]; }
			const next = ease(), beta = next / now;
			for ( let k = 0; k < N; k ++ ) p[ k ] = z[ k ] + beta * p[ k ];
			now = next;

		}
		u.turns = turn;
		answer.push( u );

	}
	return answer;

}

/** Where the points of an answer lie. */
export const placesOf = ( u ) => { const n = u[ 0 ].length / 4, P = new Float64Array( n * 3 ); for ( let i = 0; i < n; i ++ ) for ( let c = 0; c < 3; c ++ ) P[ i * 3 + c ] = u[ c ][ i * 4 ]; return P; };

/** The inverse of a symmetric 4 × 4 ( Gauss and Jordan ). */
function inverse( M ) {

	const A = Float64Array.from( M ), B = Float64Array.from( [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ] );
	for ( let k = 0; k < 4; k ++ ) {

		const d = A[ k * 5 ] || 1e-12;
		for ( let c = 0; c < 4; c ++ ) { A[ k * 4 + c ] /= d; B[ k * 4 + c ] /= d; }
		for ( let r = 0; r < 4; r ++ ) { if ( r === k ) continue; const f = A[ r * 4 + k ]; for ( let c = 0; c < 4; c ++ ) { A[ r * 4 + c ] -= f * A[ k * 4 + c ]; B[ r * 4 + c ] -= f * B[ k * 4 + c ]; } }

	}
	return B;

}
