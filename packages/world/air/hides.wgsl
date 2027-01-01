// How much of a place is still seen past the clouds and the sea of clouds before it. heaven.wgsl lays both over the picture by these words, and
// whoever works out how a place looks asks them first whether anybody will see it.

/** m behind the face of a cloud: how far in a mountain that stands in one is lost in it */
const DEEP_IN = 400.0;
/** How much of what stands `stop` off a cloud hides that is `far` off and leaves `left`: little by little the more, the further behind the cloud's face it lies. */
fn lostPast( far: f32, left: f32, stop: f32 ) -> f32 { return ( 1 - exp( - ( stop - far ) / DEEP_IN ) ) * smoothstep( 0.97, 0.5, left ); }
/** How much of a place the sea of clouds, `pool_far` off, is laid over: behind another cloud it is seen as little as what stands there. */
fn poolPast( far: f32, left: f32, pool_far: f32 ) -> f32 { return mix( 1.0, left, smoothstep( 1.0, 1.3, pool_far / max( far, 1.0 ) ) ); }
/** What both leave to be seen of a place. `dry`: whether the clouds count, and not the sea of clouds alone. */
fn leftPast( far: f32, left: f32, pool_far: f32, pool_left: f32, stop: f32, dry: bool ) -> f32 {

	let cloud = select( 1.0, 1.0 - lostPast( far, left, stop ) * ( 1.0 - left ), dry && left < 0.97 && far < stop );
	return cloud * mix( 1.0, pool_left, poolPast( far, left, pool_far ) );

}
/** Of what less than this is left nobody sees anything: how it looks is not worked out. */
const UNSEEN = 0.002;
/** And so much water over a place leaves nothing of it, by what a metre takes on the way down and back ( water/kinds.wgsl ), m. Land all of which lies so deep is not even drawn ( World.ts ). */
const DARK_UNDER = 80.0;
