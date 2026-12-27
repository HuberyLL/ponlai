// Wipes a square of a map: nothing stands there any more. (A triangle that covers the whole viewport, at the far end.)
@vertex fn vs( @builtin( vertex_index ) i: u32 ) -> @builtin( position ) vec4f { return vec4f( vec2f( f32( i & 1 ), f32( i >> 1 ) ) * 4 - 1, 0, 1 ); }
