// What the page's shaders know of a picture: the eye, the sun, and the ways of the light.
struct Scene {
	toClip: mat4x4f,
	eye: vec4f,            // w: the turn, a number of this picture's own
	corner: vec4f,         // the line of sight through the picture's upper left corner, one pixel to the right, one down
	right: vec4f,          // w: the nearest that is drawn, metres
	down: vec4f,
	sun: vec4f,
	sunlight: vec4f,       // w: how high the ground lies
	middle: vec4f,         // of all that stands there; w: how far that reaches
	size: vec4f,           // the picture's; which ones of the ways of the sky this turn asks, and how many turns there are
}
struct Way { to: vec4f, across: vec4f, up: vec4f, light: vec4f }
