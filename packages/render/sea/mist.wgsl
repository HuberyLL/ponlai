// mist.wgsl: the fine water that flies with the drops (spray.wgsl). A jet that comes apart leaves far more drops too small to be
// seen one by one than large ones, and it is they that make spray white: a litre of water in drops a millimetre wide hides three
// square metres. So every drop of the list brings a little cloud along; together they are a grid of how much a metre of the air
// takes from a ray, to be marched like any fog.
//
// What flies in lumps is drawn as fine as the grid is. What flies loose between them, and what the lumps turn to with time, is a
// haze without any edge, and there is far too little of it in the list to fill a fine grid evenly: it goes to a grid of its own with
// wide cells, laid over the fine one after.
//!use common.wgsl

// The haze is summed in finer units.
const FINER = 64.0;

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
	shutter: f32,		// how long a picture is lit, s: what flies is drawn out along its way
	wide: f32,			// how many cells one of the haze's is wide; 0: everything goes to the fine grid
	thaws: f32,			// in what time a lump's water turns to haze, s; 0: never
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
@group( 0 ) @binding( 3 ) var<storage, read_write> haze: array<atomic<u32>>;

// How much of a cloud's middle's own cell and of its neighbours it covers, along one line.
fn shares( f: vec3f ) -> array<vec3f, 3> {

	return array<vec3f, 3>( 0.5 * ( 1.0 - f ) * ( 1.0 - f ), 0.75 - ( f - 0.5 ) * ( f - 0.5 ), 0.5 * f * f );

}

fn hazes() -> vec3u { return P.cells / u32( max( P.wide, 1.0 ) ) + 2u; }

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
	let at = d.at + vec3f( a, b.x ) * P.spreads * d.age - P.corner;
	let hides = P.veil * ( 0.25 + 0.75 * ( 1.0 - exp( - d.age / P.grows ) ) ) * exp( - d.age / P.fades ) / P.one;

	// A lump comes apart as it flies: more and more of its water is haze.
	var turned = 0.0;
	if ( P.wide > 0.0 ) { turned = 1.0; }
	if ( ( bitcast<u32>( d.size ) & 1u ) == 1u ) { turned *= select( 0.0, 1.0 - exp( - d.age / max( P.thaws, 1e-6 ) ), P.thaws > 0.0 ); }

	for ( var g = 0; g < 2; g ++ ) {

		let hazy = g == 1;
		let share = select( 1.0 - turned, turned, hazy );
		if ( share < 0.01 ) { continue; }
		let cell = P.cell * select( 1.0, P.wide, hazy );
		let cells = select( P.cells, hazes(), hazy );
		let way = d.speed * P.shutter / cell;
		let many = clamp( i32( ceil( length( way ) / 1.2 ) ), 1, 4 );
		let much = hides * share * select( 1.0, FINER, hazy ) / ( cell * cell * cell * f32( many ) );

		for ( var m = 0; m < many; m ++ ) {

			let p = at / cell + way * ( ( f32( m ) + 0.5 ) / f32( many ) - 0.5 );
			let c = floor( p );
			let w = shares( p - c );

			for ( var k = 0; k < 27; k ++ ) {

				let o = vec3i( k % 3, ( k / 3 ) % 3, k / 9 );
				let q = vec3i( c ) + o - 1;
				if ( any( q < vec3i( 0 ) ) || any( q >= vec3i( cells ) ) ) { continue; }
				let u = vec3u( q );
				let j = ( u.z * cells.y + u.y ) * cells.x + u.x;
				let part = u32( much * w[ o.x ].x * w[ o.y ].y * w[ o.z ].z );
				if ( hazy ) { atomicAdd( &haze[ j ], part ); } else { atomicAdd( &sums[ j ], part ); }

			}

		}

	}

}

// The haze over the fine grid.
@compute @workgroup_size( 8, 8, 4 )
fn over( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }
	let p = ( vec3f( id ) + 0.5 ) / P.wide;
	let c = floor( p );
	let w = shares( p - c );
	let cells = hazes();
	var s = 0.0;

	for ( var k = 0; k < 27; k ++ ) {

		let o = vec3i( k % 3, ( k / 3 ) % 3, k / 9 );
		let q = vec3i( c ) + o - 1;
		if ( any( q < vec3i( 0 ) ) || any( q >= vec3i( cells ) ) ) { continue; }
		let u = vec3u( q );
		s += w[ o.x ].x * w[ o.y ].y * w[ o.z ].z * f32( atomicLoad( &haze[ ( u.z * cells.y + u.y ) * cells.x + u.x ] ) );

	}

	atomicAdd( &sums[ ( id.z * P.cells.y + id.y ) * P.cells.x + id.x ], u32( s / FINER ) );

}
