// needs: frame.wgsl, sea.wgsl, shallows.wgsl and what answers wetAt
// How wet the sea has left a place on its shore, and how what is wet shines.

/** how rough what is damp shines, and what stands under a film */
fn roughOf( rough: f32, wet: vec2f ) -> f32 { return mix( mix( rough, max( 0.3, 0.75 * rough ), wet.y ), 0.14, wet.x ); }
/** how much of a film of the sea stands on a place of the shore, and how damp it is; `over`: how high it stands over the ground there */
fn washedAt( p: vec3f, over: f32 ) -> vec2f {

	if ( p.y > frame.lens.w + 4 ) { return vec2f( 0 ); }
	return wetAt( p.xz ) * vec2f( 1, smoothstep( 0.6, 0.15, over ) );

}
