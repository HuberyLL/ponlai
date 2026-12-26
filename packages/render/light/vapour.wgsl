// needs: common.wgsl
// No vapour: what a scene's own code stands in for that lets some drift (Light.ts `Vapour`).

/** From where to where a ray so many metres long may meet it. */
fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f { return vec2f( 0 ); }

/** What part of a beam a metre of it turns aside at a place. */
fn vapourAt( p: vec3f ) -> f32 { return 0; }

/** How much of itself lies between a place in it and the sun, and between it and the sky. */
fn vapourBefore( p: vec3f ) -> vec2f { return vec2f( 0 ); }

/** What part of the light it turns aside, red, green and blue: the rest it swallows; and how far ahead, below 0: as far as the mist does. */
fn vapourWhite() -> vec3f { return vec3f( 1 ); }
fn vapourAhead() -> f32 { return -1; }

/** What it sends to the eye itself, where nothing is seen through it. */
fn vapourShines( p: vec3f ) -> vec3f { return vec3f( 0 ); }
