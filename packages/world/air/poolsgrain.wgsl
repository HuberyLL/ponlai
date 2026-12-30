// needs: noise.wgsl
// The block of noise that the sea of clouds is made uneven by, the same on every side: x a soft one, y lumps as of a heaped cloud,
// z finer ones, w finer still and soft: each 0 to 1 and a half on the whole.
@group( 0 ) @binding( 3 ) var grain_out: texture_storage_3d<rgba8unorm, write>;

@compute @workgroup_size( 4, 4, 4 ) fn grain( @builtin( global_invocation_id ) g: vec3u ) {

	let p = ( vec3f( g ) + 0.5 ) / f32( B.n );
	var soft = 0.0;
	var lumps = 0.0;
	var fine = 0.0;
	var finest = 0.0;
	var size = 0.55;
	for ( var k = 0u; k < 4u; k ++ ) {

		let c = 4u << k;
		soft += size * slope_noise( p * f32( c ), i32( c ), 90u + k ).w;
		lumps += size * ( knobs( p * f32( c ), i32( c ), 100u + k ) - 0.68 );
		if ( k < 2u ) { fine += size * ( knobs( p * f32( c * 4u ), i32( c * 4u ), 110u + k ) - 0.68 ); }
		if ( k < 3u ) { finest += size * slope_noise( p * f32( c * 2u ) + 0.4, i32( c * 2u ), 120u + k ).w; }
		size *= 0.5;

	}
	textureStore( grain_out, g, clamp( 0.5 + vec4f( 1.05 * soft, 1.5 * lumps, 1.5 * fine, 1.0 * finest ), vec4f( 0.0 ), vec4f( 1.0 ) ) );

}
