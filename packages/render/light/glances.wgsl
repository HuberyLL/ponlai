// needs: common.wgsl, sky.wgsl, mist.wgsl, gloss.wgsl, still.wgsl, thing.wgsl, lent.wgsl
// What each pixel asks of the sky's maps itself: whether it sees the sky in one direction in eight (lent.wgsl).
@group( 0 ) @binding( 7 ) var nearMaps: texture_depth_2d_array;      // the sky's directions, low things alone
@group( 0 ) @binding( 8 ) var<storage, read> nears: array<Map>;
@group( 0 ) @binding( 9 ) var lending: texture_storage_2d<r32uint, write>;

/** What one of the sky's directions sees past the low things over a place, 0 to 1; below 0 where no map reaches. */
fn pastLow( i: u32, p: vec3f, g: vec4f ) -> f32 {

	for ( var l = 0u; l < choice.nearLevels; l ++ ) {

		let k = l * skies.directions + i;
		let at = mapped( nears[ k ], p );
		if ( holds( at ) ) { return seen( nearMaps, skyTaps, nears[ k ], k, at, g ); }

	}
	return - 1;

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( depth ) ) ) { return; }
	let shown = textureLoad( kind, id.xy, 0 );
	if ( shown.x == 0 || skies.directions == 0 ) { textureStore( lending, id.xy, vec4u( 0 ) ); return; }
	let what = ( shown.x - 1 ) | ( shown.z << 8 );
	let rest = rested( eye.at.xyz + rayOf( eye, id.xy ) * ( eye.at.w / textureLoad( depth, id.xy, 0 ) ), unfolded( textureLoad( facing, id.xy, 0 ).zw ), what );
	let own = surface( rest.faces, what );
	let tree = isTree( what );
	let share = shareOf( id.xy, choice.turn );
	var bits = 0u;
	for ( var j = 0u; j * SHARES < skies.directions; j ++ ) {

		let i = askedBy( share, j );
		var v: f32;
		if ( tree ) { v = skySeen( i, rest.place, own ); } else { v = pastLow( i, rest.place, own ); }
		bits |= lentAs( v ) << ( j * 4 );

	}
	textureStore( lending, id.xy, vec4u( bits, 0, 0, 0 ) );

}
