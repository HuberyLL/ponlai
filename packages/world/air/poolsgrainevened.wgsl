// A smaller copy of the block of noise of poolsgrain.wgsl, half as many texels each way: for who goes through it in steps longer than it is fine.
@group( 0 ) @binding( 1 ) var larger: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var smaller: texture_storage_3d<rgba8unorm, write>;

@compute @workgroup_size( 4, 4, 4 ) fn even( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= textureDimensions( smaller ) ) ) { return; }
	var sum = vec4f( 0.0 );
	for ( var k = 0u; k < 8u; k ++ ) { sum += textureLoad( larger, 2u * g + vec3u( k & 1u, ( k >> 1u ) & 1u, k >> 2u ), 0 ); }
	textureStore( smaller, g, sum / 8.0 );

}
