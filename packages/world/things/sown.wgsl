// How much of what has its pictures stands at a place, where it is sown round the eye as one goes ( Sowing.ts ): whoever draws those, and the ground that is
// painted as the crowns of a wood where none stand, ask the same, so that one goes over into the other.
struct Sowing { eye: vec3f, reach: f32, side: f32, up: f32, kept: f32 }      // how far it is sown, metres, 0: all of it is there, always; the side of a patch; 1 where it is as far up and down as along, 0 where only that counts; and how many, the first of all, are there for ever
@group( 0 ) @binding( 74 ) var<uniform> sowing: Sowing;
@group( 0 ) @binding( 75 ) var sownThere: texture_2d<f32>;      // of each patch how far it has come in: patch i, j lies at i, j modulo the texture's size

/** 0 where it is painted, 1 where it stands. */
fn treesAt( at: vec3f ) -> f32 {

	let ease = 1 - smoothstep( 0.72, 1.0, length( ( at - sowing.eye ) * vec3f( 1, sowing.up, 1 ) ) / max( sowing.reach, 1 ) );
	if ( ease <= 0 || sowing.reach <= 0 ) { return 0; }
	let many = i32( textureDimensions( sownThere ).x );
	return ease * textureLoad( sownThere, ( ( vec2i( floor( at.xz / sowing.side ) ) % many ) + many ) % many, 0 ).x;

}
