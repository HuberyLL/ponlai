// eye.wgsl: the camera, for what draws a picture and for what looks something up in one.

struct Eye {
	at: vec4f,			// where it is; the focal length in pixels
	ahead: vec4f,		// three unit vectors; with them the picture's width,
	right: vec4f,		// its height,
	up: vec4f,			// and the level of the still water
	shift: vec4f,		// how far this pass moves the picture, in pixels; how much wider, on each side, the views of what lies in the water are; the pass's number
};

const NEAR = 0.05;

// Where a picture sees a place: pixels from the left and from the top, and how far ahead of the eye it is.
fn seen( E: Eye, p: vec3f ) -> vec3f {

	let q = p - E.at.xyz;
	let far = dot( q, E.ahead.xyz );
	return vec3f( 0.5 * E.ahead.w + E.at.w * dot( q, E.right.xyz ) / far + E.shift.x, 0.5 * E.right.w - E.at.w * dot( q, E.up.xyz ) / far + E.shift.y, far );

}

// The way out through a place of the picture.
fn way_out( E: Eye, x: vec2f ) -> vec3f {

	let q = x - E.shift.xy - 0.5 * vec2f( E.ahead.w, E.right.w );
	return normalize( E.ahead.xyz * E.at.w + E.right.xyz * q.x - E.up.xyz * q.y );

}

// The same for the rasteriser. The depth is the inverse of the distance, so the nearer the larger; pad: pixels more on each side.
fn clip( E: Eye, p: vec3f, pad: f32 ) -> vec4f {

	let q = p - E.at.xyz;
	let far = dot( q, E.ahead.xyz );
	let x = E.at.w * dot( q, E.right.xyz ) + E.shift.x * far;
	let y = E.at.w * dot( q, E.up.xyz ) - E.shift.y * far;
	return vec4f( 2.0 * x / ( E.ahead.w + 2.0 * pad ), 2.0 * y / ( E.right.w + 2.0 * pad ), NEAR, far );

}
