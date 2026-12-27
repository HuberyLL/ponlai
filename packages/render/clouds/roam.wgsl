// roam.wgsl: how far every grain of a net is from the nearest cloud, so that a look goes through empty air in long strides.
//
// The grains of a block that hold cloud are 64 bits. Seven times they spread to all that touch them, whole blocks of bits at once, and what
// a grain counts is how many times it was not yet reached: 0 at a cloud and beside it, n where as many less one all round it are clear.
//!use nets.wgsl
//!use about.wgsl

@group( 0 ) @binding( 11 ) var<uniform> W: vec4u;				// x: the net to do
@group( 0 ) @binding( 24 ) var<storage, read> about: array<About>;		// ( cells.wgsl )
@group( 0 ) @binding( 27 ) var<storage, read> spread_in: array<vec2u>;
@group( 0 ) @binding( 28 ) var<storage, read_write> spread_out: array<vec2u>;
@group( 0 ) @binding( 29 ) var<storage, read_write> apart_out: array<array<vec2u, 4>>;	// the three digits of each grain's count

const PLACES = BLOCKS.x * BLOCKS.y * BLOCKS.z;

fn block_of( i: u32 ) -> vec3u { return vec3u( i % BLOCKS.x, ( i / BLOCKS.x ) % BLOCKS.y, i / ( BLOCKS.x * BLOCKS.y ) ); }

// ( a place among a net's blocks stays the same block of the air while the net moves on )
@compute @workgroup_size( 64 )
fn start( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= PLACES ) { return; }
	let own = block_at( W.x, block_of( g.x ) );
	let v = about[ own ].seen | about[ own ].before;
	spread_out[ g.x ] = v;
	apart_out[ own ] = array<vec2u, 4>( vec2u( 0u ), vec2u( 0u ), vec2u( 0u ), v );

}

// ( whoever goes through a net stops where it ends )
fn at_cloud( b: vec3i ) -> vec2u {

	if ( any( b < vec3i( 0 ) ) || any( b >= vec3i( BLOCKS ) ) ) { return vec2u( 0u ); }
	let p = stored( W.x, vec3u( b ) );
	return spread_in[ ( p.z * BLOCKS.y + p.y ) * BLOCKS.x + p.x ];

}

// The bits of a block spread by one grain to both sides, those of its neighbours into it.
fn sideways( l: vec2u, m: vec2u, r: vec2u ) -> vec2u {

	return m | ( ( m & vec2u( 0x77777777u ) ) << vec2u( 1u ) ) | ( ( m & vec2u( 0xeeeeeeeeu ) ) >> vec2u( 1u ) ) | ( ( r & vec2u( 0x11111111u ) ) << vec2u( 3u ) ) | ( ( l & vec2u( 0x88888888u ) ) >> vec2u( 3u ) );

}
fn along( l: vec2u, m: vec2u, r: vec2u ) -> vec2u {

	return m | ( ( m & vec2u( 0x0fff0fffu ) ) << vec2u( 4u ) ) | ( ( m & vec2u( 0xfff0fff0u ) ) >> vec2u( 4u ) ) | ( ( r & vec2u( 0x000f000fu ) ) << vec2u( 12u ) ) | ( ( l & vec2u( 0xf000f000u ) ) >> vec2u( 12u ) );

}
fn upward( l: vec2u, m: vec2u, r: vec2u ) -> vec2u {

	return m | vec2u( ( m.x << 16u ) | ( m.x >> 16u ) | ( m.y << 16u ), ( m.x >> 16u ) | ( m.y << 16u ) | ( m.y >> 16u ) ) | vec2u( l.y >> 16u, r.x << 16u );

}

@compute @workgroup_size( 64 )
fn widen( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x >= PLACES ) { return; }
	let b = vec3i( block_of( g.x ) );
	var floors: array<vec2u, 3>;
	for ( var z = 0; z < 3; z ++ ) {

		var rows: array<vec2u, 3>;
		for ( var y = 0; y < 3; y ++ ) {

			let q = b + vec3i( 0, y - 1, z - 1 );
			rows[ y ] = sideways( at_cloud( q - vec3i( 1, 0, 0 ) ), at_cloud( q ), at_cloud( q + vec3i( 1, 0, 0 ) ) );

		}
		floors[ z ] = along( rows[ 0 ], rows[ 1 ], rows[ 2 ] );

	}
	let now = upward( floors[ 0 ], floors[ 1 ], floors[ 2 ] );
	let p = stored( W.x, vec3u( b ) );
	spread_out[ ( p.z * BLOCKS.y + p.y ) * BLOCKS.x + p.x ] = now;

	// one more for all that it has not reached
	let own = block_at( W.x, p );
	let v = apart_out[ own ];
	var one = ~ now;
	let c0 = v[ 0 ] ^ one;
	one = v[ 0 ] & one;
	let c1 = v[ 1 ] ^ one;
	one = v[ 1 ] & one;
	apart_out[ own ] = array<vec2u, 4>( c0, c1, v[ 2 ] ^ one, v[ 3 ] );

}
