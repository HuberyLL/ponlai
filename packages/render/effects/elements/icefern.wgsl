// needs: common.wgsl
// Frost: a flat fern of ice. A stem that bends, and on both sides of it barbs that leave it at a sixth of a turn, as water
// freezes, longest where a leaf is broadest.
struct Fern {
	at: vec3f,        // where its stem begins; and how long it is, metres; 0: it is not there
	long: f32,
	ahead: vec3f,     // the way that sets out
	bends: f32,       // how far it leaves that way until its end, over its length: toward `off`
	off: vec3f,       // the way it faces
	seed: u32,
	curls: f32,       // how fast it bends away from `off` to both sides of its stem: one over how round that is, a metre
}
/** So many barbs on each side, three corners each, and so many parts of the stem, six each: Ice.ts draws them (`FROND`). */
const BARBS = 20u;
const STEM = 4u;
