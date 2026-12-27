// needs: common.wgsl, volume.wgsl, mist.wgsl, slices.wgsl
// The mist between the eye and a place it sees: what that leaves of the light from there, and what it sends itself. Read from
// the cells before the eye (shafts.wgsl), so only once those are worked out for the frame.
@group( 0 ) @binding( 24 ) var columns: texture_3d<f32>;
@group( 0 ) @binding( 25 ) var smooth_: sampler;

struct Veil { light: vec3f, left: f32 }

/** `far`: how far off the place is, metres. */
fn veilBefore( eye: Eye, pixel: vec2u, far: f32 ) -> Veil {

	if ( mist.thick == 0 ) { return Veil( vec3f( 0 ), 1 ); }
	let span = spanSeen( eye, normalize( rayOf( eye, pixel ) ), far );
	if ( span.x >= span.y ) { return Veil( vec3f( 0 ), 1 ); }
	// (a cell holds what has come up to its far end: before the first of them nothing has)
	let cells = vec3f( textureDimensions( columns ) );
	let along = partAt( span.y - span.x ) * cells.z;
	let light = textureSampleLevel( columns, smooth_, vec3f( ( vec2f( pixel ) + 0.5 ) / WIDE_CELL, along - 0.5 ) / cells, 0 ).rgb * min( along, 1 );
	return Veil( light, exp( - mist.thick * ( span.y - span.x ) ) );

}
