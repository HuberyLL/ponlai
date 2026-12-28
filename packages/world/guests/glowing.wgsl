// needs: common.wgsl ( of the light ), faces.wgsl
// The light that a solid of an effect gives of itself, embers and what is hot, which each of its pixels says ( writes.wgsl ): added to what falls
// on it. Where the water lies before it nothing is left of that number, and nothing is added.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 2 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( at.xy >= size ) ) { return; }
	let told = textureLoad( moves, at.xy, 0 );
	if ( told.w > SAYS_ITSELF ) { sum[ at.y * size.x + at.x ] += vec4f( told.rgb, 0 ); }

}
