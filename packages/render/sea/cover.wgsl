// cover.wgsl: what foam and bubbles hide of the water, as a texture to shade by, with smaller copies (maps.wgsl halves them).
// Cover is worked out where the layer is sharp and averaged afterwards, so that from far off a net of threads is a grey, not a
// blur that is either there or not.   ( cover, bubbles in the water, thickness, heap )
//
// Heap is how white the foam is: light that enters a thin layer goes on into the water and comes back with the water's colour, and
// only where bubbles lie many deep, or a front tumbles, is foam white.

struct Lay {
	cells: vec2u,
	layer: u32,
	one: f32,			// what a single layer of bubbles hides at most; only heaps hide all
	full: f32,
	white: f32,			// metres of air that make a tumbling front white
	whole: f32,			// the thickness, in `full`, where little shows through a layer
	heaped: f32,		// and where it is white
	air: f32,			// metres of air that turn water milky
	edge: f32,			// 2: a layer is there or it is not, as from afar; 1: bubbles strewn at random, which near by show the water between them
};

@group( 0 ) @binding( 0 ) var<uniform> P: Lay;
@group( 0 ) @binding( 1 ) var<storage, read> state: array<vec4f>;
@group( 0 ) @binding( 2 ) var into: texture_storage_2d_array<rgba32float, write>;

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let s = state[ id.y * P.cells.x + id.x ];
	let t = s.x / P.full;
	let deep = exp( - pow( t / P.heaped, 2.0 ) - pow( s.y / P.white, 2.0 ) );
	let cover = 1.0 - ( 1.0 - P.one * ( 1.0 - exp( - pow( t / P.whole, P.edge ) ) ) ) * deep;
	textureStore( into, id.xy, P.layer, vec4f( cover, 1.0 - exp( - s.y / P.air ), min( t, 4.0 ), 1.0 - deep ) );

}
