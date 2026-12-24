// needs: common.wgsl, sun.wgsl
/** How much of the sun a place in the air sees past the crowns, 0 to 1; what stands low is left out. */
fn sunInAir( p: vec3f ) -> f32 {

	if ( sunny.directions == 0 ) { return 0; }
	for ( var level = 0u; level < sunny.highLevels; level ++ ) {

		let fall = falls[ level ];
		let spot = vec2f( dot( fall.u, vec4f( p, 1 ) ), dot( fall.v, vec4f( p, 1 ) ) );
		if ( any( abs( spot ) >= vec2f( 0.98 ) ) || ! holds( mapped( highSuns[ level * sunny.directions ], p ) ) ) { continue; }
		let steps = ( p.y - fall.across.w ) / fall.up.w;
		var over = vec2f( 1 );
		for ( var j = 0u; j < 2; j ++ ) {

			let which = max( floor( steps ), 0 ) + f32( j );
			if ( which < fall.middle.w ) { over[ j ] = textureSampleLevel( dapples, soft, vec2f( spot.x, - spot.y ) * 0.5 + 0.5, level * 2 + u32( which ) / 4, 0 )[ u32( which ) % 4 ]; continue; }
			// (over the highest plane: a few of the maps' own directions)
			over[ j ] = 0;
			for ( var i = 0u; i < 4; i ++ ) {

				let k = level * sunny.directions + ( i * 5 + 2 ) % sunny.directions;
				over[ j ] += seen( highSunMaps, taps, highSuns[ k ], k, mapped( highSuns[ k ], p ), highSuns[ k ].toward.xyz ) / 4;

			}

		}
		return mix( over.x, over.y, clamp( steps - floor( steps ), 0, 1 ) * select( 0.0, 1.0, steps > 0 ) );

	}
	return 1;

}
