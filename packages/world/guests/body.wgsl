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
/** As `tells`, for what is thin: `past` is the colour that comes through it. */
fn thinTells( colour: vec3f, past: vec3f, rough: f32, n: vec3f, flat_: vec3f, open: f32, moved: vec3f, what: f32 ) -> Told {

	let grey = vec3f( 0.2126, 0.7152, 0.0722 );
	var t = tells( colour, rough, n, flat_, open, clamp( dot( past, grey ) / max( dot( colour, grey ), 1e-3 ), 0, 1 ), moved, what );
	let root = vec3u( round( sqrt( clamp( past, vec3f( 0 ), vec3f( 1 ) ) ) * vec3f( 31, 63, 31 ) ) );
	t.rests.w = root.x | ( root.y << 5 ) | ( root.z << 11 );
	return t;

}
/** What is thin and glows besides, for glowing.wgsl: `hue` which of the glows there it is, `heat` how far that has come from its darkest to its hottest, 0 to 1, and `much` how brightly. */
fn glowTells( thin: Told, hue: u32, heat: f32, much: f32 ) -> Told {

	var t = thin;
	t.rests.y = ( ( hue + 1 ) << 14 ) | ( u32( clamp( heat, 0, 1 ) * 31 + 0.5 ) << 9 ) | u32( sqrt( clamp( much / 16, 0, 1 ) ) * 511 + 0.5 );
	return t;

}
/** Which strand of hair a pixel shows, and where: what that looks like is asked once all stands ( comb.wgsl ). `at`: how far along its piece, 0 to 1; `people`: of which set of people it is. */
fn strandTells( piece: u32, at: f32, follower: u32, people: u32, eyeward: vec3f, moved: vec3f, what: f32 ) -> Told {

	var t = tells( vec3f( 0 ), 1, eyeward, eyeward, 1, 0, moved, what );
	t.rests = vec4u( t.rests.x, piece & 0xffff, ( ( piece >> 16 ) & 255 ) | ( people << 8 ), u32( clamp( at, 0, 1 ) * 8191 + 0.5 ) | ( follower << 13 ) );
	return t;

}
