// boils.wgsl: the motion that stirred water shows at its surface: patches that well up and spread, and eddies that wind round
// them. Things that float cannot follow the water down again, so they gather where patches meet; that is what makes foam a net
// (Cressman and others, New J. Phys. 6, 2004). A tile of random velocities of unit strength, sizes shared out as turbulence
// shares them, each size changing in the time it takes to turn over. fft.wgsl adds it up.
//!use common.wgsl

struct Boils {
	size: f32,			// the side of the tile
	largest: f32,		// the patches' sizes, as wave lengths
	smallest: f32,
	spread: f32,		// the welling's share of the energy; the rest goes to the eddies
	time: f32,
	pace: f32,			// how fast a patch one metre long changes, in radians a second
	n: u32,
	seed: u32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Boils;
@group( 0 ) @binding( 1 ) var<storage, read_write> sums: array<vec2f>;

fn drawn( q: vec2i, part: u32 ) -> vec2f {

	let k = length( vec2f( q ) ) * TAU / P.size;
	if ( k < TAU / P.largest || k > TAU / P.smallest || k == 0.0 ) { return vec2f( 0.0 ); }

	// Energy by size falls as k^-5/3; over the plane of numbers that is k^-8/3. The sum is brought to one by its integral.
	let lo = TAU / P.largest;
	let hi = TAU / P.smallest;
	let whole = TAU * 1.5 * ( pow( lo, - 2.0 / 3.0 ) - pow( hi, - 2.0 / 3.0 ) );
	let u = unit3( vec3u( bitcast<vec2u>( q + vec2i( 4096 ) ), P.seed * 4u + part ) );
	let w = unit3( vec3u( bitcast<vec2u>( q + vec2i( 4096 ) ), P.seed * 4u + part + 2u ) );
	let turn = gauss2( w.xy ).x * P.pace * pow( k / TAU, 2.0 / 3.0 );
	return sqrt( 2.0 * pow( k, - 8.0 / 3.0 ) / whole ) * TAU / P.size * cmul( gauss2( u.xy ), cis( turn * P.time ) ) * 0.7071;

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let n = i32( P.n );
	let m = vec2i( id.xy );
	let q = select( m, m - n, m >= vec2i( n / 2 ) );
	let d = vec2f( q ) / max( length( vec2f( q ) ), 1e-6 );
	var H = array<vec2f, 2>( vec2f( 0.0 ), vec2f( 0.0 ) );

	for ( var p = 0u; p < 2u; p ++ ) {

		let a = drawn( q, p );
		let b = drawn( - q, p );
		H[ p ] = 0.5 * ( a + b * vec2f( 1.0, - 1.0 ) );

	}

	// velocity = i k φ + i k⊥ ψ, both parts of unit strength
	let f = sqrt( P.spread ) * H[ 0 ];
	let g = sqrt( 1.0 - P.spread ) * H[ 1 ];
	let x = d.x * f - d.y * g;
	let y = d.y * f + d.x * g;
	let ix = vec2f( - x.y, x.x );
	let iy = vec2f( - y.y, y.x );
	sums[ id.y * P.n + id.x ] = 1.41421356 * ( ix + vec2f( - iy.y, iy.x ) );

}
