// needs: common.wgsl
// The ground's heights from maps of it seen from straight above, each wider than the last.
@group( 0 ) @binding( 0 ) var above: texture_depth_2d_array;
@group( 0 ) @binding( 1 ) var<storage, read> maps: array<Map>;
@group( 0 ) @binding( 2 ) var heights: texture_storage_2d_array<r32float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	// (the ground is thick, and drawn that much lower)
	let map = maps[ id.z ];
	textureStore( heights, id.xy, id.z, vec4f( ( map.d.w + map.slope.w - textureLoad( above, id.xy, id.z, 0 ) ) / - map.d.y ) );

}
