// wants.wgsl: asks for the light inside the clouds where it is wanted ( asks.wgsl, trail.wgsl ).
//!use asks.wgsl
//!use grains.wgsl

// Asks for the light at a place, as many of them do as may.
fn want_light( w: vec3f ) {

	if ( rnd() >= bitcast<f32>( atomicLoad( &asked[ EAGER ] ) ) ) { return; }
	var k = net_of( w );
	if ( k == NETS ) { return; }
	// ( one that is left behind knows enough of it: the one that takes over has to )
	let next = min( u32( N[ k ].next ), NETS - 1u );
	if ( ( N[ k ].gives > 0.0 || rnd() < gives_way( k, w ) ) && tells( next, w ) ) { k = next; }
	ask( LIGHT, LISTS[ 3 ], grain_by( k, w ) );

}
