// needs: common.wgsl
// The wood in the wind: one displacement for all that rests at a place, whatever it belongs to, so a
// leaf stays on its twig and the twig on its bough. It is a function of the place and the time alone.
// Stands in for the light's still.wgsl, which says what is asked of it.
//
// Crowns lean and come back with the gusts, the more the higher they are; boughs and fronds move by a
// few waves some metres long; leaves flutter by waves as long as a hand. A stem's foot stays where it is.
struct Wind {
	toward: vec2f,      // where it blows to, along x and z
	strength: f32,      // 1: a fresh breeze; 0: still air
	time: f32,          // seconds
	corner: vec2f,      // the ground's heights, a square of ACROSS each way: where the first is
	gap: f32,           // and how far apart they are, metres
	waxes: f32,         // how much the light of plants and water comes and goes: 0 not at all
	drums: f32,         // how hard rain beats on the leaves: 0 not at all, 1 a downpour
	ground: array<vec4f, 3600>,
}
const ACROSS = 120;

@group( 0 ) @binding( 20 ) var<uniform> wind: Wind;

struct Swayed { place: vec3f, faces: vec3f }

/** So long ago is asked where things were, seconds: a picture brought to its full size goes by the last one (before.wgsl). */
var<private> ago = 0.0;
fn secondNow() -> f32 { return wind.time - ago; }

fn groundAt( i: vec2i ) -> f32 {

	let c = clamp( i, vec2i( 0 ), vec2i( ACROSS - 1 ) );
	let k = c.y * ACROSS + c.x;
	return wind.ground[ k / 4 ][ k % 4 ];

}

/** A few waves that run through each other: along what, how fast, and which way they move things. */
struct Wave { along: vec3f, fast: f32, moves: vec3f, begins: f32 }
const BOUGHS = array<Wave, 3>(
	Wave( vec3f( 1.9, 0.8, 1.3 ), 4.1, vec3f( 0.5, 0.7, -0.5 ), 0.3 ),
	Wave( vec3f( -1.1, 1.4, 1.9 ), 5.3, vec3f( 0.7, -0.5, 0.5 ), 2.1 ),
	Wave( vec3f( 1.4, -0.9, -2.2 ), 6.6, vec3f( -0.4, 0.6, 0.7 ), 4.4 ),
);
const LEAVES = array<Wave, 3>(
	Wave( vec3f( 21, 9, 14 ), 13.7, vec3f( 0.3, 0.9, -0.3 ), 1.2 ),
	Wave( vec3f( -13, 17, 19 ), 17.9, vec3f( 0.5, 0.8, 0.3 ), 3.7 ),
	Wave( vec3f( 16, -12, -24 ), 21.3, vec3f( -0.6, 0.7, 0.4 ), 5.2 ),
);

/** How far drops that land press a leaf down just now, metres, and how that changes along x, y and z: each place is hit
 * now and then, gives way and swings out. (Told as waves so fast that no one sees them run.) */
const HITS = array<vec3f, 3>( vec3f( 0.9, 0.35, -0.7 ), vec3f( -0.6, 0.5, 1.1 ), vec3f( 1.2, -0.4, 0.5 ) );      // turns a metre
fn drummed( rest: vec3f ) -> vec4f {

	var out = vec4f( 0 );
	for ( var w = 0u; w < 3; w ++ ) {

		let every = 0.9 + 0.55 * f32( w );
		let t = fract( dot( HITS[ w ], rest ) + secondNow() / every ) * every;
		let left = exp( -5 * t );
		out += left * vec4f( HITS[ w ] * ( every * ( 26 * cos( 26 * t ) - 5 * sin( 26 * t ) ) ), sin( 26 * t ) );

	}
	return out * 0.006;

}

/** How far a thing that rests at a place is moved, and what that does to the way it faces. */
struct Sway { by: vec3f, turn: vec3f }

fn swayAt( rest: vec3f, faces: vec3f, kind: u32 ) -> Sway {

	var out: Sway;
	if ( ( wind.strength == 0 && wind.drums == 0 ) || ( kind & FIRM ) > 0 ) { return out; }
	let q = ( rest.xz - wind.corner ) / wind.gap;
	let i = vec2i( floor( q ) );
	let f = q - floor( q );
	let over = max( rest.y - mix( mix( groundAt( i ), groundAt( i + vec2i( 1, 0 ) ), f.x ), mix( groundAt( i + vec2i( 0, 1 ) ), groundAt( i + vec2i( 1, 1 ) ), f.x ), f.y ), 0 );
	let high = ( kind & HIGH ) > 0;
	// (a gust is a wide wave that runs with the wind)
	let along = dot( rest.xz, wind.toward );
	let gust = wind.strength * ( 0.65 + 0.35 * sin( 0.33 * along - 1.05 * secondNow() ) );
	let lean = select( 0.02 * min( over / 1.2, 1 ), 0.11 * pow( min( over / 13, 1 ), 1.5 ), high );
	out.by = vec3f( wind.toward.x, 0, wind.toward.y ) * ( lean * gust * ( 0.4 + 0.6 * sin( 0.45 * along - 1.9 * secondNow() ) ) );
	let bend = gust * select( 0.008 * min( over / 0.8, 1 ), 0.016 * smoothstep( 2.5, 6.5, over ), high );
	for ( var w = 0u; w < 3; w ++ ) {

		let wave = BOUGHS[ w ];
		let at = dot( wave.along, rest ) - wave.fast * secondNow() + wave.begins;
		out.by += wave.moves * ( bend * sin( at ) );
		out.turn += wave.along * ( bend * cos( at ) * dot( wave.moves, faces ) );

	}
	if ( ( kind & ( LEAF | SMALL ) ) == 0 ) { return out; }
	if ( wind.drums > 0 && ! high ) {

		let hit = drummed( rest ) * ( wind.drums * min( over / 0.25, 1 ) );
		out.by.y -= hit.w;
		out.turn -= hit.xyz * faces.y;

	}
	let flutter = gust * 0.0032 * min( over / 0.25, 1 );
	for ( var w = 0u; w < 3; w ++ ) {

		let wave = LEAVES[ w ];
		let at = dot( wave.along, rest ) - wave.fast * secondNow() + wave.begins;
		out.by += wave.moves * ( flutter * sin( at ) );
		out.turn += wave.along * ( flutter * cos( at ) * dot( wave.moves, faces ) );

	}
	return out;

}

fn swayed( rest: vec3f, faces: vec3f, kind: u32 ) -> Swayed {

	let sway = swayAt( rest, faces, kind );
	return Swayed( rest + sway.by, faces - sway.turn );

}

fn rested( place: vec3f, faces: vec3f, kind: u32 ) -> Swayed {

	// (what moves a place changes little from there to where it rests: a few steps find it)
	var rest = place;
	var sway: Sway;
	for ( var i = 0u; i < 4; i ++ ) {

		sway = swayAt( rest, faces, kind );
		rest = place - sway.by;

	}
	return Swayed( rest, normalize( faces + sway.turn ) );

}

fn swaying() -> bool { return wind.strength > 0; }
fn stirred( rest: vec3f, kind: u32 ) -> vec3f { return swayAt( rest, vec3f( 0 ), kind & ( HIGH | FIRM ) ).by; }

/** Plants wax and wane by themselves, slowly, each a little after its neighbour; light runs through water in waves. */
fn waxing( rest: vec3f, kind: u32 ) -> f32 {

	if ( wind.waxes == 0 ) { return 1; }
	let water = ( kind & THICK ) > 0;
	let along = dot( rest.xz, select( vec2f( 0.9, -0.7 ), vec2f( 3.1, 2.3 ), water ) );
	let across = dot( rest.xz, select( vec2f( -0.5, 1.1 ), vec2f( -2.7, 3.7 ), water ) );
	let fast = select( 0.9, 1.7, water );
	return 1 + wind.waxes * ( 0.6 * sin( along - fast * secondNow() ) + 0.4 * sin( across - 1.37 * fast * secondNow() + 1.9 ) );

}
