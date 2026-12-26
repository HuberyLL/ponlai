// What clouds are cut from: a block of noise that repeats, billows on billows, and over it a map of where clouds gather. Made
// once ( Schneider, The Real-time Volumetric Cloudscapes of Horizon: Zero Dawn, 2015 ).
@group( 0 ) @binding( 0 ) var block: texture_storage_3d<rgba8unorm, write>;
@group( 0 ) @binding( 1 ) var gathers: texture_storage_2d<rgba8unorm, write>;
fn mixed( p: vec3i, k: i32 ) -> vec3f {

	var h = bitcast<u32>( p.x * 73856093 ) ^ bitcast<u32>( p.y * 19349663 ) ^ bitcast<u32>( p.z * 83492791 ) ^ bitcast<u32>( k * 15485863 );
	h = ( h ^ ( h >> 16 ) ) * 0x7feb352du;
	h = ( h ^ ( h >> 15 ) ) * 0x846ca68bu;
	h ^= h >> 16;
	let g = h * 2654435769u;
	return vec3f( f32( h & 0xffff ), f32( h >> 16 ), f32( g >> 16 ) ) / 65535;

}
/** 1 in the middle of a round puff, 0 where they meet */
fn round_( uv: vec3f, many: i32, k: i32 ) -> f32 {

	let p = uv * f32( many );
	let c = vec3i( floor( p ) );
	var d = 9.0;
	for ( var z = -1; z <= 1; z ++ ) { for ( var y = -1; y <= 1; y ++ ) { for ( var x = -1; x <= 1; x ++ ) {

		let q = c + vec3i( x, y, z );
		let o = p - vec3f( q ) - mixed( ( q + many ) % many, k );
		d = min( d, dot( o, o ) );

	} } }
	return 1 - min( 1.0, sqrt( d ) );

}
fn slopes3( uv: vec3f, many: i32, k: i32 ) -> f32 {

	let p = uv * f32( many );
	let c = vec3i( floor( p ) );
	let f = p - vec3f( c );
	let u = f * f * f * ( f * ( f * 6 - 15 ) + 10 );
	var sum = 0.0;
	for ( var i = 0; i < 8; i ++ ) {

		let o = vec3i( i & 1, ( i >> 1 ) & 1, i >> 2 );
		let g = mixed( ( c + o ) % many, k ) * 2 - 1;
		let w = mix( 1 - u, u, vec3f( o ) );
		sum += dot( g, f - vec3f( o ) ) * w.x * w.y * w.z;

	}
	return sum;

}
fn rolling( uv: vec3f, many: i32, k: i32 ) -> f32 { return round_( uv, many, k ) * 0.625 + round_( uv, many * 2, k + 1 ) * 0.25 + round_( uv, many * 4, k + 2 ) * 0.125; }

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let uv = ( vec3f( id ) + 0.5 ) / vec3f( textureDimensions( block ) );
	var p = 0.0;
	var a = 0.5;
	for ( var k = 0; k < 5; k ++ ) { p += a * slopes3( uv, 4 << u32( k ), 40 + k ); a *= 0.55; }
	let w = rolling( uv, 4, 1 );
	// ( the smooth noise, cut into billows by the round one )
	let base = clamp( ( clamp( p * 1.1 + 0.55, 0.0, 1.0 ) - ( w - 1 ) ) / ( 2 - w ), 0.0, 1.0 );
	textureStore( block, id, vec4f( base, rolling( uv, 8, 11 ), rolling( uv, 14, 21 ), clamp( p + 0.5, 0.0, 1.0 ) ) );

}
@compute @workgroup_size( 8, 8 ) fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	let uv = vec3f( ( vec2f( id.xy ) + 0.5 ) / vec2f( textureDimensions( gathers ) ), 0.37 );
	var p = 0.0;
	var a = 0.5;
	for ( var k = 0; k < 6; k ++ ) { p += a * slopes3( uv, 5 << u32( k ), 70 + k ); a *= 0.5; }
	let cells = rolling( uv, 14, 81 );
	textureStore( gathers, id.xy, vec4f( clamp( 0.5 + p * 0.9 + ( cells - 0.42 ) * 0.75, 0.0, 1.0 ), clamp( 0.5 + 1.2 * slopes3( uv, 6, 90 ), 0.0, 1.0 ), 0, 1 ) );

}
