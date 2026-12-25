// domes.wgsl: the heads of white water.
//!use common.wgsl

// White water heaps up in round heads that lean on each other, as a cauliflower's: domes of one size round scattered middles.
fn domes( x: vec2f, seed: u32 ) -> f32 {

	let i = floor( x );
	var top = 0.0;

	for ( var v = - 1; v <= 1; v ++ ) {

		for ( var u = - 1; u <= 1; u ++ ) {

			let c = i + vec2f( f32( u ), f32( v ) );
			let r = unit3( vec3u( bitcast<vec2u>( vec2i( c ) ), seed ) );
			let d = x - c - r.xy;
			top = max( top, ( 0.55 + 0.45 * r.z ) * ( 1.0 - dot( d, d ) / 0.9 ) );

		}

	}

	return top;

}
