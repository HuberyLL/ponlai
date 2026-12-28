// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, still.wgsl, mist.wgsl, gloss.wgsl, thing.wgsl, lent.wgsl, lamps.wgsl
// The light of fires and lamps in one picture, or of what glows: what each pixel's thing would send to the eye, nothing
// standing between, and how much of that is let through, as a few ways to the lamps tell. The pixels round it
// follow others: lamplent.wgsl takes them together (a ratio of what is let through is shared, not light: Heitz, Hill and
// McGuire, Combining Analytic Direct Illumination and Stochastic Shadows, 2018).

@group( 0 ) @binding( 9 ) var told: texture_storage_2d<rgba16float, write>;     // w: how much is let through; below 0 where nothing shines

/** The wind moves what stands before a lamp (lamps.wgsl). */
fn blownAt( q: vec3f ) -> vec3f { return stirred( q, 0 ); }

/** How many ways to the lamps a pixel follows in a frame. */
const WAYS = 2u;

/** What one of them does to a thing, nothing standing between. */
fn litBy( i: u32, t: Thing, thin: bool ) -> Lit {

	let shed = lampSheds( i, t.place, t.normal, t.kind );
	let c = dot( t.normal, shed.toward );
	var lit = Lit( shed.front, shed.back, shed.front * ( t.shine.sent / PI ) );
	if ( ( t.kind & BODY ) > 0 ) {

		lit.gloss += bodySends( t, shed.toward, shed.light * leftAfter( shed.far ), lampWide( i ) / shed.far, true );
		return lit;

	}
	if ( c <= 0 && ! thin ) { return lit; }
	let light = shed.light * leftAfter( shed.far );
	lit.front += light * max( c, 0 );
	lit.back += light * max( - c, 0 );
	// (a reflection no narrower than the lamp is wide: together a flame's places draw all of its)
	if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, shed.toward, max( t.shine.alpha, lampWide( i ) / shed.far ) ) * t.shine.more ); }
	return lit;

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( depth ) ) ) { return; }
	let out = lampsOn( id.xy );
	textureStore( told, id.xy, out );

}

fn lampsOn( pixel: vec2u ) -> vec4f {

	let t = thingAt( pixel );
	if ( ! t.there ) { return vec4f( 0, 0, 0, - 1 ); }
	let thin = any( t.through > vec3f( 0 ) );
	let chance = chances( vec3u( pixel, 7 ), choice.turn );
	let begins = evenIn( pixel, chance.x );
	let list = lampsAt( t.place, chance.yz );
	let many = min( list.y, LAMPS );
	var parts: array<f32, LAMPS>;
	var whole = 0.0;
	var all = vec3f( 0 );
	for ( var k = 0u; k < many; k ++ ) {

		let i = lampNth( list.x + k );
		if ( t.copy == 0 || ! lampIsOf( i, t.copy ) ) {

			let light = sent( t, litBy( i, t, thin ) );
			all += light;
			parts[ k ] = brightness( light );

		}
		whole += parts[ k ];

	}
	if ( whole <= 0 ) { return vec4f( 0, 0, 0, - 1 ); }
	// (even steps through the sum of all, begun somewhere else by each pixel and in each frame)
	let own = surface( t.rest.faces, t.kind );
	let by = t.place - t.rest.place;
	var open = 0.0;
	var k = 0u;
	var before = 0.0;
	for ( var j = 0u; j < WAYS; j ++ ) {

		let at = ( f32( j ) + begins ) / f32( WAYS ) * whole;
		while ( k + 1 < many && before + parts[ k ] <= at ) {

			before += parts[ k ];
			k ++;

		}
		if ( parts[ k ] <= 0 ) { continue; }
		let spot = chances( vec3u( pixel, 0 ), choice.turn * WAYS + j );
		let shake = chances( vec3u( pixel, 1 ), choice.turn * WAYS + j );
		open += lampOpen( lampNth( list.x + k ), t.place, by, own, ( t.kind & SMALL ) > 0, spot.xy, shake );

	}
	return vec4f( all * leftOnTheWay( pixel ), open / f32( WAYS ) );

}
