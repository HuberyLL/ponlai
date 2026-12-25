// Four pictures of uneven air in one block that goes on without a seam on every side: what is thick and what
// is thin in low mist and smoke (lying.wgsl, smoke.wgsl). Gradient noise (Perlin, 1985; 2002) of three sizes.
@group( 0 ) @binding( 0 ) var out: texture_storage_3d<rgba8unorm, write>;

fn mixed( v: vec3u ) -> vec3u {

	var q = v * 1664525u + 1013904223u;
	q.x += q.y * q.z;
	q.y += q.z * q.x;
	q.z += q.x * q.y;
	q ^= q >> vec3u( 16 );
	q.x += q.y * q.z;
	q.y += q.z * q.x;
	q.z += q.x * q.y;
	return q;

}

/** From - 1 to 1, the same again after `round` cells each way. */
fn uneven( p: vec3f, round: u32, own: u32 ) -> f32 {

	let i = vec3u( floor( p ) );
	let f = fract( p );
	let w = f * f * f * ( f * ( f * 6 - 15 ) + 10 );
	var sum = 0.0;
	for ( var c = 0u; c < 8; c ++ ) {

		let o = vec3u( c & 1, ( c >> 1 ) & 1, c >> 2 );
		let slope = vec3f( mixed( ( i + o ) % round + vec3u( own * 31, own * 17, own * 7 ) ) >> vec3u( 8 ) ) / 8388608 - 1;
		let part = mix( 1 - w, w, vec3f( o ) );
		sum += part.x * part.y * part.z * dot( slope, f - vec3f( o ) );

	}
	return sum;

}

@compute @workgroup_size( 4, 4, 4 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let q = ( vec3f( id ) + 0.5 ) / vec3f( textureDimensions( out ) );
	var all: vec4f;
	for ( var k = 0u; k < 4; k ++ ) {

		var round = 4u;
		var part = 0.55;
		for ( var o = 0u; o < 4; o ++ ) {

			all[ k ] += part * uneven( q * f32( round ), round, k * 4 + o );
			round *= 2;
			part *= 0.5;

		}

	}
	textureStore( out, id, 0.5 + 0.62 * all );

}
