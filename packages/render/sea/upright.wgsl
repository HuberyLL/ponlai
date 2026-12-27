// upright.wgsl: which way a spot of the water looks, so that the eye can see it.

// A facing that mirrors the eye's ray back up from the grid's own face `g`, not down into it: turned towards that face as far as need be.
fn upright( n: vec3f, g: vec3f, v: vec3f ) -> vec3f {

	let least = min( 0.9 * dot( g, v ), 0.01 );
	if ( dot( 2.0 * dot( n, v ) * n - v, g ) >= least ) { return n; }

	var lo = 0.0;
	var hi = 1.0;

	for ( var i = 0; i < 8; i ++ ) {

		let k = 0.5 * ( lo + hi );
		let m = normalize( mix( n, g, k ) );
		if ( dot( 2.0 * dot( m, v ) * m - v, g ) >= least ) { hi = k; } else { lo = k; }

	}

	return normalize( mix( n, g, hi ) );

}
