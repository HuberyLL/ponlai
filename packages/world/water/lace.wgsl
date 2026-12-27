// What foam looks like from above: froth that opens into holes, large ones with small ones between, and threads where they meet.
// A square that repeats; the value is how thick the foam has to lie for it to be white there, 0 to 1.
@group( 0 ) @binding( 0 ) var lace: texture_storage_2d<rgba8unorm, write>;
const SIDE = 512.0;
fn lots( p: vec2i, k: i32 ) -> vec2f {

	var h = bitcast<u32>( p.x * 73856093 ) ^ bitcast<u32>( p.y * 19349663 ) ^ bitcast<u32>( k * 83492791 );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	h = ( h ^ ( h >> 13 ) ) * 3266489917u;
	h ^= h >> 16;
	return vec2f( f32( h & 0xffff ), f32( h >> 16 ) ) / 65535;

}
/** how far it is to where two holes meet, against how wide they are */
fn seams( uv: vec2f, many: i32, k: i32 ) -> f32 {

	let p = uv * f32( many );
	let c = vec2i( floor( p ) );
	var one = 9.0;
	var two = 9.0;
	for ( var j = -1; j <= 1; j ++ ) { for ( var i = -1; i <= 1; i ++ ) {

		let q = c + vec2i( i, j );
		let d = distance( p, vec2f( q ) + 0.1 + 0.8 * lots( ( q + many ) % many, k ) );
		if ( d < one ) { two = one; one = d; } else if ( d < two ) { two = d; }

	} }
	return two - one;

}
@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let at = ( vec2f( id.xy ) + 0.5 ) / SIDE;
	// ( the holes are pulled about, so that no edge is straight )
	let bend = vec2f( sin( TAU * ( at.y * 3 + 0.3 * sin( TAU * at.x * 2 ) ) ), sin( TAU * ( at.x * 2 + 0.4 * sin( TAU * at.y * 3 ) ) ) ) * 0.018 + vec2f( sin( TAU * ( at.y * 9 + at.x * 4 ) ), sin( TAU * ( at.x * 11 - at.y * 5 ) ) ) * 0.005;
	let uv = fract( at + bend );
	let wide = seams( uv, 7, 1 );
	let middle = seams( uv, 17, 2 );
	let fine = seams( uv, 41, 3 );
	let dots = seams( at, 97, 4 );
	let v = min( wide * 1.0, 0.25 + middle * 1.1 ) * 0.62 + min( middle, 0.9 ) * 0.22 + fine * 0.18 + dots * 0.08;
	textureStore( lace, id.xy, vec4f( clamp( v * 1.15, 0.0, 1.0 ), fine, dots, 1 ) );

}
const TAU = 6.2831853;
