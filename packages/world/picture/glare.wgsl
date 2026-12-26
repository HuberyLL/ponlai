// The light that a lens spreads round what is bright: the picture made smaller and smaller, and added up again from the smallest
// ( Jimenez 2014 ).
@group( 0 ) @binding( 0 ) var smoothly: sampler;
@group( 0 ) @binding( 1 ) var source: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var more: texture_2d<f32>;
@group( 0 ) @binding( 3 ) var to: texture_storage_2d<rgba16float, write>;
fn look( uv: vec2f ) -> vec3f { return min( vec3f( 60000 ), textureSampleLevel( source, smoothly, uv, 0 ).rgb ); }
@compute @workgroup_size( 8, 8 ) fn smaller( @builtin( global_invocation_id ) at: vec3u ) {

	let uv = ( vec2f( at.xy ) + 0.5 ) / vec2f( textureDimensions( to ) );
	let t = 1 / vec2f( textureDimensions( source ) );
	var c = look( uv ) * 0.125;
	for ( var j = -1; j <= 1; j += 2 ) { for ( var i = -1; i <= 1; i += 2 ) {

		let o = vec2f( f32( i ), f32( j ) );
		c += look( uv + o * t ) * 0.125 + look( uv + o * 2 * t ) * 0.03125;

	} }
	for ( var k = 0; k < 4; k ++ ) { c += look( uv + array<vec2f, 4>( vec2f( 2, 0 ), vec2f( -2, 0 ), vec2f( 0, 2 ), vec2f( 0, -2 ) )[ k ] * t ) * 0.0625; }
	textureStore( to, at.xy, vec4f( c, 1 ) );

}
@compute @workgroup_size( 8, 8 ) fn larger( @builtin( global_invocation_id ) at: vec3u ) {

	let uv = ( vec2f( at.xy ) + 0.5 ) / vec2f( textureDimensions( to ) );
	let t = 1 / vec2f( textureDimensions( source ) );
	var c = vec3f( 0 );
	for ( var j = -1; j <= 1; j ++ ) { for ( var i = -1; i <= 1; i ++ ) { c += look( uv + vec2f( f32( i ), f32( j ) ) * t ) * f32( ( 2 - abs( i ) ) * ( 2 - abs( j ) ) ) / 16; } }
	textureStore( to, at.xy, vec4f( mix( textureLoad( more, at.xy, 0 ).rgb, c, 0.55 ), 1 ) );

}
