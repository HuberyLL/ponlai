// needs: common.wgsl
// Nothing stands before the sun but what its own maps know: what the code of a scene stands in for that lets
// things fly about which no map is drawn of (Light.ts `casts`).

/** What part of the light that comes from a direction is left at a place past those things. */
fn leftOf( p: vec3f, toward: vec3f ) -> f32 { return 1; }
