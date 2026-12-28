// needs: common.wgsl
// Water as it is told from step to step: strands, each a curve through a few knots with a section of its own, that goes over
// from a round rope to a thin veil with a rim round it and to a row of beads; and drops, which are strands of three knots.
struct Knot {
	at: vec3f,
	wide: f32,        // half how thick it is, metres, where it is round; of a veil its rim; 0: there is none
	across: vec3f,    // the way in which it lies flat
	broad: f32,       // how much farther it goes each way along that, metres
	beads: f32,       // how many beads there are from its foot to here
	parted: f32,      // how far it has parted into them: 0 not at all, 1 altogether
	froth: f32,       // how much of its skin is foam
	airy: f32,        // how much air is in it, as fine bubbles
	on: f32,          // how far along it this is, metres, as the water itself counts, which moves
	ripples: f32,     // how steep the small waves on it are, over what they are on running water
	sheet: f32,       // 1: it is one of many side by side that make a sheet, across the way that the water goes; `beads` is then how far on that way this is, as the water counts, metres
	rim: f32,         // where it is flat: 1: thin between two rims, as a veil in the air is, 0: domed; 2: it is no body but a film on what is there, `wide` thick in its middle and gone `broad` off that
}
/** Knots to a strand and to a drop. The curve goes smoothly past them, from the middle between two to the next middle (a quadratic spline). */
const KNOTS = 24u;
const PIECES = KNOTS - 2;
/** The most strands at a time; behind them lie the drops. */
const STRANDS = 768u;

/** The first of the three knots of a piece, and which strand or drop it is of. */
fn knotOf( piece: u32 ) -> vec2u {

	let all = STRANDS * PIECES;
	if ( piece < all ) { return vec2u( piece / PIECES * KNOTS + piece % PIECES, piece / PIECES ); }
	return vec2u( STRANDS * KNOTS + ( piece - all ) * 3, STRANDS + piece - all );

}

/** Whether there is a knot at all: a strand may have fewer than it has room for. */
fn told( k: Knot ) -> bool { return dot( k.across, k.across ) > 0; }

/** Water that meets water runs together over this much of how thick the thinner of the two is. */
const JOINS = 1.1;
/** How far off its curve a piece may reach, with what it runs together with: beads are thicker than their thread. */
fn reachOf( a: Knot, b: Knot, c: Knot, wide: f32 ) -> f32 {

	return max( max( a.broad, b.broad ), c.broad ) + wide * ( select( 1.25, 2.2, a.parted + b.parted + c.parted > 0 ) + 0.5 * JOINS );

}

/** Beads lie apart by so many times half how thick a thread is before it parts (Rayleigh, On the Instability of Jets, 1878). */
const APART = 9.0;
