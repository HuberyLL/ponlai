// needs: common.wgsl
// The ground's heights from a map of it seen from straight above.
@group( 0 ) @binding( 0 ) var above: texture_depth_2d_array;
@group( 0 ) @binding( 1 ) var<storage, read> maps: array<Map>;
@group( 0 ) @binding( 2 ) var heights: texture_storage_2d<r32float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	// (the ground counts as rough, and is drawn that much deeper)
	textureStore( heights, id.xy, vec4f( ( maps[ 0 ].d.w + maps[ 0 ].slope.w - textureLoad( above, id.xy, 0, 0 ) ) / - maps[ 0 ].d.y ) );

}
