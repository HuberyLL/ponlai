// common.wgsl: arithmetic that every kernel of the sea shares. Units are metres and seconds; x is east, y north, z up.

const PI = 3.141592653589793;
const TAU = 6.283185307179586;
const G = 9.81;

fn cmul( a: vec2f, b: vec2f ) -> vec2f {

	return vec2f( a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x );

}

fn cis( a: f32 ) -> vec2f {

	return vec2f( cos( a ), sin( a ) );

}

fn turn( v: vec2f, a: f32 ) -> vec2f {

	let q = cis( a );
	return vec2f( q.x * v.x - q.y * v.y, q.y * v.x + q.x * v.y );

}

// pcg3d (Jarzynski and Olano, JCGT 9, 2020): three numbers in, three well mixed numbers out.
fn hash3( q: vec3u ) -> vec3u {

	var v = q * 1664525u + 1013904223u;
	v.x += v.y * v.z;
	v.y += v.z * v.x;
	v.z += v.x * v.y;
	v ^= v >> vec3u( 16u );
	v.x += v.y * v.z;
	v.y += v.z * v.x;
	v.z += v.x * v.y;
	return v;

}

fn unit3( q: vec3u ) -> vec3f {

	return vec3f( hash3( q ) >> vec3u( 8u ) ) / 16777216.0;

}

// Two independent normal numbers (Box and Muller) from two uniform ones.
fn gauss2( u: vec2f ) -> vec2f {

	return sqrt( - 2.0 * log( max( u.x, 1e-7 ) ) ) * cis( TAU * u.y );

}

// Smooth noise of about unit spread over the plane (gradients at the corners of a unit grid).
fn noise2( p: vec2f, seed: u32 ) -> f32 {

	let i = floor( p );
	let f = p - i;
	let w = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	var v = array<f32, 4>();

	for ( var k = 0u; k < 4u; k ++ ) {

		let c = vec2f( f32( k & 1u ), f32( k >> 1u ) );
		let h = unit3( vec3u( bitcast<vec2u>( vec2i( i + c ) ), seed ) );
		v[ k ] = dot( cis( TAU * h.x ), f - c );

	}

	return 2.8 * mix( mix( v[ 0 ], v[ 1 ], w.x ), mix( v[ 2 ], v[ 3 ], w.x ), w.y );

}

// How fast a wave of number k turns, in radians a second. Given a depth h, by the relation of the one-layer water that carries the
// long waves ashore (shore.wgsl), so that a crest is in the same place in both; with h at 0 over deep water, where the shortest
// ripples also feel the surface's tension.
fn turning( k: f32, h: f32 ) -> f32 {

	if ( h > 0.0 ) {

		let kh = k * h;
		return k * sqrt( G * h / ( 1.0 + 0.25 * kh * kh ) );

	}

	let c = k / 370.0;
	return sqrt( G * k * ( 1.0 + c * c ) );

}

// How much faster than its whole depth the upper side of a film runs, and what floats with it: `most` for the thinnest one.
fn slips( most: f32, h: f32 ) -> f32 {

	return most * exp( - h / 0.06 );

}
