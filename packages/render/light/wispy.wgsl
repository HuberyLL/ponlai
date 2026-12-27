// needs: common.wgsl, floor.wgsl, mist.wgsl, vapour.wgsl
// What hangs in the air before the eye where vapour drifts (vapour.wgsl): stands in for evenly.wgsl.

const STEPS_OF_VAPOUR = 16u;

/** How much of it lies before each of so many steps along the pixel's ray, and before the first mist. */
var<private> lies: array<f32, 17>;
var<private> mistFrom: f32;

fn hangsFrom( eye: Eye, d: vec3f, metres: f32, shake: f32 ) -> vec2f {

	let span = vapourSpan( eye.at.xyz, d, metres );
	mistFrom = spanSeen( eye, d, metres ).x;
	if ( span.x >= span.y ) { return span; }
	let step = ( span.y - span.x ) / f32( STEPS_OF_VAPOUR );
	lies[ 0 ] = 0;
	for ( var i = 0u; i < STEPS_OF_VAPOUR; i ++ ) { lies[ i + 1 ] = lies[ i ] + vapourAt( eye.at.xyz + d * ( span.x + ( f32( i ) + shake ) * step ) ) * step; }
	return span;

}

fn hangsAt( p: vec3f, t: f32, span: vec2f ) -> f32 {

	let q = clamp( ( t - span.x ) / ( span.y - span.x ), 0, 0.9999 ) * f32( STEPS_OF_VAPOUR );
	let i = u32( q );
	return vapourAt( p ) * exp( - mix( lies[ i ], lies[ i + 1 ], fract( q ) ) - mist.thick * max( t - mistFrom, 0 ) );

}

fn hangsWhite() -> vec3f { return vapourWhite(); }
