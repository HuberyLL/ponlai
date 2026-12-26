// needs: common.wgsl, mist.wgsl
// What hangs in the air before the eye, as the light of lamps asks it (haloes.wgsl): the even mist. Where
// something thicker drifts, wispy.wgsl stands in for it and answers the same questions.

/** From where to where along a pixel's ray it hangs, metres. */
fn hangsFrom( eye: Eye, d: vec3f, metres: f32, shake: f32 ) -> vec2f { return spanSeen( eye, d, metres ); }

/** What part of a beam a metre of it turns aside at a place on that ray, over what is left of that on the way to the eye. */
fn hangsAt( p: vec3f, t: f32, span: vec2f ) -> f32 { return mist.thick * exp( - mist.thick * ( t - span.x ) ); }

/** What part of the light it turns aside. */
fn hangsWhite() -> vec3f { return vec3f( 1 ); }
