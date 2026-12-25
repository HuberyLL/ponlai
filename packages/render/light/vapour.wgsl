// needs: common.wgsl
// No vapour: what a scene's own code stands in for that lets some drift (Light.ts `Vapour`).

/** From where to where a ray so many metres long may meet it. */
fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f { return vec2f( 0 ); }

/** What part of a beam a metre of it turns aside at a place. */
fn vapourAt( p: vec3f ) -> f32 { return 0; }
