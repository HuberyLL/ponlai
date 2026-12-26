// Turns a solid into triangles where its surface is ( surface nets ), a square of ground at a time.
//
// `meshTile( solid, span, x0, z0, n, v )` covers n x n steps of v metres from ( x0, z0 ). The same place
// gives the same vertex in every tile, so tiles meet without a gap. Along each upright line the
// distance itself says how far the next look can be, which leaves most of the rock unasked.
// A tile ends half a step before the square does, since a vertex lies in the middle of its cell: beside a tile of
// smaller steps that leaves a slit. `over` 1 takes the first row of the next tile along, and the slit is covered.
export function meshTile( solid, span, x0, z0, n, v, over = 0 ) {

	const m = n + 3, range = new Float64Array( 2 );
	let lo = Infinity, hi = - Infinity;
	const los = new Float64Array( m * m ), his = new Float64Array( m * m );
	for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < m; i ++ ) {

		span( x0 + ( i - 1 ) * v, z0 + ( j - 1 ) * v, 2 * v + 1, range );
		los[ j * m + i ] = range[ 0 ]; his[ j * m + i ] = range[ 1 ];
		lo = Math.min( lo, range[ 0 ] ); hi = Math.max( hi, range[ 1 ] );

	}
	const y0 = Math.floor( lo / v ) - 1, h = Math.ceil( hi / v ) + 2 - y0, d = new Float32Array( m * m * h );
	for ( let j = 0; j < m; j ++ ) for ( let i = 0; i < m; i ++ ) {

		const o = ( j * m + i ) * h, x = x0 + ( i - 1 ) * v, z = z0 + ( j - 1 ) * v, a = Math.max( 0, Math.floor( los[ j * m + i ] / v ) - y0 ), b = Math.min( h, Math.ceil( his[ j * m + i ] / v ) - y0 + 1 );
		for ( let k = 0; k < a; k ++ ) d[ o + k ] = - 2 * v;
		for ( let k = b; k < h; k ++ ) d[ o + k ] = 2 * v;
		for ( let k = a; k < b; ) {

			const s = solid( x, ( y0 + k ) * v, z, v ), skip = Math.max( 1, Math.floor( Math.abs( s ) / v * 0.5 - 1.5 ) );
			for ( let q = 0; q < skip && k < b; q ++, k ++ ) d[ o + k ] = s;

		}

	}
	const at = new Int32Array( m * m * h ).fill( - 1 ), pos = [], nor = [], idx = [];
	const sx = h, sz = m * h;
	for ( let j = 0; j < m - 1; j ++ ) for ( let i = 0; i < m - 1; i ++ ) for ( let k = 0, o = ( j * m + i ) * h; k < h - 1; k ++, o ++ ) {

		const c0 = d[ o ], c1 = d[ o + 1 ], c2 = d[ o + sx ], c3 = d[ o + sx + 1 ], c4 = d[ o + sz ], c5 = d[ o + sz + 1 ], c6 = d[ o + sz + sx ], c7 = d[ o + sz + sx + 1 ];
		const neg = ( c0 < 0 ) + ( c1 < 0 ) + ( c2 < 0 ) + ( c3 < 0 ) + ( c4 < 0 ) + ( c5 < 0 ) + ( c6 < 0 ) + ( c7 < 0 );
		if ( neg === 0 || neg === 8 ) continue;
		let px = 0, py = 0, pz = 0, c = 0;
		const cross = ( a, b, ax, ay, az, dx, dy, dz ) => {

			if ( a < 0 === b < 0 ) return;
			const t = a / ( a - b );
			px += ax + dx * t; py += ay + dy * t; pz += az + dz * t; c ++;

		};
		cross( c0, c1, 0, 0, 0, 0, 1, 0 ); cross( c2, c3, 1, 0, 0, 0, 1, 0 ); cross( c4, c5, 0, 0, 1, 0, 1, 0 ); cross( c6, c7, 1, 0, 1, 0, 1, 0 );
		cross( c0, c2, 0, 0, 0, 1, 0, 0 ); cross( c1, c3, 0, 1, 0, 1, 0, 0 ); cross( c4, c6, 0, 0, 1, 1, 0, 0 ); cross( c5, c7, 0, 1, 1, 1, 0, 0 );
		cross( c0, c4, 0, 0, 0, 0, 0, 1 ); cross( c1, c5, 0, 1, 0, 0, 0, 1 ); cross( c2, c6, 1, 0, 0, 0, 0, 1 ); cross( c3, c7, 1, 1, 0, 0, 0, 1 );
		at[ o ] = pos.length / 3;
		pos.push( x0 + ( i - 1 + px / c ) * v, ( y0 + k + py / c ) * v, z0 + ( j - 1 + pz / c ) * v );
		const q = ( e ) => Math.max( - 1.5 * v, Math.min( 1.5 * v, e ) );
		let nx = q( c2 ) + q( c3 ) + q( c6 ) + q( c7 ) - q( c0 ) - q( c1 ) - q( c4 ) - q( c5 ), ny = q( c1 ) + q( c3 ) + q( c5 ) + q( c7 ) - q( c0 ) - q( c2 ) - q( c4 ) - q( c6 ), nz = q( c4 ) + q( c5 ) + q( c6 ) + q( c7 ) - q( c0 ) - q( c1 ) - q( c2 ) - q( c3 );
		const l = Math.sqrt( nx * nx + ny * ny + nz * nz ) || 1;
		nor.push( nx / l, ny / l, nz / l );

	}
	const quad = ( a, b, c, e, flip ) => {

		if ( a < 0 || b < 0 || c < 0 || e < 0 ) return;
		if ( flip ) idx.push( a, c, b, a, e, c ); else idx.push( a, b, c, a, c, e );

	};
	for ( let j = 1; j <= n + over; j ++ ) for ( let i = 1; i <= n + over; i ++ ) for ( let k = 1, o = ( j * m + i ) * h + 1; k < h - 1; k ++, o ++ ) {

		const a = d[ o ] < 0;
		if ( a !== d[ o + 1 ] < 0 ) quad( at[ o - sx - sz ], at[ o - sz ], at[ o ], at[ o - sx ], a );
		if ( a !== d[ o + sx ] < 0 ) quad( at[ o - 1 - sz ], at[ o - 1 ], at[ o ], at[ o - sz ], a );
		if ( a !== d[ o + sz ] < 0 ) quad( at[ o - 1 - sx ], at[ o - sx ], at[ o ], at[ o - 1 ], a );

	}
	return { pos: Float32Array.from( pos ), nor: Float32Array.from( nor ), idx: Uint32Array.from( idx ) };

}
