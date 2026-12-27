// needs: common.wgsl
// The sky as many directions, each with a map of everything. Declares its bindings itself, beside the sun's.
struct Skies { directions: u32, levels: u32 }     // no directions: no sky

@group( 2 ) @binding( 9 ) var<uniform> skies: Skies;
@group( 2 ) @binding( 10 ) var wideMaps: texture_depth_2d_array;
@group( 2 ) @binding( 11 ) var<storage, read> wides: array<Map>;
@group( 2 ) @binding( 12 ) var skyTaps: sampler;
@group( 2 ) @binding( 14 ) var skyPicture: texture_2d<f32>;    // rows from straight up, columns from the east by the north
@group( 2 ) @binding( 15 ) var skyBlend: sampler;

/** Whether a place sees the sky in a direction, 0 to 1; below 0 where no map reaches. `g`: its own surface (common.wgsl `surface`). */
fn skySeen( i: u32, p: vec3f, g: vec4f ) -> f32 {

	for ( var l = 0u; l < skies.levels; l ++ ) {

		let k = l * skies.directions + i;
		let at = mapped( wides[ k ], p );
		if ( holds( at ) ) { return seen( wideMaps, skyTaps, wides[ k ], k, at, g ); }

	}
	return - 1;

}

/** How bright the sky is toward a direction, blurred over so many radians. */
fn skyToward( d: vec3f, blur: f32 ) -> vec3f {

	let across = f32( textureDimensions( skyPicture ).y );
	return textureSampleLevel( skyPicture, skyBlend, vec2f( atan2( - d.z, d.x ) / ( 2 * PI ), acos( clamp( d.y, - 1, 1 ) ) / PI ), log2( max( blur * across / PI, 1 ) ) ).rgb;

}
