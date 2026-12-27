// Blends a picture's neighbours along one axis.

struct One { level: u32, first: u32, along: vec2i, spread: f32 }

@group( 0 ) @binding( 0 ) var<uniform> one: One;
@group( 0 ) @binding( 1 ) var raw: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var drawn: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let last = vec2i( textureDimensions( raw ) ) - 1;
	let reach = i32( ceil( one.spread * 2.5 ) );
	var sum = vec4f( 0 );
	var weights = 0.0;
	for ( var k = - reach; k <= reach; k ++ ) {

		let w = exp( - 0.5 * f32( k * k ) / ( one.spread * one.spread ) );
		sum += textureLoad( raw, clamp( vec2i( id.xy ) + one.along * k, vec2i( 0 ), last ), 0 ) * w;
		weights += w;

	}
	textureStore( drawn, id.xy, sum / weights );

}
