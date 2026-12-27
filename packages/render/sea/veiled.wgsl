// veiled.wgsl: how much of the sun the mist in the air (fog.wgsl) lets through to a place in it or under it: a thick cloud of spray throws its shade
// on the foam at its foot and on the rock behind it. Water in the air swallows nothing: what is lost of the sun's own ray goes about in the
// cloud and comes out all round (scatter.wgsl), and lights the same foam and rock.
// A shader that uses it binds where the mist lies as `M`, its two pictures as `crossed` and `aside`, and a sampler as `smooth_round`.
//!use common.wgsl

struct Veil {
	corner: vec4f,			// of the mist; the side of a cell of `crossed`, two of the mist's own; a cell of `aside` is four of them wide. 0: there is no mist
};

// How much mist lies on the way from a place to the sun.
fn crossed_at( p: vec3f ) -> f32 {

	if ( M.corner.w <= 0.0 ) { return 0.0; }
	let n = vec3f( textureDimensions( crossed ) );
	let q = ( p - M.corner.xyz ) / M.corner.w;
	if ( any( q < vec3f( 0.0 ) ) || any( q > n ) ) { return 0.0; }
	return textureSampleLevel( crossed, smooth_round, clamp( q, vec3f( 0.5 ), n - 0.5 ) / n, 0.0 ).r;

}

// The light that goes about at a place: a mean over all ways; and which way more of it goes than comes back.
fn aside_at( p: vec3f ) -> vec4f {

	if ( M.corner.w <= 0.0 ) { return vec4f( 0.0 ); }
	let n = vec3f( textureDimensions( aside ) );
	let q = ( p - M.corner.xyz ) / ( 2.0 * M.corner.w );
	if ( any( q < vec3f( 0.0 ) ) || any( q > n ) ) { return vec4f( 0.0 ); }
	return textureSampleLevel( aside, smooth_round, clamp( q, vec3f( 0.5 ), n - 0.5 ) / n, 0.0 );

}

// What gets of the sun to something there that faces n: the share of its own ray; and what comes from all sides of the cloud, as a share of what the sun
// gives across its way.
fn veiled( p: vec3f, n: vec3f ) -> vec2f {

	let light = aside_at( p );
	return vec2f( exp( - crossed_at( p ) ), max( PI * light.x - 0.5 * dot( light.yzw, n ), 0.0 ) );

}
