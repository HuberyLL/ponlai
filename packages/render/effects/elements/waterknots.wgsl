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
	own: u32,         // which of all strands of its event it is, whatever else there is: for what is by chance; and from the 16th bit on which sort of water (waterover.wgsl `tint`)
	made: u32,        // what it is where it goes to its sides: one of these
}
/** It is domed. */
const DOMED = 0u;
/** It is thin between two rims, as a veil in the air is. */
const RIMMED = 1u;
/** It is no body but a film on what is there, `wide` thick in its middle and gone `broad` off that. */
const FILM = 2u;
/** It is a mass that is all but round (`bulged`): `across` of the first two and of the last of its three knots are two ways that turn with it, `broad` how far its bulges stand out, and of the last that, taken off twice how deep its hollow is; and `beads` in the same way how far it is drawn out to two sides, and to three (`drawnOut`). */
const LUMP = 3u;

/** It is as one that is rimmed, but where it is broad it has torn here and there: there are holes in it, each with a rim. */
const PIERCED = 4u;
/** It goes so fast that it is as broad as its way is while the picture is open: domed, and what glints on it is spread over all that. */
const SMEARED = 5u;

/** What is so in a frame: the second; how long it is open, seconds; how many energies there are, and strands and drops of all of them. */
struct Now { time: f32, long: f32, energies: u32, strands: u32, drops: u32 }

/** Knots to a strand and to a drop. The curve goes smoothly past them, from the middle between two to the next middle (a quadratic spline). */
const KNOTS = 24u;
const PIECES = KNOTS - 2;

/** The first of the three knots of a piece, and which strand or drop it is of: behind all strands lie the drops. */
fn knotOf( piece: u32, strands: u32 ) -> vec2u {

	let all = strands * PIECES;
	if ( piece < all ) { return vec2u( piece / PIECES * KNOTS + piece % PIECES, piece / PIECES ); }
	return vec2u( strands * KNOTS + ( piece - all ) * 3, strands + piece - all );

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

/** Where the skin of a mass of water bulges out and where it is hollow, 1 at most, as it is seen from its middle; `one` and `two`: two ways square to one another that turn with it. */
fn bulged( toward: vec3f, one: vec3f, two: vec3f ) -> vec2f {

	const WHERE = mat4x3f( normalize( vec3f( 1, 0, 0.15 ) ), normalize( vec3f( - 0.62, 0.7, - 0.2 ) ), normalize( vec3f( - 0.35, - 0.8, 0.5 ) ), normalize( vec3f( 0.45, - 0.75, - 0.3 ) ) );
	let near = exp( 4.5 * ( vec3f( dot( toward, one ), dot( toward, two ), dot( toward, cross( one, two ) ) ) * WHERE - 1 ) );
	return vec2f( near.x + 0.83 * near.y + 0.62 * near.z, near.w );

}

/** How far the skin of such a mass stands out where it is drawn out to two sides, and to three, as one that hangs free swings (Rayleigh, On the Capillary Phenomena of Jets, 1879); both over how far that is at most, seen from its middle. */
fn drawnOut( toward: vec3f, one: vec3f, two: vec3f ) -> vec2f {

	let x = dot( toward, one );
	let y = dot( toward, cross( one, two ) );
	return vec2f( x * x - y * y, x * ( x * x - 3 * y * y ) );

}

/** A way as one number. */
fn foldedAs( n: vec3f ) -> u32 {

	let p = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return pack2x16snorm( select( ( 1 - abs( p.yx ) ) * select( vec2f( - 1 ), vec2f( 1 ), p >= vec2f( 0 ) ), p, n.z >= 0 ) );

}
fn facesAs( f: u32 ) -> vec3f { return unfolded( unpack2x16snorm( f ) ); }
