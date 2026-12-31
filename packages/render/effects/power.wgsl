// needs: common.wgsl
// An energy as the shaders read it (Energy.ts says what each number is), and the threads it is seen as: skeins of
// them, side by side, each bit of a thread with its place and the light it sends out.
struct Power {
	hot: vec3f,       // its colour where it is hottest
	curls: f32,       // how far eddies draw it aside, over what they do to smoke
	cool: vec3f,      // and where it is coolest
	torn: f32,        // more than 0: torn, not curled, so far to and fro, over how long an arc of it is
	hides: f32,       // how much of what is behind it hides, over how bright it is
	spare: f32,
	spare_: f32,
	seed: u32,
	toward: vec3f,    // the way the event goes
	form: u32,        // which shape holds it (shape.wgsl)
	long: f32,        // how long one thread is drawn out, seconds
	lives: f32,       // how long a bit of it is seen
	cools: f32,       // how long until it has cooled to a third
	clings: f32,      // how long it goes with a shape that moves
	runs: f32,        // how fast it runs along its shape, metres a second
	lifts: f32,       // how fast it comes off it
	rises: f32,       // how fast it rises more and more, metres a second each second
	arrives: f32,     // how long it is under way when it comes in, seconds
	broad: f32,       // half how broad a skein is, metres
	fine: f32,        // half how thick a thread is
	reach: f32,       // from how far off it comes in
	whirls: f32,      // how far it turns round as it does, radians a second
	throws: f32,      // how fast it is let go, metres a second, when all of it goes in a second
	fling: f32,       // what part of that goes along the shape, not off it
	forks: f32,       // how many skeins one torn arc and its branches have
	frays: f32,       // how much small eddies tear at it, over what they do to smoke
}
/** `flow`: whether it comes, stays, goes, or is what the shape itself draws. `own` of `many`: which of its like. `eddy`: how wide the largest eddies are that take hold of it, metres. */
struct Skein { power: u32, flow: u32, own: u32, many: u32, flux: f32, veil: f32, eddy: f32, spare: f32 }
struct Bit { at: vec3f, light: u32 }

const COMES = 0u;
const STAYS = 1u;
const GOES = 2u;
const DRAWS = 3u;
/** Threads to a skein, bits to a thread. */
const THREADS = 32u;
const BITS = 32u;
/** The light of a bit is so little that it is kept as so many times more (volume.wgsl `squeezed`). */
const KEPT = 65536.0;
