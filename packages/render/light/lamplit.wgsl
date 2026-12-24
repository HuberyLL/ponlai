// needs: common.wgsl, mist.wgsl, gloss.wgsl, thing.wgsl, lamps.wgsl
// The light of fires and lamps in one picture, added to that of the sun and the sky (shade.wgsl).

@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let t = thingAt( id.xy );
	if ( ! t.there ) { return; }
	let thin = any( t.through > vec3f( 0 ) );
	var lit: Lit;
	for ( var i = 0u; i < lamps.places; i ++ ) {

		let to = lamps.all[ i ].at - t.place;
		let far = max( length( to ), 1e-3 );
		let toward = to / far;
		let c = dot( t.normal, toward );
		if ( c <= 0 && ! thin ) { continue; }
		let light = lampLight( i, t.place ) * ( lampSeen( i, t.place, t.flat_ ) * leftAfter( far ) );
		lit.front += light * max( c, 0 );
		lit.back += light * max( - c, 0 );
		// (a reflection no narrower than the gap between two places: together they draw the whole flame's)
		if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, toward, max( t.shine.alpha, 0.5 * lamps.all[ i ].apart / far ) ) * t.shine.more ); }

	}
	sum[ id.y * size.x + id.x ] += vec4f( sent( t, lit ) * leftOnTheWay( id.xy ), 0 );

}
