// stock.wgsl: the clouds' shapes at hand. What shape.wgsl says of a place takes a great many looks into the book and the eddies; a sky
// that is seen live has no time to ask it for every step of every look. So the shapes are worked out beforehand, in bricks of 16
// cells a side, wherever looks go and as finely as they go there ( bake.wgsl ), and a look reads one number.
//
// There are several shelves of bricks, one for each size of cell, each twice as coarse as the one before; the farther off a place, the
// coarser the shelf it is asked from. A shelf is a box of bricks round the eye that rides on the air: of each brick the table knows where it
// lies in the stock, or that it holds no cloud, or that it was never asked for, and when it was worked out. The rows of small clouds go with a
// wind of their own, so they have shelves of their own that go with them. ( The wisps of ice are thin and everywhere: they are in no brick,
// and a look asks for them where it goes, glance.wgsl. ) A brick shares its last layer of cells with the next.
//
// Two numbers are kept of every cell: how much cloud its shape has there, below zero how far from having any, and how many times that it
// holds. Between two cells each is blended by itself, so the edge stays where the shape has it, however fast the cloud thickens behind it.

const SHELVES = 8u;				// of each kind of cloud that is kept here: what the air carries, and the rows
const KINDS = 2u;
const FILLED = 15.0;			// cells of a brick that are its own
const FINEST = 5.0;				// m: a cell of the first shelf
const MISSING = 0u;				// what the table says of a brick that nobody asked for yet
const NOTHING = 1u;				// and of one without cloud; from 2 on its place in the stock
const PATIENT = 8.0;			// a brick without cloud may stand so many times as long: the nets tell when any is to come ( glance.wgsl )
const STATE = 0x3ffffu;			// the bits that say it; ten more tell which of the many bricks it is that come to lie in the same place of the table

struct Shelf {
	lo: vec3f,			// m, the corner of its first brick
	size: f32,			// m, a brick's side
	corner: vec2i,		// which bricks of its air these are, from the first on
	first: u32,			// where it begins in the table
	wide: u32,			// bricks each way, a power of two
	rows: u32,			// and how many up
	pad0: u32,
	pad1: u32,
	pad2: u32,
};
struct Stock {
	shelves: array<Shelf, 16>,
	slots: vec3u,		// bricks of the stock each way
	frame: u32,
	heights: vec4f,		// m, between which rows are looked for, and between which ice; nowhere if the second is not over the first
	finer: vec4f,		// by kind: so many shelves farther on than its step tells a look asks
	sees: vec4f,		// how large what a brick shows still is, against its cells
	stays: vec4f,		// how many frames a brick of the first shelf stays as it is, by kind, the next twice as long; and how many any of them does while weather may change
	parts: vec4u,		// how many sheets ride on the air, how many are rows and how many are ice, one kind after the other
};
struct Slot {
	home: u32,			// one more than the place in the table that it belongs to; 0 if none
	seen: atomic<u32>,	// the last frame in which a look came by
	parts: vec2u,		// a bit for each of its 64 parts, 4 cells a side: whether there is cloud in it
};
@group( 0 ) @binding( 33 ) var<uniform> S: Stock;
@group( 0 ) @binding( 34 ) var<storage, read> table: array<vec2u>;
@group( 0 ) @binding( 35 ) var<storage, read_write> homes: array<Slot>;
@group( 0 ) @binding( 40 ) var stock: texture_3d<f32>;

fn corner_of( slot: u32 ) -> vec3u { return vec3u( slot % S.slots.x, ( slot / S.slots.x ) % S.slots.y, slot / ( S.slots.x * S.slots.y ) ) * 16u; }

// Which of the bricks it is that come to lie in the same place of the table.
fn tag_of( brick: vec2i, wide: u32 ) -> u32 {

	let q = vec2u( brick >> vec2u( countTrailingZeros( wide ) ) ) & vec2u( 31u );
	return ( q.x | ( q.y << 5u ) ) << 18u;

}

const LEAST = - 0.6;			// g/m3, and how many from there to the most that is kept
const RANGE = 2.0;
const TIMES = 8.0;				// so many times what its shape has a cloud holds at most
fn kept( v: vec2f ) -> vec2f {

	// ( what is more than can be kept of the one goes into the other )
	let most = LEAST + RANGE;
	return vec2f( ( v.x - LEAST ) / RANGE, sqrt( min( v.y * max( v.x / most, 1.0 ) / TIMES, 1.0 ) ) );

}
fn told( x: vec2f ) -> f32 { return max( x.x * RANGE + LEAST, 0.0 ) * x.y * x.y * TIMES; }
