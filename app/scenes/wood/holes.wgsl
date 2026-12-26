// needs: common.wgsl, wind.wgsl, format.wgsl, finely.wgsl
// Where a leaf is eaten through, its picture says so.
@group( 0 ) @binding( 27 ) var<uniform> holes: array<vec4u, 64>;      // of each material: the layer of that picture, and one more; 0 if it is whole
@group( 0 ) @binding( 28 ) var eaten: texture_2d_array<f32>;
@group( 0 ) @binding( 29 ) var weaves: sampler;

fn covers( uv: vec2f, material: u32, across: vec2f, up: vec2f ) -> bool {

	let layer = holes[ material / 4 ][ material % 4 ];
	if ( layer == 0 ) { return true; }
	return textureSampleGrad( eaten, weaves, uv, layer - 1, across, up ).w >= 0.5;

}
