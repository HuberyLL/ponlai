// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, gloss.wgsl, still.wgsl, thing.wgsl, open.wgsl
// The shade of what no map of the light knows of, pieces that fly about and dust (open.wgsl says what it leaves):
// what of the sun's or the moon's light does not reach a pixel's thing is worked out as it was laid on
// (shade.wgsl), and taken from the picture again.
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;

/** So near, metres, a living body tells its shade on itself better than any map of it. */
const BODY_OWN = 0.1;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let t = thingAt( id.xy );
	if ( ! t.there ) { return; }
	let own = surface( t.rest.faces, t.kind );
	var lit: Lit;
	var shaded = false;
	for ( var i = ( id.x + id.y * 2 + choice.turn ) % BEAM_TURNS; i < beamParts(); i += BEAM_TURNS ) {

		let toward = beamToward( i );
		let body = ( t.kind & BODY ) > 0;
		let gone = 1 - leftOf( t.place + toward * select( 0.0, BODY_OWN, body ), toward );
		if ( gone < 0.004 ) { continue; }
		shaded = true;
		let c = dot( t.normal, toward );
		let light = beamLight( i, t.rest.place, own, t.by ) * ( t.beam * f32( BEAM_TURNS ) * gone );
		if ( body ) {

			lit.gloss += bodySends( t, toward, light, beamWide(), false );
			continue;

		}
		lit.front += light * max( c, 0 );
		lit.back += light * max( - c, 0 );
		if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, toward, max( t.shine.alpha, beamWide() ) ) * t.shine.more ); }

	}
	if ( ! shaded ) { return; }
	let k = id.y * size.x + id.x;
	sum[ k ] = vec4f( max( sum[ k ].rgb - sent( t, lit ) * leftOnTheWay( id.xy ), vec3f( 0 ) ), sum[ k ].w );

}
