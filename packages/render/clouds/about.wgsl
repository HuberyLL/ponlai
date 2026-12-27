// about.wgsl: what is known of a block of a net as a whole.

struct About {
	seen: vec2u,		// a bit for each of its 64 grains: whether it was seen to hold cloud in its last visits
	before: vec2u,		// and in as many before those
	since: u32,			// the frame in which it came into the net
	pad0: u32,
	pad1: u32,
	pad2: u32,
};

// The thickest cell of a grain and right beside it, g/m3, in 8 bits, and never less than it is ( crest.wgsl ).
const THICKEST = 16.0;
fn crest_told( most: f32 ) -> u32 { return min( u32( ceil( 255.0 * sqrt( most / THICKEST ) ) ), 255u ); }
fn crest_of( told: u32 ) -> f32 { return f32( told * told ) * ( THICKEST / 65025.0 ); }
