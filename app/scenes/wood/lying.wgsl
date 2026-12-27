// needs: common.wgsl, floor.wgsl, wind.wgsl
// Mist that lies on the ground, by night and after rain: thick in the hollows of the air, thin between, in
// wisps that the wind draws out and carries along (the light's vapour.wgsl, which it stands in for).
struct Lying {
	thick: f32,      // what part of a beam a metre of it turns aside where it is thickest
	high: f32,       // how high it lies there, metres
}

@group( 0 ) @binding( 27 ) var<uniform> lying: Lying;
@group( 0 ) @binding( 28 ) var cloud: texture_3d<f32>;
@group( 0 ) @binding( 29 ) var cloudy: sampler;

/** As high as it goes over the ground, and as far off as it is seen, metres. */
const TALL = 1.2;
const REACH = 40.0;
/** How fast it goes in a fresh breeze over the crowns, metres a second. */
const CREEPS = 0.28;

fn vapourSpan( from_: vec3f, d: vec3f, metres: f32 ) -> vec2f {

	let last = min( metres, REACH );
	if ( lying.thick <= 0 ) { return vec2f( 0 ); }
	// (from the last of a few steps that is still over it)
	const LOOKS = 14;
	var t = 0.0;
	for ( var i = 1; i <= LOOKS; i ++ ) {

		let next = last * f32( i * i ) / f32( LOOKS * LOOKS );
		let q = from_ + d * next;
		if ( q.y - floorAt( q ) < TALL ) { return vec2f( t, last ); }
		t = next;

	}
	return vec2f( 0 );

}

fn vapourAt( p: vec3f ) -> f32 {

	let over = p.y - floorAt( p );
	if ( over > TALL || over < -0.1 ) { return 0; }
	// along the wind, up, and across it: it is drawn out along the wind, and higher up it goes faster
	let time = wind.time;
	let along = vec3f( dot( p.xz, wind.toward ), over, dot( p.xz, vec2f( - wind.toward.y, wind.toward.x ) ) );
	let creeps = CREEPS * ( 0.25 + 0.75 * wind.strength ) * time;
	let bends = textureSampleLevel( cloud, cloudy, ( along - vec3f( 0.7 * creeps, 0.02 * time, 0 ) ) / vec3f( 9, 5, 6 ), 0 ).xyz - 0.5;
	let q = along + bends * vec3f( 1.6, 0.5, 1.4 );
	let gathers = textureSampleLevel( cloud, cloudy, ( q - vec3f( 0.8 * creeps, 0, 0.03 * time ) ) / vec3f( 15, 8, 9 ), 0 ).x;
	let drawn = textureSampleLevel( cloud, cloudy, ( q - vec3f( creeps * ( 0.8 + 0.6 * over ), 0.035 * time, 0 ) ) / vec3f( 13, 11, 4.2 ), 0 ).y;
	let there = smoothstep( 0.42, 0.66, gathers );
	// (a strand lies where the noise is at its middle: long and narrow, clear ground on either side, and much the
	// same all the way up: uneven in height it would lie in shelves)
	let strand = max( 1 - abs( drawn - 0.5 ) * 8, 0 );
	let wisps = strand * strand * ( 0.25 + 0.75 * there );
	let high = lying.high * ( 0.35 + 0.5 * there + 0.7 * wisps );
	return lying.thick * ( 0.03 + 0.1 * there + 0.9 * wisps ) * exp( - pow( max( over, 0 ) / high, 1.5 ) ) * ( 1 - smoothstep( 0.7 * TALL, TALL, over ) );

}

// (too thin to shade itself)
fn vapourBefore( p: vec3f ) -> vec2f { return vec2f( 0 ); }
fn vapourWhite() -> vec3f { return vec3f( 1 ); }
fn vapourAhead() -> f32 { return -1; }
fn vapourShines( p: vec3f ) -> vec3f { return vec3f( 0 ); }
