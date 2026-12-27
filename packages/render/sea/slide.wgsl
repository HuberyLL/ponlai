// slide.wgsl: a field of cells goes on over the still sea by some of them: each gets what lay so many further on, and those that nothing lay
// in are told by a number.

struct Slide {
	cells: vec2u,
	by: vec2i,
	words: u32,			// of 32 bits that a cell has
	empty: f32,			// what they all are where it is new
	slack: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> P: Slide;
@group( 0 ) @binding( 1 ) var<storage, read> from_: array<u32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> into: array<u32>;

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let q = vec2i( id.xy ) + P.by;
	let known = all( q >= vec2i( 0 ) ) && all( q < vec2i( P.cells ) );
	let to = ( id.y * P.cells.x + id.x ) * P.words;
	let at = ( u32( q.y ) * P.cells.x + u32( q.x ) ) * P.words;
	for ( var k = 0u; k < P.words; k ++ ) { if ( known ) { into[ to + k ] = from_[ at + k ]; } else { into[ to + k ] = bitcast<u32>( P.empty ); } }

}
