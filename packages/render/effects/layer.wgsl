// A layer (Layer.ts) begins as deep as the scene is: what stands behind something is left out of it from the start.
@group( 0 ) @binding( 0 ) var depth: texture_depth_2d;

@vertex fn vs( @builtin( vertex_index ) k: u32 ) -> @builtin( position ) vec4f { return vec4f( f32( k & 1 ) * 4 - 1, f32( k >> 1 ) * 4 - 1, 0, 1 ); }

@fragment fn fs( @builtin( position ) at: vec4f ) -> @builtin( frag_depth ) f32 { return textureLoad( depth, vec2u( at.xy ), 0 ); }
