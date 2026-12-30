// Half of a sheet of pictures ( portray.wgsl ): the plain mean of four texels, but of how far each stands out, which counts by how much is there.
@group( 0 ) @binding( 0 ) var colours: texture_2d_array<f32>;         // read as light, and written as sRGB has it
@group( 0 ) @binding( 1 ) var faces: texture_2d_array<f32>;
@group( 0 ) @binding( 2 ) var lessColours: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 3 ) var lessFaces: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 4 ) var looks: texture_2d_array<f32>;
@group( 0 ) @binding( 5 ) var lessLooks: texture_storage_2d_array<rgba8unorm, write>;
@group( 0 ) @binding( 6 ) var halved: texture_2d_array<f32>;          // what `main` has made: as fine as `looks`, which are half as fine as the others
@group( 0 ) @binding( 7 ) var halvedFaces: texture_2d_array<f32>;
fn written( c: vec3f ) -> vec3f { return select( 1.055 * pow( max( c, vec3f( 1e-6 ) ), vec3f( 1 / 2.4 ) ) - 0.055, c * 12.92, c <= vec3f( 0.0031308 ) ); }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( at.xy >= textureDimensions( lessColours ) ) ) { return; }
	var c = vec4f( 0 );
	var n = vec3f( 0 );
	var deep = vec2f( 0 );
	for ( var k = 0u; k < 4; k ++ ) {

		let p = at.xy * 2 + vec2u( k & 1, k >> 1 );
		let one = textureLoad( colours, p, at.z, 0 );
		let f = textureLoad( faces, p, at.z, 0 );
		c += one / 4;
		n += f.xyz / 4;
		deep += vec2f( f.w, 1 ) * ( one.a + 1e-3 );

	}
	textureStore( lessColours, at.xy, at.z, vec4f( written( c.rgb ), c.a ) );
	textureStore( lessFaces, at.xy, at.z, vec4f( n, deep.x / deep.y ) );

}
@compute @workgroup_size( 8, 8 ) fn rest( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( at.xy >= textureDimensions( lessLooks ) ) ) { return; }
	var c = vec3f( 0 );
	// ( how far leaves stray from the mean of all four: from their own, and that from it )
	var deep = vec3f( 0 );
	for ( var k = 0u; k < 4; k ++ ) {

		let p = at.xy * 2 + vec2u( k & 1, k >> 1 );
		let one = textureLoad( looks, p, at.z, 0 );
		let out = textureLoad( halvedFaces, p, at.z, 0 ).w * 2 - 1;
		c += one.xyw / 4;
		deep += vec3f( out, out * out + one.z * one.z, 1 ) * ( textureLoad( halved, p, at.z, 0 ).a + 1e-3 );

	}
	let mean = deep.x / deep.z;
	textureStore( lessLooks, at.xy, at.z, vec4f( c.xy, sqrt( max( deep.y / deep.z - mean * mean, 0 ) ), c.z ) );

}
