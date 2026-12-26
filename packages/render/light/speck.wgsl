// needs: common.wgsl
/** A small thing in the air as one frame shows it: from where to where it moved while the frame was open. */
struct Speck {
	from_: vec3f,
	wide: f32,        // half how wide it is, metres
	to: vec3f,
	cover: f32,       // how much of what lies behind it it hides; 0: it is not there; more than 1: it stands for others round it, as long as it is smaller than a pixel
	light: vec3f,     // what it sends to the eye: what it shines with itself, until it is lit
	soft: f32,        // over what part of its width its edge fades
	ahead: f32,       // how far ahead it turns light (airlit.wgsl)
	white: f32,       // what part of the light on it it turns back
	turn: u32,        // any number, its own
	tint: u32,        // the colour of that part, a byte each (pack4x8unorm); 0: none
}

/** What part of the light on it it turns back, red, green and blue. */
fn turnsBack( s: Speck ) -> vec3f { return s.white * select( unpack4x8unorm( s.tint ).rgb, vec3f( 1 ), s.tint == 0 ); }
