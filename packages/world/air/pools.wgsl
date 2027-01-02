// needs: frame.wgsl
// The sea of clouds: mist that lies in the hollows of the land as water would, up to a level, and bands of it that hang at the
// sides of mountains. All that is told here of a place seen from above is in one map ( poolslie.wgsl ), so whoever asks what shades
// it, or walks through it, reads one texel; what is finer comes from a block of noise.
struct Pools {
	much: vec4f,            // how much of it there is, 0 to 1; the second it is; the highest it reaches anywhere, metres; how much of it is left close to the eye, 0 to 1
	size: vec4f,            // the world's side, metres; its sea's level; how much of the bands there is, 0 to 1; how thick all of it is, 1 as in POOL
	strip: vec4f,           // from which row on the map is worked out now ( poolslie.wgsl )
}
@group( 0 ) @binding( 130 ) var<uniform> pools: Pools;
/** how high the mist stands there; the middle of the band over it, and how much there is of that, 0 to 1; the level that the mist lies on: metres */
@group( 0 ) @binding( 131 ) var pooled: texture_2d<f32>;
@group( 0 ) @binding( 132 ) var pools_by: sampler;

/** how much of the light on its way a metre of it scatters: in the thick of it one sees some hundred metres */
const POOL = 0.011;
/** half as high as a band is, metres */
const BAND = 95.0;
/** over how many metres its face goes from nothing to all of it */
const FACED = 80.0;

fn poolAt( at: vec2f ) -> vec4f { return textureSampleLevel( pooled, pools_by, at / pools.size.x + 0.5, 0.0 ); }
/** how much of it there is at a height, 0 to 1, without what is finer than the map */
fn poolThere( m: vec4f, y: f32 ) -> f32 { return max( clamp( ( m.x - y ) / FACED + 0.5, 0.0, 1.0 ), m.z * clamp( ( BAND - abs( y - m.y ) ) / FACED + 0.5, 0.0, 1.0 ) ); }

/** How much of what a face looks down on is mist, 0 to 1: as snow would, it throws the light of the sky back up at the mountains that stand in it. */
fn poolsUnder( p: vec3f, n: vec3f ) -> f32 {

	if ( pools.much.x <= 0.0 ) { return 0.0; }
	let m = poolAt( p.xz + 500.0 * n.xz );
	return smoothstep( 40.0, 260.0, m.x - m.w ) * exp( - max( p.y - m.x, 0.0 ) / 1800.0 ) * ( 0.5 - 0.5 * n.y );

}
/** How much mist lies between a place and the lamp. */
fn pools_deep( p: vec3f ) -> f32 {

	if ( pools.much.x <= 0.0 || p.y > pools.much.z ) { return 0.0; }
	// ( three looks on the way to the lamp, each for the stretch about it )
	var deep = 0.0;
	var before = 0.0;
	for ( var k = 0u; k < 3u; k ++ ) {

		let far = array( 90.0, 420.0, 1300.0 )[ k ];
		let to = array( 220.0, 760.0, 2100.0 )[ k ];
		let q = p + frame.sun.xyz * far;
		deep += ( to - before ) * poolThere( poolAt( q.xz ), q.y );
		before = to;

	}
	return deep * POOL * pools.size.w;

}
/** How much of the lamp's light so much mist lets through: straight on, and of what finds its way down through it that which still comes from the lamp's side. */
fn past_deep( deep: f32 ) -> f32 { return 0.5 * exp( - deep ) + 0.5 / ( 1.0 + 0.13 * deep ); }
fn past_pools( p: vec3f ) -> f32 { return past_deep( pools_deep( p ) ); }
