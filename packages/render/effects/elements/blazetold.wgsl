// needs: common.wgsl, power.wgsl
// What the shaders of a blaze share (Blaze.ts): the tongues it is made of, and the skin each of them has.
//
// A tongue is a thin bag of burning gas: a skin round what one place of a shape has let go in a short while, drawn out as it goes.
// It is told as rings, one behind the other from its tip to its foot, `ROUND` places to each.
const ROUND = 32u;
const LONG = 28u;
/** The way of those tongues that are smoke: what has burnt goes on up as that. */
const SMOKES = 4u;
/** Threads that are drawn out of each tongue, and places to a thread; and how much longer than the tongue they last. */
const STRANDS = 4u;
const DRAWN = 24u;
const OUTLASTS = 1.25;

/** How much of a tongue such a thread goes along: less where the skin itself is made of threads (`combed`). */
fn drawnFar( combed: f32 ) -> f32 { return select( 0.4, 0.22, combed > 0 ); }

/** `power`, `flow`, `own` of `many`: as a skein has them (power.wgsl). `eddy`: how wide the largest eddies are that take hold of it, metres. `much`: how much of it is there. `which`: whose numbers of its own (`Burning`). `ground`: how high the ground lies there. */
struct Tongue { power: u32, flow: u32, own: u32, many: u32, eddy: f32, much: f32, which: u32, ground: f32 }

/** What a blaze says beside what every energy says (Blaze.ts). */
struct Burning {
	thick: f32,       // how much of what burns the eye runs through where it looks straight at a skin (its optical depth)
	bright: f32,      // how brightly shines what is hottest, over `hot`
	veins: f32,       // how uneven a skin is, 0 to 1
	size: f32,        // how much larger than life all of it is
	root: vec3f,      // the colour at its foot, where no soot shines yet
	haze: f32,        // how much the hot air over it bends what lies behind it
	glow: f32,        // how brightly its flecks shine, over what is hottest in it, and how long one lasts, over what is usual
	flies: f32,
	soot: f32,        // how much the cooler soot within a tongue hides, for each skin
	smoke: f32,       // and how much its smoke hides, for each skin of that
	strands: f32,     // how brightly shine the threads that are drawn out of its tongues, over what is hottest in it
	ages: f32,        // how much older it is where an open line begins than where it ends; less than 0: where it ends
	hugs: f32,        // more than 0: it burns on the ground and goes up and down with that
	clears: f32,      // so far before a thing it is thin, metres: the hand that holds it is seen through it
	combed: f32,      // so far apart lie the threads that a skin is made of, metres (blazedrawn.wgsl `combedAt`); 0: it is a sheet
	none0: f32,
	none1: f32,
	none2: f32,
}

/** A place on a skin: where it is, and how hot, 0 to 1, and two more for each life its tongue has had before, up to `LIVES`. */
struct Place { at: vec3f, heat: f32 }
/** The way it faces, folded; and, two halves: how much of it is there yet, and how far it has burnt away; more than 1: there is only hot air. */
const LIVES = 1024.0;
struct Skin { faces: u32, there: u32 }

/** How brightly soot shines that is so hot, 0 to 1 of the hottest: what is a little cooler shines much less (Wien, 1896). */
fn shinesAt( heat: f32 ) -> f32 { return ( exp( 4.5 * clamp( heat, 0, 1 ) ) - 1 ) / 89; }

/** A smooth way from `b` to `c`, past `a` before them and `d` behind them (Catmull and Rom, 1974). */
fn smoothWay( a: vec3f, b: vec3f, c: vec3f, d: vec3f, t: f32 ) -> vec3f { return b + 0.5 * t * ( c - a + t * ( 2 * a - 5 * b + 4 * c - d + t * ( 3 * ( b - c ) + d - a ) ) ); }

fn faceOf( n: vec3f ) -> u32 {

	let s = abs( n.x ) + abs( n.y ) + abs( n.z );
	let q = n.xy / max( s, 1e-9 );
	return pack2x16snorm( select( q, ( 1 - abs( q.yx ) ) * select( vec2f( - 1 ), vec2f( 1 ), q >= vec2f( 0 ) ), n.z < 0 ) );

}
