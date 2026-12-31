// The noises of horn, for a few scales, a layer each: fine and wide blots, sand, and streaks that fan out from the root. Then the tile's smaller sizes, each the mean of the last.
@group( 0 ) @binding( 0 ) var grainOut: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 1 ) var grainFrom: texture_2d_array<f32>;

fn dice( p: vec3i ) -> vec3f {

	var v = vec3u( p + 1048576 ) * 1664525u + 1013904223u;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	v ^= v >> vec3u( 16 );
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	return vec3f( v >> vec3u( 8 ) ) / 8388608 - 1;

}
fn wavy( p: vec3f ) -> f32 {

	let i = vec3i( floor( p ) );
	let f = fract( p );
	let w = f * f * f * ( f * ( f * 6 - 15 ) + 10 );
	var s = 0.0;
	for ( var k = 0; k < 8; k ++ ) {

		let c = vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 );
		let t = select( 1 - w, w, c == vec3i( 1 ) );
		s += dot( normalize( dice( i + c ) + 1e-4 ), f - vec3f( c ) ) * t.x * t.y * t.z;

	}
	return s;

}
/** 0 to 1, a half in the mean; each finer layer is `rough` as strong as the last */
fn cloudy( p: vec3f, octaves: u32, rough: f32 ) -> f32 {

	var q = p;
	var strong = 1.0;
	var all = 0.0;
	var s = 0.0;
	for ( var k = 0u; k <= octaves; k ++ ) { s += wavy( q ) * strong; all += strong; strong *= rough; q *= 2; }
	return clamp( s / all * 0.9 + 0.5, 0, 1 );

}

@compute @workgroup_size( 8, 8 ) fn grain( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( grainOut );
	if ( id.x >= size.x || id.y >= size.y ) { return; }
	let st = ( vec2f( id.xy ) + 0.5 ) / vec2f( size );
	let u = st.x * 2 - 1;
	let own = f32( id.z ) * 13.7 + 3.1;
	let q = vec3f( u * 1.2, st.y * 1.6, own );
	let fan = vec3f( u / ( st.y + 0.35 ) * 15, st.y * 1.1, own );
	textureStore( grainOut, id.xy, id.z, vec4f( cloudy( q * 6, 4, 0.62 ), cloudy( q * 1.6, 2, 0.5 ), cloudy( q * 26, 1, 0.7 ), cloudy( fan * 1.4, 4, 0.6 ) ) );

}
@compute @workgroup_size( 8, 8 ) fn smaller( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( grainOut );
	if ( id.x >= size.x || id.y >= size.y ) { return; }
	var s = vec4f( 0 );
	for ( var k = 0u; k < 4; k ++ ) { s += textureLoad( grainFrom, id.xy * 2 + vec2u( k & 1, k >> 1 ), id.z, 0 ); }
	textureStore( grainOut, id.xy, id.z, s / 4 );

}
