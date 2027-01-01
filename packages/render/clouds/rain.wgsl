// rain.wgsl: the rain under the clouds as a map. All curtains lean the same way, so how much of them hangs at a place goes by where that rain
// left its cloud: a map tells it, one sheet of it for every net, as wide as the net and finer than its cells.
//!use shower.wgsl
//!use nets.wgsl

struct Falls {
	lean: vec2f,		// m sideways for each m that it falls
	base: f32,			// m, where it leaves its cloud
	many: u32,			// showers; none, and it is dry
	sheet: u32,			// the one to do, and from which row and column of its texels on
	row: u32,
	column: u32,
	pad: u32,
};
@group( 0 ) @binding( 44 ) var<uniform> F: Falls;
@group( 0 ) @binding( 45 ) var rain: texture_2d_array<f32>;

// Grams of cloud in a cubic metre that would hide as much as the rain at a place. k: a net that holds it; the next is asked, for a curtain may lean out of this one.
fn rain_at( k: u32, w: vec3f ) -> f32 {

	let fall = F.base - w.z;
	if ( F.many == 0u || fall < - LEAVES ) { return 0.0; }
	let j = min( k + 1u, NETS - 1u );
	let u = ( ( w.xy - F.lean * fall - N[ j ].lo.xy ) / N[ j ].cell + N[ j ].first ) / f32( ACROSS );
	return textureSampleLevel( rain, wraps, u, j, 0.0 ).x * leaving( fall );

}
