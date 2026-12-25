// compose.wgsl: fills a box of cells with the clouds of the sky ( shape.wgsl ): what a picture of a still sky is made from.
//
// The sea falls away with distance, so a cloud far off stands lower: heights are taken over the round earth.
//!use shape.wgsl
//!use book.wgsl

struct Box {
	lo: vec3f,			// m, the box's corner; the eye's foot is the origin
	many: u32,			// how many clouds may touch it
	cell: vec3f,
	fine: u32,			// looks in each cell, along an axis
	n: vec3u,			// cells; across is even
	first: u32,			// where its clouds begin in the list
	round_: f32,		// 1 / ( 2 earth radii ), 1/m
	sheets: u32,		// how many sheets may touch it, the first of the list
	showers: u32,		// and how many showers
};

@group( 0 ) @binding( 0 ) var<uniform> B: Box;
@group( 0 ) @binding( 7 ) var<storage, read_write> out: array<u32>;

fn cell_of( g: vec3u ) -> f32 {

	let cell = max( B.cell.x, B.cell.z );
	var s = 0.0;
	let n = B.fine;

	for ( var k = 0u; k < n * n * n; k ++ ) {

		let o = ( vec3f( vec3u( k % n, ( k / n ) % n, k / ( n * n ) ) ) + 0.5 ) / f32( n );
		let p = B.lo + ( vec3f( g ) + o ) * B.cell;
		s += density( vec3f( p.xy, p.z + dot( p.xy, p.xy ) * B.round_ ), cell / f32( n ), Parts( B.first, B.many, B.sheets, B.showers ) );

	}

	return s / f32( n * n * n );

}

@compute @workgroup_size( 4, 8, 4 )
fn fill( @builtin( global_invocation_id ) g: vec3u ) {

	if ( g.x * 2u >= B.n.x || g.y >= B.n.y || g.z >= B.n.z ) { return; }

	let c = vec3u( g.x * 2u, g.yz );
	out[ ( g.z * B.n.y + g.y ) * ( B.n.x / 2u ) + g.x ] = pack2x16float( vec2f( cell_of( c ), cell_of( c + vec3u( 1u, 0u, 0u ) ) ) );

}
