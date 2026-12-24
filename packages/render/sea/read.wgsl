// read.wgsl: reads the wave tiles (maps.wgsl) at a place of the still water, down to the finest length asked for.
// A cubic B-spline, so that a slope has no steps where a tile is magnified. The weights are worked out here, not by the texture
// unit, whose eight bits of fraction would show as facets in a mirror.
//!use common.wgsl

const TILES: u32 = 5u;

struct Sea {
	// Side, angle, share here; the first two: how far the gusts have drifted, east and north; the others: their longest wave.
	// A share below nothing is that of a tile too fine for the points: the picture reads its slopes itself, at each pixel.
	tile: array<vec4f, 5>,
	n: f32,
	levels: f32,
	gust: f32,				// how uneven the wind is: the spread of ln( height ) of the short waves from patch to patch
	gusts: f32,				// the size of such a patch, in metres; how far they have drifted stands with the first two tiles
};

// A wind comes in gusts, and the short waves live only as long as it feeds them: here they stand high, a few steps on the water is
// all but smooth. The long ones have come from far and know nothing of it. The mean of their energy stays what it was.
fn gusty( S: Sea, x: vec2f ) -> f32 {

	if ( S.gust <= 0.0 ) { return 1.0; }
	let p = ( x - vec2f( S.tile[ 0 ].w, S.tile[ 1 ].w ) ) / S.gusts;
	let n = 0.8 * noise2( p, 61u ) + 0.5 * noise2( 2.3 * p + 7.1, 62u ) + 0.3 * noise2( 5.1 * p - 3.7, 63u );
	return exp( S.gust * clamp( n, - 2.5, 2.0 ) - S.gust * S.gust );

}

fn fed( t: u32, gust: f32 ) -> f32 {

	return select( select( 1.0, sqrt( gust ), t == 2u ), gust, t > 2u );

}

fn spline( f: f32 ) -> vec4f {

	let g = 1.0 - f;
	return vec4f( g * g * g, 3.0 * f * f * f - 6.0 * f * f + 4.0, 3.0 * g * g * g - 6.0 * g * g + 4.0, f * f * f ) / 6.0;

}

struct Wave { shape: vec4f, slope: vec4f };

fn tile_at( shape: texture_2d_array<f32>, slope: texture_2d_array<f32>, layer: u32, u: vec2f, level: u32 ) -> Wave {

	let n = i32( textureDimensions( shape, level ).x );
	let p = ( fract( u ) + 0.5 / f32( textureDimensions( shape ).x ) ) * f32( n ) - 0.5;
	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let x = spline( f.x );
	let y = spline( f.y );
	var w = Wave( vec4f( 0.0 ), vec4f( 0.0 ) );

	for ( var b = 0; b < 4; b ++ ) {

		for ( var a = 0; a < 4; a ++ ) {

			let q = ( i + vec2i( a - 1, b - 1 ) + 4 * n ) % n;
			let g = x[ a ] * y[ b ];
			w.shape += g * textureLoad( shape, q, layer, level );
			w.slope += g * textureLoad( slope, q, layer, level );

		}

	}

	return w;

}
