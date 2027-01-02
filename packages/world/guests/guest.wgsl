// needs: frame.wgsl
// What a guest's pixel tells of itself, in the way that the ground and the things do ( World.ts ): whoever draws solids into the
// world's picture hands this back.
struct Told {
	@location( 0 ) colours: vec4f,
	@location( 1 ) facing: vec4f,
	@location( 2 ) moves: vec4f,
	@location( 3 ) rests: vec4u,
	@location( 4 ) id: u32,
}

/** From here on a pixel of the triangles' picture ( things/Things.ts `drawn` ) shows a guest: so much more as the number of what it is made of. */
const GUEST_IDS = 0xffff0000u;

/**
 * `colour`: the root colour, linear, what it throws back of the light, 0 to 1; `rough`: 0 a mirror, 1 chalk; `n`: the way it faces, with all its relief, and `flat_`: the way its
 * triangle does, both toward the eye; `open`: how much of the sky its own hollows leave it; `through`: how much of the light comes through, for what is thin; `moved`: how far it has
 * gone in the world since the last picture, metres; `what`: what it is made of ( Around.ts `known` ).
 */
fn tells( colour: vec3f, rough: f32, n: vec3f, flat_: vec3f, open: f32, through: f32, moved: vec3f, what: f32 ) -> Told {

	return Told( vec4f( sqrt( clamp( colour, vec3f( 0 ), vec3f( 1 ) ) ), rough ), vec4f( flat8( n ), open, toldOf( through, 1 ) ), vec4f( moved, what ), vec4u( pack4x8snorm( vec4f( flat8( flat_ ), 0, 0 ) ) & 0xffff, 0, 0, 0 ), GUEST_IDS + u32( what + 0.5 ) );

}
