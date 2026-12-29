// needs: frame.wgsl, rained.wgsl, guest.wgsl, render/light/bodies.wgsl
// What a living body's pixel tells of itself in the world's picture ( render/people/Drawn.ts `Host` ).
@group( 0 ) @binding( 71 ) var<uniform> frame: Frame;

/** How much rain has soaked into a place that faces this way, and how much of a film stands on it, 0 to 1. `at`: where it is from the eye. */
fn wetAt( at: vec3f, n: vec3f, pixel: vec2f ) -> vec2f { let much = rainedOn( frame.eye.xyz + at, n, pixel ); return vec2f( soakOf( much ), filmOf( much ) ); }

/** As `tells` ( guest.wgsl ), but that the way it faces without its relief stands where a triangle's would, and `words` beside it ( bodies.wgsl ). */
fn bodyTells( colour: vec3f, rough: f32, n: vec3f, smooth_: vec3f, open: f32, moved: vec3f, what: f32, words: vec3u ) -> Told {

	var t = tells( colour, rough, n, smooth_, open, 0, moved, what );
	t.rests = vec4u( pack4x8snorm( vec4f( coarseOf( flat8( smooth_ ) ), 0, 0 ) ) & 0xffff, words );
	return t;

}
/** Which strand of hair a pixel shows, and where: what that looks like is asked once all stands ( comb.wgsl ). `at`: how far along its piece, 0 to 1; `people`: of which set of people it is. */
fn strandTells( piece: u32, at: f32, follower: u32, people: u32, eyeward: vec3f, moved: vec3f, what: f32 ) -> Told {

	var t = tells( vec3f( 0 ), 1, eyeward, eyeward, 1, 0, moved, what );
	t.rests = vec4u( t.rests.x, piece & 0xffff, ( ( piece >> 16 ) & 255 ) | ( people << 8 ), u32( clamp( at, 0, 1 ) * 8191 + 0.5 ) | ( follower << 13 ) );
	return t;

}
