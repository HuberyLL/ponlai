// needs: common.wgsl
/** A small thing in the air as one frame shows it: from where to where it moved while the frame was open. */
struct Speck {
	from_: vec3f,
	wide: f32,        // half how wide it is, metres
	to: vec3f,
	cover: f32,       // how much of what lies behind it it hides; 0: it is not there
	light: vec3f,     // what it sends to the eye: what it shines with itself, until it is lit
	soft: f32,        // over what part of its width its edge fades
	ahead: f32,       // how far ahead it turns light (airlit.wgsl)
	white: f32,       // what part of the light on it it turns back
	turn: u32,        // any number, its own
	spare: u32,
}
