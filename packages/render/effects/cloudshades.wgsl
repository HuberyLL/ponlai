// needs: common.wgsl, fitted.wgsl, clouds.wgsl
// What dust and smoke leave of the sun's light: the two nearest clouds are asked.
@group( 0 ) @binding( 34 ) var clamps: sampler;
@group( 0 ) @binding( 35 ) var<uniform> cloudA: Cloud;
@group( 0 ) @binding( 36 ) var cellsA: texture_3d<f32>;
@group( 0 ) @binding( 37 ) var<uniform> cloudB: Cloud;
@group( 0 ) @binding( 38 ) var cellsB: texture_3d<f32>;

/** How much of a cloud lies between a place and the sun: each of its cells knows that for itself (cloudlit.wgsl), so the first one that a ray meets is asked. */
fn behind( c: Cloud, cells: texture_3d<f32>, p: vec3f, toward: vec3f ) -> f32 {

	let span = spanOf( c.cells, p, toward, 1e6 );
	if ( span.x >= span.y ) { return 0; }
	return textureSampleLevel( cells, clamps, amongCells( c.cells, p + toward * span.x ), 0 ).y;

}

fn throughClouds( p: vec3f, toward: vec3f ) -> f32 { return exp( - behind( cloudA, cellsA, p, toward ) - behind( cloudB, cellsB, p, toward ) ); }
