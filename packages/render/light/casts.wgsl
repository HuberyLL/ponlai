// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, gloss.wgsl, still.wgsl, thing.wgsl, open.wgsl
// The shade of what no map of the light knows of, pieces that fly about and dust (open.wgsl says what it leaves):
// what of the sun's or the moon's light does not reach a pixel's thing is worked out as it was laid on
// (shade.wgsl), and taken from the picture again.
@group( 0 ) @binding( 9 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) ) { return; }
	let t = thingAt( id.xy );
	if ( ! t.there ) { return; }
	let place = select( t.place, t.rest.place, BEAM_RESTS );
	let own = surface( select( t.flat_, t.rest.faces, BEAM_RESTS ), t.kind );
	var lit: Lit;
	var shaded = false;
	for ( var i = ( id.x + id.y * 2 + choice.turn ) % BEAM_TURNS; i < beamParts(); i += BEAM_TURNS ) {

		let toward = beamToward( i );
		let gone = 1 - leftOf( t.place, toward );
		if ( gone < 0.004 ) { continue; }
		shaded = true;
		let c = dot( t.normal, toward );
		let light = beamLight( i, place, own ) * ( f32( BEAM_TURNS ) * gone );
		lit.front += light * max( c, 0 );
		lit.back += light * max( - c, 0 );
		if ( t.shine.sent > 0 ) { lit.gloss += light * ( glossToward( t.shine, toward, max( t.shine.alpha, beamWide() ) ) * t.shine.more ); }

	}
	if ( ! shaded ) { return; }
	let k = id.y * size.x + id.x;
	sum[ k ] = vec4f( max( sum[ k ].rgb - sent( t, lit ) * leftOnTheWay( id.xy ), vec3f( 0 ) ), sum[ k ].w );

}
