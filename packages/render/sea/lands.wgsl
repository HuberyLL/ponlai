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

// How much of the light that an open sky sends into the water gets in at a spot of the still sea (sunlit.wgsl's `enters`); open: the share of the sky it sees.
fn enters_at( x: vec2f, open: f32 ) -> vec3f {

	let y = land_spot( x );
	if ( y.z <= 0.0 ) { return vec3f( open ); }
	return textureSampleLevel( around, smooth_round, y.xy, 0.0 ).rgb / from_sky( vec3f( 0.0, 0.0, 1.0 ) );

}

// How much of the light that a free sun and an open sky give it a spot of the sea has, so deep; none where there is no water. skies: the sky's share of it.
fn lit_sea( x: vec2f, deep: f32, skies: f32 ) -> vec3f {

	let y = land_spot( x );
	let water = select( 1.0, min( 20.0 * textureSampleLevel( upward, smooth_round, y.xy, 0.0 ).a, 1.0 ), y.z > 0.0 );
	return water * mix( vec3f( unshaded( x, deep ) ), enters_at( x, open_at( x, deep ).y ), skies );

}

// The water's own light is the sun's and the sky's, sent about in it, and in clear water it goes far before it is lost: so it comes from the sides into a
// shade that is no broader, red the least far. In the middle of a round shade exp( - 2.2 a r ) of it is still there, r metres from the edge, a the
// share that a metre takes (Gordon and Ding 1992). u: two chances, how far it has come and from where.
fn strayed( x: vec2f, deep: f32, lost: vec3f, skies: f32, u: vec2f ) -> vec3f {

	if ( W.shaded_side.x <= 0.0 ) { return lit_sea( x, deep, skies ); }
	let far = - log( max( 1.0 - u.x, 1e-4 ) ) / ( 2.2 * lost );
	let way = cis( TAU * u.y );
	return vec3f( lit_sea( x + far.r * way, deep, skies ).r, lit_sea( x + far.g * way, deep, skies ).g, lit_sea( x + far.b * way, deep, skies ).b );

}

// How much of the light that a surface gets falls on a small piece of it that faces n, not `face` as the whole does. A rough surface gets no more light than
// a flat one: what leans into it takes it from what lies behind. So each way of the light counts by its slant and with its sign, and none for more than
// two walls of a groove can get of it (Torrance and Sparrow 1967).
fn leaning_sun( n: vec3f, face: vec3f, s: vec3f ) -> f32 {

	return clamp( dot( n, s ), 0.0, 2.0 * max( dot( n, face ), 0.0 ) * max( dot( face, s ), 0.0 ) );

}

// The same for the sky's light. All of it that comes from before the face adds up to one vector: across the face it is what the face gets, and along it
// what the face would get more, or less, if it were turned that way.
fn leaning_sky( n: vec3f, face: vec3f ) -> vec3f {

	let by = 0.3;
	let straight = dot( n, face );
	let slant = n - straight * face;
	let lean = length( slant );
	let t = by / max( lean, 1e-6 ) * slant;
	let along = ( from_sky( normalize( face + t ) ) - from_sky( normalize( face - t ) ) ) * sqrt( 1.0 + by * by ) / ( 2.0 * by );
	return clamp( straight + lean * along / max( from_sky( face ), vec3f( 1e-9 ) ), vec3f( 0.0 ), vec3f( 2.0 * max( straight, 0.0 ) ) );

}
