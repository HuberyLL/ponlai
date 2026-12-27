// needs: common.wgsl, fitted.wgsl, clouds.wgsl
// A cloud as the light's march through vapour asks for it (render/light/vapour.wgsl, which this stands in for).
@group( 0 ) @binding( 27 ) var<uniform> cloud: Cloud;
@group( 0 ) @binding( 28 ) var cells: texture_3d<f32>;
@group( 0 ) @binding( 29 ) var clamps: sampler;
@group( 0 ) @binding( 30 ) var lampcells: texture_3d<f32>;      // what fires and lamps send on from each cell (render/light/celllamps.wgsl)
@group( 0 ) @binding( 31 ) var glowcells: texture_3d<f32>;      // and what glows

fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f { return spanOf( cloud.cells, from_, d, metres ); }
fn vapourAt( p: vec3f ) -> f32 { return textureSampleLevel( cells, clamps, amongCells( cloud.cells, p ), 0 ).x; }
fn vapourBefore( p: vec3f ) -> vec2f { return textureSampleLevel( cells, clamps, amongCells( cloud.cells, p ), 0 ).yz; }
fn vapourWhite() -> vec3f { return cloud.white; }
fn vapourAhead() -> f32 { return cloud.ahead; }
fn vapourShines( p: vec3f ) -> vec3f {

	let q = amongCells( cloud.cells, p );
	return cloud.shines * textureSampleLevel( cells, clamps, q, 0 ).w + cloud.white * ( textureSampleLevel( lampcells, clamps, q, 0 ).rgb + textureSampleLevel( glowcells, clamps, q, 0 ).rgb );

}
