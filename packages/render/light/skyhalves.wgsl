// The sky's picture as it is asked, blurred over so much as a rough mirror shows of it (sky.wgsl `skyToward`): the
// picture as it was handed over, then each half as wide and as high as the one before.
@group( 0 ) @binding( 0 ) var finer: texture_2d<f32>;
@group( 0 ) @binding( 1 ) var halved: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn taken( @builtin( global_invocation_id ) id: vec3u ) {

	if ( all( id.xy < textureDimensions( halved ) ) ) { textureStore( halved, id.xy, min( textureLoad( finer, id.xy, 0 ), vec4f( 65504 ) ) ); }

}

@compute @workgroup_size( 8, 8 ) fn half_( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( halved ) ) ) { return; }
	let at = id.xy * 2;
	textureStore( halved, id.xy, ( textureLoad( finer, at, 0 ) + textureLoad( finer, at + vec2u( 1, 0 ), 0 ) + textureLoad( finer, at + vec2u( 0, 1 ), 0 ) + textureLoad( finer, at + vec2u( 1, 1 ), 0 ) ) / 4 );

}
