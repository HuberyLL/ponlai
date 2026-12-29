// needs: common.wgsl, still.wgsl, volume.wgsl, soil.wgsl, levels.wgsl, mist.wgsl, floor.wgsl, sun.wgsl, sky.wgsl
// What the ground gets straight from the sun and the sky, on a flat map for each level.

@group( 0 ) @binding( 0 ) var<uniform> here: Patch;
@group( 0 ) @binding( 1 ) var straight: texture_storage_2d_array<rgba16float, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	// (as many spots as keep the grid finer than a spot of light)
	let across = clamp( u32( here.cell / 0.05 ), 2, 8 );
	if ( any( id.xy >= here.many ) ) { return; }
	let kept = keptSpot( here.level, here.first + id.xy );
	var light = vec3f( 0 );
	for ( var s = 0u; s < across * across; s ++ ) {

		let q = here.corner + ( vec2f( id.xy ) + ( vec2f( f32( s % across ), f32( s / across ) ) + 0.5 ) / f32( across ) ) * here.cell;
		var p = vec3f( q.x, 0, q.y );
		p.y = floorAt( p );
		let n = floorNormal( p, 0.1 );
		sparing( 4, s );
		for ( var i = s % BEAM_TURNS; i < beamParts(); i += BEAM_TURNS ) { light += beamLight( i, p, vec4f( n, WIDE ), vec3f( 0 ) ) * ( f32( BEAM_TURNS ) * max( dot( n, beamToward( i ) ), 0 ) ); }
		// (farther out than the sky's maps go it comes with the light from other things: floorglow.wgsl)
		for ( var i = s % 4; i < skies.directions && skyMapped( p ); i += 4 ) { light += wides[ i ].light.rgb * ( 4 * max( dot( n, wides[ i ].toward.xyz ), 0 ) * max( skySeen( i, p, vec4f( n, WIDE ) ), 0 ) * leftAfter( wayFrom( p, wides[ i ].toward.xyz ) ) ); }

	}
	textureStore( straight, kept, here.layer, vec4f( light * soilUnder( here, id.xy ) / ( f32( across * across ) * PI ), 1 ) );

}
