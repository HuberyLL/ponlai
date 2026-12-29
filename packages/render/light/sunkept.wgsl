// The sun as each pixel's place sees it, worked out beforehand (sunned.wgsl). Stands in for sun.wgsl, which says what is asked of it, where a step asks for one place a pixel.
struct Sun { directions: u32, lowLevels: u32, highLevels: u32, beyond: u32, toward: vec3f }
@group( 2 ) @binding( 0 ) var<uniform> sunny: Sun;
@group( 2 ) @binding( 1 ) var<storage, read> falls: array<Fall>;
@group( 2 ) @binding( 2 ) var sunned: texture_2d<f32>;

var<private> asksAt: vec2u;
fn beamsFor( pixel: vec2u ) { asksAt = pixel; }

const BEAM_TURNS = 1u;
fn beamParts() -> u32 { return min( sunny.directions, 1 ); }
fn beamToward( i: u32 ) -> vec3f { return sunny.toward; }
fn beamWide() -> f32 { return 0.0025; }
fn beamLight( i: u32, p: vec3f, g: vec4f, by: vec3f ) -> vec3f { return falls[ 0 ].light.rgb * textureLoad( sunned, asksAt, 0 ).r; }
