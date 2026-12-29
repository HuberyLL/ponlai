// needs: common.wgsl
// The sky as many directions, each with a map of everything. Declares its bindings itself, beside the sun's.
struct Skies { directions: u32, levels: u32, on: array<vec4f, 18> }     // no directions: no sky; on: what all of them bring to a card, by the way it faces (`skyOn`)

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

/** What all of the directions together bring to a card that faces `n`, where nothing is in the way; its back gets `skyOn( - n )`. A card takes light in so
 * blurred that few terms tell it (Ramamoorthi and Hanrahan 2001): those that change once over the sphere, and those of the fourth power, which hold the even ones. */
fn skyOn( n: vec3f ) -> vec3f {

	let s = n * n;
	let m = n * n.yzx;
	let t = s * s.yzx;
	var light = skies.on[ 0 ].rgb * n.x + skies.on[ 1 ].rgb * n.y + skies.on[ 2 ].rgb * n.z
		+ skies.on[ 3 ].rgb * ( s.x * s.x ) + skies.on[ 4 ].rgb * ( s.y * s.y ) + skies.on[ 5 ].rgb * ( s.z * s.z )
		+ skies.on[ 6 ].rgb * t.x + skies.on[ 7 ].rgb * t.y + skies.on[ 8 ].rgb * t.z;
	light += ( skies.on[ 9 ].rgb * m.x + skies.on[ 10 ].rgb * m.y + skies.on[ 11 ].rgb * m.z ) * s.x;
	light += ( skies.on[ 12 ].rgb * m.x + skies.on[ 13 ].rgb * m.y + skies.on[ 14 ].rgb * m.z ) * s.y;
	light += ( skies.on[ 15 ].rgb * m.x + skies.on[ 16 ].rgb * m.y + skies.on[ 17 ].rgb * m.z ) * s.z;
	return max( light, vec3f( 0 ) );

}

/** How bright the sky is toward a direction, blurred over so many radians. */
fn skyToward( d: vec3f, blur: f32 ) -> vec3f {

	let across = f32( textureDimensions( skyPicture ).y );
	return textureSampleLevel( skyPicture, skyBlend, vec2f( atan2( - d.z, d.x ) / ( 2 * PI ), acos( clamp( d.y, - 1, 1 ) ) / PI ), log2( max( blur * across / PI, 1 ) ) ).rgb;

}
