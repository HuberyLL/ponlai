// needs: common.wgsl
// How the wood's things are seen: through air, along straight lines. What lies in a pool is seen bent, and
// a page that draws it so hands over a file of its own in the place of this one, with the same functions.

/** Where a place shows in the picture. */
fn shownAt( p: vec3f ) -> vec4f { return eye.toClip * vec4f( p, 1 ); }

/** And with this frame's shift, for what the detail system draws: `clip` is where it lies on a straight line. */
fn drawn( clip: vec4f, place: vec3f, normal: vec3f, material: u32 ) -> vec4f { return clip; }

/** The line on which a pixel sees what stands at some places, and how high the water over them stands, where that bends it. */
struct Line { start: vec3f, way: vec3f }
fn overThem( places: array<vec3f, 3> ) -> f32 { return 0; }
fn lineOf( way: vec3f, level: f32 ) -> Line { return Line( eye.at.xyz, way ); }

/** Whether a place is none of the picture's business: what lies under a pool is not mirrored in it. */
fn leftOut( p: vec3f ) -> bool { return p.y < eye.ahead.w; }

const MURK = vec3f( 2, 3.5, 7 );      // how much of each colour the water of a pool stops, a metre

/** What is left of the light that lights a thing so deep in a pool and comes back out of it. */
fn murkAt( deep: f32 ) -> vec3f { return 0.934 * exp( MURK * ( - 2.4 * deep ) ); }
