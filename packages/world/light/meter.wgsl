// needs: common.wgsl, volume.wgsl, levels.wgsl, mist.wgsl, breeze.wgsl, sun.wgsl or moon.wgsl, probes.wgsl ( of the light ), glared.wgsl ( of the water )
// What light there is where the eye is, past all that stands there: the lens goes by it ( air/Sky.ts `adapt` ). It is asked at places
// all round the eye and as high as it: so it is the same whichever way one looks, and no single trunk or spot of sun decides it.
@group( 0 ) @binding( 24 ) var<uniform> eye: vec4f;                          // where it is; the fourth: how far round it is asked, metres
@group( 0 ) @binding( 25 ) var<storage, read_write> met: array<vec4f>;       // how much of the lamp is seen from there; what else falls on level ground there; what the liquids round it that shine add to that, under 0 where nothing is known; what comes up from the land round it, on the same card turned over

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	let many = arrayLength( &met );
	if ( i >= many ) { return; }
	// ( evenly over a disc: Vogel 1979 )
	let a = f32( i ) * 2.399963;
	let p = eye.xyz + eye.w * sqrt( ( f32( i ) + 0.5 ) / f32( many ) ) * vec3f( cos( a ), 0, sin( a ) );
	let level = levelOf( p );
	// ( nothing is known farther up than the light reaches, inside a trunk or under a slope )
	if ( level > widest() ) { met[ i ] = vec4f( 0, 0, -1, 0 ); return; }
	let free = freeAt( level, p );
	if ( free < 0.1 ) { met[ i ] = vec4f( 0, 0, -1, 0 ); return; }
	let field = fieldAt( level, ALL, p, free );
	let up = termsOf( vec3f( 0, 1, 0 ) );
	let down = termsOf( vec3f( 0, - 1, 0 ) );
	var falls = vec3f( 0 );
	var comes = vec3f( 0 );
	for ( var k = 0u; k < 9; k ++ ) { let on = field[ k ].rgb * CARD[ k ]; falls += on * up[ k ]; comes += on * down[ k ]; }
	met[ i ] = vec4f( beamPast( p, i ), max( brightness( falls ) / free, 0 ), brightness( glareOn( p, vec3f( 0 ) ) ), max( brightness( comes ) / free, 0 ) );

}
