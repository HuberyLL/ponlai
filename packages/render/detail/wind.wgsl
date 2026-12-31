// needs: format.wgsl
// The detail page's wind, one motion for plants and trees (packages/render/detail/still.wgsl says what is asked of it).
//
// Crowns lean and come back with gusts that run through them, the more the farther from the root; boughs and fronds go with a
// few waves some metres long; leaves flutter, the more the looser, by waves as long as a hand. All of it is a function of
// the place and the time, so a leaf stays on its twig and the twig on its bough.
struct Wind {
	toward: vec2f,      // where it blows to, along x and z
	strength: f32,      // 1: a fresh breeze; 0: still air
	time: f32,          // seconds
	eye: vec4f,         // where it is seen from, and how many pixels a metre is, a metre away: what stirs by less than a quarter of one is left still; 0: nothing is
}
@group( 0 ) @binding( 20 ) var<uniform> wind: Wind;

/** A few waves that run through each other: along what, how fast, and which way they move things. */
struct Wave { along: vec3f, fast: f32, moves: vec3f, begins: f32 }
const BOUGHS = array<Wave, 3>(
	Wave( vec3f( 1.9, 0.8, 1.3 ), 4.1, vec3f( 0.5, 0.7, - 0.5 ), 0.3 ),
	Wave( vec3f( - 1.1, 1.4, 1.9 ), 5.3, vec3f( 0.7, - 0.5, 0.5 ), 2.1 ),
	Wave( vec3f( 1.4, - 0.9, - 2.2 ), 6.6, vec3f( - 0.4, 0.6, 0.7 ), 4.4 ),
);
const LEAVES = array<Wave, 3>(
	Wave( vec3f( 21, 9, 14 ), 13.7, vec3f( 0.3, 0.9, - 0.3 ), 1.2 ),
	Wave( vec3f( - 13, 17, 19 ), 17.9, vec3f( 0.5, 0.8, 0.3 ), 3.7 ),
	Wave( vec3f( 16, - 12, - 24 ), 21.3, vec3f( - 0.6, 0.7, 0.4 ), 5.2 ),
);

fn moved( rest: vec3f, sway: vec3f ) -> vec3f { return movedAt( rest, sway, wind.time ); }
/** The same at another second: where it was in the last picture. */
// ( below 0 it is no sway: what never moves tells there how old it is, paint.wgsl )
fn movedAt( rest: vec3f, sway: vec3f, time: f32 ) -> vec3f {

	if ( wind.strength == 0 || sway.x <= 0 ) { return rest; }
	let along = dot( rest.xz, wind.toward );
	let tall = min( sway.x / 13, 1 );
	let lean = 0.16 * tall * sqrt( tall ) + 0.02 * min( sway.x, 1 );
	// ( by the place alone and little by little, so that corners at one place stay together )
	let seen = select( 1e6, wind.eye.w / max( distance( rest, wind.eye.xyz ), 0.01 ), wind.eye.w > 0 );
	let leans = smoothstep( 0.25, 0.5, lean * wind.strength * seen );
	if ( leans == 0 && 0.034 * wind.strength * seen <= 0.25 ) { return rest; }
	let gust = wind.strength * ( 0.65 + 0.35 * sin( 0.33 * along - 1.05 * time ) );
	var out = rest + vec3f( wind.toward.x, 0, wind.toward.y ) * ( leans * lean * gust * ( 0.4 + 0.6 * sin( 0.45 * along - 1.9 * time ) ) );
	let near = smoothstep( 0.25, 0.5, 0.034 * wind.strength * seen );
	if ( near == 0 ) { return out; }
	let bend = near * gust * ( 0.024 * smoothstep( 2.5, 9.0, sway.x ) + 0.01 * min( sway.x, 1 ) );
	for ( var w = 0u; w < 3; w ++ ) { out += BOUGHS[ w ].moves * ( bend * sin( dot( BOUGHS[ w ].along, rest ) - BOUGHS[ w ].fast * time + BOUGHS[ w ].begins ) ); }
	let close = smoothstep( 0.25, 0.5, 0.005 * wind.strength * seen );
	if ( close == 0 ) { return out; }
	let flutter = close * gust * 0.005 * sway.y * min( sway.x / 0.25, 1 );
	for ( var w = 0u; w < 3; w ++ ) { out += LEAVES[ w ].moves * ( flutter * sin( dot( LEAVES[ w ].along, rest ) - LEAVES[ w ].fast * time + LEAVES[ w ].begins ) ); }
	return out;

}
