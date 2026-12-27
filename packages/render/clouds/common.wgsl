// common.wgsl: arithmetic that every kernel of the clouds shares. Units are metres and seconds; x is east, y north, z up.

const PI = 3.141592653589793;
const TAU = 6.283185307179586;
const G = 9.81;

fn cmul( a: vec2f, b: vec2f ) -> vec2f {

	return vec2f( a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x );

}

fn cis( a: f32 ) -> vec2f {

	return vec2f( cos( a ), sin( a ) );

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
