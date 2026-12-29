// needs: common.wgsl
// What a pixel of a living body tells the light beside its colour, its roughness and the way it faces, as words of a few numbers each: what they mean depends on what it is, skin,
// eye, hair or something worn ( common.wgsl ). How the light answers them: bodysends.wgsl. Whoever draws a body packs them with the functions here; skin, eyes and what is
// worn have three words of 16 bits and one more that holds the way the surface faces on the whole, hair has four words of 32.

/** So much film over skin is the most that can be told; the same of what the pigment in a hair takes a radius; and of the strength of a worn thing's gloss straight on. */
const FILM_FULL = 2.0;
const TAKES_FULL = 10.0;
const GLOSS_FULL = 0.0674;

fn two8( a: f32, b: f32 ) -> u32 { return pack4x8unorm( vec4f( a, b, 0, 0 ) ); }

/** A direction on the eight sides of an octahedron laid flat, y up, and back ( common.wgsl `unfolded` ). */
fn foldedUp( n: vec3f ) -> vec2f {

	let p = n.xz / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return select( p, ( 1 - abs( p.yx ) ) * select( vec2f( -1 ), vec2f( 1 ), p >= vec2f( 0 ) ), n.y < 0 );

}
fn unfoldedUp( e: vec2f ) -> vec3f {

	var n = vec3f( e.x, 1 - abs( e.x ) - abs( e.y ), e.y );
	let t = max( - n.y, 0 );
	n.x += select( t, - t, n.x >= 0 );
	n.z += select( t, - t, n.z >= 0 );
	return normalize( n );

}

/** The way a surface faces without its relief: coarsely in the word that every solid has for its triangle, and what that leaves over. */
fn coarseOf( e: vec2f ) -> vec2f { return round( clamp( e, vec2f( -1 ), vec2f( 1 ) ) * 127 ) / 127; }
fn finerOf( e: vec2f ) -> u32 {

	let left = vec2u( clamp( ( e - coarseOf( e ) ) * 127 + 0.5, vec2f( 0 ), vec2f( 1 ) ) * 15 + 0.5 );
	return left.x | ( left.y << 4 );

}
fn smoothOf( words: vec4u ) -> vec3f {

	let left = vec2f( vec2u( ( words.w >> 8 ) & 15, ( words.w >> 12 ) & 15 ) ) / 15 - 0.5;
	return unfoldedUp( unpack4x8snorm( words.x ).xy + left / 127 );

}

/** `own`: what of the sun's light reaches it past its own body; `clear`: how much of what it mirrors lies clear of that; `thin`: how much light comes through; `film`: how strongly the film
 * over it shines, and `coat` how rough that is; `n`: the way it faces without its relief. */
fn skinWords( own: f32, clear: f32, thin: f32, film: f32, coat: f32, n: vec3f ) -> vec3u { return vec3u( two8( own, clear ), two8( thin, film / FILM_FULL ), two8( coat, 0 ) | ( finerOf( foldedUp( n ) ) << 8 ) ); }

/** `glint`: what of the sun is seen in it, `shade`: what of its light reaches the colour; `dish`: the way that faces, which lies hollow behind the cornea. */
fn eyeWords( glint: f32, shade: f32, dish: vec3f ) -> vec3u { return vec3u( two8( glint, shade ), pack4x8snorm( vec4f( foldedUp( dish ), 0, 0 ) ) & 0xffff, 0 ); }

/** `own`: as for skin; `milky`: how much of it lets light in that comes out again round its edges; `clear`: and how much is so thin that it comes out on every side; `f0`: what its gloss
 * turns back straight on. */
fn wornWords( own: f32, milky: f32, clear: f32, f0: f32 ) -> vec3u { return vec3u( two8( own, milky ), two8( clear, f0 / GLOSS_FULL ), 0 ); }

/** What a strand of hair tells. */
struct Strand {
	along: vec3f,      // the way it runs
	onward: f32,       // how much more light comes through the hair than one strand lets through by itself, 1 to 2
	shares: vec3f,     // what of the sun gets to it: for the light off its surface, for the light that goes through it, and by way of the other strands
	among: f32,        // how much it lies among others
	takes: vec3f,      // what its pigment takes of light on a way as long as its radius
	white: f32,        // how many of the hairs that it stands for have lost theirs
	mass: vec3f,       // the colour of the hair round it
	lobe: f32,         // how broad the light off its surface spreads along it, radians
}
fn hairWords( s: Strand ) -> vec4u {

	let way = vec2u( ( foldedUp( s.along ) * 0.5 + 0.5 ) * 4095 + 0.5 );
	return vec4u( way.x | ( way.y << 12 ) | ( u32( clamp( s.onward - 1, 0, 1 ) * 255 + 0.5 ) << 24 ), pack4x8unorm( vec4f( s.shares, s.among ) ), pack4x8unorm( vec4f( sqrt( s.takes / TAKES_FULL ), s.white ) ), pack4x8unorm( vec4f( sqrt( s.mass ), s.lobe ) ) );

}
fn strandOf( words: vec4u ) -> Strand {

	let way = vec2f( vec2u( words.x & 4095, ( words.x >> 12 ) & 4095 ) ) / 4095 * 2 - 1;
	let a = unpack4x8unorm( words.y );
	let b = unpack4x8unorm( words.z );
	let c = unpack4x8unorm( words.w );
	return Strand( unfoldedUp( way ), 1 + f32( words.x >> 24 ) / 255, a.xyz, a.w, b.xyz * b.xyz * TAKES_FULL, b.w, c.xyz * c.xyz, c.w );

}
