// needs: common.wgsl
// How neighbouring pixels share what they ask, of the sky's maps first: each asks one direction in eight, its neighbours
// the others (glances.wgsl), and each then takes what those round it found that lie on the same thing
// (skylent.wgsl). Only how much is let through is lent, never light: each pixel lights itself, by its own normal
// and its own colour. Nothing is kept from one picture to the next, so nothing trails or crawls.

/** One in so many directions is asked by each pixel. */
const SHARES = 8u;

/** The part that a pixel asks: any eight by four pixels hold every part four times. */
fn shareOf( pixel: vec2u, turn: u32 ) -> u32 { return ( ( pixel.x & 3 ) + 4 * ( pixel.y & 1 ) + turn * 3 ) & 7; }

/** The j-th direction of a part. Those of one part lie far from one another. */
fn askedBy( share: u32, j: u32 ) -> u32 { return j * SHARES + ( ( share + j * 3 ) & 7 ); }

/** A tree's leaves and twigs ask what is seen past everything, all others what is seen past the low things alone. */
fn isTree( kind: u32 ) -> bool { return ( kind & ( HIGH | SMALL ) ) == ( HIGH | SMALL ); }

/** So near, metres, or so many pixels, must what a neighbour shows lie for its answers to hold here as well. */
const LENT_FROM = 0.015;
const LENT_ACROSS = 2.0;

/** The same so far before the eye. */
fn lentFrom( eye: Eye, ahead: f32 ) -> f32 { return max( LENT_FROM, LENT_ACROSS * 2 * length( eye.up.xyz ) / eye.up.w * ahead ); }

/** How much a neighbour's answers count. `to`: the way to what it shows; `faces`: how the surface here lies: what goes on in the same plane counts as near by, however slantwise it is seen. */
fn lends( to: vec3f, faces: vec3f, wide: f32 ) -> f32 {

	let over = 4 * dot( to, faces );
	return exp( - min( dot( to, to ), over * over ) / ( wide * wide ) );

}

/** A number from 0 to 1 that lies evenly between those of the others in any four by four pixels (Bayer, 1973). `chance`: where in its sixteenth. */
fn evenIn( pixel: vec2u, chance: f32 ) -> f32 {

	let a = pixel.x ^ pixel.y;
	let b = pixel.y;
	return ( f32( ( ( a & 1 ) << 3 ) | ( ( b & 1 ) << 2 ) | ( a & 2 ) | ( ( b >> 1 ) & 1 ) ) + chance ) / 16;

}

/** What a pixel lends of the light that would come from the open sky: how much of it its directions find, and how much they would; whether it asked as a tree's. 0: nothing is there. */
fn sharesAs( both: vec2f, tree: bool ) -> u32 { return ( pack2x16unorm( clamp( both / 4, vec2f( 0 ), vec2f( 1 ) ) ) & ~ 1u ) | select( 0u, 1u, tree ) | 65536u; }

/** Whether the sky is seen in one direction, in four bits: 15 where no map tells. */
fn lentAs( v: f32 ) -> u32 { return select( u32( v * 14 + 0.5 ), 15, v < 0 ); }
