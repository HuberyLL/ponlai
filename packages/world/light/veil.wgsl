// What of the lamp's light the clouds let through to a place: the world's own stand-in for render/light/unveiled.wgsl. It is told on a
// plane across that light ( above.wgsl ), for under the clouds a beam loses nothing more.
struct Veiling { middle: vec4f, u: vec4f, v: vec4f }     // u, v: the plane's two ways, over how far it reaches
@group( 2 ) @binding( 40 ) var<uniform> veiling: Veiling;
@group( 2 ) @binding( 41 ) var veils: texture_2d<f32>;
@group( 2 ) @binding( 42 ) var softly_: sampler;
fn veiled( p: vec3f ) -> f32 {

	let q = p - veiling.middle.xyz;
	return textureSampleLevel( veils, softly_, vec2f( dot( q, veiling.u.xyz ), dot( q, veiling.v.xyz ) ) * 0.5 + 0.5, 0 ).r;

}
