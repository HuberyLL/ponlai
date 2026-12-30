// Turns a solid into triangles where its surface is ( surface nets ), a square of ground at a time.
//
// `meshTile( solid, span, x0, z0, n, v )` covers n x n steps of v metres from ( x0, z0 ). The same place
// gives the same vertex in every tile, so tiles meet without a gap. Along each upright line the
// distance itself says how far the next look can be, which leaves most of the rock unasked.
// `cells` tells of each vertex which cell it lies in: along x and z from the square's corner, along y from 0.
//
// `signs`: how closely it is looked whether a corner of the grid is solid. Where that is the same for wider steps, a
// wide cell has a vertex wherever its small ones have some and joins it to the same neighbours, so that small steps whose
// vertices all go to that of the wide cell round them lie exactly as the wide steps do. A vertex is then put where
// the surface is as wide steps see it.
export function meshTile( solid, span, x0, z0, n, v, signs = v ) {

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

			const s = solid( x, ( y0 + k ) * v, z, signs ), skip = Math.max( 1, Math.floor( Math.abs( s ) / v * 0.5 - 1.5 ) );
			for ( let q = 0; q < skip && k < b; q ++, k ++ ) d[ o + k ] = s;

		}

	}
	const at = new Int32Array( m * m * h ).fill( - 1 ), pos = [], nor = [], idx = [], cells = [];
	const sx = h, sz = m * h, wide = signs === v ? d : new Float32Array( m * m * h ).fill( NaN );
	// (where there is nothing far and wide a solid may say so by a number without end)
	const seen = ( o, i, j, k ) => Number.isNaN( wide[ o ] ) ? wide[ o ] = Math.max( - 8 * v, Math.min( 8 * v, solid( x0 + ( i - 1 ) * v, ( y0 + k ) * v, z0 + ( j - 1 ) * v, v ) ) ) : wide[ o ];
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
		cells.push( i - 1, y0 + k, j - 1 );
		const q = ( e ) => Math.max( - 1.5 * v, Math.min( 1.5 * v, e ) );
		let nx = 0, ny = 0, nz = 0;
		const faces = ( e ) => { nx = ny = nz = 0; for ( let c = 0; c < 8; c ++ ) { const s = q( e[ c ] ); nx += c & 2 ? s : - s; ny += c & 1 ? s : - s; nz += c & 4 ? s : - s; } };
		px /= c; py /= c; pz /= c;
		faces( [ c0, c1, c2, c3, c4, c5, c6, c7 ] );
		if ( wide !== d ) {

			// (the same corners as wide steps see them: from them it is read how far the surface is from there, and which way)
			const e = [ 0, 1, 2, 3, 4, 5, 6, 7 ].map( ( c ) => { const a = c >> 1 & 1, b = c >> 2, up = c & 1; return seen( o + a * sx + b * sz + up, i + a, j + b, k + up ); } );
			let far = 0, gx = 0, gy = 0, gz = 0;
			for ( let c = 0; c < 8; c ++ ) {

				const a = c & 2 ? px : 1 - px, up = c & 1 ? py : 1 - py, b = c & 4 ? pz : 1 - pz;
				far += e[ c ] * a * up * b;
				gx += ( c & 2 ? e[ c ] : - e[ c ] ) * up * b; gy += ( c & 1 ? e[ c ] : - e[ c ] ) * a * b; gz += ( c & 4 ? e[ c ] : - e[ c ] ) * a * up;

			}
			const g = gx * gx + gy * gy + gz * gz;
			// (where they see nothing there that has a surface, it stays as it is)
			if ( g > 0.25 * v * v ) {

				const go = Math.max( - 2 * v, Math.min( 2 * v, far ) ) / g;
				px -= go * gx; py -= go * gy; pz -= go * gz;
				faces( e );
				if ( nx * nx + ny * ny + nz * nz < 1e-6 * v * v ) { nx = gx; ny = gy; nz = gz; }

			}

		}
		pos.push( x0 + ( i - 1 + px ) * v, ( y0 + k + py ) * v, z0 + ( j - 1 + pz ) * v );
		const l = Math.sqrt( nx * nx + ny * ny + nz * nz );
		if ( l > 0 ) nor.push( nx / l, ny / l, nz / l ); else nor.push( 0, 1, 0 );

	}
	const quad = ( a, b, c, e, flip ) => {

		if ( a < 0 || b < 0 || c < 0 || e < 0 ) return;
		if ( flip ) idx.push( a, c, b, a, e, c ); else idx.push( a, b, c, a, c, e );

	};
	for ( let j = 1; j <= n; j ++ ) for ( let i = 1; i <= n; i ++ ) for ( let k = 1, o = ( j * m + i ) * h + 1; k < h - 1; k ++, o ++ ) {

		const a = d[ o ] < 0;
		if ( a !== d[ o + 1 ] < 0 ) quad( at[ o - sx - sz ], at[ o - sz ], at[ o ], at[ o - sx ], a );
		if ( a !== d[ o + sx ] < 0 ) quad( at[ o - 1 - sz ], at[ o - 1 ], at[ o ], at[ o - sz ], a );
		if ( a !== d[ o + sz ] < 0 ) quad( at[ o - 1 - sx ], at[ o - sx ], at[ o ], at[ o - 1 ], a );

	}
	return { pos: Float32Array.from( pos ), nor: Float32Array.from( nor ), idx: Uint32Array.from( idx ), cells: Int32Array.from( cells ) };

}

/**
 * Leaves out of a mesh whatever hangs on nothing and is less than `least` metres across. Close by a steep wall the roughness of its rock now
 * and then has a surface of its own, a stone in the air or a hole within the rock. What goes on past the square is not known whole, and stays.
 * Returns the mesh and which of its vertices are gone.
 */
export function withoutCrumbs( mesh, least ) {

	const { pos, idx } = mesh, n = pos.length / 3, root = Int32Array.from( { length: n }, ( _, k ) => k ), ends = new Map(), gone = new Uint8Array( n );
	const find = ( a ) => { while ( root[ a ] !== a ) a = root[ a ] = root[ root[ a ] ]; return a; };
	for ( let q = 0; q < idx.length; q += 3 ) for ( let e = 0; e < 3; e ++ ) root[ find( idx[ q + e ] ) ] = find( idx[ q ] );
	const bits = new Map();
	for ( let q = 0; q < idx.length; q ++ ) {

		const k = idx[ q ], r = find( k ), box = bits.get( r ) ?? { low: [ Infinity, Infinity, Infinity ], high: [ - Infinity, - Infinity, - Infinity ], open: 0 };
		for ( let c = 0; c < 3; c ++ ) { box.low[ c ] = Math.min( box.low[ c ], pos[ k * 3 + c ] ); box.high[ c ] = Math.max( box.high[ c ], pos[ k * 3 + c ] ); }
		bits.set( r, box );

	}
	const small = new Map( [ ...bits ].filter( ( [ , { low, high } ] ) => Math.hypot( ...high.map( ( v, c ) => v - low[ c ] ) ) < least ) );
	if ( ! small.size ) return { mesh, gone };
	// ( whole is what has another triangle beyond every edge )
	for ( let q = 0; q < idx.length; q += 3 ) if ( small.has( find( idx[ q ] ) ) ) for ( let e = 0; e < 3; e ++ ) {

		const a = idx[ q + e ], b = idx[ q + ( e + 1 ) % 3 ], back = b * n + a;
		if ( ends.get( back ) ) ends.set( back, ends.get( back ) - 1 ); else ends.set( a * n + b, ( ends.get( a * n + b ) ?? 0 ) + 1 );

	}
	for ( const [ key, much ] of ends ) if ( much ) small.delete( find( key % n ) );
	const left = [];
	for ( let q = 0; q < idx.length; q += 3 ) if ( small.has( find( idx[ q ] ) ) ) gone[ idx[ q ] ] = gone[ idx[ q + 1 ] ] = gone[ idx[ q + 2 ] ] = 1; else left.push( idx[ q ], idx[ q + 1 ], idx[ q + 2 ] );
	return { mesh: { ...mesh, idx: Uint32Array.from( left ) }, gone };

}
