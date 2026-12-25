// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, still.wgsl, mist.wgsl, gloss.wgsl, thing.wgsl, lamps.wgsl
// The light of fires and lamps in one picture, or of what glows, added to that of the sun and the sky (shade.wgsl).

@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;

/** How many ways to the lamps a pixel follows in a frame. */
const WAYS = 8u;

/** What one of them does to a thing, nothing standing between. */
fn litBy( i: u32, t: Thing, thin: bool ) -> Lit {

	var lit: Lit;
	let to = lampFrom( i, t.place ) - t.place;
	let far = max( length( to ), 1e-3 );
	let toward = to / far;
	let c = dot( t.normal, toward );
	lit.front = lampAmid( i, t.place, t.normal, t.kind );
	lit.back = lampAmid( i, t.place, - t.normal, t.kind );
	lit.gloss = lit.front * ( t.shine.sent / PI );
	if ( c <= 0 && ! thin ) { return lit; }
	let light = lampLight( i, t.place, t.kind ) * leftAfter( far );
	lit.front += light * max( c, 0 );
	lit.back += light * max( - c, 0 );
	// (a reflection no narrower than the lamp is wide: together a flame's places draw all of its)
	if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, toward, max( t.shine.alpha, lampWide( i ) / far ) ) * t.shine.more ); }
	return lit;

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let t = thingAt( id.xy );
	if ( ! t.there ) { return; }
	let thin = any( t.through > vec3f( 0 ) );
	let begins = chances( vec3u( id.xy, 7 ), choice.turn );
	let list = lampsAt( t.place, begins.yz );
	let many = min( list.y, LAMPS );
	var parts: array<f32, LAMPS>;
	var whole = 0.0;
	for ( var k = 0u; k < many; k ++ ) {

		let i = lampNth( list.x + k );
		if ( t.copy == 0 || ! lampIsOf( i, t.copy ) ) { parts[ k ] = brightness( sent( t, litBy( i, t, thin ) ) ); }
		whole += parts[ k ];

	}
	if ( whole <= 0 ) { return; }
	// (even steps through the sum of all, begun somewhere else by each pixel and in each frame)
	var light = vec3f( 0 );
	var k = 0u;
	var before = 0.0;
	for ( var j = 0u; j < WAYS; j ++ ) {

		let at = ( f32( j ) + begins.x ) / f32( WAYS ) * whole;
		while ( k + 1 < many && before + parts[ k ] <= at ) {

			before += parts[ k ];
			k ++;

		}
		if ( parts[ k ] <= 0 ) { continue; }
		let i = lampNth( list.x + k );
		let spot = chances( vec3u( id.xy, 0 ), choice.turn * WAYS + j );
		let shake = chances( vec3u( id.xy, 1 ), choice.turn * WAYS + j );
		let open = lampOpen( i, t.place, surface( t.flat_, t.kind ), ( t.kind & SMALL ) > 0, spot.xy, shake );
		if ( open > 0 ) { light += sent( t, litBy( i, t, thin ) ) * ( open / parts[ k ] ); }

	}
	sum[ id.y * size.x + id.x ] += vec4f( light * ( whole / f32( WAYS ) * leftOnTheWay( id.xy ) ), 0 );

}
