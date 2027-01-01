// needs: common.wgsl, still.wgsl, mist.wgsl, gloss.wgsl, faces.wgsl, shown.wgsl, bodies.wgsl, bodysends.wgsl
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

/**
 * Which one of so many a pixel asks: another than its neighbours, and another in the next picture. After four pictures they change places:
 * every other picture lies half a pixel to the side, and were it always the same ones that ask then, what is gathered of them all would
 * show the two halves apart, as stripes.
 */
fn inTurn( pixel: vec2u, all: u32 ) -> u32 { return ( pixel.x + pixel.y * 2 + choice.turn + choice.turn / 4 ) % all; }
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;

struct Thing {
	there: bool,
	kind: u32,
	copy: u32,         // 0: it does not glow
	place: vec3f,
	normal: vec3f,
	flat_: vec3f,      // the way its own triangle faces
	rest: Swayed,      // where it lies when nothing moves, and which way its triangle faces there
	by: vec3f,         // how far the wind has brought it from there, but for its flutter
	front: vec3f,
	through: vec3f,
	waxy: vec3f,       // the colour of its gloss
	shine: Gloss,
	beam: vec3f,       // what is left where it is of the light from far off, and of that from all round (shown.wgsl)
	round: vec3f,
	words: vec4u,      // of a living body: what else it tells ( bodies.wgsl )
}

/** What falls on a thing's front and on its back, over a white card's brightness times pi, and what its gloss sends to the eye. */
struct Lit { front: vec3f, back: vec3f, gloss: vec3f }

fn thingAt( pixel: vec2u ) -> Thing {

	var t: Thing;
	let what = kindAt( pixel );
	t.there = what.x > 0;
	if ( ! t.there ) { return t; }
	let shown = shownAt( pixel );
	let own = shown.front;
	let past = shown.through;
	t.kind = ( what.x - 1 ) | ( what.z << 8 );
	t.copy = what.w;
	t.place = eye.at.xyz + rayOf( eye, pixel ) * ( eye.at.w / textureLoad( depth, pixel, 0 ) );
	t.normal = shown.normal;
	t.flat_ = flatAt( pixel );
	t.rest = restAt( pixel, t.place, t.flat_, t.kind );
	t.by = broughtAt( pixel, t.rest.place, t.kind );
	t.beam = shown.beam;
	t.round = shown.round;
	t.front = own.rgb;
	t.through = past.rgb;
	let metal = ( t.kind & METAL ) > 0;
	t.waxy = select( vec3f( f32( what.y ) / 255 ), own.rgb, metal );
	if ( past.w > 0 ) {

		t.shine = glossOf( t.normal, normalize( eye.at.xyz - t.place ), own.w, past.w );
		if ( metal ) {

			t.shine.eta = 1000;
			t.shine.sent = 1;

		}

	}
	if ( ( t.kind & BODY ) > 0 ) {

		t.words = wordsAt( pixel, t.kind );
		bodied( &t, own.w );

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
	let span = spanSeen( eye, normalize( ray ), length( ray ) * eye.at.w / max( textureLoad( depth, pixel, 0 ), 1e-9 ) );
	return exp( - mist.thick * ( span.y - span.x ) );

}
