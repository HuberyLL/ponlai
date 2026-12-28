// needs: common.wgsl ( of the light )
// What a pixel of the world shows, as the light asks it: the stand-in for render/light/faces.wgsl. What it is stands in the fourth
// number of `moves`: 0 the ground, 1 grass, 2 a far tree, from 3 on what the things are made of, from 131 on what the guests are. What lies farther off than
// this light goes is as if it were not there: light.wgsl lights it.
@group( 0 ) @binding( 3 ) var moves: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var facing: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var rests: texture_2d<u32>;                    // of a thing: the way its triangle faces, and how far the wind has brought it ( settle.wgsl )
@group( 0 ) @binding( 24 ) var<uniform> whats: array<vec4f, 163>;        // of each of those: its kind ( common.wgsl ), what part of it is glossy, and how strong its gloss is

const REACHES_TO = 400.0;
/** From here on that number says that the pixel tells of itself what it is, for no other is made of the same ( guests/writes.wgsl ): then `moves` holds how it glows, and `rests` its kind and how it shines. */
const SAYS_ITSELF = 500.0;

fn kindAt( pixel: vec2u ) -> vec4u {

	let far = textureLoad( depth, pixel, 0 );
	if ( far * REACHES_TO < eye.at.w ) { return vec4u( 0 ); }
	let which = textureLoad( moves, pixel, 0 ).w;
	if ( which > SAYS_ITSELF ) { let own = textureLoad( rests, pixel, 0 ); return vec4u( ( own.y & 255 ) + 1, own.y >> 8, own.z & 255, 0 ); }
	let what = whats[ u32( which + 0.5 ) ];
	let kind = u32( what.x );
	return vec4u( ( kind & 255 ) + 1, u32( what.y * 255 + 0.5 ), ( kind >> 8 ) & 255, 0 );

}
/** The way its own triangle faces: that of the ground, of grass and of a far tree is not told apart from how its surface does. */
fn flatAt( pixel: vec2u ) -> vec3f {

	if ( textureLoad( moves, pixel, 0 ).w > 2.5 ) { return unfolded( unpack4x8snorm( textureLoad( rests, pixel, 0 ).x ).xy ).xzy; }
	return unfolded( textureLoad( facing, pixel, 0 ).xy ).xzy;

}
