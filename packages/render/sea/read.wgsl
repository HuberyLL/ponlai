// read.wgsl: reads the wave tiles (maps.wgsl) at a place of the still water, down to the finest length asked for.
// A cubic B-spline, so that a slope has no steps where a tile is magnified. The weights are worked out here, not by the texture
// unit, whose eight bits of fraction would show as facets in a mirror.
//!use common.wgsl

const TILES: u32 = 5u;

struct Sea {
	tile: array<vec4f, 5>,	// side, angle, share here, slack
	n: f32,
	levels: f32,
	a: f32,
	b: f32,
};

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
