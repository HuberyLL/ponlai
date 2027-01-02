// fft.wgsl: adds up the waves of every tile, first along the rows, then along the columns. Stockham's order of the fast Fourier
// transform needs no reshuffling; a workgroup holds one line.
//!use common.wgsl

override N: u32 = 512u;
override STAGES: u32 = 9u;			// how often that can be halved

struct Lines {
	apart: u32,			// from one number of a line to the next: 1 along rows, N along columns
	down: u32,			// from one line to the next
	lines: u32,			// lines in all
	from_: u32,			// the first of them
};

@group( 0 ) @binding( 0 ) var<uniform> L: Lines;
@group( 0 ) @binding( 1 ) var<storage, read_write> sums: array<vec2f>;

var<workgroup> a: array<vec2f, N>;
var<workgroup> b: array<vec2f, N>;

@compute @workgroup_size( 64 )
fn main( @builtin( workgroup_id ) g: vec3u, @builtin( local_invocation_index ) li: u32 ) {

	// Tiles are squares of N by N one after another; a line's start is found from its number.
	let HALF = N / 2u;
	let one = g.x + g.y * 1024u;
	if ( one >= L.lines ) { return; }
	let line = L.from_ + one;
	let start = ( line / N ) * N * N + ( line % N ) * L.down;

	for ( var i = li; i < N; i += 64u ) { a[ i ] = sums[ start + i * L.apart ]; }

	workgroupBarrier();

	for ( var s = 0u; s < STAGES; s ++ ) {

		let m = 1u << s;

		for ( var i = li; i < HALF; i += 64u ) {

			let j = i & ( m - 1u );
			let t = cis( PI * f32( j ) / f32( m ) );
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

	for ( var i = li; i < N; i += 64u ) { sums[ start + i * L.apart ] = select( a[ i ], b[ i ], ( STAGES & 1u ) == 1u ); }

}
