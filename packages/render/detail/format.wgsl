// How built things lie in the graphics card's buffers (Pack.ts writes them).

struct Node {
	ball: vec4f,       // holds the balls of all groups under it: what their errors are measured from
	error: f32,        // the largest of theirs, metres; below 0: some of them are for one who stands outside the thing alone (Build.ts `outer`)
	first: u32,
	count: u32,        // how many children; what they are in the top eight bits
	hold: f32,         // how far from the ball's middle their triangles reach
}
const NODES = 0u;
const BLOCKS = 1u;
const PARTS = 2u;

struct Block {
	tight: vec4f,      // holds its triangles
	ball: vec4f,       // of the group it was made from
	error: f32,        // how far it lies from the finest; below 0: it is for one who stands outside the thing
	corner: u32,       // the first word of its corners
	triangle: u32,
	count: u32,        // from below: triangles 8 bits, corners 9, whether they are loose (packed.wgsl) 1, and the first of its thing's materials 14
	origin: vec3f,
	step: f32,
}

/** A part as it stands in its thing, or a thing or a part as it stands in the world. */
struct Place {
	a: vec4f,          // the rows of its matrix, which sizes all sides alike
	b: vec4f,
	c: vec4f,
	node: u32,         // the root of what stands there
	reach: f32,        // added to its corners' reach from the root
	light: f32,        // what their second tone is multiplied by
	thing: u32,        // its number, 20 bits; how much further than others it may lie from its finest, 4 bits ( heed.wgsl ); and in the upper eight how much of it is gone already, where something else takes its place: so many of its triangles are left out
}

/** A block to be drawn, and where it stands. */
struct Pick { place: u32, block: u32 }

const CORNER_WORDS = 6u;
const LOOSE_WORDS = 9u;
const MOST_TRIANGLES = 128u;
/** Blocks with no more triangles than this are drawn apart, since a draw takes as long for a triangle that is not there. */
const FEW_TRIANGLES = 88u;

fn trianglesIn( b: Block ) -> u32 { return b.count & 255; }
fn cornersIn( b: Block ) -> u32 { return ( b.count >> 8 ) & 511; }
fn isLoose( b: Block ) -> bool { return ( b.count & 0x20000 ) != 0; }
/** The material of a triangle, by its word. */
fn materialOf( b: Block, word: u32 ) -> u32 { return ( b.count >> 18 ) + ( word >> 24 ); }

fn sizeOf( p: Place ) -> f32 { return length( vec3f( p.a.x, p.b.x, p.c.x ) ); }
fn stands( p: Place, at: vec3f ) -> vec3f { let q = vec4f( at, 1 ); return vec3f( dot( p.a, q ), dot( p.b, q ), dot( p.c, q ) ); }
fn turned( p: Place, way: vec3f ) -> vec3f { return vec3f( dot( p.a.xyz, way ), dot( p.b.xyz, way ), dot( p.c.xyz, way ) ); }

/** A corner's sway where its part stands (Mesh.ts `CORNER.sway`), from two of its words. */
fn swayOf( p: Place, zs: u32, last: u32 ) -> vec3f { return vec3f( unpack2x16float( last ).x * sizeOf( p ) + p.reach, f32( ( zs >> 16 ) & 255 ) / 255, f32( zs >> 24 ) / 255 ); }
