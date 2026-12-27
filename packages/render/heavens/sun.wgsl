// sun.wgsl: the sun's own face, and the glow that it makes in the lens.

const FACE = 0.268;															// degrees from its middle to its edge
const SHINES = 0.94 / ( 3.14159265 * 0.268 * 0.268 * 3.0461742e-4 );		// how bright it is beside the light it sends across its way; the rest goes astray in the lens

// Degrees between two ways, exact for close ones too.
fn apart( a: vec3f, b: vec3f ) -> f32 { return degrees( atan2( length( cross( a, b ) ), dot( a, b ) ) ); }

// How a lens scatters a strong light, 1/sr, so many degrees from it: the rule for the eye's own veil ( CIE 146 ), and about half of it,
// which is what a camera with a soft filter has.
fn astray( deg: f32 ) -> f32 {

	let q = deg * deg + 0.09;
	return 0.55 * ( 10.0 / pow( q, 1.5 ) + 5.0 / q ) * exp( - deg / 40.0 );

}
