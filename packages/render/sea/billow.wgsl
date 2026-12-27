// billow.wgsl: the air that flies with a great splash.
//
// Air stops a lone drop within a few metres. It cannot stop a whole wave's load of them: together they weigh several times as much
// as the air between them, so they take it along and rise as one body. The air that they push aside flows round them and rolls up
// at the edges of that body, and the finest drops go with it; that is what the billows of a great splash are.
//
// The air lies in a grid of cubes, and its velocity on their faces: east on the west face, north on the south one, up on the lower
// one (Harlow and Welch, Phys. Fluids 8, 1965). It weighs something and cannot be pressed together. A step: the drops say how
// strongly they pull at each cell's air, and which way (spray.wgsl); it is told where rock and water shut it off (shut); it is
// carried along by itself and pulled (blow); then what in its flow would press it together is found and taken out (lean, red,
// black, free). Where many drops hang in it, it gives way to a pressure only as far as they let it.
//!use common.wgsl

struct Billow {
	cells: vec3u,
	cell: f32,
	corner: vec3f,		// the grid's lowest corner
	dt: f32,
	wind: vec2f,
	one: f32,			// the unit of the drops' sums
	over: f32,			// how far a sweep goes beyond its answer
	shore_corner: vec2f,
	shore_cells: vec2u,
	shore_cell: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Billow;
@group( 0 ) @binding( 1 ) var<storage, read_write> air: array<vec4f>;
@group( 0 ) @binding( 2 ) var<storage, read_write> blown: array<vec4f>;
@group( 0 ) @binding( 3 ) var<storage, read> pulls: array<vec4i>;		// the drops' speeds times their pull, and their pull: 1 is as much as the cell's air weighs
@group( 0 ) @binding( 4 ) var<storage, read_write> press: array<vec2f>;	// the pressure, and what the flow would press together
@group( 0 ) @binding( 5 ) var<storage, read_write> ways: array<u32>;		// 1: the cell is air; 2 … 64: so is its neighbour to the west, east, south, north, below, above
@group( 0 ) @binding( 6 ) var<storage, read> rock: array<f32>;			// how far a cell's middle lies outside the rocks, m
@group( 0 ) @binding( 7 ) var<storage, read> water: array<vec4f>;			// level.wgsl's

const TO = array<vec3i, 6>( vec3i( - 1, 0, 0 ), vec3i( 1, 0, 0 ), vec3i( 0, - 1, 0 ), vec3i( 0, 1, 0 ), vec3i( 0, 0, - 1 ), vec3i( 0, 0, 1 ) );

fn index( q: vec3i ) -> u32 {

	let c = vec3u( clamp( q, vec3i( 0 ), vec3i( P.cells ) - 1 ) );
	return ( c.z * P.cells.y + c.y ) * P.cells.x + c.x;

}

fn within( q: vec3i ) -> bool {

	return all( q >= vec3i( 0 ) ) && all( q < vec3i( P.cells ) );

}

// The outermost cells are the open air round about: no pressure builds up in them.
fn edge( q: vec3i ) -> bool {

	return any( q <= vec3i( 0, 0, - 1 ) ) || any( q >= vec3i( P.cells ) - 1 );

}

fn closed( q: vec3i ) -> bool {

	if ( q.z < 0 ) { return true; }
	if ( ! within( q ) ) { return false; }
	if ( rock[ index( q ) ] < 0.0 ) { return true; }
	let x = P.corner + ( vec3f( q ) + 0.5 ) * P.cell;
	let s = clamp( vec2i( ( x.xy - P.shore_corner ) / P.shore_cell ), vec2i( 0 ), vec2i( P.shore_cells ) - 1 );
	return x.z < water[ u32( s.y ) * P.shore_cells.x + u32( s.x ) ].x;

}

// The share of a push that the air between two cells follows; the drops in it hold it back.
fn gives( a: u32, b: u32 ) -> f32 {

	return 1.0 / ( 1.0 + 0.5 * P.one * f32( pulls[ a ].w + pulls[ b ].w ) );

}

fn carried( p: vec3f, axis: i32 ) -> f32 {

	// Places in cells, from the first of the faces that carry this part of the velocity.
	var q = p - 0.5;
	q[ axis ] += 0.5;
	let i = floor( q );
	let f = q - i;
	let c = vec3i( i );
	var s = 0.0;

	for ( var k = 0; k < 8; k ++ ) {

		let o = vec3i( k & 1, ( k >> 1u ) & 1, k >> 2u );
		let w = mix( 1.0 - f, f, vec3f( o ) );
		s += w.x * w.y * w.z * air[ index( c + o ) ][ axis ];

	}

	return s;

}

fn speed_at( p: vec3f ) -> vec3f {

	return vec3f( carried( p, 0 ), carried( p, 1 ), carried( p, 2 ) );

}

@compute @workgroup_size( 4, 4, 4 )
fn shut( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }
	let q = vec3i( id );
	var w = 0u;

	if ( ! closed( q ) ) {

		w = 1u;
		for ( var k = 0u; k < 6u; k ++ ) { if ( ! closed( q + TO[ k ] ) ) { w |= 2u << k; } }

	}

	ways[ index( q ) ] = w;

}

@compute @workgroup_size( 4, 4, 4 )
fn blow( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }
	let q = vec3i( id );
	let i = index( q );
	let w = ways[ i ];
	var v = vec3f( 0.0 );

	for ( var a = 0; a < 3; a ++ ) {

		if ( ( w & 1u ) == 0u || ( w & ( 2u << u32( 2 * a ) ) ) == 0u ) { continue; }

		var face = vec3f( q ) + 0.5;
		face[ a ] -= 0.5;
		let far = P.dt / P.cell;
		let came = face - far * speed_at( face - 0.5 * far * speed_at( face ) );
		var u = 0.0;
		if ( any( came < vec3f( 0.0, 0.0, - 1.0 ) ) || any( came > vec3f( P.cells ) ) ) { u = vec3f( P.wind, 0.0 )[ a ]; } else { u = carried( came, a ); }

		var back = q;
		back[ a ] -= 1;
		let s = 0.5 * P.one * ( vec4f( pulls[ i ] ) + vec4f( pulls[ index( back ) ] ) );
		v[ a ] = ( u + s[ a ] ) / ( 1.0 + s.w );

	}

	blown[ i ] = vec4f( v, 0.0 );

}

@compute @workgroup_size( 4, 4, 4 )
fn lean( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }
	let q = vec3i( id );
	let i = index( q );
	var d = 0.0;

	if ( ( ways[ i ] & 1u ) == 1u && ! edge( q ) ) {

		let v = blown[ i ];
		d = blown[ index( q + vec3i( 1, 0, 0 ) ) ].x - v.x + blown[ index( q + vec3i( 0, 1, 0 ) ) ].y - v.y + blown[ index( q + vec3i( 0, 0, 1 ) ) ].z - v.z;

	} else {

		press[ i ].x = 0.0;

	}

	press[ i ].y = d;

}

fn sweep( q: vec3i ) {

	if ( ! within( q ) || edge( q ) ) { return; }
	let i = index( q );
	let w = ways[ i ];
	if ( ( w & 1u ) == 0u ) { return; }
	var sum = 0.0;
	var all = 0.0;

	for ( var k = 0u; k < 6u; k ++ ) {

		if ( ( w & ( 2u << k ) ) == 0u ) { continue; }
		let j = index( q + TO[ k ] );
		let g = gives( i, j );
		sum += g * press[ j ].x;
		all += g;

	}

	if ( all > 0.0 ) { press[ i ].x = mix( press[ i ].x, ( sum - press[ i ].y ) / all, P.over ); }

}

@compute @workgroup_size( 4, 4, 4 )
fn red( @builtin( global_invocation_id ) id: vec3u ) {

	sweep( vec3i( vec3u( 2u * id.x + ( ( id.y + id.z ) & 1u ), id.yz ) ) );

}

@compute @workgroup_size( 4, 4, 4 )
fn black( @builtin( global_invocation_id ) id: vec3u ) {

	sweep( vec3i( vec3u( 2u * id.x + ( ( id.y + id.z + 1u ) & 1u ), id.yz ) ) );

}

@compute @workgroup_size( 4, 4, 4 )
fn free( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id >= P.cells ) ) { return; }
	let q = vec3i( id );
	let i = index( q );
	let w = ways[ i ];
	var v = blown[ i ].xyz;

	for ( var a = 0; a < 3; a ++ ) {

		if ( ( w & 1u ) == 0u || ( w & ( 2u << u32( 2 * a ) ) ) == 0u ) { v[ a ] = 0.0; continue; }
		var back = q;
		back[ a ] -= 1;
		if ( ! within( back ) ) { continue; }
		let j = index( back );
		v[ a ] -= gives( i, j ) * ( press[ i ].x - press[ j ].x );

	}

	air[ i ] = vec4f( v, rock[ i ] );

}
