// rings.wgsl: rings of light in thin cloud: the colours of the one 22 degrees round the sun, in high ice, and the coloured band close round
// the great moon, in any broad thin cloud. Both are light turned once, so they are as strong as the cloud is thin.

@group( 0 ) @binding( 37 ) var<storage, read> halo: array<vec4f>;	// how much light crystals of ice turn to each side, every eighth of a degree ( clouds/HaloTable.data.ts ), without its grey: that is in the table by which the clouds turn light

// The light turned once in a cloud that hides a share a of what is behind it; nothing where a is as good as all: how thick such a cloud is, a does not tell.
fn once( share: f32 ) -> f32 {

	let a = clamp( share, 0.0, 0.999 );
	return - log( 1.0 - a ) * ( 1.0 - a ) * smoothstep( 0.0, 1.0, ( 0.985 - a ) / 0.085 );

}

// Beside the sun's light in that height; deg: from the sun.
fn sun_ring( deg: f32, hides: f32 ) -> vec3f {

	let x = deg / 0.125 - 0.5;
	let last = arrayLength( &halo ) - 1u;
	if ( x >= f32( last ) ) { return vec3f( 0.0 ); }
	let i = min( u32( max( x, 0.0 ) ), last - 1u );
	return once( hides ) * mix( halo[ i ].xyz, halo[ i + 1u ].xyz, clamp( x - f32( i ), 0.0, 1.0 ) );

}

// By the distance from the moon's edge, its half width being 1 ( w ): blue-white, then a little yellow and brown, gone before anyone sees where. It
// reaches a little way in before the disc, where it is lost in its light.
const NEAR = array<vec4f, 12>( vec4f( 0.0, 0.0, 0.0, - 0.3 ), vec4f( 0.35, 0.37, 0.4, - 0.12 ), vec4f( 0.78, 0.85, 0.95, 0.0 ), vec4f( 0.68, 0.75, 0.82, 0.1 ), vec4f( 0.58, 0.6, 0.6, 0.2 ), vec4f( 0.52, 0.46, 0.36, 0.3 ), vec4f( 0.45, 0.33, 0.19, 0.4 ), vec4f( 0.33, 0.21, 0.1, 0.5 ), vec4f( 0.21, 0.12, 0.05, 0.6 ), vec4f( 0.1, 0.055, 0.02, 0.72 ), vec4f( 0.035, 0.02, 0.007, 0.85 ), vec4f( 0.0, 0.0, 0.0, 1.0 ) );

// Beside the brightness of the moon's face: drops turn the light of so wide a disc into a soft band round it. A thick cloud is thin at its rim
// too, and there the band would be a line drawn round it: `about` is the light turned once in what is seen close by, on the mean, and it takes
// a broad thin cloud to have much of that.
fn moon_ring( off: f32, hides: f32, about: f32 ) -> vec3f {

	if ( off <= NEAR[ 0 ].w || off >= NEAR[ 11 ].w ) { return vec3f( 0.0 ); }
	var i = 0u;
	while ( off > NEAR[ i + 1u ].w ) { i ++; }
	return once( hides ) * smoothstep( 0.05, 0.2, about ) * mix( NEAR[ i ].xyz, NEAR[ i + 1u ].xyz, ( off - NEAR[ i ].w ) / ( NEAR[ i + 1u ].w - NEAR[ i ].w ) );

}
