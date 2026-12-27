// rim.wgsl: what the outer sea is at the edge of a piece of shore (shore.wgsl), for one moment: the long waves of the open sea,
// their surface and the velocity of the water under them. The shore blends this in, so that the crest seen far out is the one
// that breaks.
//!use read.wgsl

struct Rim {
	cells: vec2u,
	cell: f32,
	depth: f32,			// that the long waves turn by
	corner: vec2f,
	reach: f32,			// only cells so near an open edge matter
	first: u32,			// where this moment is written
	sides: vec4f,
	short: f32,			// how much of the next shorter waves comes in with them
	slack: vec3f,
};

@group( 0 ) @binding( 0 ) var<uniform> S: Sea;
@group( 0 ) @binding( 1 ) var<uniform> P: Rim;
@group( 0 ) @binding( 2 ) var<storage, read> sums: array<vec2f>;
@group( 0 ) @binding( 3 ) var<storage, read_write> outer: array<vec4f>;

fn long_at( x: vec2f, tile: u32 ) -> vec3f {

	let N = i32( S.n );
	let p = fract( turn( x, - S.tile[ tile ].y ) / S.tile[ tile ].x ) * S.n;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let a = spline( f.x );
	let b = spline( f.y );
	let whole = u32( N * N ) * TILES;
	var w = vec3f( 0.0 );

	for ( var v = 0; v < 4; v ++ ) {

		for ( var u = 0; u < 4; u ++ ) {

			let q = ( i + vec2i( u - 1, v - 1 ) + 4 * N ) % N;
			let at = tile * u32( N * N ) + u32( q.y * N + q.x );
			w += a[ u ] * b[ v ] * vec3f( sums[ at + whole ].x, sums[ at + 4u * whole ] );

		}

	}

	return w;

}

fn sea_at( x: vec2f ) -> vec3f {

	return long_at( x, 0u ) + P.short * long_at( x, 1u );

}

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let p = vec2f( id.xy ) + 0.5;
	let n = vec2f( P.cells );
	let d = vec4f( p.x, n.x - p.x, p.y, n.y - p.y ) + ( 1.0 - P.sides ) * 1e6;
	if ( min( min( d.x, d.y ), min( d.z, d.w ) ) > P.reach ) { return; }

	// The surface in the cell's middle, the velocities on its east and north sides.
	let x = P.corner + p * P.cell;
	let w = sea_at( x );
	let e = sea_at( x + vec2f( 0.5 * P.cell, 0.0 ) );
	let b = sea_at( x + vec2f( 0.0, 0.5 * P.cell ) );
	outer[ P.first + id.y * P.cells.x + id.x ] = vec4f( w.x, e.y / P.depth, b.z / P.depth, 0.0 );

}
