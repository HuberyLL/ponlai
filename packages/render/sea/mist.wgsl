// mist.wgsl: the fine water that flies with the drops (spray.wgsl). A jet that comes apart leaves far more drops too small to be
// seen one by one than large ones, and it is they that make spray white: a litre of water in drops a millimetre wide hides three
// square metres. So every drop of the list brings a little cloud along; together they are a grid of how much a metre of the air
// takes from a ray, to be marched like any fog.
//!use common.wgsl

struct Mist {
	cells: vec3u,
	cell: f32,
	corner: vec3f,		// the grid's lowest corner
	veil: f32,			// what a drop's cloud hides, m²
	grows: f32,			// seconds until a strand has come apart
	one: f32,			// the unit of the sums
	count: u32,
	spreads: f32,		// how fast a cloud drifts apart, m/s
	fades: f32,			// and in what time it is thinned out, s
	slack: vec2f,
};

struct Drop {
	at: vec3f,
	size: f32,			// 0: no drop
	speed: vec3f,
	age: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Mist;
@group( 0 ) @binding( 1 ) var<storage, read> drops: array<Drop>;
@group( 0 ) @binding( 2 ) var<storage, read_write> sums: array<atomic<u32>>;

@compute @workgroup_size( 64 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }
	let d = drops[ i ];
	if ( d.size <= 0.0 ) { return; }

	// The finest water stays behind and drifts apart: a lone drop far from the jet has lost its cloud. Spread over three cells each
	// way, so that a cloud that flies on does not flicker from cell to cell.
	let a = gauss2( unit3( vec3u( i, 3u, 71u ) ).xy );
	let b = gauss2( unit3( vec3u( i, 4u, 71u ) ).xy );
	let p = ( d.at + vec3f( a, b.x ) * P.spreads * d.age - P.corner ) / P.cell;
	let c = floor( p );
	let f = p - c;
	let w = array<vec3f, 3>( 0.5 * ( 1.0 - f ) * ( 1.0 - f ), 0.75 - ( f - 0.5 ) * ( f - 0.5 ), 0.5 * f * f );
	let much = P.veil * ( 0.25 + 0.75 * ( 1.0 - exp( - d.age / P.grows ) ) ) * exp( - d.age / P.fades ) / ( P.cell * P.cell * P.cell * P.one );

	for ( var k = 0; k < 27; k ++ ) {

		let o = vec3i( k % 3, ( k / 3 ) % 3, k / 9 );
		let q = vec3i( c ) + o - 1;
		if ( any( q < vec3i( 0 ) ) || any( q >= vec3i( P.cells ) ) ) { continue; }
		let u = vec3u( q );
		atomicAdd( &sums[ ( u.z * P.cells.y + u.y ) * P.cells.x + u.x ], u32( much * w[ o.x ].x * w[ o.y ].y * w[ o.z ].z ) );

	}

}
