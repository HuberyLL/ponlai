// needs: common.wgsl
// The light between things, kept in cells round the camera: a few levels, each twice as wide and
// twice as coarse as the one within it. A cell knows how much of a beam it stops along each axis, how
// much of its surface faces each way and what light that sends; probes, one for every two cells each
// way, know what arrives from everywhere. All of these are functions of a direction, kept as nine
// spherical harmonics. (Six sides in their place show the lit tops of leaves to one who looks up at
// them aslant.)

const CELLS = vec3u( 128, 64, 128 );
const PROBES = vec3u( 64, 32, 64 );
const LEVELS = 9u;
const OPEN = 32u;      // numbers in which a probe keeps what it sees of the sky's directions (skyopen.wgsl)
const FLOORS = 12u;    // the ground's light: a layer for each level, then the widest again, blended over ever wider squares
// What a probe holds, nine terms of each. The first four are fitted to half the sphere alone: there is
// no sky under the horizon, and nine terms that must also draw that step lose a fifth of what a wall
// receives. They hold only for directions that go up; for BELOW, turn the direction round.
const SKY = 0u;       // the sky as the high things leave it, and the mist before it; w of the first term: whether the probe stands free
const LOW = 1u;       // the light low things send; w: how much of the view they take
const HIGH_ = 2u;     // the light high things send; w: how much of the view they take
const BELOW = 3u;     // the light from below; w: how much of the ground is hidden
const WHOLE = 4u;     // the light all things send from everywhere, without the sky; w of the first term: how much of the sun is seen there
const ALL = 5u;       // and with it, for the mist; w: what part of the sky is seen, fitted to the upper half alone

/** Where the levels stand (levels.wgsl), each a window that glides over a grid fixed in the world. */
struct Volume {
	levels: array<vec4f, LEVELS>,     // the low corner of each and the size of its cells, metres
	turns: array<vec4u, LEVELS>,      // the number of that corner's cell in the world, as far as the store is wide
	begins: array<vec4f, LEVELS>,     // from where to where it is asked, in cells from that corner: no farther than it is filled, and
	ends: array<vec4f, LEVELS>,       // just so far round the camera, or its edge would be seen to jump each time the window does
	mapped: vec4f,                    // xy: round which place, along x and z, and z: how far the sky's own maps hold everything (sky.wgsl)
}

/** Some of a level's cells, whose light goes on: the first of them, counted from the window's low corner, and how many there are
 * each way. A probe stands for two of them each way. `brightest`: the brightest light, over which sums are told in whole numbers. */
struct Part { level: u32, brightest: f32, first: vec3u, many: vec3u }
/** And of a level's ground: where its first spot lies, how wide each is, the ground's colour, or white where a map tells it that
 * reaches `half` metres each way from the middle of the world (soil.wgsl). `layer`: where what is found is laid. */
struct Patch { corner: vec2f, cell: f32, layer: u32, soil: vec3f, level: u32, first: vec2u, many: vec2u, half: f32 }

/** The number of a cell in a box as large as a level, while such a box is counted. */
fn boxAt( c: vec3u ) -> u32 { return ( c.z * CELLS.y + c.y ) * CELLS.x + c.x; }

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

/** What a card that faces a direction gathers of each term. */
const CARD = array<f32, 9>( 3.141593, 2.094395, 2.094395, 2.094395, 0.785398, 0.785398, 0.785398, 0.785398, 0.785398 );

// A cell's nine terms in few words: the first in full, the others as parts of it. No part is larger
// than the square root of 5, which is what a single direction has.
const PART = 2.2361;
const LIGHT_WORDS = 7u;    // three colours
const FACE_WORDS = 3u;     // one number
// While they are summed up: numbers to a cell, in whole parts this small.
const SENT = 27u;
const FINE_LIGHT = 16777216.0;

fn packedLight( c: array<vec3f, 9> ) -> array<u32, 7> {

	let first = squeezed( c[ 0 ] );
	let whole = 1 / max( opened( first ) * PART, vec3f( 1e-12 ) );
	let a = c[ 1 ] * whole;
	let b = c[ 2 ] * whole;
	let d = c[ 3 ] * whole;
	let e = c[ 4 ] * whole;
	let f = c[ 5 ] * whole;
	let g = c[ 6 ] * whole;
	let h = c[ 7 ] * whole;
	let i = c[ 8 ] * whole;
	return array<u32, 7>( first, pack4x8snorm( vec4f( a, b.x ) ), pack4x8snorm( vec4f( b.yz, d.xy ) ), pack4x8snorm( vec4f( d.z, e ) ), pack4x8snorm( vec4f( f, g.x ) ), pack4x8snorm( vec4f( g.yz, h.xy ) ), pack4x8snorm( vec4f( h.z, i ) ) );

}

fn unpackedLight( w: array<u32, 7> ) -> array<vec3f, 9> {

	let first = opened( w[ 0 ] );
	let whole = first * PART;
	let a = unpack4x8snorm( w[ 1 ] );
	let b = unpack4x8snorm( w[ 2 ] );
	let c = unpack4x8snorm( w[ 3 ] );
	let d = unpack4x8snorm( w[ 4 ] );
	let e = unpack4x8snorm( w[ 5 ] );
	let f = unpack4x8snorm( w[ 6 ] );
	return array<vec3f, 9>( first, whole * a.xyz, whole * vec3f( a.w, b.xy ), whole * vec3f( b.zw, c.x ), whole * c.yzw, whole * d.xyz, whole * vec3f( d.w, e.xy ), whole * vec3f( e.zw, f.x ), whole * f.yzw );

}

/** How much surface faces each way, in faces of the cell. */
fn packedFaces( c: array<f32, 9> ) -> array<u32, 3> {

	let first = pack2x16float( vec2f( c[ 0 ], 0 ) );
	let whole = 1 / max( unpack2x16float( first ).x * PART, 1e-12 );
	return array<u32, 3>( first, pack4x8snorm( vec4f( c[ 1 ], c[ 2 ], c[ 3 ], c[ 4 ] ) * whole ), pack4x8snorm( vec4f( c[ 5 ], c[ 6 ], c[ 7 ], c[ 8 ] ) * whole ) );

}

fn unpackedFaces( w: array<u32, 3> ) -> array<f32, 9> {

	let first = unpack2x16float( w[ 0 ] ).x;
	let a = unpack4x8snorm( w[ 1 ] ) * first * PART;
	let b = unpack4x8snorm( w[ 2 ] ) * first * PART;
	return array<f32, 9>( first, a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w );

}
