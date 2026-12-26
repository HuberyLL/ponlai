// needs: common.wgsl, wind.wgsl
// The smoke of the fire: a thin stream that rises, winds and widens, and is gone a few metres up (the light's
// vapour.wgsl, which it stands in for). What it shows is what lights it: the fire from below.
struct Smoke {
	at: vec3f,       // the top of the fire
	wide: f32,       // how wide the stream begins, metres
	thick: f32,      // what part of a beam a metre of it turns aside there
}

@group( 0 ) @binding( 27 ) var<uniform> smoke: Smoke;
@group( 0 ) @binding( 28 ) var cloud: texture_3d<f32>;
@group( 0 ) @binding( 29 ) var cloudy: sampler;

/** How high it is followed, metres; how fast it rises, metres a second; how fast it widens. */
const HIGH_UP = 5.0;
const RISES = 1.1;
const WIDENS = 0.17;

/** Where its middle is so high over the fire: leant by the wind, and swung to and fro by its own eddies, which rise with it. */
fn streamAt( up: f32 ) -> vec2f {

	let since = up / RISES;
	let t = wind.time - since;
	let swing = 0.04 + 0.13 * up;
	return smoke.at.xz + wind.toward * ( 0.3 * wind.strength * since * since / ( since + 1.2 ) ) + swing * vec2f( sin( 2.1 * t ) + 0.5 * sin( 4.7 * t + 1.3 ), cos( 1.7 * t + 0.6 ) + 0.5 * sin( 5.3 * t ) );

}

fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f {

	if ( smoke.thick <= 0 ) { return vec2f( 0 ); }
	let far = 1.6 + 1.2 * wind.strength;
	let lo = smoke.at - vec3f( far, 0.1, far );
	let hi = smoke.at + vec3f( far, HIGH_UP, far );
	let a = ( lo - from_ ) / d;
	let b = ( hi - from_ ) / d;
	let near = min( a, b );
	let last = max( a, b );
	return vec2f( max( max( near.x, near.y ), max( near.z, 0 ) ), min( min( last.x, last.y ), min( last.z, metres ) ) );

}

fn vapourAt( p: vec3f ) -> f32 {

	let up = p.y - smoke.at.y;
	if ( up < -0.1 || up > HIGH_UP ) { return 0; }
	let wide = smoke.wide + WIDENS * max( up, 0 );
	let off = p.xz - streamAt( max( up, 0 ) );
	let r = length( off ) / wide;
	if ( r > 2.2 ) { return 0; }
	// (its curls grow as it does, and rise with it: what has risen is never divided by the height, or the curls
	// would be pressed flatter with every second)
	let grown = 0.7 + 0.5 * up;
	let q = vec3f( off.x / grown, 1.1 * ( up - RISES * wind.time ), off.y / grown );
	let bends = textureSampleLevel( cloud, cloudy, q * 0.35, 0 ).xyz - 0.5;
	let curls = textureSampleLevel( cloud, cloudy, vec3f( off.x, 0.6 * ( up - RISES * wind.time ), off.y ) * 0.55 + bends * 0.4, 0 ).y;
	let there = smoothstep( 0.36, 0.7, curls ) * exp( - r * r );
	return smoke.thick * there * ( smoke.wide * smoke.wide ) / ( wide * wide ) * smoothstep( -0.1, 0.35, up ) * ( 1 - smoothstep( 0.5 * HIGH_UP, HIGH_UP, up ) );

}

// (too thin to shade itself)
fn vapourBefore( p: vec3f ) -> vec2f { return vec2f( 0 ); }
fn vapourWhite() -> vec3f { return vec3f( 1 ); }
fn vapourAhead() -> f32 { return -1; }
fn vapourShines( p: vec3f ) -> vec3f { return vec3f( 0 ); }
