// grade.wgsl: develops a picture of the sky's light as a camera would, and to the chosen look (Tone.ts tells what the numbers mean).
//
// `shrink_light`, `shrink` and `spread` make what the lens scatters: three wide glows. `finish` holds the glare back and sets the exposure and the
// colours, in the light itself ( `exposed` ), adds the glows, bends the light to what a screen can show and has the last word on contrast and white;
// `show` does the same for a screen of eight bits. All of a pixel is done in one go: a picture as large as a screen is dear to write down and read again.

struct Numbers {
	right: vec4f, up: vec4f, ahead: vec4f,	// half the picture's breadth and height at distance 1, and where it looks; right.w: how soft its darks are, 0 to 1; ahead.w: which grain, 0 to 63
	size: vec2u,
	held: f32,			// 1 to hold the glare back
	unit: f32,			// how much light the picture counts as 1
	sun: vec4f,			// where it stands
	gain: vec4f,		// the balance of the colours, the exposure and the unit in it; w: bloom
	rods: vec4f,		// w: own
	night: vec4f,		// from, to, keen, dusk
	blues: vec4f,		// cyan, deep, pale, gold
	white: vec4f,		// w: contrast
	darks: vec4f,		// what the darks lean to; w: how much colour is left
	lights: vec4f,		// what the lights lean to; w: how much of a blue's
	print: vec4f,		// how hard the print is, about which brightness, how bright its black is, and how much more light the darks are given
};
struct Blur { way: vec2i, sigma: f32, block: u32 };

@group( 0 ) @binding( 0 ) var<uniform> D: Numbers;
@group( 0 ) @binding( 1 ) var picture: texture_2d<f32>;		// light; w: 1 where there is sky
@group( 0 ) @binding( 2 ) var keeps: texture_2d<f32>;		// glare.wgsl
@group( 0 ) @binding( 3 ) var edge: sampler;
@group( 0 ) @binding( 4 ) var out: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 5 ) var<uniform> B: Blur;
@group( 0 ) @binding( 6 ) var glow0: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var glow1: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var glow2: texture_2d<f32>;
@group( 0 ) @binding( 10 ) var screen: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 9 ) var<storage, read_write> parts: array<vec4f>;	// sums over squares of the picture: the light of the sky as it is exposed, w: how many pixels

const LIGHT = vec3f( 0.2126, 0.7152, 0.0722 );
const SQUARE = 32u;

fn kept( g: vec2u ) -> f32 {

	if ( D.held == 0.0 ) { return 1.0; }

	let q = ( vec2f( g ) + 0.5 ) / vec2f( D.size ) * 2.0 - 1.0;
	let d = normalize( D.ahead.xyz + q.x * D.right.xyz - q.y * D.up.xyz );
	let high = degrees( asin( clamp( d.z, - 1.0, 1.0 ) ) );
	let off = abs( atan2( D.sun.x * d.y - D.sun.y * d.x, D.sun.x * d.x + D.sun.y * d.y ) );
	// the sea gives back what is held back over it. ( evenly past the horizon, and no lower than two degrees over it, where the air is dimmer
	// again: whatever stands before the horizon, a person or smoke, would show a line there )
	return textureSampleLevel( keeps, edge, vec2f( ( off * 60.0 / PI + 0.5 ) / 61.0, length( vec2f( high, 2.0 ) ) / 45.0 ), 0.0 ).x;

}

// The light of a place in the picture as the film gets it.
fn exposed( light: vec3f, g: vec2u ) -> vec3f {

	var a = max( light, vec3f( 0.0 ) ) * kept( g ) * D.gain.xyz;

	// at night
	let mean = max( ( a.x + a.y + a.z ) / 3.0, 1e-7 );
	let colour = 1.0 - min( a.x, min( a.y, a.z ) ) / max( max( a.x, max( a.y, a.z ) ), 1e-7 );
	let bright = mean * ( 1.0 + D.night.z * pow( colour, 8.0 ) );
	let f = D.rods.w * smoothstep( log( D.night.x ), log( D.night.y ), log( bright ) );
	// where coloured light begins, its own colour comes sooner than the light grows: without this the night's blue would sink there, and a dull edge run round it
	let least = a.z * D.rods.z * pow( min( D.night.x / bright, 1.0 ), 0.385 ) * smoothstep( 0.6, 0.8, colour );
	a *= mix( D.rods.xyz, vec3f( 1.0 ), f );
	a.z = max( a.z, least );
	a *= pow( max( dot( a, LIGHT ), 1e-7 ) / 0.5, D.night.w - 1.0 );

	// colours run into each other, so the brighter one is, the paler
	let y = dot( a, LIGHT );
	a += D.blues.z * y / ( y + 1.0 ) * ( y - a );
	return vec3f( max( a.x - D.blues.y * max( a.z - a.x, 0.0 ), a.x * 0.15 ), a.y + D.blues.x * max( a.z - a.y, 0.0 ), a.z );

}

// How bright the sky is, for the exposure: no place counts for more than a white card in the open and a half.
@compute @workgroup_size( 8, 8 )
fn measure( @builtin( global_invocation_id ) g: vec3u ) {

	let across = ( D.size.x + SQUARE - 1u ) / SQUARE;
	if ( any( g.xy * SQUARE >= D.size ) ) { return; }
	var sum = vec4f( 0.0 );
	for ( var j = 0u; j < SQUARE; j ++ ) { for ( var i = 0u; i < SQUARE; i ++ ) {

		let p = g.xy * SQUARE + vec2u( i, j );
		if ( any( p >= D.size ) ) { continue; }
		let c = textureLoad( picture, p, 0 );
		sum += vec4f( min( max( c.xyz, vec3f( 0.0 ) ) * kept( p ) * D.unit, vec3f( 1.5 ) ), 1.0 ) * step( 0.5, c.w );

	} }
	parts[ g.y * across + g.x ] = sum;

}

// The first glow's, straight from the light.
@compute @workgroup_size( 8, 8 )
fn shrink_light( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= textureDimensions( out ) ) ) { return; }

	let most = 60.0 / max( D.gain.xyz, vec3f( 1e-9 ) );
	var sum = vec3f( 0.0 );
	// ( a look at the corner that four pixels share tells the mean of them )
	for ( var j = 0u; j < B.block; j += 2u ) { for ( var i = 0u; i < B.block; i += 2u ) {

		let many = vec2f( min( vec2u( 2u ), B.block - vec2u( i, j ) ) );
		sum += many.x * many.y * min( textureSampleLevel( picture, edge, ( vec2f( g.xy * B.block + vec2u( i, j ) ) + 0.5 * many ) / vec2f( D.size ), 0.0 ).xyz, most );

	} }
	textureStore( out, g.xy, vec4f( min( exposed( sum / f32( B.block * B.block ), g.xy * B.block + B.block / 2u ), vec3f( 60.0 ) ), 1.0 ) );

}

@compute @workgroup_size( 8, 8 )
fn shrink( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= textureDimensions( out ) ) ) { return; }

	var sum = vec3f( 0.0 );
	for ( var j = 0u; j < B.block; j ++ ) { for ( var i = 0u; i < B.block; i ++ ) { sum += min( textureLoad( picture, g.xy * B.block + vec2u( i, j ), 0 ).xyz, vec3f( 60.0 ) ); } }
	textureStore( out, g.xy, vec4f( sum / f32( B.block * B.block ), 1.0 ) );

}

@compute @workgroup_size( 8, 8 )
fn spread( @builtin( global_invocation_id ) g: vec3u ) {

	let n = vec2i( textureDimensions( out ) );
	if ( any( vec2i( g.xy ) >= n ) ) { return; }

	var sum = vec4f( 0.0 );
	let far = i32( 3.0 * B.sigma + 0.5 );
	for ( var k = - far; k <= far; k ++ ) { sum += vec4f( textureLoad( picture, clamp( vec2i( g.xy ) + k * B.way, vec2i( 0 ), n - 1 ), 0 ).xyz, 1.0 ) * exp( - 0.5 * f32( k * k ) / ( B.sigma * B.sigma ) ); }
	textureStore( out, g.xy, vec4f( sum.xyz / sum.w, 1.0 ) );

}

// Yellow turned towards orange: a hue between red ( 0 ) and yellow ( 1 ) goes back by much times its square, one between yellow and
// green ( 2 ) less and less; what its light loses by that is mostly given back.
fn amber( x: vec3f, much: f32 ) -> vec3f {

	if ( much <= 0.0 || x.z > x.x || x.z > x.y ) { return x; }

	let hi = max( x.x, x.y );
	let c = max( hi - x.z, 1e-6 );
	let h = select( 2.0 - ( x.x - x.z ) / c, ( x.y - x.z ) / c, x.x >= x.y );
	let k = h - much * pow( select( 2.0 - h, h, h < 1.0 ), 2.0 );
	let y = vec3f( select( x.z + c * ( 2.0 - k ), hi, k <= 1.0 ), select( hi, x.z + c * k, k <= 1.0 ), x.z );
	return y * pow( max( dot( x, LIGHT ), 1e-6 ) / max( dot( y, LIGHT ), 1e-6 ), 0.6 );

}

// The last word on the colours, on what a screen shows ( Tone.ts `Print` ): every hue steps back toward one, blue most of all, and the darks and the
// lights each lean to a colour of their own, so a picture is of one piece whatever stands in it. The print is harder about a middle brightness.
fn printed( a: vec3f ) -> vec3f {

	let was = max( dot( a, LIGHT ), 1e-5 );
	let y = was * ( 1.0 + D.print.w * exp( - was / 0.2 ) );
	let blue = clamp( 3.0 * ( a.z - max( a.x, a.y ) ) / max( a.z, 1e-4 ), 0.0, 1.0 );
	// ( the light that the darks are given shows the colour of what stands there, and does not make more of the colour of the light that falls there )
	let c = ( a - was ) * pow( y / was, mix( 1.0, 0.3, D.right.w ) ) * D.darks.w * mix( 1.0, D.lights.w, blue );
	let hard = D.print.y * pow( y / D.print.y, D.print.x );
	// ( what would be brighter than white comes near it )
	let to = D.print.z + ( 1.0 - D.print.z ) * hard / ( 1.0 + max( hard - 0.85, 0.0 ) );
	let lean = mix( D.darks.xyz, D.lights.xyz, smoothstep( 0.05, 0.85, y ) );
	return clamp( to + c * min( to / y, 1.6 ) + 2.0 * min( to, 1.0 - min( to, 1.0 ) ) * ( lean - dot( lean, LIGHT ) ), vec3f( 0.0 ), vec3f( 1.0 ) );

}

fn finished( g: vec2u ) -> vec3f {

	// a lens is a little soft: a pixel has 0.72 of its own light and 0.14 of that of each side, across and down ( four looks between the pixels tell it )
	let q = ( vec2f( g ) + 0.5 ) / vec2f( D.size );
	let off = 0.2783 / vec2f( D.size );
	var a = vec3f( 0.0 );
	for ( var k = 0u; k < 4u; k ++ ) { a += 0.25 * textureSampleLevel( picture, edge, q + off * ( 2.0 * vec2f( f32( k & 1u ), f32( k >> 1u ) ) - 1.0 ), 0.0 ).xyz; }
	a = exposed( a, g );
	a = mix( a, 0.5 * textureSampleLevel( glow0, edge, q, 0.0 ).xyz + 0.3 * textureSampleLevel( glow1, edge, q, 0.0 ).xyz + 0.2 * textureSampleLevel( glow2, edge, q, 0.0 ).xyz, D.gain.w ) * 0.6;

	// Narkowicz's fit of the ACES curve, colour by colour: a deep blue stays deep
	a = clamp( a * ( 2.51 * a + 0.03 ) / ( a * ( 2.43 * a + 0.59 ) + 0.14 ), vec3f( 0.0 ), vec3f( 1.0 ) );
	a = select( 1.055 * pow( max( a, vec3f( 1e-9 ) ), vec3f( 1.0 / 2.4 ) ) - 0.055, 12.92 * a, a <= vec3f( 0.0031308 ) );
	// ( harder or softer about the middle. Under it a harder print goes down to black along a curve that is as steep there: along a straight line all that lies four stops under it
	// would be black, green and blue long before red. Where the airs of places lean the picture a softer one goes along it too )
	let line = 0.42 + ( a - 0.42 ) * D.white.w;
	let curve = 0.42 * pow( max( a, vec3f( 1e-9 ) ) / 0.42, vec3f( D.white.w ) );
	a = clamp( select( line, mix( max( line, curve ), curve, D.right.w ), a < vec3f( 0.42 ) ), vec3f( 0.0 ), vec3f( 1.0 ) );
	return printed( clamp( amber( a, D.blues.w ), vec3f( 0.0 ), vec3f( 1.0 ) ) ) * D.white.xyz;

}
@compute @workgroup_size( 8, 8 )
fn finish( @builtin( global_invocation_id ) g: vec3u ) { if ( all( g.xy < D.size ) ) { textureStore( out, g.xy, vec4f( finished( g.xy ), 1.0 ) ); } }

// A grain finer than a step of the screen's eight bits hides the steps ( evenly spread noise: Jimenez 2014 ).
@compute @workgroup_size( 8, 8 )
fn show( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= D.size ) ) { return; }
	let grain = fract( 52.9829189 * fract( dot( vec2f( g.xy ) + 5.588238 * D.ahead.w, vec2f( 0.06711056, 0.00583715 ) ) ) );
	textureStore( screen, g.xy, vec4f( finished( g.xy ) + ( grain - 0.5 ) / 255.0, 1.0 ) );

}
