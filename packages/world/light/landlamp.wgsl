// needs: common.wgsl ( of the light ), frame.wgsl, corner.wgsl
// The ground in a map of what stands round a lamp ( render/light/lampfinely.wgsl does it for things ).
struct Side { at: vec3f, near: f32, axis: u32, side: f32, wide: f32, texel: f32, thick: f32 }
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 20 ) var<uniform> one: Side;
@vertex fn vs( @builtin( vertex_index ) vertex: u32, @builtin( instance_index ) slot: u32 ) -> @builtin( position ) vec4f {

	let c = cornerOf( vertex, slot );
	let v = c.at - c.faces * min( 0.3 * one.texel * distance( c.at, one.at ), 0.01 ) - one.at;
	return vec4f( v[ ( one.axis + 1 ) % 3 ] * one.wide, - v[ ( one.axis + 2 ) % 3 ] * one.wide, one.near, v[ one.axis ] * one.side );

}
