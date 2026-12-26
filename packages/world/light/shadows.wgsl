// needs: frame.wgsl, overcast.wgsl
// How much of the sun's face is seen from a place. The nearer to the sun has the larger depth.
@group( 0 ) @binding( 10 ) var sunMaps: texture_depth_2d_array;
@group( 0 ) @binding( 11 ) var against: sampler_comparison;
@group( 0 ) @binding( 21 ) var overcast: texture_2d<f32>;                // what the clouds leave of it

/** which of the squares a place is in, the finest first; SQUARES where in none. Near its edge a pixel is given to the next by its lot, so that no line where one ends goes over the ground with the eye. */
fn squareOf( at: vec3f, lot: f32 ) -> u32 {

	for ( var k = 0u; k < SQUARES; k ++ ) {

		let p = frame.squares[ k ] * vec4f( at, 1 );
		if ( all( abs( p.xy ) < vec2f( select( 0.97 - 0.2 * lot, 0.97, k == SQUARES - 1 ) ) ) && p.z > 0 && p.z < 1 ) { return k; }

	}
	return SQUARES;

}

fn underClouds( at: vec3f ) -> f32 { return textureSampleLevel( overcast, smoothly, shadeAt( at ), 0 ).x; }

/** one look, for the air */
fn sunThere( at: vec3f, first: u32 ) -> f32 { return sunPast( at, first ) * underClouds( at ); }
fn sunPast( at: vec3f, first: u32 ) -> f32 {

	for ( var k = first; k < SQUARES; k ++ ) {

		let p = frame.squares[ k ] * vec4f( at, 1 );
		if ( all( abs( p.xy ) < vec2f( 0.97 ) ) ) { return textureSampleCompareLevel( sunMaps, against, p.xy * vec2f( 0.5, -0.5 ) + 0.5, i32( frame.reach[ k ].w ), p.z ); }

	}
	return 1;

}

fn spiral( k: f32, n: f32, turn: f32 ) -> vec2f {

	let a = k * 2.39996323 + turn * 6.2831853;
	return sqrt( ( k + 0.5 ) / n ) * vec2f( cos( a ), sin( a ) );

}

/** With an edge as soft as the sun is wide: first how far off what shades it is, then how much of it is in the way ( Fernando 2005 ). */
fn sunAt( at: vec3f, n: vec3f, turn: f32 ) -> f32 { return sunByLand( at, n, turn ) * underClouds( at ); }
fn sunByLand( at: vec3f, n: vec3f, turn: f32 ) -> f32 {

	let k = squareOf( at, fract( turn * 7.3 + 0.41 ) );
	if ( k == SQUARES ) { return 1; }
	let reach = frame.reach[ k ];                // width, depth, one over its texels
	let texel = reach.x * reach.z;
	let layer = i32( reach.w );
	let slope = clamp( dot( n, frame.sun.xyz ), 0.0, 1.0 );
	let p = frame.squares[ k ] * vec4f( at + n * texel * ( 0.6 + 1.6 * ( 1 - slope ) ), 1 );
	let uv = p.xy * vec2f( 0.5, -0.5 ) + 0.5;
	let texels = vec2f( textureDimensions( sunMaps ) );
	let deep = p.z + 0.0004 * texel / reach.y;
	// ( what is wide enough to matter: the sun's width at 40 m, but no less than two texels )
	let search = clamp( frame.sun.w * 40 / reach.x, 2 * reach.z, 0.03 );
	var sum = 0.0;
	var count = 0.0;
	for ( var i = 0.0; i < 8; i += 1 ) {

		let d = textureLoad( sunMaps, vec2i( clamp( uv + spiral( i, 8, turn ) * search, vec2f( 0 ), vec2f( 0.9999 ) ) * texels ), layer, 0 );
		if ( d > deep ) { sum += d; count += 1; }

	}
	if ( count == 0 ) { return 1; }
	let off = ( sum / count - deep ) * reach.y;
	let wide = clamp( frame.sun.w * off / reach.x, 0.9 * reach.z, 0.03 );
	var lit = 0.0;
	for ( var i = 0.0; i < 12; i += 1 ) { lit += textureSampleCompareLevel( sunMaps, against, uv + spiral( i, 12, turn ) * wide, layer, deep ); }
	return lit / 12;

}
