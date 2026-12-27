// add.wgsl: a picture is the mean of many passes, each moved by a part of a pixel; here one more is added. Its fourth number is
// how much it counts, and its light has been multiplied by that already.

@group( 0 ) @binding( 0 ) var pass_seen: texture_2d<f32>;
@group( 0 ) @binding( 1 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let n = textureDimensions( pass_seen );
	if ( any( id.xy >= n ) ) { return; }

	sum[ id.y * n.x + id.x ] += textureLoad( pass_seen, id.xy, 0 );

}
