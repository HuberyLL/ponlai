// within.wgsl: a piece of shore ( shore.wgsl ) that lies within a wider and coarser one: what that one's water is where this one's cells are, for its
// edges; and its own water where it has only just come to.
//!use common.wgsl

struct Within {
	cells: vec2u,
	cell: f32,
	first: u32,				// where this moment is written
	corner: vec2f,
	wide_cell: f32,
	slack: f32,
	wide_corner: vec2f,
	wide_cells: vec2u,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Within;
@group( 0 ) @binding( 1 ) var<storage, read> wide: array<vec4f>;			// level.wgsl's: the surface run on under dry ground, the depth, the velocity
@group( 0 ) @binding( 2 ) var<storage, read_write> outer: array<vec4f>;

fn wide_at( x: vec2f ) -> vec4f {

	let p = ( x - P.wide_corner ) / P.wide_cell - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	var sum = vec4f( 0.0 );
	var all_ = 0.0;

	for ( var k = 0; k < 4; k ++ ) {

		let c = vec2i( k & 1, k >> 1u );
		let q = clamp( i + c, vec2i( 0 ), vec2i( P.wide_cells ) - 1 );
		let w = wide[ u32( q.y ) * P.wide_cells.x + u32( q.x ) ];
		// ( where no water is near there is no level )
		let share = ( select( 1.0 - f.x, f.x, c.x == 1 ) * select( 1.0 - f.y, f.y, c.y == 1 ) + 1e-4 ) * select( 0.0, 1.0, w.y > - 0.5 );
		sum += share * w;
		all_ += share;

	}

	return select( vec4f( - 1e3, 0.0, 0.0, 0.0 ), sum / max( all_, 1e-6 ), all_ > 0.0 );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	// The surface in the cell's middle, the velocities on its east and north sides.
	let x = P.corner + ( vec2f( id.xy ) + 0.5 ) * P.cell;
	outer[ P.first + id.y * P.cells.x + id.x ] = vec4f( wide_at( x ).x, wide_at( x + vec2f( 0.5 * P.cell, 0.0 ) ).z, wide_at( x + vec2f( 0.0, 0.5 * P.cell ) ).w, 0.0 );

}

@group( 0 ) @binding( 3 ) var<storage, read> sea: array<vec4f>;				// the outer sea, as this file or another has told it
@group( 0 ) @binding( 4 ) var<storage, read> bed: array<vec2f>;
@group( 0 ) @binding( 5 ) var<storage, read_write> water: array<vec4f>;

@compute @workgroup_size( 8, 8 )
fn fresh( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let i = id.y * P.cells.x + id.x;
	if ( water[ i ].x >= 0.0 ) { return; }
	let s = sea[ P.first + i ];
	let deep = max( s.x - bed[ i ].x, 0.0 );
	water[ i ] = vec4f( deep, select( vec2f( 0.0 ), s.yz, deep > 0.02 ), 0.0 );

}
