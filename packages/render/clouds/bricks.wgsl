// bricks.wgsl: the book of grown clouds, kept in bricks. A page is one moment of one life: how much cloud a cubic metre holds, below
// zero how far from having any. A brick is 16 cells a side and shares its last layer with the next, so a look between cells finds
// all it needs in one; where a page has no cloud near there is no brick. All bricks of all pages lie in one block.

struct Page {
	lo: vec3f,			// m, from the cloud's own foot
	cell: f32,
	n: vec3u,
	at: u32,			// where its bricks begin in the book
	many: vec3u,		// how many bricks
	tall: f32,			// a cell's height
	gain: f32,			// how many times as much is written down as there is: a veil of ice holds less than one step of a heaped cloud's scale
	most: f32,			// g/m3, in its thickest place
};

@group( 0 ) @binding( 1 ) var<storage, read> book: array<u32>;		// which brick of the block, two in each; 0 for none
@group( 0 ) @binding( 2 ) var<storage, read> pages: array<Page>;
@group( 0 ) @binding( 7 ) var block: texture_3d<f32>;

const INNER = 15.0;		// cells of a brick that are its own
const LOW = - 1.0;		// g/m3: as far from having cloud as a page tells
const SPAN = 4.08;		// g/m3 from there to the thickest

// What a page holds at a place counted in cells, the layer of clear air round it included.
fn within( p: Page, g: vec3f ) -> f32 {

	let b = vec3u( g / INNER );
	let i = p.at + ( b.z * p.many.y + b.y ) * p.many.x + b.x;
	let v = book[ i >> 1u ];
	let k = select( v & 0xffffu, v >> 16u, ( i & 1u ) == 1u );
	if ( k == 0u ) { return LOW; }
	let n = textureDimensions( block );
	let m = n / 16u;
	let corner = vec3f( vec3u( k % m.x, ( k / m.x ) % m.y, k / ( m.x * m.y ) ) * 16u );
	return ( LOW + SPAN * textureSampleLevel( block, around, ( corner + g - vec3f( b ) * INNER + 0.5 ) / vec3f( n ), 0.0 ).x ) / p.gain;

}

fn leaf( k: u32, q: vec3f ) -> f32 {

	let p = pages[ k ];
	let g = ( q - p.lo ) / vec3f( p.cell, p.cell, p.tall ) + 0.5;
	if ( any( g < vec3f( 0.0 ) ) || any( g >= vec3f( p.n + 1u ) ) ) { return LOW; }
	return within( p, g );

}

// The same for a page that repeats sideways.
fn wrapped( k: u32, q: vec3f ) -> f32 {

	let p = pages[ k ];
	let g = ( q - p.lo ) / vec3f( p.cell, p.cell, p.tall ) - 0.5;
	if ( g.z < 0.0 || g.z >= f32( p.n.z ) ) { return LOW; }
	return within( p, vec3f( fract( g.xy / vec2f( p.n.xy ) ) * vec2f( p.n.xy ), g.z + 1.0 ) );

}
