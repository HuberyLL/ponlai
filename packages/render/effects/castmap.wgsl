// Pieces that fly about as the sun sees them, depth alone: what they shade is asked of it (shades.wgsl).
/** A place's coordinates in the picture, -1 to 1, and how deep it lies, 0 nearest the sun; `pieces`: whether there are any. */
struct Cast { u: vec4f, v: vec4f, d: vec4f, pieces: f32 }
