// wet.wgsl: how the water has left the ground (carry.wgsl), as a picture to shade by (washed.wgsl): how much of a film still shines on it, how
// dark it is.

struct Wet { cells: vec2u, slack: vec2u };

@group( 0 ) @binding( 0 ) var<uniform> P: Wet;
@group( 0 ) @binding( 1 ) var<storage, read> wet: array<vec2f>;
@group( 0 ) @binding( 2 ) var into: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }
	textureStore( into, id.xy, vec4f( wet[ id.y * P.cells.x + id.x ], 0.0, 1.0 ) );

}
