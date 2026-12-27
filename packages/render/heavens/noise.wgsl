//!use common.wgsl
// noise.wgsl: gradient noise for what stands in the sky.

fn slope( c: vec3i, f: vec3f, salt: u32 ) -> f32 {

	let h = hash3( vec3u( c + 4096 ) + vec3u( salt * 131u, salt * 57u, salt * 211u ) );
	return dot( vec3f( h >> vec3u( 8u ) ) / 8388608.0 - 1.0, f );

}

// About -0.7 to 0.7.
fn swell( p: vec3f, salt: u32 ) -> f32 {

	let c = vec3i( floor( p ) );
	let f = fract( p );
	let u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	let a = mix( slope( c, f, salt ), slope( c + vec3i( 1, 0, 0 ), f - vec3f( 1.0, 0.0, 0.0 ), salt ), u.x );
	let b = mix( slope( c + vec3i( 0, 1, 0 ), f - vec3f( 0.0, 1.0, 0.0 ), salt ), slope( c + vec3i( 1, 1, 0 ), f - vec3f( 1.0, 1.0, 0.0 ), salt ), u.x );
	let d = mix( slope( c + vec3i( 0, 0, 1 ), f - vec3f( 0.0, 0.0, 1.0 ), salt ), slope( c + vec3i( 1, 0, 1 ), f - vec3f( 1.0, 0.0, 1.0 ), salt ), u.x );
	let e = mix( slope( c + vec3i( 0, 1, 1 ), f - vec3f( 0.0, 1.0, 1.0 ), salt ), slope( c + vec3i( 1, 1, 1 ), f - vec3f( 1.0, 1.0, 1.0 ), salt ), u.x );
	return mix( mix( a, b, u.y ), mix( d, e, u.y ), u.z );

}

// In octaves from `long` down to what a picture can still show ( `least` ), each `keep` times the one before.
fn rough( p: vec3f, long: f32, least: f32, keep: f32, salt: u32 ) -> f32 {

	var s = 0.0;
	var a = 1.0;
	var f = 1.0 / long;

	for ( var k = 0u; k < 9u; k ++ ) {

		if ( f * least > 0.5 ) { break; }
		s += a * swell( p * f + f32( k ) * 7.31, salt + k );
		a *= keep;
		f *= 2.07;

	}

	return s;

}
