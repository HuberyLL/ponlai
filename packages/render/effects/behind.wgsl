// needs: common.wgsl
// What lies behind something that is seen through, as the frame has it just now (Behind.ts): sharp, and at each further
// level twice as blurred, for ice and rough glass.
@group( 0 ) @binding( 21 ) var behindIt: texture_2d<f32>;
@group( 0 ) @binding( 22 ) var softly: sampler;

/** Where in the picture a place lies, 0 to 1 across and down, with the frame's own shift. */
fn spotIn( eye: Eye, p: vec3f ) -> vec2f {

	let q = eye.toClip * vec4f( p, 1 );
	return vec2f( 0.5, - 0.5 ) * ( q.xy / max( q.w, 1e-4 ) + eye.jitter.xy ) + 0.5;

}

/** The light that comes from a spot of the picture; `wide`: over so many pixels round it. Past its edges the picture is what it is at the edge. */
fn lightBehind( st: vec2f, wide: f32 ) -> vec3f {

	return textureSampleLevel( behindIt, softly, clamp( st, vec2f( 0 ), vec2f( 1 ) ), log2( max( wide, 1 ) ) ).rgb;

}
