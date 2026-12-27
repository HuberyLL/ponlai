// book.wgsl: the book of grown clouds as one long list of half floats, for a picture of a still sky, which needs few pages. A page is one
// moment of one life: how much cloud a cubic metre holds, below zero how far from having any. bricks.wgsl reads the same pages for
// a sky that goes on.

struct Page {
	lo: vec3f,			// m, from the cloud's own foot
	cell: f32,
	n: vec3u,
	at: u32,			// its first number in the book
	tall: f32,			// a cell's height
	far: f32,			// what stands outside it
	most: f32,			// g/m3, in its thickest place ( only for who sets BARE_TOO off )
	pad1: f32,
};

@group( 0 ) @binding( 1 ) var<storage, read> book: array<u32>;		// half floats, two in each
@group( 0 ) @binding( 2 ) var<storage, read> pages: array<Page>;

fn letter( p: Page, c: vec3i ) -> f32 {

	if ( any( c < vec3i( 0 ) ) || any( c >= vec3i( p.n ) ) ) { return p.far; }
	let i = p.at + ( u32( c.z ) * p.n.y + u32( c.y ) ) * p.n.x + u32( c.x );
	let v = unpack2x16float( book[ i >> 1u ] );
	return select( v.x, v.y, ( i & 1u ) == 1u );

}

fn leaf( k: u32, q: vec3f ) -> f32 {

	let p = pages[ k ];
	let g = ( q - p.lo ) / vec3f( p.cell, p.cell, p.tall ) - 0.5;
	if ( any( g < vec3f( - 1.0 ) ) || any( g > vec3f( p.n ) ) ) { return p.far; }
	let i = vec3i( floor( g ) );
	let f = g - floor( g );
	let a = mix( letter( p, i ), letter( p, i + vec3i( 1, 0, 0 ) ), f.x );
	let b = mix( letter( p, i + vec3i( 0, 1, 0 ) ), letter( p, i + vec3i( 1, 1, 0 ) ), f.x );
	let c = mix( letter( p, i + vec3i( 0, 0, 1 ) ), letter( p, i + vec3i( 1, 0, 1 ) ), f.x );
	let d = mix( letter( p, i + vec3i( 0, 1, 1 ) ), letter( p, i + vec3i( 1, 1, 1 ) ), f.x );
	return mix( mix( a, b, f.y ), mix( c, d, f.y ), f.z );

}

// The same for a page that repeats sideways.
fn wrapped( k: u32, q: vec3f ) -> f32 {

	let p = pages[ k ];
	let g = ( q - p.lo ) / vec3f( p.cell, p.cell, p.tall ) - 0.5;
	if ( g.z < 0.0 || g.z > f32( p.n.z - 1u ) ) { return p.far; }
	let n = vec3i( p.n );
	let i = vec3i( floor( g ) );
	let f = g - floor( g );
	let a = ( ( i.xy % n.xy ) + n.xy ) % n.xy;
	let b = ( a + 1 ) % n.xy;
	let z = vec2i( i.z, min( i.z + 1, n.z - 1 ) );
	var r = vec2f( 0.0 );
	r.x = mix( mix( letter( p, vec3i( a, z.x ) ), letter( p, vec3i( b.x, a.y, z.x ) ), f.x ), mix( letter( p, vec3i( a.x, b.y, z.x ) ), letter( p, vec3i( b, z.x ) ), f.x ), f.y );
	r.y = mix( mix( letter( p, vec3i( a, z.y ) ), letter( p, vec3i( b.x, a.y, z.y ) ), f.x ), mix( letter( p, vec3i( a.x, b.y, z.y ) ), letter( p, vec3i( b, z.y ) ), f.x ), f.y );
	return mix( r.x, r.y, f.z );

}
