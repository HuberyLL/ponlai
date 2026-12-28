// needs: common.wgsl, still.wgsl, faces.wgsl
// The rest of what each pixel shows (faces.wgsl says what stands in for it).
@group( 0 ) @binding( 3 ) var front: texture_2d<f32>;        // the colour it turns back; w: how rough it is
@group( 0 ) @binding( 4 ) var through: texture_2d<f32>;      // the colour it lets through; w: how strong its gloss is

struct Shown {
	front: vec4f,
	through: vec4f,
	normal: vec3f,
	beam: vec3f,       // what is left of the sun's or the moon's light where it is, past what no map knows: water over it
	round: vec3f,      // and of the light from all round: past that, and past what is too small for the maps
}

fn shownAt( pixel: vec2u ) -> Shown {

	return Shown( textureLoad( front, pixel, 0 ), textureLoad( through, pixel, 0 ), unfolded( textureLoad( facing, pixel, 0 ).xy ), vec3f( 1 ), vec3f( 1 ) );

}

/** What a living body tells of itself besides ( bodies.wgsl ): none stands in such a picture. */
fn wordsAt( pixel: vec2u, kind: u32 ) -> vec4u { return vec4u( 0 ); }

/** Where it lies when nothing moves. */
fn restAt( pixel: vec2u, place: vec3f, faces: vec3f, kind: u32 ) -> Swayed { return rested( place, faces, kind ); }

/** How far the wind has brought it from there, but for its flutter. */
fn broughtAt( pixel: vec2u, rest: vec3f, kind: u32 ) -> vec3f { return stirred( rest, kind ); }
