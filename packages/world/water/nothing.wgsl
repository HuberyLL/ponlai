// The stand-in for light/past.wgsl where no light goes round with the eye: past the picture there is only the sky.
fn past( p: vec3f, way: vec3f, wide: f32, far: f32 ) -> vec4f { return vec4f( 0, 0, 0, 1 ); }
