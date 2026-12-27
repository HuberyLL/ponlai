// breath.wgsl: the air round falling water, and the mist in it. What falls drags the air down with it; at the foot that air has to go somewhere, so it runs out over the
// water and rises again, and it carries off the finest of what is thrown up where the water comes down: too fine to be seen drop by drop, a glow round the foot of the fall.
//
// The air is moved on a grid of its own: each spot has what the air brings that comes there, and then all of it is pushed until as much goes out of every cell as comes in
// (Stam, Stable Fluids, 1999). The mist goes from cell to cell with it, so that none is lost on the way and none is made.
//!use common.wgsl

struct Breath {
	cells: vec3u,
	cell: f32,
	corner: vec3f,
	dt: f32,
	drift: vec2f,			// the air of the place, m/s
	from_corner: vec2f,		// the water's cells
	from_cells: vec2u,
	from_cell: f32,
	count: u32,				// drops in the list
	drags: f32,				// how soon the air goes along with water that fills a thousandth of it, 1/s
	parcel: f32,			// the volume of a parcel, m³
	veil: f32,				// what the mist hides that comes up with one of the drops thrown up, m²
	lasts: f32,				// in what time mist is gone, s
	calms: f32,				// and in what time the air is as it is all about, s
	hides: f32,				// what a m³ of falling water hides, spread out as its drops, m²
};

struct Drop {				// as falls.wgsl has them
	at: vec3f,
	size: f32,
	speed: vec3f,
	age: f32,				// below nothing: it was thrown up so long ago
};

@group( 0 ) @binding( 0 ) var<uniform> P: Breath;
@group( 0 ) @binding( 1 ) var<storage, read> last: array<vec4f>;			// the air's velocity; the mist: what part of a beam a metre of it stops, below nothing in ground or water
@group( 0 ) @binding( 2 ) var<storage, read_write> next: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> drops: array<Drop>;
@group( 0 ) @binding( 4 ) var<storage, read_write> sums: array<atomic<u32>>;	// of each cell: the parcels in it, how fast they fall all together in 1/64 m/s, the drops just thrown up
@group( 0 ) @binding( 5 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 6 ) var<storage, read> water: array<vec4f>;			// height, depth (level.wgsl)
@group( 0 ) @binding( 7 ) var<storage, read_write> rock: array<u32>;		// 1: ground or water, no air
@group( 0 ) @binding( 12 ) var<storage, read_write> crowds: array<f32>;	// what part of a beam a metre of the cell stops by the water that falls through it
@group( 0 ) @binding( 8 ) var<storage, read_write> swells: array<f32>;		// how much more goes out of a cell than comes in; and, between two steps, how much of what the air would take of a cell's mist there is
@group( 0 ) @binding( 9 ) var<storage, read> press: array<f32>;
@group( 0 ) @binding( 10 ) var<storage, read_write> pressed: array<f32>;
@group( 0 ) @binding( 11 ) var into: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 13 ) var moves: texture_storage_3d<rgba16float, write>;	// how the air goes, m/s

fn index( c: vec3i ) -> u32 { return ( u32( c.z ) * P.cells.y + u32( c.y ) ) * P.cells.x + u32( c.x ); }

fn beyond( c: vec3i ) -> bool { return any( c < vec3i( 0 ) ) || any( c >= vec3i( P.cells ) ); }

@compute @workgroup_size( 64 )
fn gather( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x + id.y * 64u * 65535u;
	if ( i >= P.count ) { return; }

	let d = drops[ i ];
	// (what is thrown up starts at the water, and the cell that this lies in may count as water: its mist goes to the air above)
	let c = vec3i( floor( ( d.at - P.corner ) / P.cell + vec3f( 0.0, 0.0, select( 0.5, 0.0, d.age > 0.0 ) ) ) );
	if ( d.size <= 0.0 || beyond( c ) ) { return; }

	let k = 3u * index( c );

	if ( d.age > 0.0 ) {

		atomicAdd( &sums[ k ], 1u );
		atomicAdd( &sums[ k + 1u ], u32( 64.0 * max( - d.speed.z, 0.0 ) ) );

	} else if ( d.age > - P.dt ) {

		atomicAdd( &sums[ k + 2u ], 1u );

	}

}

fn air_at( p: vec3f ) -> vec4f {

	let q = clamp( p, vec3f( 0.0 ), vec3f( P.cells ) - 1.001 );
	let i = vec3i( q );
	let f = q - floor( q );
	var s = vec4f( 0.0 );
	for ( var k = 0; k < 8; k ++ ) {

		let o = vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 );
		let w = select( 1.0 - f, f, o == vec3i( 1 ) );
		s += w.x * w.y * w.z * last[ index( i + o ) ];

	}
	return s;

}

// What part of a cell goes out through one of its sides in a step, below nothing what comes in: at the mean speed of the air on both sides of it, and nothing through ground or water.
fn out_of( c: vec3i, k: i32 ) -> f32 {

	let a = k / 2;
	let way = select( - 1, 1, k % 2 == 1 );
	let own = last[ index( c ) ];
	if ( own.w < 0.0 ) { return 0.0; }

	var o = vec3i( 0 );
	o[ a ] = way;
	var u = own[ a ];

	if ( ! beyond( c + o ) ) {

		let other = last[ index( c + o ) ];
		if ( other.w < 0.0 ) { return 0.0; }
		u = 0.5 * ( u + other[ a ] );

	}

	return f32( way ) * u * P.dt / P.cell;

}

// No cell gives more mist than it has.
@compute @workgroup_size( 4, 4, 4 )
fn portion( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }

	var out = 0.0;
	for ( var k = 0; k < 6; k ++ ) { out += max( out_of( vec3i( id ), k ), 0.0 ); }
	swells[ index( vec3i( id ) ) ] = 1.0 / max( out, 1.0 );

}

@compute @workgroup_size( 4, 4, 4 )
fn go( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }

	let i = index( vec3i( id ) );
	let x = P.corner + ( vec3f( id ) + 0.5 ) * P.cell;
	let falls = f32( atomicExchange( &sums[ 3u * i ], 0u ) );
	let fast = f32( atomicExchange( &sums[ 3u * i + 1u ], 0u ) ) / 64.0;
	let thrown = f32( atomicExchange( &sums[ 3u * i + 2u ], 0u ) );
	let q = vec2u( clamp( ( x.xy - P.from_corner ) / P.from_cell, vec2f( 0.0 ), vec2f( P.from_cells ) - 1.0 ) );
	let k = q.y * P.from_cells.x + q.x;
	let ground = x.z < select( bed[ k ].x, max( bed[ k ].x, water[ k ].x ), water[ k ].y > 0.0 );
	rock[ i ] = select( 0u, 1u, ground );
	crowds[ i ] = falls * P.parcel * P.hides / ( P.cell * P.cell * P.cell );
	if ( ground ) { next[ i ] = vec4f( 0.0, 0.0, 0.0, - 1.0 ); return; }

	let own = vec3f( id );
	let back = own - P.dt / P.cell * air_at( own - 0.5 * P.dt / P.cell * last[ i ].xyz ).xyz;
	var s = air_at( back ).xyz;
	if ( any( back < vec3f( - 0.5 ) ) || any( back > vec3f( P.cells ) - 0.5 ) ) { s = vec3f( P.drift, 0.0 ); }
	let room = P.cell * P.cell * P.cell;
	if ( falls > 0.0 ) { s.z += ( - fast / falls - s.z ) * ( 1.0 - exp( - P.drags * 1000.0 * falls * P.parcel / room * P.dt ) ); }

	let c = vec3i( id );
	var mist = max( last[ i ].w, 0.0 );
	let had = mist;

	for ( var side = 0; side < 6; side ++ ) {

		let out = out_of( c, side );
		if ( out >= 0.0 ) { mist -= had * out * swells[ i ]; continue; }
		var o = vec3i( 0 );
		o[ side / 2 ] = select( - 1, 1, side % 2 == 1 );
		if ( beyond( c + o ) ) { continue; }
		let j = index( c + o );
		mist -= last[ j ].w * out * swells[ j ];

	}

	let calm = exp( - P.dt / P.calms );
	next[ i ] = vec4f( mix( P.drift, s.xy, calm ), s.z * calm, max( mist, 0.0 ) * exp( - P.dt / P.lasts ) + thrown * P.veil / room );

}

@compute @workgroup_size( 4, 4, 4 )
fn swell( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }

	let c = vec3i( id );
	let i = index( c );
	var sum = 0.0;
	for ( var a = 0; a < 3; a ++ ) {

		var o = vec3i( 0 );
		o[ a ] = 1;
		sum += 0.5 * ( last[ select( index( c + o ), i, beyond( c + o ) ) ][ a ] - last[ select( index( c - o ), i, beyond( c - o ) ) ][ a ] );

	}
	swells[ i ] = select( sum, 0.0, rock[ i ] > 0u );

}

// Outside the grid the air is free.
@compute @workgroup_size( 4, 4, 4 )
fn push( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }

	let c = vec3i( id );
	var sum = 0.0;
	var open = 0.0;
	for ( var k = 0; k < 6; k ++ ) {

		var o = vec3i( 0 );
		o[ k / 2 ] = select( - 1, 1, k % 2 == 1 );
		if ( beyond( c + o ) ) { open += 1.0; continue; }
		let j = index( c + o );
		if ( rock[ j ] > 0u ) { continue; }
		sum += press[ j ];
		open += 1.0;

	}
	let i = index( c );
	pressed[ i ] = select( ( sum - swells[ i ] ) / max( open, 1.0 ), 0.0, rock[ i ] > 0u );

}

fn press_at( c: vec3i, own: f32 ) -> f32 {

	if ( beyond( c ) ) { return 0.0; }
	let j = index( c );
	return select( press[ j ], own, rock[ j ] > 0u );

}

@compute @workgroup_size( 4, 4, 4 )
fn settle( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }

	let c = vec3i( id );
	let i = index( c );
	let own = press[ i ];
	let x = vec3i( 1, 0, 0 );
	let y = vec3i( 0, 1, 0 );
	let z = vec3i( 0, 0, 1 );
	let up = 0.5 * vec3f( press_at( c + x, own ) - press_at( c - x, own ), press_at( c + y, own ) - press_at( c - y, own ), press_at( c + z, own ) - press_at( c - z, own ) );

	if ( rock[ i ] == 0u ) {

		var u = next[ i ].xyz - up;

		// (none goes into the ground or the water: what the fall drives down turns aside there, or the mist would be driven under)
		for ( var a = 0; a < 3; a ++ ) {

			var o = vec3i( 0 );
			o[ a ] = 1;
			if ( ! beyond( c + o ) && rock[ index( c + o ) ] > 0u ) { u[ a ] = min( u[ a ], 0.0 ); }
			if ( ! beyond( c - o ) && rock[ index( c - o ) ] > 0u ) { u[ a ] = max( u[ a ], 0.0 ); }

		}
		next[ i ] = vec4f( u, next[ i ].w );

	}
	textureStore( into, id, vec4f( max( next[ i ].w, 0.0 ), crowds[ i ], 0.0, 0.0 ) );
	textureStore( moves, id, vec4f( next[ i ].xyz, 0.0 ) );

}
