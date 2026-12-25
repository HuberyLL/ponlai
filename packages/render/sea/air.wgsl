// air.wgsl: the air between the eye and a thing. It takes some of each colour and gives its own instead, blue first, so that a near
// distance is blue and only a far one pale.
//!use common.wgsl

struct Air {
	sun: vec4f,			// towards the sun; how tightly the air's glow lies round it
	light: vec4f,		// the air's own light; how far it lets one see, in metres
	glow: vec4f,		// what it gives more towards the sun
	fills: vec4f,		// how soon it fills with each colour
};

fn air_light( A: Air, d: vec3f ) -> vec3f {

	return A.light.rgb + A.glow.rgb * pow( max( dot( d, A.sun.xyz ), 1e-6 ), A.sun.w );

}

// What of a thing's light comes through so much of it.
fn clear_of( A: Air, far: f32 ) -> vec3f {

	return exp( - far / A.light.w * A.fills.rgb );

}

fn through_air( A: Air, light: vec3f, d: vec3f, far: f32 ) -> vec3f {

	return mix( air_light( A, d ), light, clear_of( A, far ) );

}
