// scatter.wgsl: how the sun's light goes about in the mist (fog.wgsl). Water in the air swallows nothing: what one drop turns aside the next turns
// aside again, so that light gets round to the far side of a cloud, and out of its flanks to what lies about it. Here it goes along six ways over a grid
// coarser than the mist's own: in each cell a part of what comes in goes straight on, and the rest leaves it to all sides alike. That is the
// method of discrete ordinates in its simplest form (Chandrasekhar 1950); after enough steps nothing changes any more.
//!use common.wgsl
//!use sunlit.wgsl

struct Scatter {
	corner: vec4f,			// of the grid, which is the mist's own; the side of a cell
	cells: vec4u,			// how many there are; and how many of the mist's one is wide
};

@group( 0 ) @binding( 0 ) var<uniform> S: Scatter;
@group( 0 ) @binding( 1 ) var fog: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> held: array<vec2f>;			// the share of a ray that is turned aside in it; how much of the sun gets there straight
@group( 0 ) @binding( 3 ) var<storage, read> last: array<f32>;					// the light that leaves each cell, along each of the six ways
@group( 0 ) @binding( 4 ) var<storage, read_write> next: array<f32>;
@group( 0 ) @binding( 5 ) var into: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 6 ) var<uniform> W: Sunlit;
@group( 0 ) @binding( 7 ) var shade: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var smooth_round: sampler;
@group( 0 ) @binding( 9 ) var<uniform> M: Veil;
@group( 0 ) @binding( 10 ) var crossed: texture_3d<f32>;

fn cell_of( q: vec3u ) -> u32 { return ( q.z * S.cells.y + q.y ) * S.cells.x + q.x; }

fn way_of( d: u32 ) -> vec3i {

	var w = vec3i( 0 );
	w[ d >> 1u ] = select( 1, - 1, ( d & 1u ) == 1u );
	return w;

}

@compute @workgroup_size( 4, 4, 4 )
fn gather_it( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= S.cells.xyz ) ) { return; }

	let wide = S.cells.w;
	let half_wide = wide / 2u;
	var much = 0.0;
	var sunny = 0.0;

	for ( var k = 0u; k < 8u; k ++ ) {

		let from_cell = id * wide + half_wide * vec3u( k & 1u, ( k >> 1u ) & 1u, k >> 2u );
		var here = 0.0;
		for ( var j = 0u; j < half_wide * half_wide * half_wide; j ++ ) { here += textureLoad( fog, from_cell + vec3u( j % half_wide, ( j / half_wide ) % half_wide, j / ( half_wide * half_wide ) ), 0 ).r; }
		let p = S.corner.xyz + ( vec3f( from_cell ) + 0.5 * f32( half_wide ) ) * S.corner.w / f32( wide );
		much += here;
		if ( here > 0.0 ) { sunny += here * open_at( p.xy, W.toward.w - p.z ).x * exp( - crossed_at( p ) ); }

	}

	held[ cell_of( id ) ] = vec2f( 1.0 - exp( - much / f32( wide * wide * wide ) * S.corner.w ), sunny / max( much, 1e-9 ) );

}

fn comes_in( id: vec3u ) -> array<f32, 6> {

	var light = array<f32, 6>();
	for ( var d = 0u; d < 6u; d ++ ) {

		let q = vec3i( id ) - way_of( d );
		if ( all( q >= vec3i( 0 ) ) && all( q < vec3i( S.cells.xyz ) ) ) { light[ d ] = last[ 6u * cell_of( vec3u( q ) ) + d ]; }

	}
	return light;

}

// One cell farther. All light is told as a share of the sun's, across its own way.
@compute @workgroup_size( 4, 4, 4 )
fn spread( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= S.cells.xyz ) ) { return; }

	let i = cell_of( id );
	let here = held[ i ];
	let light = comes_in( id );
	let mean = ( light[ 0 ] + light[ 1 ] + light[ 2 ] + light[ 3 ] + light[ 4 ] + light[ 5 ] ) / 6.0;
	for ( var d = 0u; d < 6u; d ++ ) { next[ 6u * i + d ] = mix( light[ d ], mean + here.y / ( 4.0 * PI ), here.x ); }

}

// For who reads it: the light at a place, a mean over all ways, and which way more of it goes than comes back.
@compute @workgroup_size( 4, 4, 4 )
fn tell( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= S.cells.xyz ) ) { return; }

	let light = comes_in( id );
	var mean = 0.0;
	var flows = vec3f( 0.0 );

	for ( var d = 0u; d < 6u; d ++ ) {

		let here = 0.5 * ( light[ d ] + last[ 6u * cell_of( id ) + d ] );
		mean += here / 6.0;
		flows += here * vec3f( way_of( d ) );

	}

	textureStore( into, id, vec4f( mean, 4.0 * PI / 6.0 * flows ) );

}
