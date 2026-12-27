// needs: common.wgsl ( of the light ), frame.wgsl, corner.wgsl
// The ground in a map of what casts shade ( render/light/restdepth.wgsl does it for things ): as deep as it lies, but thinner by what a texel
// of it may rise, that light which only grazes it is not stopped by its own small rises.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 20 ) var<uniform> map: Map;
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) slot: u32 ) -> @builtin( position ) vec4f {

	let c = cornerOf( vertex, slot );
	let at = mapped( map, c.at - c.faces * ( map.slope.w / length( map.d.xyz ) ) );
	return vec4f( at.xy, max( at.z, 0 ), 1 );

}
