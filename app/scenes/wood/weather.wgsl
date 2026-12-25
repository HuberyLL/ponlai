// needs: common.wgsl
// The weather the wood stands in: how it rains, how wet that has left things, where water stands
// (Weather.ts).
struct Weather {
	falls: vec3f,     // how fast a middling drop falls and which way, metres a second
	hard: f32,        // how hard it rains: 0 not at all, 1 a downpour
	wet: f32,         // how wet what lies open is: up to 0.6 water soaks in, then it stands on things as a film
	shelter: f32,     // how much less of it what stands under a crown or a leaf has got
	time: f32,        // seconds
	across: f32,      // texels across the picture of the pools; 0: there are none
	corner: vec2f,    // where the first of them lies, and how far apart they are, metres
	gap: f32,
	turn: f32,        // which frame of a picture it is
	ends: vec2f,      // from which second to which the rain dies out
}

@group( 0 ) @binding( 25 ) var<uniform> weather: Weather;
@group( 0 ) @binding( 26 ) var pools: texture_2d<f32>;      // how high water stands at a place, metres, and a little past its shore; far below the ground where none is near

const NO_WATER = - 1000.0;

/** How hard it rains at a second. */
fn rainAt( time: f32 ) -> f32 { return weather.hard * ( 1 - smoothstep( weather.ends.x, weather.ends.y, time ) ); }

/** How high the water stands at a place. */
fn waterAt( p: vec3f ) -> f32 {

	let i = vec2i( floor( ( p.xz - weather.corner ) / weather.gap + 0.5 ) );
	if ( any( i < vec2i( 0 ) ) || any( i >= vec2i( i32( weather.across ) ) ) ) { return NO_WATER; }
	return textureLoad( pools, i, 0 ).x;

}
