// needs: format.wgsl
// How a corner that rests at a place moves: here not at all. A caller hands over a file of its own in the place of this
// one (Detail.ts `Motion`), with the same function in it. What it says may depend on nothing but what it is given and its own
// bindings, at @group( 0 ) from @binding( 20 ) on: corners that lie at one place then stay together, whatever their blocks and levels.
fn moved( rest: vec3f, sway: vec3f ) -> vec3f { return rest; }
