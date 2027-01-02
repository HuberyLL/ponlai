// needs: common.wgsl ( of the light ), `SINKS` ( water/Liquids.ts )
// What a pixel of the world shows, as the light asks it: the stand-in for render/light/faces.wgsl. What it is stands in the fourth
// number of `moves`: 0 the ground, 1 grass, from 2 to 2.45 a far plant ( frame.wgsl `FAR_PLANT` ), from 3 on what the things are made of, from 1539 on what the guests are, 1571 the ground under a puddle. What lies farther off than
// this light goes, or deep under water, is as if it were not there: light.wgsl lights it.
@group( 0 ) @binding( 3 ) var moves: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var rests: texture_2d<u32>;                    // of a thing: the way its triangle faces, and how far the wind has brought it ( settle.wgsl )
@group( 0 ) @binding( 24 ) var<uniform> whats: array<vec4f, 1572>;        // of each of those: its kind ( common.wgsl ), what part of it is glossy, and how strong its gloss is

@group( 0 ) @binding( 4 ) var colours: texture_2d<f32>;
@group( 0 ) @binding( 25 ) var fronts: texture_depth_2d;                 // how deep the picture is with the water before it
@group( 0 ) @binding( 26 ) var sunken: texture_2d<f32>;                  // what of the lamp's light comes down through that, and how deep it is ( sunken.wgsl )

const REACHES_TO = 400.0;
/** From here on that number says that the pixel tells of itself what it is, for no other is made of the same ( guests/writes.wgsl ): then `moves` holds how it glows, and `rests` its kind and how it shines. */
const SAYS_ITSELF = 1700.0;
/** from here on what a pixel shows is a guest's */
const GUESTS_FROM = 1538.5;
/** Whether it is a thing or a guest, that has told the way its triangle faces and how far the wind has brought it. */
fn standsAlone( what: f32 ) -> bool { return what > 2.5 && what < 1570.5; }
/** How much of a pixel wears a film of rain: where it has rained, which the fourth number of `eye.jitter` says, nothing else is as smooth ( rain/rained.wgsl ). */
fn filmed( rough: f32 ) -> f32 { return smoothstep( 0.4, 0.19, rough ) * step( 0.001, rough ) * eye.jitter.w; }

fn kindAt( pixel: vec2u ) -> vec4u {

	let far = textureLoad( depth, pixel, 0 );
	if ( far * REACHES_TO < eye.at.w || ( textureLoad( fronts, pixel, 0 ) > far && abs( textureLoad( sunken, pixel, 0 ).a ) > SINKS ) ) { return vec4u( 0 ); }
	let which = textureLoad( moves, pixel, 0 ).w;
	if ( which > SAYS_ITSELF ) { let own = textureLoad( rests, pixel, 0 ); return vec4u( ( own.y & 255 ) + 1, own.y >> 8, own.z & 255, 0 ); }
	let what = whats[ u32( which + 0.5 ) ];
	let kind = u32( what.x );
	// ( a living body tells its own gloss, and an eye is as smooth as water when it is dry )
	let film = select( filmed( textureLoad( colours, pixel, 0 ).a ), 0.0, ( kind & BODY ) > 0 );
	return vec4u( ( ( kind & 255 ) | ( kind & BODY ) ) + 1, u32( mix( what.y, 1.0, film ) * 255 + 0.5 ), ( kind >> 8 ) & 255, 0 );

}
/** The way its own triangle faces: that of the ground, of grass and of a far tree is not told apart from how its surface does. */
fn flatAt( pixel: vec2u ) -> vec3f {

	if ( standsAlone( textureLoad( moves, pixel, 0 ).w ) ) { return unfolded( unpack4x8snorm( textureLoad( rests, pixel, 0 ).x ).xy ).xzy; }
	return unfolded( textureLoad( facing, pixel, 0 ).xy ).xzy;

}
