// fft.wgsl: the fast Fourier transform of every line of a box, along x or along y. Stockham's order needs no reshuffling; a
// workgroup holds one line.
//!use common.wgsl

const N: u32 = 256u;
const HALF: u32 = N / 2u;
const STAGES: u32 = 8u;

struct Lines {
	apart: u32,			// from one number of a line to the next
	down: u32,			// from one line to the next
	slab: u32,			// from one level to the next
	back: f32,			// 1 there, - 1 back
};

@group( 0 ) @binding( 0 ) var<uniform> L: Lines;
@group( 0 ) @binding( 1 ) var<storage, read_write> wave: array<vec2f>;

var<workgroup> a: array<vec2f, N>;
var<workgroup> b: array<vec2f, N>;

@compute @workgroup_size( 64 )
fn main( @builtin( workgroup_id ) g: vec3u, @builtin( local_invocation_index ) li: u32 ) {

	let start = g.x * L.down + g.y * L.slab;

	for ( var i = li; i < N; i += 64u ) { a[ i ] = wave[ start + i * L.apart ]; }

	workgroupBarrier();

	for ( var s = 0u; s < STAGES; s ++ ) {

		let m = 1u << s;

		for ( var i = li; i < HALF; i += 64u ) {

			let j = i & ( m - 1u );
			let t = cis( - L.back * PI * f32( j ) / f32( m ) );
			let at = ( i - j ) * 2u + j;

			if ( ( s & 1u ) == 0u ) {

				let p = a[ i ];
				let q = cmul( t, a[ i + HALF ] );
				b[ at ] = p + q;
				b[ at + m ] = p - q;

			} else {

				let p = b[ i ];
				let q = cmul( t, b[ i + HALF ] );
				a[ at ] = p + q;
				a[ at + m ] = p - q;

			}

		}

		workgroupBarrier();

	}

	for ( var i = li; i < N; i += 64u ) { wave[ start + i * L.apart ] = select( a[ i ], b[ i ], ( STAGES & 1u ) == 1u ); }

}
