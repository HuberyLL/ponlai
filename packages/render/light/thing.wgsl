// needs: common.wgsl, still.wgsl, mist.wgsl, gloss.wgsl
// What each pixel shows, as the scene wrote it down without any light, and what of the light that falls
// on it goes to the eye. Every material goes through these same lines, whatever the light comes from.
// Declares its bindings itself.
struct Choice {
	first: u32,        // 1: starts the sum anew
	nearLevels: u32,   // how many levels the maps of the low things have
	glossOnly: u32,    // 1: the gloss alone
	turn: u32,         // which frame of a picture it is
}

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> choice: Choice;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var front: texture_2d<f32>;        // the colour it turns back; w: how rough it is
@group( 0 ) @binding( 4 ) var through: texture_2d<f32>;      // the colour it lets through; w: how strong its gloss is
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;       // the smooth normal and the triangle's own, folded
@group( 0 ) @binding( 6 ) var kind: texture_2d<u32>;         // what it is, 0: nothing; how much of it is glossy; how wide it is (common.wgsl `wideOf`); which one of the things that glow (`glowingAs`)

struct Thing {
	there: bool,
	kind: u32,
	copy: u32,         // 0: it does not glow
	place: vec3f,
	normal: vec3f,
	flat_: vec3f,      // the way its own triangle faces
	rest: Swayed,      // where it lies when nothing moves, and which way its triangle faces there
	front: vec3f,
	through: vec3f,
	waxy: vec3f,       // the colour of its gloss
	shine: Gloss,
}

/** What falls on a thing's front and on its back, over a white card's brightness times pi, and what its gloss sends to the eye. */
struct Lit { front: vec3f, back: vec3f, gloss: vec3f }

fn thingAt( pixel: vec2u ) -> Thing {

	var t: Thing;
	let shown = textureLoad( kind, pixel, 0 );
	t.there = shown.x > 0;
	if ( ! t.there ) { return t; }
	let f = textureLoad( facing, pixel, 0 );
	let own = textureLoad( front, pixel, 0 );
	let past = textureLoad( through, pixel, 0 );
	t.kind = ( shown.x - 1 ) | ( shown.z << 8 );
	t.copy = shown.w;
	t.place = eye.at.xyz + rayOf( eye, pixel ) * ( eye.at.w / textureLoad( depth, pixel, 0 ) );
	t.normal = unfolded( f.xy );
	t.flat_ = unfolded( f.zw );
	t.rest = rested( t.place, t.flat_, t.kind );
	t.front = own.rgb;
	t.through = past.rgb;
	let metal = ( t.kind & METAL ) > 0;
	t.waxy = select( vec3f( f32( shown.y ) / 255 ), own.rgb, metal );
	if ( past.w > 0 ) {

		t.shine = glossOf( t.normal, normalize( eye.at.xyz - t.place ), own.w, past.w );
		if ( metal ) {

			t.shine.eta = 1000;
			t.shine.sent = 1;

		}

	}
	return t;

}

/** What a thing sends to the eye of the light on it. */
fn sent( t: Thing, lit: Lit ) -> vec3f {

	let plain = ( t.front * lit.front * ( 1 - t.shine.taken ) + t.through * lit.back ) / PI;
	return select( plain, vec3f( 0 ), choice.glossOnly == 1 || ( t.kind & METAL ) > 0 ) + lit.gloss * t.waxy;

}

/** What the mist before a pixel leaves of the light it sends. */
fn leftOnTheWay( pixel: vec2u ) -> f32 {

	let ray = rayOf( eye, pixel );
	let span = spanInMist( eye.at.xyz, normalize( ray ), length( ray ) * eye.at.w / max( textureLoad( depth, pixel, 0 ), 1e-9 ) );
	return exp( - mist.thick * ( span.y - span.x ) );

}
