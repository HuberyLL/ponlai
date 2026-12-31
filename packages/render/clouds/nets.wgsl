// nets.wgsl: the clouds round the eye in cells, as their light sees them: boxes of cells one in the other, each twice as wide as the
// one inside it. The cells' heights are over the round earth, so a layer lies level in them. All nets lie in one texture, one on top
// of the other.
//!use sea.wgsl

const NETS = 7u;
const ACROSS = 256u;		// cells of a net
const HIGH = 64u;
const BLOCK = 8u;			// cells of a block; the thickest place in each is known
const BLOCKS = vec3u( 32u, 32u, 8u );
const GRAINS = vec3u( 128u, 128u, 32u );	// of a net: a grain is two cells a side

struct Net {
	lo: vec3f,				// m, its corner
	cell: f32,				// m, across
	tall: f32,				// m, up
	late: f32,				// frames by which its cells are behind the clouds that they are told of ( cells.wgsl ); less than 0: it may not be asked ( Along.ts )
	first: vec2f,			// cells: where its first one lies in the textures, which go round, so that a net may move on over the air and its cells stay
	next: f32,				// the wider one that tells of what it does not, and how much it gives way to that everywhere, 0 to 1: it does as the eye has outrun it ( Along.ts )
	gives: f32,
};

override MEETS: f32 = 0.0;	// cells beside those in which two nets tell of a place together ( Rounds.ts )
override RIM: f32 = 1.0;	// cells along its sides that a net does not tell of: what comes in there while it moves on is not known yet

@group( 0 ) @binding( 10 ) var<uniform> N: array<Net, 7>;
@group( 0 ) @binding( 70 ) var wraps: sampler;		// goes round at all edges

// A place with its height over the sea in place of its height over the eye's own level.
fn risen( p: vec3f ) -> vec3f { return vec3f( p.xy, p.z + dot( p.xy, p.xy ) * BEND ); }

// The way of a straight line at a place, with its rise over the round earth.
fn rising( w: vec3f, d: vec3f ) -> vec3f { return vec3f( d.xy, d.z + 2.0 * BEND * dot( w.xy, d.xy ) ); }

// Where a place lies in a net, in cells.
fn cells_in( k: u32, w: vec3f ) -> vec3f { return ( w - N[ k ].lo ) / vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall ); }

// Whether a net tells of a place.
fn tells( k: u32, w: vec3f ) -> bool {

	let q = cells_in( k, w );
	return N[ k ].late >= 0.0 && all( q.xy >= vec2f( RIM ) ) && all( q.xy <= vec2f( f32( ACROSS ) - RIM ) ) && q.z >= 0.0 && q.z <= f32( HIGH ) - 1.0;

}

// The finest net that holds a place, from net k0 on; NETS where none does: beyond the last, or over the highest cloud, or under the sea.
fn net_from( k0: u32, w: vec3f ) -> u32 {

	for ( var k = k0; k < NETS; k ++ ) { if ( tells( k, w ) ) { return k; } }
	return NETS;

}
fn net_of( w: vec3f ) -> u32 { return net_from( 0u, w ); }

// How far a net gives way at a place to its next wider one: none of it inside, all of it at its sides. Broader cells see less of how the light falls off in a
// cloud, so where one net ended and the next began at once a straight line would stand in the clouds.
fn gives_way( k: u32, w: vec3f ) -> f32 {

	if ( MEETS <= 0.0 || k + 1u >= NETS ) { return 0.0; }
	let q = cells_in( k, w );
	let side = min( min( q.xy, vec2f( f32( ACROSS ) ) - q.xy ) - RIM, vec2f( f32( HIGH ) - 1.0 - q.z ) );
	return max( 1.0 - smoothstep( 0.0, MEETS, min( side.x, side.y ) ), N[ k ].gives );

}

// The light of a stroke of lightning has a second to be found in: near the middle of the nets it is kept in broader grains than all other light, or most of
// them would have none yet as it burns.
const BROAD = 2u;
fn broad_net( k: u32 ) -> u32 { return max( k, BROAD ); }

// Smoothly between the cells of one net; t may have fewer cells than the nets, but as many a side for each.
fn in_net( t: texture_3d<f32>, k: u32, w: vec3f ) -> vec4f {

	let n = vec3f( textureDimensions( t ) );
	let deep = n.z / f32( NETS );
	let q = ( cells_in( k, w ) + vec3f( N[ k ].first, 0.0 ) ) * vec3f( n.xy / f32( ACROSS ), deep / f32( HIGH ) );
	return textureSampleLevel( t, wraps, vec3f( q.xy, clamp( q.z, 0.5, deep - 0.5 ) + deep * f32( k ) ) / n, 0.0 );

}
// The same from one net over to the next.
fn in_nets( t: texture_3d<f32>, k: u32, w: vec3f ) -> vec4f {

	let v = in_net( t, k, w );
	let gives = gives_way( k, w );
	if ( gives <= 0.0 ) { return v; }
	// ( far behind the eye one that is left may lie beyond the next )
	let next = u32( N[ k ].next );
	return select( v, mix( v, in_net( t, next, w ), gives ), tells( next, w ) );

}

// Where a block of a net is kept, counted in blocks; and its number among all.
fn stored( k: u32, b: vec3u ) -> vec3u { return vec3u( ( b.xy + vec2u( N[ k ].first ) / BLOCK ) & ( BLOCKS.xy - 1u ), b.z ); }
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
		let a = ( N[ j ].lo + vec3f( RIM, RIM, 0.0 ) * inner - w ) / e;
		let c = ( N[ j ].lo + ( vec3f( f32( ACROSS ), f32( ACROSS ), f32( HIGH ) ) - vec3f( RIM, RIM, 1.0 ) ) * inner - w ) / e;
		let m = min( a, c );
		let n = max( a, c );
		let near = max( m.x, max( m.y, m.z ) );
		if ( near > 0.0 && near < min( n.x, min( n.y, n.z ) ) ) { far = min( far, near ); }

	}

	return Stay( block_at( k, stored( k, vec3u( b ) ) ), far + 1e-2 * size.x );

}

// The number of a grain among all, by where it is kept.
fn grain_at( k: u32, g: vec3u ) -> u32 {

	let s = ( g.xy + vec2u( N[ k ].first ) / 2u ) & ( GRAINS.xy - 1u );
	return ( ( k * GRAINS.z + g.z ) * GRAINS.y + s.y ) * GRAINS.x + s.x;

}
