// needs: frame.wgsl, sea.wgsl, shallows.wgsl, foams.wgsl
// How wet the sea has left a place on its shore, and how what is wet shines.

/** how rough what is damp shines, and what stands under a film */
fn roughOf( rough: f32, wet: vec2f ) -> f32 { return mix( mix( rough, max( 0.3, 0.75 * rough ), wet.y ), 0.14, wet.x ); }
/** The same as `wetAt` for a shore too far off for the fields that keep it: from how far the last waves have run up it. */
fn wetFar( at: vec2f ) -> vec2f {

	let over = groundUnder( at ) - frame.lens.w;
	if ( over > 2.2 || over < -2 ) { return vec2f( 0, select( 0.0, 1.0, over < 0 ) ); }
	let c = comesTo( at );
	// ( where no swell comes nothing is wet, and no number may be shared by none )
	let most = max( min( c.much * tides.high * 1.7, 1.9 ), 1e-3 );
	let ran = washAt( at, frame.eye.w, c ).ran;
	return vec2f( smoothstep( ran + 0.22, ran + 0.02, over ), max( smoothstep( most, 0.72 * most, over ), smoothstep( 0.05, 0.0, over ) ) );

}
/** how much of a film of the sea stands on a place of the shore, and how damp it is; `over`: how high it stands over the ground there */
fn washedAt( p: vec3f, over: f32 ) -> vec2f {

	if ( p.y > frame.lens.w + 4 ) { return vec2f( 0 ); }
	let near = frothPart( p.xz );
	var wet = vec2f( 0 );
	if ( near > 0 ) { wet = wetAt( p.xz ); }
	if ( near < 1 ) { wet += ( 1 - near ) * wetFar( p.xz ); }
	return wet * vec2f( 1, smoothstep( 0.6, 0.15, over ) );

}
