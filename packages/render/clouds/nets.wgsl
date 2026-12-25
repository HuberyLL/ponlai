// nets.wgsl: the clouds round the eye in cells, as their light sees them: boxes of cells one in the other, each twice as wide as the
// one inside it. The cells' heights are over the round earth, so a layer lies level in them. All nets lie in one texture, one on top
// of the other.

const NETS = 7u;
const ACROSS = 256u;		// cells of a net
const HIGH = 64u;
const BLOCK = 8u;			// cells of a block; the thickest place in each is known
const BLOCKS = vec3u( 32u, 32u, 8u );
const GRAINS = vec3u( 128u, 128u, 32u );	// of a net: a grain is two cells a side
const BEND = 6.7270e-8;		// 1 / ( 2 earth radii ), 1/m; light bends a little with the earth, as if it were a sixth wider

struct Net {
	lo: vec3f,				// m, its corner
	cell: f32,				// m, across
	tall: f32,				// m, up
	pad0: f32,
	pad1: f32,
	pad2: f32,
};

@group( 0 ) @binding( 10 ) var<uniform> N: array<Net, 7>;

// A place with its height over the sea in place of its height over the eye's own level.
fn risen( p: vec3f ) -> vec3f { return vec3f( p.xy, p.z + dot( p.xy, p.xy ) * BEND ); }

// The way of a straight line at a place, with its rise over the round earth.
fn rising( w: vec3f, d: vec3f ) -> vec3f { return vec3f( d.xy, d.z + 2.0 * BEND * dot( w.xy, d.xy ) ); }

// How far a line goes till it meets the round sea; 1e9 if it does not.
fn meets_sea( o: vec3f, d: vec3f ) -> f32 {

	let a = dot( d.xy, d.xy ) * BEND;
	let b = d.z + 2.0 * dot( o.xy, d.xy ) * BEND;
	let c = o.z + dot( o.xy, o.xy ) * BEND;
	let q = b * b - 4.0 * a * c;
	if ( q < 0.0 || b >= 0.0 ) { return 1e9; }
	return 2.0 * c / ( - b + sqrt( q ) );

}

// Where a place lies in a net, in cells.
fn cells_in( k: u32, w: vec3f ) -> vec3f { return ( w - N[ k ].lo ) / vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall ); }

// The finest net that holds a place; NETS where none does: beyond the last, or over the highest cloud, or under the sea.
fn net_of( w: vec3f ) -> u32 {

	for ( var k = 0u; k < NETS; k ++ ) {

		let q = cells_in( k, w );
		if ( all( q.xy >= vec2f( 1.0 ) ) && all( q.xy <= vec2f( f32( ACROSS ) - 1.0 ) ) && q.z >= 0.0 && q.z <= f32( HIGH ) - 1.0 ) { return k; }

	}
	return NETS;

}

// Smoothly between the cells of one net; t may have fewer cells than the nets, but as many a side for each.
fn in_net( t: texture_3d<f32>, blend: sampler, k: u32, w: vec3f ) -> vec4f {

	let n = vec3f( textureDimensions( t ) );
	let deep = n.z / f32( NETS );
	let q = cells_in( k, w ) * vec3f( n.xy / f32( ACROSS ), deep / f32( HIGH ) );
	return textureSampleLevel( t, blend, vec3f( q.xy, clamp( q.z, 0.5, deep - 0.5 ) + deep * f32( k ) ) / n, 0.0 );

}

fn block_at( k: u32, b: vec3u ) -> u32 { return ( ( k * BLOCKS.z + b.z ) * BLOCKS.y + b.y ) * BLOCKS.x + b.x; }

// From a place on, how far a line stays in its block of a net and out of the finer net inside. e: its way, its rise over the round earth in z.
struct Stay { block: u32, far: f32 };

fn stay( k: u32, w: vec3f, e: vec3f ) -> Stay {

	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let q = ( w - N[ k ].lo ) / size;
	let b = clamp( vec3i( floor( q / f32( BLOCK ) ) ), vec3i( 0 ), vec3i( BLOCKS ) - 1 );
	let edge = ( vec3f( b ) + select( vec3f( 0.0 ), vec3f( 1.0 ), e > vec3f( 0.0 ) ) ) * f32( BLOCK );
	let r = ( edge - q ) * size / e;
	var far = max( min( r.x, min( r.y, r.z ) ), 0.0 );

	if ( k > 0u ) {

		let j = k - 1u;
		let inner = vec3f( N[ j ].cell, N[ j ].cell, N[ j ].tall );
		let a = ( N[ j ].lo + vec3f( 1.0, 1.0, 0.0 ) * inner - w ) / e;
		let c = ( N[ j ].lo + ( vec3f( f32( ACROSS ), f32( ACROSS ), f32( HIGH ) ) - 1.0 ) * inner - w ) / e;
		let m = min( a, c );
		let n = max( a, c );
		let near = max( m.x, max( m.y, m.z ) );
		if ( near > 0.0 && near < min( n.x, min( n.y, n.z ) ) ) { far = min( far, near ); }

	}

	return Stay( block_at( k, vec3u( b ) ), far + 1e-2 * size.x );

}
