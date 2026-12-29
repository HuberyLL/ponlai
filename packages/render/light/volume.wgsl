// needs: common.wgsl
// The light between things, kept in cells round the camera: a few levels, each twice as wide and
// twice as coarse as the one within it. A cell knows how much of a beam it stops along each axis, how
// much of its surface faces each way and what light that sends; probes, one for every two cells each
// way, know what arrives from everywhere. All of these are functions of a direction, kept as nine
// spherical harmonics. (Six sides in their place show the lit tops of leaves to one who looks up at
// them aslant.)

const CELLS = vec3u( 128, 64, 128 );
const PROBES = vec3u( 64, 32, 64 );
/** So many levels from this one on are half as tall: wide as they are, all that stands on the land round them lies in that. The ninth is not, since it tells of whatever no other does. */
const FLAT = 5u;
const FLATS = 3u;
const LEVELS = 9u;      // the most there are (levels.wgsl `widest`)
const OPEN = 16u;      // numbers in which a probe keeps what it sees of the sky's directions (skyopen.wgsl)
const FLOORS = 12u;    // the ground's light: a layer for each level, then the widest again, blended over ever wider squares
// What a probe holds, nine terms of each. The first four are fitted to half the sphere alone: there is
// no sky under the horizon, and nine terms that must also draw that step lose a fifth of what a wall
// receives. They hold only for directions that go up; for BELOW, turn the direction round. Their terms are
// others than those of the whole sphere: `onHalf` turns the one into the other.
const SKY = 0u;       // the sky as the high things leave it, what those send, and the mist before it; w of the first term: whether the probe stands free
const LOW = 1u;       // the light low things send; w: how much of the view they take
const HIGH_ = 2u;     // the light high things send; w: how much of the view they take
const BELOW = 3u;     // the light that comes from below, but for the ground's own, which each place sees otherwise (shade.wgsl); w: how much of the ground is hidden
// (Of those four the terms that change over twice round the sphere, the last five, have the colour of the first. Only how bright they are is kept, as a part
// of the first, for all that a pixel asks together in one place: those rooms of SKY hold it for what is no tree, SKY, LOW, how much LOW hides and
// how much is hidden below, and those of HIGH_ for a tree, HIGH_, how much that hides, BELOW and how much is hidden there.)
const TWICE_ = SKY;
const TWICE_TREE = HIGH_;
const WHOLE = 4u;     // the light all things send from everywhere, without the sky; w of the first term: how much of the sun is seen there
const ALL = 5u;       // and with it, for the mist; w: what part of the sky is seen, in the terms of the upper half alone

/** Where the levels stand (levels.wgsl), each a window that glides over a grid fixed in the world. */
struct Volume {
	levels: array<vec4f, LEVELS>,     // the low corner of each and the size of its cells, metres
	turns: array<vec4u, LEVELS>,      // the number of that corner's cell in the world, as far as the store is wide
	begins: array<vec4f, LEVELS>,     // from where to where it is asked, in cells from that corner: no farther than it is filled, and
	ends: array<vec4f, LEVELS>,       // just so far round the camera, or its edge would be seen to jump each time the window does
	mapped: vec4f,                    // xy: round which place, along x and z, and z: how far the sky's own maps hold everything (sky.wgsl); w: how many levels there are
}

/** Some of a level's cells, whose light goes on: the first of them, counted from the window's low corner, and how many there are
 * each way. A probe stands for two of them each way. `brightest`: the brightest light, over which sums are told in whole numbers. */
struct Part { level: u32, brightest: f32, first: vec3u, many: vec3u }
/** And of a level's ground: where its first spot lies, how wide each is, the ground's colour, or white where a map tells it that
 * reaches `half` metres each way from the middle of the world (soil.wgsl). `layer`: where what is found is laid. */
struct Patch { corner: vec2f, cell: f32, layer: u32, soil: vec3f, level: u32, first: vec2u, many: vec2u, half: f32 }

/** The number of a cell in a box of so many each way. */
fn boxAt( c: vec3u, many: vec3u ) -> u32 { return ( c.z * many.y + c.y ) * many.x + c.x; }

/** A colour in 32 bits: nine for each and one exponent. */
fn squeezed( c: vec3f ) -> u32 {

	let v = clamp( c, vec3f( 0 ), vec3f( 65408 ) );
	let most = max( v.x, max( v.y, v.z ) );
	var e = max( - 16, i32( floor( log2( max( most, 1e-9 ) ) ) ) ) + 16;
	var unit = exp2( f32( e - 24 ) );
	if ( floor( most / unit + 0.5 ) >= 512 ) {

		unit *= 2;
		e += 1;

	}
	let q = vec3u( floor( v / unit + 0.5 ) );
	return q.x | ( q.y << 9 ) | ( q.z << 18 ) | ( u32( e ) << 27 );

}

fn opened( p: u32 ) -> vec3f { return vec3f( vec3u( p, p >> 9, p >> 18 ) & vec3u( 511 ) ) * exp2( f32( p >> 27 ) - 24 ); }

/** The nine terms of a direction. */
fn termsOf( d: vec3f ) -> array<f32, 9> {

	return array<f32, 9>( 0.282095, 0.488603 * d.y, 0.488603 * d.z, 0.488603 * d.x, 1.092548 * d.x * d.y, 1.092548 * d.y * d.z, 0.315392 * ( 3 * d.z * d.z - 1 ), 1.092548 * d.x * d.z, 0.546274 * ( d.x * d.x - d.y * d.y ) );

}

/** What the nine terms of a direction, or sums of them over directions that go up, are in nine others that have nothing in common over
 * the upper half of the sphere: Legendre's polynomials of the height from 0 to 1, and so on round it. (No sum of all nine draws other
 * things than one of these does: they only are told apart better, so that each can be kept by itself in few bits.) */
fn onHalf( t: ptr<function, array<vec4f, 9>> ) {

	let one = ( *t )[ 0 ] / 0.282095;
	let y = ( *t )[ 1 ] / 0.488603;
	let z = ( *t )[ 2 ] / 0.488603;
	let x = ( *t )[ 3 ] / 0.488603;
	let xy = ( *t )[ 4 ] / 1.092548;
	let yz = ( *t )[ 5 ] / 1.092548;
	let zz = ( *t )[ 6 ] / 0.315392;     // 3 z z - 1
	let xz = ( *t )[ 7 ] / 1.092548;
	let aside = ( *t )[ 8 ] / 0.546274;  // x x - y y
	let yy = ( 2 * one - zz - 3 * aside ) / 6;
	*t = array<vec4f, 9>( HALF * one, HALF * 3 * ( 2 * y - one ), HALF * 3 * z, HALF * 3 * x, HALF * 18.949 * ( xy - 0.375 * x ), HALF * 18.949 * ( yz - 0.375 * z ), HALF * 5 * ( 6 * ( yy - y ) + one ), HALF * 7.5 * xz, HALF * 1.875 * ( aside - zz ) );

}
const HALF = 0.398942;
/** A sum over directions of light times those is a term of that light by so much: then none is larger than the first. */
const HALVES = array<f32, 9>( 1, 0.333333, 0.333333, 0.333333, 0.140728, 0.140728, 0.2, 0.266667, 0.266667 );

/** What a card that faces a direction gathers of each term. */
const CARD = array<f32, 9>( 3.141593, 2.094395, 2.094395, 2.094395, 0.785398, 0.785398, 0.785398, 0.785398, 0.785398 );

/** No other term of light, or of surfaces, is larger than so many times the first: the most is what a single direction has. */
const PART = 2.2361;
const LARGEST = array<f32, 9>( 1, 1.7321, 1.7321, 1.7321, 1.9365, 1.9365, 2.2361, 1.9365, 1.9365 );

// While they are summed up: numbers to a cell, in whole parts this small.
const SENT = 27u;
const FINE_LIGHT = 16777216.0;

// A cell's nine terms in few words: the first in full, the others as parts of it. What a cell sends has one colour on the
// whole, and another on its other side at most: so the terms that change more than once round the sphere have the colour of the first.
const LIGHT_WORDS = 4u;    // the first; nine parts of seven bits, a colour for each of three terms; five of six, how bright the others are
const FACE_WORDS = 2u;     // one number for each term: the first in 16 bits, eight parts of six

/** A part from - 1 to 1 in so few bits that `most` is the largest number, laid `at` a bit; and back. */
fn bitsOf( v: f32, most: f32, at: u32 ) -> u32 { return ( u32( i32( round( clamp( v, - 1, 1 ) * most ) ) ) & ( u32( most ) * 2 + 1 ) ) << at; }
fn sevenAt( word: u32, at: u32 ) -> f32 { return f32( extractBits( bitcast<i32>( word ), at, 7 ) ) / 63; }
fn sixAt( word: u32, at: u32 ) -> f32 { return f32( extractBits( bitcast<i32>( word ), at, 6 ) ) / 31; }

fn packedLight( c: array<vec3f, 9> ) -> array<u32, 4> {

	let first = squeezed( c[ 0 ] );
	let own = opened( first );
	let whole = 1 / max( own * LARGEST[ 1 ], vec3f( 1e-12 ) );
	let y = c[ 1 ] * whole;
	let z = c[ 2 ] * whole;
	let x = c[ 3 ] * whole;
	var more: array<f32, 5>;
	for ( var k = 0u; k < 5; k ++ ) { more[ k ] = brightness( c[ 4 + k ] ) / max( brightness( own ) * LARGEST[ 4 + k ], 1e-12 ); }
	let last = bitsOf( more[ 4 ], 31, 0 );
	return array<u32, 4>( first,
		bitsOf( y.r, 63, 0 ) | bitsOf( y.g, 63, 7 ) | bitsOf( y.b, 63, 14 ) | bitsOf( z.r, 63, 21 ) | ( ( last & 7 ) << 28 ),
		bitsOf( z.g, 63, 0 ) | bitsOf( z.b, 63, 7 ) | bitsOf( x.r, 63, 14 ) | bitsOf( x.g, 63, 21 ) | ( ( last >> 3 ) << 28 ),
		bitsOf( x.b, 63, 0 ) | bitsOf( more[ 0 ], 31, 7 ) | bitsOf( more[ 1 ], 31, 13 ) | bitsOf( more[ 2 ], 31, 19 ) | bitsOf( more[ 3 ], 31, 25 ) );

}

/** All of a cell's light, each term by so much. */
fn lightIn( w: vec4u, show: ptr<function, array<f32, 9>> ) -> vec3f {

	let y = vec3f( sevenAt( w.y, 0 ), sevenAt( w.y, 7 ), sevenAt( w.y, 14 ) );
	let z = vec3f( sevenAt( w.y, 21 ), sevenAt( w.z, 0 ), sevenAt( w.z, 7 ) );
	let x = vec3f( sevenAt( w.z, 14 ), sevenAt( w.z, 21 ), sevenAt( w.w, 0 ) );
	let last = ( ( w.y >> 28 ) & 7 ) | ( ( ( w.z >> 28 ) & 7 ) << 3 );
	let more = sixAt( w.w, 7 ) * LARGEST[ 4 ] * ( *show )[ 4 ] + sixAt( w.w, 13 ) * LARGEST[ 5 ] * ( *show )[ 5 ] + sixAt( w.w, 19 ) * LARGEST[ 6 ] * ( *show )[ 6 ] + sixAt( w.w, 25 ) * LARGEST[ 7 ] * ( *show )[ 7 ] + sixAt( last, 0 ) * LARGEST[ 8 ] * ( *show )[ 8 ];
	return opened( w.x ) * ( ( *show )[ 0 ] + more + LARGEST[ 1 ] * ( y * ( *show )[ 1 ] + z * ( *show )[ 2 ] + x * ( *show )[ 3 ] ) );

}

/** How much surface faces each way, in faces of the cell. */
fn packedFaces( c: array<f32, 9> ) -> array<u32, 2> {

	let first = pack2x16float( vec2f( c[ 0 ], 0 ) );
	let own = max( unpack2x16float( first ).x, 1e-12 );
	var part: array<u32, 9>;
	for ( var k = 1u; k < 9; k ++ ) { part[ k ] = bitsOf( c[ k ] / ( own * LARGEST[ k ] ), 31, 0 ); }
	return array<u32, 2>( first | ( part[ 1 ] << 16 ) | ( part[ 2 ] << 22 ) | ( part[ 8 ] << 28 ), part[ 3 ] | ( part[ 4 ] << 6 ) | ( part[ 5 ] << 12 ) | ( part[ 6 ] << 18 ) | ( part[ 7 ] << 24 ) | ( ( part[ 8 ] >> 4 ) << 30 ) );

}

/** Those of a cell: x, all of them; y, each term by so much. */
fn facesIn( w: vec2u, show: ptr<function, array<f32, 9>> ) -> vec2f {

	let first = unpack2x16float( w.x ).x;
	let last = ( w.x >> 28 ) | ( ( w.y >> 30 ) << 4 );
	return vec2f( first, first * ( ( *show )[ 0 ] + sixAt( w.x, 16 ) * LARGEST[ 1 ] * ( *show )[ 1 ] + sixAt( w.x, 22 ) * LARGEST[ 2 ] * ( *show )[ 2 ] + sixAt( w.y, 0 ) * LARGEST[ 3 ] * ( *show )[ 3 ]
		+ sixAt( w.y, 6 ) * LARGEST[ 4 ] * ( *show )[ 4 ] + sixAt( w.y, 12 ) * LARGEST[ 5 ] * ( *show )[ 5 ] + sixAt( w.y, 18 ) * LARGEST[ 6 ] * ( *show )[ 6 ] + sixAt( w.y, 24 ) * LARGEST[ 7 ] * ( *show )[ 7 ] + sixAt( last, 0 ) * LARGEST[ 8 ] * ( *show )[ 8 ] ) );

}

/** The optical depth of a cell in eight bits: finer the less it stops, since a ray passes many that stop little. */
const DEEPEST = 6.503;     // ( - log 0.0015: settle.wgsl)
fn depthKept( depth: vec3f ) -> vec3f { return sqrt( clamp( depth / DEEPEST, vec3f( 0 ), vec3f( 1 ) ) ); }
fn depthTold( kept: vec3f ) -> vec3f { return kept * kept * DEEPEST; }
