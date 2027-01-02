// open.wgsl: how open the sky is: what is left of a light that falls straight down through the clouds, over a round of so many metres
// about the middle of the nets; the colour step asks for it. Two rounds: the near one, and the ring beyond it.
//!use nets.wgsl

struct Rounds { reach: vec2f, thick: f32, from_: u32 };	// from_: the first row of parts to do
const ROUNDS = array<u32, 2>( 3u, 4u );		// the nets whose cells they are counted in
const PART = 16u;

@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 24 ) var<uniform> R: Rounds;
@group( 0 ) @binding( 25 ) var<storage, read_write> parts: array<vec4f>;

fn holds( k: u32, w: vec3f ) -> bool {

	let q = cells_in( k, w );
	return N[ k ].late >= 0.0 && all( q.xy >= vec2f( RIM ) ) && all( q.xy <= vec2f( f32( ACROSS ) - RIM ) ) && q.z <= f32( HIGH );

}

// How much cloud a cell of a net holds. Where a finer net tells of all of it this one may know nothing: then it is the mean of the cells in it. A look between eight of them takes theirs.
fn cell_of( k: u32, c: vec3u ) -> f32 {

	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let lo = N[ k ].lo + vec3f( c ) * size;
	var j = k;
	while ( j > 0u && holds( j - 1u, lo ) && holds( j - 1u, lo + size ) ) { j --; }
	if ( j == k ) { return textureLoad( grams, vec3u( ( c.xy + vec2u( N[ k ].first ) ) & vec2u( ACROSS - 1u ), k * HIGH + c.z ), 0 ).x; }
	let many = vec3u( max( round( 0.5 * size / vec3f( N[ j ].cell, N[ j ].cell, N[ j ].tall ) ), vec3f( 1.0 ) ) );
	var s = 0.0;
	for ( var x = 0u; x < many.x; x ++ ) { for ( var y = 0u; y < many.y; y ++ ) { for ( var z = 0u; z < many.z; z ++ ) {

		s += in_net( grams, j, lo + size * ( vec3f( vec3u( x, y, z ) ) + 0.5 ) / vec3f( many ) ).x;

	} } }
	return s / f32( many.x * many.y * many.z );

}

const TOGETHER = 64u;
var<workgroup> sums: array<vec4f, TOGETHER>;

// A part of the round for each group, a few of its columns for each worker; the first adds them up.
@compute @workgroup_size( TOGETHER )
fn open_sky( @builtin( workgroup_id ) at: vec3u, @builtin( local_invocation_index ) own: u32 ) {

	let g = at.xy + vec2u( 0u, R.from_ );
	var sum = vec4f( 0.0 );

	for ( var i = own; i < PART * PART; i += TOGETHER ) { for ( var part = 0u; part < 2u; part ++ ) {

		let k = ROUNDS[ part ];
		let c = g * PART + vec2u( i % PART, i / PART );
		let r = length( N[ k ].lo.xy + ( vec2f( c ) + 0.5 ) * N[ k ].cell );
		if ( r > R.reach[ part ] || ( part == 1u && r < R.reach.x ) ) { continue; }
		var s = 0.0;
		for ( var z = 0u; z < HIGH; z ++ ) { s += cell_of( k, vec3u( c, z ) ); }
		let left = exp( - 0.5 * R.thick * s * N[ k ].tall );
		if ( part == 0u ) { sum += vec4f( left, 1.0, 0.0, 0.0 ); } else { sum += vec4f( 0.0, 0.0, left, 1.0 ); }

	} }

	sums[ own ] = sum;
	workgroupBarrier();
	if ( own > 0u ) { return; }
	for ( var j = 1u; j < TOGETHER; j ++ ) { sum += sums[ j ]; }
	parts[ g.y * ( ACROSS / PART ) + g.x ] = sum;

}
