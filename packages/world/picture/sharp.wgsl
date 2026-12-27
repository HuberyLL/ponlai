// needs: frame.wgsl
// What the gathering has made soft is made sharp again, within what lies round it.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var steady: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var sharp: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let at = vec2i( id.xy );
	let most = vec2i( frame.shown.xy ) - 1;
	if ( any( at > most ) ) { return; }
	let c = textureLoad( steady, at, 0 ).rgb;
	let a = textureLoad( steady, clamp( at + vec2i( 1, 0 ), vec2i( 0 ), most ), 0 ).rgb;
	let b = textureLoad( steady, clamp( at - vec2i( 1, 0 ), vec2i( 0 ), most ), 0 ).rgb;
	let d = textureLoad( steady, clamp( at + vec2i( 0, 1 ), vec2i( 0 ), most ), 0 ).rgb;
	let e = textureLoad( steady, clamp( at - vec2i( 0, 1 ), vec2i( 0 ), most ), 0 ).rgb;
	let l = clamp( c + ( c - ( a + b + d + e ) / 4 ) * 0.55, min( min( min( a, b ), min( d, e ) ), c ), max( max( max( a, b ), max( d, e ) ), c ) );
	textureStore( sharp, at, vec4f( l, 1 ) );

}
