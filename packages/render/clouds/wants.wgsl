// wants.wgsl: asks for the light inside the clouds where it is wanted ( asks.wgsl, trail.wgsl ).
//!use asks.wgsl
//!use grains.wgsl

// Asks for the light at a place, as many of them do as may.
fn want_light( w: vec3f ) {

	if ( rnd() >= bitcast<f32>( atomicLoad( &asked[ EAGER ] ) ) ) { return; }
	var k = net_of( w );
	if ( k == NETS ) { return; }
	if ( rnd() < gives_way( k, w ) ) { k ++; }
	ask( LIGHT, LISTS[ 3 ], grain_by( k, w ) );

}
