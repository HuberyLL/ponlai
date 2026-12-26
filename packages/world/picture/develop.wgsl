// needs: frame.wgsl
// From light to a picture: how bright it is shown, the lens' glare, and the film's curve ( AgX's, by Troy Sobotka, fitted by Benjamin Wrensch ).
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var steady: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var glare: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var<storage, read> meter: array<f32, 4>;
@group( 0 ) @binding( 5 ) var shown: texture_storage_2d<rgba8unorm, write>;

fn curve( x: vec3f ) -> vec3f {

	let y = x * x;
	let z = y * y;
	return 15.5 * z * y - 40.14 * z * x + 31.96 * z - 6.868 * y * x + 0.4298 * y + 0.1191 * x - 0.00232;

}
fn film( light: vec3f ) -> vec3f {

	let into = mat3x3f( 0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104 );
	let out = mat3x3f( 1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116 );
	var c = clamp( ( log2( max( into * light, vec3f( 1e-10 ) ) ) + 12.47393 ) / ( 12.47393 + 4.026069 ), vec3f( 0 ), vec3f( 1 ) );
	c = curve( c );
	// ( a little more contrast and colour than the curve alone gives )
	let grey = dot( c, vec3f( 0.2126, 0.7152, 0.0722 ) );
	c = pow( c, vec3f( 1.16 ) );
	c = grey + 1.16 * ( c - grey );
	return clamp( out * c, vec3f( 0 ), vec3f( 1 ) );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let at = vec2i( id.xy );
	let most = vec2i( frame.shown.xy ) - 1;
	if ( any( at > most ) ) { return; }
	let uv = ( vec2f( at ) + 0.5 ) * frame.shown.zw;
	let c = textureLoad( steady, at, 0 ).rgb;
	// ( what the gathering has made soft is made sharp again, within what lies round it )
	let a = textureLoad( steady, clamp( at + vec2i( 1, 0 ), vec2i( 0 ), most ), 0 ).rgb;
	let b = textureLoad( steady, clamp( at - vec2i( 1, 0 ), vec2i( 0 ), most ), 0 ).rgb;
	let d = textureLoad( steady, clamp( at + vec2i( 0, 1 ), vec2i( 0 ), most ), 0 ).rgb;
	let e = textureLoad( steady, clamp( at - vec2i( 0, 1 ), vec2i( 0 ), most ), 0 ).rgb;
	var l = clamp( c + ( c - ( a + b + d + e ) / 4 ) * 0.55, min( min( min( a, b ), min( d, e ) ), c ), max( max( max( a, b ), max( d, e ) ), c ) );
	l = mix( l, textureSampleLevel( glare, smoothly, uv, 0 ).rgb, 0.045 );
	let off = uv - 0.5;
	l *= frame.sunlight.w * meter[ 0 ] * ( 1 - 0.35 * dot( off, off ) );
	// ( a grain finer than a step of the picture hides the steps )
	let grain = ( woven( vec2f( at ), frame.lens.z ) - 0.5 ) / 255;
	textureStore( shown, at, vec4f( film( l ) + grain, 1 ) );

}
