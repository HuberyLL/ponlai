// cover.wgsl: what foam and bubbles hide of the water, as a texture to shade by, with smaller copies (maps.wgsl halves them).
// Cover is worked out where the layer is sharp and averaged afterwards, so that from far off a net of threads is a grey, not a
// blur that is either there or not.   ( cover, bubbles in the water, thickness, stir )

struct Lay {
	cells: vec2u,
	layer: u32,
	slack: u32,
	full: f32,
	first: f32,			// the thickness, in `full`, where a layer begins to show
	whole: f32,			// and where nothing shows through it
	air: f32,			// metres of air that turn water milky
};

@group( 0 ) @binding( 0 ) var<uniform> P: Lay;
@group( 0 ) @binding( 1 ) var<storage, read> state: array<vec4f>;
@group( 0 ) @binding( 2 ) var into: texture_storage_2d_array<rgba32float, write>;

@compute @workgroup_size( 8, 8 )
fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= P.cells ) ) { return; }

	let s = state[ id.y * P.cells.x + id.x ];
	let t = s.x / P.full;
	textureStore( into, id.xy, P.layer, vec4f( 1.0 - exp( - pow( t / P.whole, 2.0 ) ), 1.0 - exp( - s.y / P.air ), min( t, 4.0 ), s.z ) );

}
