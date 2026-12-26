// needs: frame.wgsl, corner.wgsl
// The ground as the sun sees it: only how deep it lies in one of its squares.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
override SQUARE = 0u;
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) slot: u32 ) -> @builtin( position ) vec4f { return frame.squares[ SQUARE ] * vec4f( cornerOf( vertex, slot ).at, 1 ); }
