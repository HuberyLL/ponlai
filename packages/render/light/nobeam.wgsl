// Nothing shines from far off but the sky. Stands in for sun.wgsl, which says what is asked of it.
@group( 2 ) @binding( 1 ) var taps: sampler;

const BEAM_TURNS = 1u;
fn beamsFor( pixel: vec2u ) {}
fn sparing( each: u32, turn: u32 ) {}

fn beamParts() -> u32 { return 0; }
fn beamToward( i: u32 ) -> vec3f { return vec3f( 0, 1, 0 ); }
fn beamWide() -> f32 { return 1; }
fn beamLight( i: u32, p: vec3f, g: vec4f, by: vec3f ) -> vec3f { return vec3f( 0 ); }
fn beamReaching( p: vec3f, turn: u32 ) -> f32 { return 0; }
fn beamPast( p: vec3f, turn: u32 ) -> f32 { return 0; }
fn beamTurned( p: vec3f, d: vec3f, turn: u32 ) -> f32 { return 0; }
