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

// In how many parts a way of so many cells is walked, a cell at a time. Never without end: a loop that a broken number keeps going
// stops the whole machine's GPU, and no error says so.
fn strides( cells: f32 ) -> u32 {

	return 1u + u32( clamp( cells, 0.0, 63.0 ) );

}

// How far above the level that the cells round a place give it the water stands there. A pool keeps its level whatever lies under it;
// but water that runs thin down a steep place follows the ground, and the level between two cells cuts off every edge of a rock: there
// it is the depth that is read between the cells, and laid on the ground. fall: how steep the level is.
fn clings( level: f32, depth: f32, ground: f32, fall: f32 ) -> f32 {

	let film = smoothstep( 0.2, 0.5, fall ) * ( 1.0 - smoothstep( 0.1, 0.3, depth ) );
	return film * max( depth - 0.002 - ( level - ground ), 0.0 );

}

// The weights of a cubic B-spline between four cells, and those of its slope.
fn spline( f: f32 ) -> vec4f {

	let g = 1.0 - f;
	return vec4f( g * g * g, 3.0 * f * f * f - 6.0 * f * f + 4.0, 3.0 * g * g * g - 6.0 * g * g + 4.0, f * f * f ) / 6.0;

}

fn tilt( f: f32 ) -> vec4f {

	let g = 1.0 - f;
	return vec4f( - g * g, 3.0 * f * f - 4.0 * f, 4.0 * g - 3.0 * g * g, f * f ) * 0.5;

}
