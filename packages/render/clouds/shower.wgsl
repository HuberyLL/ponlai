// shower.wgsl: rain under a cloud: how much of it hangs in the air at a place. The cells of the clouds take it from here, and so does the rainbow.
//!use common.wgsl

// A curtain from the base of its cloud to the sea, in streaks that lean with the wind.
struct Shower {
	at: vec2f,			// m, where it leaves the cloud
	lean: vec2f,		// m sideways for each m that it falls
	base: f32,			// m
	wide: f32,			// m
	thick: f32,			// g/m3 of cloud that would hide as much
	seed: f32,
	uneven: f32,		// how far its shafts stand out from what falls between them, 0 to 2
	stays: f32,			// 1: they stay where they are when it is laid somewhere else
};

// Smooth noise over the plane, 0 to 1.
fn patches( q: vec2f, salt: u32 ) -> f32 {

	var sum = 0.0;
	var size = 1.0;
	var scale = 1.0;

	for ( var k = 0u; k < 4u; k ++ ) {

		let p = q * scale + f32( k ) * 17.3;
		let i = vec2i( floor( p ) );
		var f = p - floor( p );
		f = f * f * ( 3.0 - 2.0 * f );
		let c = vec4f( unit3( vec3u( vec2u( i + 32768 ), salt + k ) ).x, unit3( vec3u( vec2u( i + vec2i( 32769, 32768 ) ), salt + k ) ).x, unit3( vec3u( vec2u( i + vec2i( 32768, 32769 ) ), salt + k ) ).x, unit3( vec3u( vec2u( i + 32769 ), salt + k ) ).x );
		sum += size * mix( mix( c.x, c.y, f.x ), mix( c.z, c.w, f.x ), f.y );
		size *= 0.55;
		scale *= 2.03;

	}

	return sum / 1.9886;

}

const LEAVES = 150.0;		// m over a cloud's foot that its rain begins

// Grams of cloud in a cubic metre that would hide as much as the rain does that left its cloud over a place.
fn curtain( r: Shower, p: vec2f ) -> f32 {

	let q = ( p - r.at ) / r.wide;
	let far = dot( q, q );
	if ( far > 4.0 ) { return 0.0; }
	// streaks: shafts a tenth as wide as the curtain, the same all the way down
	let shaft = 1.0 + r.uneven * ( smoothstep( 0.2, 0.9, patches( select( q, p / r.wide, r.stays > 0.0 ) * 7.0, u32( r.seed ) ) ) - 0.5 );
	return r.thick * shaft * exp( - 1.6 * far );

}

// The share of it that hangs so far under where it left.
fn leaving( fall: f32 ) -> f32 { return smoothstep( - LEAVES, 100.0, fall ); }

// The same at a place w, which it reaches leaning with the wind.
fn falls( r: Shower, w: vec3f ) -> f32 {

	let fall = r.base - w.z;
	if ( fall < - LEAVES ) { return 0.0; }
	return curtain( r, w.xy - r.lean * fall ) * leaving( fall );

}
