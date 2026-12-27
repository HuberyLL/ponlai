// Half of a sheet of pictures: colours count by how much of a pixel they cover.
@group( 0 ) @binding( 0 ) var colours: texture_2d_array<f32>;
@group( 0 ) @binding( 1 ) var faces: texture_2d_array<f32>;
@group( 0 ) @binding( 2 ) var lessColours: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 3 ) var lessFaces: texture_storage_2d_array<rgba8unorm, write>;
@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( at.xy >= textureDimensions( lessColours ) ) ) { return; }
	var c = vec4f( 0 );
	var f = vec4f( 0 );
	for ( var k = 0u; k < 4; k ++ ) {

		let p = at.xy * 2 + vec2u( k & 1, k >> 1 );
		let one = textureLoad( colours, p, at.z, 0 );
		let w = one.a + 1e-3;
		c += vec4f( one.rgb * w, w );
		f += textureLoad( faces, p, at.z, 0 ) * w;

	}
	textureStore( lessColours, at.xy, at.z, vec4f( c.rgb / c.w, c.w / 4 ) );
	textureStore( lessFaces, at.xy, at.z, f / c.w );

}
