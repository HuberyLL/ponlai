// blended.wgsl: a picture read through its cubic spline by four readings: of the sixteen numbers round the place each four are one, for the texture unit weighs them
// ( Sigg and Hadwiger, "Fast third-order texture filtering", GPU Gems 2, chapter 20 ).
//!use common.wgsl

struct Blended {
	share: vec4f,		// how much the readings to the left and the right count, below and above
	at: vec4f,			// where they are, in cells of the picture from its corner: left and right, below and above
};

// p: the place in cells, the middle of the first at 0.
fn blended( p: vec2f ) -> Blended {

	let i = floor( p );
	let x = spline( p.x - i.x );
	let y = spline( p.y - i.y );
	let share = vec4f( x.x + x.y, x.z + x.w, y.x + y.y, y.z + y.w );
	return Blended( share, i.xxyy + vec4f( - 0.5, 1.5, - 0.5, 1.5 ) + vec4f( x.y, x.w, y.y, y.w ) / share );

}

// One of a tile's pictures, which goes on over and over; u: the place in tiles; n: how many cells it has along a side at the finest.
fn tiled( picture: texture_2d_array<f32>, over_and_over: sampler, layer: u32, u: vec2f, n: f32, level: u32 ) -> vec4f {

	let side = f32( textureDimensions( picture, level ).x );
	let b = blended( ( fract( u ) + 0.5 / n ) * side - 0.5 );
	let at = b.at / side;
	let l = f32( level );
	return b.share.z * ( b.share.x * textureSampleLevel( picture, over_and_over, at.xz, layer, l ) + b.share.y * textureSampleLevel( picture, over_and_over, at.yz, layer, l ) )
		+ b.share.w * ( b.share.x * textureSampleLevel( picture, over_and_over, at.xw, layer, l ) + b.share.y * textureSampleLevel( picture, over_and_over, at.yw, layer, l ) );

}
