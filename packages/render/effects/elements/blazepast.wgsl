// What is seen past the skins of a blaze (blazedrawn.wgsl): from where to where they reach is known at each pixel, and how much of
// that each of eight slices hides.
@group( 0 ) @binding( 6 ) var ends_: texture_2d<f32>;       // x: how far off the nearest is, less than 0; y: the farthest
@group( 0 ) @binding( 7 ) var hidden0: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var hidden1: texture_2d<f32>;

/** How far back a place lies between the nearest and the farthest skin there, in slices. `clip`: where a fragment lies. */
fn sliceAt( clip: vec4f ) -> f32 {

	let ends = textureLoad( ends_, vec2u( clip.xy ), 0 ).xy;
	return clamp( ( 1 / clip.w + ends.x ) / max( ends.y + ends.x, 1e-3 ), 0, 0.99999 ) * 8;

}

/** What part of the light of a place comes past the skins that lie before it; `own`: how much it hides itself. */
fn pastAll( clip: vec4f, own: f32 ) -> f32 {

	let at = sliceAt( clip );
	let k = u32( at );
	let a = textureLoad( hidden0, vec2u( clip.xy ), 0 );
	let b = textureLoad( hidden1, vec2u( clip.xy ), 0 );
	let all = array<f32, 8>( a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w );
	var before = fract( at ) * max( all[ k ] - own, 0 );
	for ( var n = 0u; n < k; n ++ ) { before += all[ n ]; }
	return exp( - before );

}
