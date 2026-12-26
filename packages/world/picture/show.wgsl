// Lays the finished picture on the page's canvas.
@group( 0 ) @binding( 0 ) var smoothly: sampler;
@group( 0 ) @binding( 1 ) var shown: texture_2d<f32>;
struct Out { @builtin( position ) clip: vec4f, @location( 0 ) uv: vec2f }
@vertex fn vs( @builtin( vertex_index ) k: u32 ) -> Out { let p = vec2f( f32( ( k << 1 ) & 2 ), f32( k & 2 ) ); return Out( vec4f( p * 2 - 1, 0, 1 ), vec2f( p.x, 1 - p.y ) ); }
@fragment fn fs( i: Out ) -> @location( 0 ) vec4f { return textureSampleLevel( shown, smoothly, i.uv, 0 ); }
