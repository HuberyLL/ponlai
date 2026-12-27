// Where in the picture a corner is drawn: where it is. A caller that takes a picture of depths may push some of them back here, so that
// they do not shade themselves. `place`: in the world; `normal`: the way the surface faces there, of any length.
// (A file of a caller's own may stand in for this one, with both functions in it: Detail.ts `Motion`.)
fn drawn( clip: vec4f, place: vec3f, normal: vec3f, material: u32 ) -> vec4f { return clip; }

// Whether a surface is there at all where it is seen: one that has holes in its picture says no there. `across`, `up`: how its
// place in the picture changes to the next pixel.
fn covers( uv: vec2f, material: u32, across: vec2f, up: vec2f ) -> bool { return true; }
