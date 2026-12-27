// grains.wgsl: which grain of the nets is to be asked for the light at a place.
//!use lamp.wgsl

// One of the grains of a net round a place, the more likely the nearer.
fn grain_by( k: u32, w: vec3f ) -> u32 {

	let g = vec3i( floor( cells_in( k, w ) * 0.5 + vec3f( rnd(), rnd(), rnd() ) - 0.5 ) );
	return grain_at( k, vec3u( clamp( g, vec3i( 0 ), vec3i( GRAINS ) - 1 ) ) );

}
