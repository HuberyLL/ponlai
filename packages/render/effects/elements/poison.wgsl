// needs: common.wgsl
// Ink that sinks, as sheets: what one place of a shape lets go in a while, a net of corners round it and along it.
// All that draw it share how it is kept.
struct Brew {
	form: u32,        // which shape holds it, and which energy it is
	many: u32,        // how many sheets it has
	thick: f32,       // how much light one stops face on, when it is let go: an optical depth
	sinks: f32,       // how fast it comes to sink, metres a second
	rolls: f32,       // how fast its heads roll up, turns times 2 pi a second
	veils: f32,       // what part of the sheets hang open, as cloth does; the others close round as a finger does
	pools: f32,       // what part of them creeps over the ground under the shape
	fine: f32,        // how much of it lies in fine streaks
	body: vec3f,      // the light it turns back where it is thick
	blisters: f32,    // how large its largest bubble is, across, metres
	takes: vec3f,     // how much it takes of red, green and blue, over `thick`
	sheen: f32,       // how wet it looks
	edge: vec3f,      // the light of its edges, where it is so thin that it comes apart
	tears: f32,       // how thin that is
	core: vec3f,      // and the light of the rest of it
	rides: f32,       // what part of it stays on a shape that goes by, and is not left behind
	among: f32,       // on how much of each line it is let go, from where that begins; less than 0: from its end
	hearts: f32,      // what part of it hardly goes anywhere, and lies thick in the middle of the shape
	parts: f32,       // how strongly the caps come apart into smaller ones
	apart: f32,       // every so many-th line of the shape bears a stroke
	pen: f32,         // how wide a stroke is at most, half across, metres
	wells: f32,       // how many drops it wells up in at first
	reach: f32,       // on how much of its line a stroke lies
	loads: f32,       // how much more ink the brush had at first than at last; less than 0: the other way about
	keen: f32,        // how sharp a stroke is on one side; it runs out on the other
	stands: f32,      // how far the tip of a stroke stands off the shape at most, metres
	gauze: f32,       // what part of its sheets are veils
	clear: f32,       // how far one still sees into it where most of it lies
	high: f32,        // how high the front of a flood stands, metres
	tongues: f32,     // how far some places of that run ahead of the others, over how far it has come
	heads: f32,       // how many round heads it has
	enters: f32,      // how far its front runs while a film of the common size enters a head, metres
	dyed: vec3f,      // what its edges make of the light that falls on them
}
/** One of its sheets, bubbles, drops or strokes, and which of these it is. */
struct Sheet { brew: u32, own: u32, what: u32, spare: u32 }
const SHEET = 0u;
const BUBBLE = 1u;
const DROP = 2u;
/** What it wells up in at first, thick and round, before anything rolls off it. */
const WELL = 3u;
/** A stroke of a brush along one line of the shape: what a feather is in a painting. */
const STROKE = 4u;
/** A film of a flood: it rolls over the front of a shape that runs out over the ground. */
const FLOOD = 5u;
/** Films of a flood whose own number is this or more are all but clear, and carry the light: they go over every head one after the other. */
const LIT = 4096u;
/** How much longer the way over a head is than the ground it goes over. */
const OVER_ = 1.6;
/** So many rows of a drop are the thread it hangs from. */
const THREAD = 18u;
/** Where a corner is, and how much ink a sheet has there, as it was let go: less than 0 on one that hangs open, whose first and last corners round it are its edges. */
struct Corner { at: vec3f, ink: f32 }
/** A film of a flood keeps two things in its ink: how much there is, up to `FULL`, and in how many fifteenths its lip glows there. */
const FULL = 3.9;
fn told_( ink: f32, glows: f32 ) -> f32 { return clamp( ink, 1e-6, FULL ) + 4 * round( 15 * saturate( glows ) ); }
fn inkOf( told: f32 ) -> f32 { return abs( told ) - 4 * floor( abs( told ) / 4 ); }
fn glowOf( told: f32 ) -> f32 { return floor( abs( told ) / 4 ) / 15; }
/** The way it faces there, and how much it stops face on. */
struct Skin { faces: u32, thick: f32 }
/** The cells in which it shades itself: their low corner, and how wide one is, metres. */
struct Box { low: vec3f, cell: f32 }

/** Corners round a sheet, and along it, from what was let go first to what has just been. */
const ROUND = 32u;
const ALONG = 48u;
const CORNERS = ROUND * ALONG;
/** As it is drawn it has one more round it: the first again where it closes, the last again where it hangs open, so that nothing lies between. */
const DRAWN_ = ROUND + 1;
fn cornerOf( first: u32, i: u32, j: u32, open: bool ) -> u32 { return first + j * ROUND + select( i % ROUND, min( i, ROUND - 1 ), open ); }
/** Places along a sheet at which light is asked for. */
const ASKS = 4u;
const ASKS_FROM = 4u;
const ASKS_EACH = 13u;
const CELLS_ = 48u;

/** How far ahead it turns light where it is thin. */
const AHEAD = 0.45;
/** Slices from the nearest of it to the farthest, in which each pixel knows how much of it lies before what. */
const SLICES = 8.0;
