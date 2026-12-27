// heavens.wgsl: looks a direction up in the sky's map (sky.wgsl). A shader that uses it binds the map as `sky` and a sampler that
// goes on round as `smooth_round`.
//!use common.wgsl

// d: any direction; one below the horizon is taken for the same one above it. span: the solid angle to take the mean of.
fn sky_at( d: vec3f, span: f32 ) -> vec3f {

	let n = vec2f( textureDimensions( sky ) );
	let z = min( abs( d.z ), 1.0 );
	let v = sqrt( z );
	// (a cell of the map is so large: across it the way round, up it the sine of the height, which make a solid angle)
	let cell = TAU / n.x * max( 2.0 * v, 0.04 ) / n.y;
	return textureSampleLevel( sky, smooth_round, vec2f( atan2( d.y, d.x ) / TAU + 0.5, clamp( v, 0.5 / n.y, 1.0 - 0.5 / n.y ) ), 0.5 * log2( max( span / cell, 1.0 ) ) ).rgb;

}
