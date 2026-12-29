// needs: common.wgsl, waterknots.wgsl, and `met`, all of them
// Where the ray of a pixel meets water: two for each pixel, the first and what lies behind it.
struct Met {
	in_: f32,         // where it goes in and where it comes out, metres along the ray; 0: nowhere
	out_: f32,
	faces: u32,       // which way the skin faces at both, out of the water
	back: u32,        // `LIES`: it does not come out, for what it lies on is there
	skin: u32,        // how much of the skin is foam, how much of the pixel it fills, how much air is in the water, and how uneven its skin is beyond what is seen (squared, 1: 2.5): `likeOf`; and which sort of water it is
}

const LIES = 0x80008000u;

/** What a skin is like as one number, and which sort of water it is of; and both again. (How uneven it is is kept as its root: it counts most where it is least.) */
const STEPS_ = vec4f( 63, 255, 255, 31 );
fn skinAs( like_: vec4f, sort: u32 ) -> u32 {

	let n = vec4u( round( saturate( vec4f( like_.xyz, sqrt( max( like_.w, 0 ) ) ) ) * STEPS_ ) );
	return n.x | ( n.y << 6 ) | ( n.z << 14 ) | ( n.w << 22 ) | ( sort << 27 );

}
fn likeOf( skin: u32 ) -> vec4f {

	let n = vec4f( vec4u( skin, skin >> 6, skin >> 14, skin >> 22 ) & vec4u( STEPS_ ) ) / STEPS_;
	return vec4f( n.xyz, n.w * n.w );

}
fn sortOf( skin: u32 ) -> u32 { return skin >> 27; }

/** How steep its small waves are. */
const WAVES = 0.09;

/** How widely the skin's own way is spread within a pixel, as the gloss reckons it (`alpha`): by how it turns from one pixel to the next, for what is round and small shows the whole sky
 * in a few pixels and no glint fills one; `edges`: at an edge it turns away within the pixel, so that a glint on something narrow is one line there and no row of dots; and by the waves too fine to be seen (Kaplanyan et al., Filtering Distributions of Normals for Shading Antialiasing, 2016). */
fn spreadOf( pixel: vec2u, layer: u32, eye: Eye, edges: bool ) -> f32 {

	let size = vec2u( u32( eye.right.w ), u32( eye.up.w ) );
	let k = pixel.y * size.x + pixel.x;
	let one = met[ 2 * k + layer ];
	let n = facesAs( one.faces );
	var turns = 0.0;
	var asked = 0.0;
	for ( var i = 0u; i < 4; i ++ ) {

		let to = vec2i( pixel ) + select( vec2i( 0, 1 ), vec2i( 1, 0 ), i < 2 ) * select( - 1, 1, ( i & 1 ) == 0 );
		if ( any( to < vec2i( 0 ) ) || any( to >= vec2i( size ) ) ) { continue; }
		let other = met[ 2 * ( u32( to.y ) * size.x + u32( to.x ) ) + layer ];
		if ( other.in_ <= 0 || abs( other.in_ - one.in_ ) > 0.05 ) {

			if ( edges ) { turns += 1.4; asked += 1; }
			continue;

		}
		let by = distance( n, facesAs( other.faces ) );
		turns += by * by;
		asked += 1;

	}
	// (what fills a pixel or two shows all that is round it at once)
	if ( asked < 1.5 ) { return 0.6; }
	turns /= asked;
	return clamp( sqrt( 0.0009 + 0.45 * turns + 1.3 * WAVES * WAVES * likeOf( one.skin ).w ), 0.03, 0.6 );

}
