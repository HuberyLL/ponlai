// Blends the neighbours across some rows of the dapples that have just been drawn; up and down linger.wgsl does it.

struct One { level: u32, first: u32, row: u32, size: u32, spread: f32, from_: vec2u }     // as in dapple.wgsl; spread: how wide, in texels

@group( 0 ) @binding( 0 ) var<uniform> one: One;
@group( 0 ) @binding( 1 ) var raw: texture_2d<f32>;      // the rows from `row` on
@group( 0 ) @binding( 2 ) var drawn: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let id = at.xy + one.from_;
	let last = i32( one.size ) - 1;
	let reach = i32( ceil( one.spread * 2.5 ) );
	var sum = vec4f( 0 );
	var weights = 0.0;
	for ( var k = - reach; k <= reach; k ++ ) {

		let w = exp( - 0.5 * f32( k * k ) / ( one.spread * one.spread ) );
		sum += textureLoad( raw, vec2i( clamp( i32( id.x ) + k, 0, last ), i32( id.y ) ), 0 ) * w;
		weights += w;

	}
	textureStore( drawn, id + vec2u( 0, one.row ), sum / weights );

}
