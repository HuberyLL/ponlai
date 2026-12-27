// needs: common.wgsl, volume.wgsl, levels.wgsl, floor.wgsl, mist.wgsl, walk.wgsl, sky.wgsl, probes.wgsl
// What a place in the open sees, for whatever a scene lights itself: water that mirrors, ice that light goes through.
// All of it is as bright as the picture is (`sum` in shade.wgsl), and coarse: things are known here as cells of some
// centimetres near by and of metres afar.

/** What comes to a place out of a direction, over so many radians round it: the things there, the ground, the mist, and the sky behind. */
fn glimpse( p: vec3f, d: vec3f, blur: f32 ) -> vec3f {

	let level = min( levelOf( p ), widest() );
	let met = walk( p + d * volume.levels[ level ].w, d, level, max( blur, 0.02 ) );
	return met.all.rgb + select( vec3f( 0 ), skyToward( d, blur ), skies.directions > 0 ) * ( met.clear * ( 1 - met.all.w ) );

}

/** What a card there gets that faces a way, from everywhere but from the sun, the moon and lamps: over pi, so bright is it if it is white. */
fn fallsOn( p: vec3f, n: vec3f ) -> vec3f {

	let level = min( levelOf( p ), widest() );
	let free = max( freeAt( level, p ), 0.02 );
	let field = fieldAt( level, ALL, p, free );
	let terms = termsOf( n );
	var sum = vec3f( 0 );
	for ( var k = 0u; k < 9; k ++ ) { sum += field[ k ].rgb * ( terms[ k ] * CARD[ k ] ); }
	return max( sum / free, vec3f( 0 ) );

}

/** What a card there gets of the sun or the moon that faces it (it stands toward `mist.toward`), past the crowns. `turn`: any number, another for each that asks. */
fn beamOn( p: vec3f, turn: u32 ) -> vec3f { return mist.light * beamReaching( p, turn ); }
