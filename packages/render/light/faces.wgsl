// needs: common.wgsl
// What each pixel shows, of that what its neighbours ask as well. A scene that writes its pictures down in another way than
// `Seen` (Light.ts) hands over a file of its own in the place of this one, with the same functions, and one in that of shown.wgsl.
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;       // the smooth normal and the triangle's own, folded
@group( 0 ) @binding( 6 ) var kind: texture_2d<u32>;         // what it is, 0: nothing; how much of it is glossy; how wide it is (common.wgsl `wideOf`); which one of the things that glow (`glowingAs`)

fn kindAt( pixel: vec2u ) -> vec4u { return textureLoad( kind, pixel, 0 ); }

/** The way its own triangle faces. */
fn flatAt( pixel: vec2u ) -> vec3f { return unfolded( textureLoad( facing, pixel, 0 ).zw ); }
