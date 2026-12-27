// needs: volume.wgsl
// The colour of the ground: one for all of it, or from a map seen from above.

@group( 0 ) @binding( 3 ) var soilMap: texture_2d<f32>;
@group( 0 ) @binding( 4 ) var soilBlend: sampler;

/** What the ground under one of a patch's spots turns back on the whole. */
fn soilUnder( here: Patch, spot: vec2u ) -> vec3f {

	let at = here.corner + ( vec2f( spot ) + 0.5 ) * here.cell;
	// (of the map's sizes the one whose places are as wide as the spot: it tells the mean of all that lies there)
	let level = log2( here.cell * f32( textureDimensions( soilMap ).x ) / ( 2 * here.half ) );
	return here.soil * textureSampleLevel( soilMap, soilBlend, at / ( 2 * here.half ) + 0.5, max( level, 0 ) ).rgb;

}
