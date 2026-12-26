// needs: common.wgsl
// Where swaying things are now, and where they rest: here nothing moves. A scene whose things sway in
// the wind hands over a file of its own in the place of this one (Maps.ts `Sway`), with the same functions.
//
// The maps of the sun, the moon and the sky and the cells are made of things at rest, and serve until something
// grows or falls: a leaf in the wind asks them where it rests, and the sun's by how far the wind has moved what
// stands in the way (sun.wgsl). What stands round a lamp is drawn again as it is now.
struct Swayed { place: vec3f, faces: vec3f }

/** Where a thing is now that rests at a place, and which way it faces there. */
fn swayed( rest: vec3f, faces: vec3f, kind: u32 ) -> Swayed { return Swayed( rest, faces ); }

/** Where a thing rests that is at a place now, and which way it faces there. */
fn rested( place: vec3f, faces: vec3f, kind: u32 ) -> Swayed { return Swayed( place, faces ); }

/** Whether anything moves; and how far what rests at a place has gone from there, but for what leaves do each by itself: `kind` tells high things from low ones (common.wgsl). */
fn stirs() -> bool { return false; }
fn stirred( rest: vec3f, kind: u32 ) -> vec3f { return vec3f( 0 ); }

/** How strongly a thing glows now that rests at a place, over what it does on the whole. */
fn waxing( rest: vec3f, kind: u32 ) -> f32 { return 1; }
