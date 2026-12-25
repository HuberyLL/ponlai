// lands.wgsl: what the land round the water and the foam on it send to all that is over the water: a white wash lights the foot of
// the cliff before it and the mist over it, and a cliff in the sun lights the foam at its foot.
// A shader that uses it binds what sunlit.wgsl and lit.wgsl ask for, and the pictures `around` and `upward`: the light that each spot of
// the ground, or of the water over it, gets from all but the sun; and what it sends up, with how much of it is plain sea.
//!use sunlit.wgsl
//!use lit.wgsl

fn land_spot( x: vec2f ) -> vec3f {

	let y = ( x - W.shaded ) / max( W.shaded_side, vec2f( 1e-6 ) );
	return vec3f( y, select( 0.0, 1.0, W.lands > 0.5 && all( y >= vec2f( 0.0 ) ) && all( y <= vec2f( 1.0 ) ) ) );

}

// The light that comes from below to a place over the water, on something that faces n.
fn from_under( p: vec3f, n: vec3f ) -> vec3f {

	let y = land_spot( p.xy );
	if ( y.z <= 0.0 ) { return from_sea( n ); }

	// (half of it comes from as far round as the place is high)
	let cell = W.shaded_side.x / f32( textureDimensions( upward ).x );
	let sent = textureSampleLevel( upward, smooth_round, y.xy, log2( max( ( p.z - W.toward.w ) / cell, 1.0 ) ) );
	return ( 0.5 - 0.5 * n.z ) * PI * sent.rgb + sent.a * from_sea( n );

}

// All the light but the sun's that gets to the water's own surface or to foam on it, at a spot of the still sea that looks along `face`.
fn from_round( x: vec2f, face: vec3f, open: f32 ) -> vec3f {

	let y = land_spot( x );
	if ( y.z <= 0.0 ) { return open * from_sky( face ) + from_sea( face ); }
	return textureSampleLevel( around, smooth_round, y.xy, 0.0 ).rgb;

}

// How much of the light that a surface gets falls on a small piece of it that faces n, not `face` as the whole does. A rough surface gets no more light than
// a flat one: what leans into it takes it from what lies behind. So each way of the light counts by its slant and with its sign, and none for more than
// two walls of a groove can get of it (Torrance and Sparrow 1967).
fn leaning_sun( n: vec3f, face: vec3f, s: vec3f ) -> f32 {

	return clamp( dot( n, s ), 0.0, 2.0 * max( dot( n, face ), 0.0 ) * max( dot( face, s ), 0.0 ) );

}

fn leaning_sky( n: vec3f, face: vec3f ) -> vec3f {

	return clamp( ( from_sky( n ) - from_sky( - n ) ) / max( from_sky( face ) - from_sky( - face ), vec3f( 1e-9 ) ), vec3f( 0.0 ), vec3f( 2.0 * max( dot( n, face ), 0.0 ) ) );

}
