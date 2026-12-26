// needs: common.wgsl, volume.wgsl, points.wgsl, send.wgsl, still.wgsl, levels.wgsl, mist.wgsl, sun.wgsl, sky.wgsl
// The light things get straight from the sun and the sky, gathered into the cells of one level: every
// strewn point asks what it sees of them (sent.wgsl).

// (the points of a cell share the sky's directions out among them, and a moon's)
const TURNS = 4u;

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	if ( p.area == 0 || sumsAt( p.place, 1 ) < 0 ) { return; }
	let m = materials[ one.material ];
	let leaf = ( m.kind & LEAF ) > 0;
	var front = vec3f( 0 );
	var back = vec3f( 0 );
	if ( beamParts() > 0 ) {

		let now = swayed( p.place, p.faces, m.kind );
		let place = select( now.place, p.place, BEAM_RESTS );
		let own = surface( select( now.faces, p.faces, BEAM_RESTS ), m.kind );
		for ( var i = ( ( p.index * 2654435769u ) >> 30 ) % BEAM_TURNS; i < beamParts(); i += BEAM_TURNS ) {

			let c = dot( now.faces, beamToward( i ) );
			if ( ! leaf && c <= 0 ) { continue; }
			let light = beamLight( i, place, own ) * f32( BEAM_TURNS );
			front += light * max( c, 0 );
			back += light * max( - c, 0 );

		}

	}
	// (farther out than the sky's maps go it comes with the light from other things: bounced.wgsl)
	for ( var i = ( p.index * 2654435769u ) >> 30; i < skies.directions && skyMapped( p.place ); i += TURNS ) {

		let c = dot( p.faces, wides[ i ].toward.xyz );
		if ( ! leaf && c <= 0 ) { continue; }
		let light = wides[ i ].light.rgb * ( max( skySeen( i, p.place, surface( p.faces, m.kind ) ), 0 ) * leftAfter( wayFrom( p.place, wides[ i ].toward.xyz ) ) * f32( TURNS ) );
		front += light * max( c, 0 );
		back += light * max( - c, 0 );

	}
	send( p, m, front, back );

}
