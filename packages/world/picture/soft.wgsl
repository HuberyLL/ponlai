// needs: frame.wgsl
// Light as it is gathered from many pictures, and back: weighed by one over its brightness, so that a bright speck does not outweigh all round it.
fn soft( c: vec3f ) -> vec3f { return c / ( 1 + max( c.r, max( c.g, c.b ) ) * frame.sunlight.w ); }
fn hard( c: vec3f ) -> vec3f { return c / max( 1e-4, 1 - max( c.r, max( c.g, c.b ) ) * frame.sunlight.w ); }
