// needs: common.wgsl
// What stands in the rain's way, seen from where it falls: the high things apart from the low ones and the
// ground, for a crown only holds the rain back until it drips, and a stone keeps it off. Declares its
// bindings itself.
@group( 0 ) @binding( 21 ) var highRains: texture_depth_2d_array;
@group( 0 ) @binding( 22 ) var<storage, read> highRain: array<Map>;
@group( 0 ) @binding( 23 ) var lowRains: texture_depth_2d_array;
@group( 0 ) @binding( 24 ) var<storage, read> lowRain: array<Map>;

/** So far under everything lies a place no map holds, metres: nothing stands over it. */
const OPEN_AIR = - 1000.0;

/** How far a place lies behind what a drop meets first that is on its way there, metres. */
fn behindIn( maps: texture_depth_2d_array, m: Map, layer: u32, at: vec3f ) -> f32 {

	let texel = vec2u( ( vec2f( at.x, - at.y ) * 0.5 + 0.5 ) * m.toward.w );
	return ( at.z - textureLoad( maps, texel, layer, 0 ) ) / length( m.d.xyz );

}

/** How far under the top of the crowns a place lies, along the way the rain falls, metres; below 0: how far over them. */
fn underHigh( p: vec3f ) -> f32 {

	for ( var l = 0u; l < arrayLength( &highRain ); l ++ ) {

		let at = mapped( highRain[ l ], p );
		if ( holds( at ) ) { return behindIn( highRains, highRain[ l ], l, at ); }

	}
	return OPEN_AIR;

}

/** The same under what is low, the ground too. */
fn underLow( p: vec3f ) -> f32 {

	for ( var l = 0u; l < arrayLength( &lowRain ); l ++ ) {

		let at = mapped( lowRain[ l ], p );
		if ( holds( at ) ) { return behindIn( lowRains, lowRain[ l ], l, at ); }

	}
	return OPEN_AIR;

}
