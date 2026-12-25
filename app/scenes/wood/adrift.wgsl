// needs: common.wgsl, speck.wgsl, wind.wgsl
// What drifts in the wood's air: motes, tufts of down, spores that glow, sparks. Where each is, is told by
// its number and the second alone, and all of them go with the wind that moves the leaves (Airborne.ts).
//
// Motes and down hang in a room that goes with the camera: what leaves it on one side comes in on the
// other, so that none is ever made or lost, and each stays where it was when the camera turns. Spores rise
// from the plants that glow, sparks from the fire.
struct Adrift {
	moment: f32,      // the second in the middle of the frame
	open: f32,        // how long the frame is open
	motes: f32,       // how many of them there are, up to 1
	shown: f32,       // how much more is seen of one than it truly turns back
	mid: vec3f,       // what they drift round, before the camera
	springs: u32,     // how many places spores rise from
	fire: vec3f,      // where sparks rise from
	burns: f32,       // how wide the fire is there, metres; 0: there is none
	embers: vec3f,    // what the brightest of them sends to the eye
	spores: f32,      // how bright a spore is, over what its plant brings to a card a metre off
	seeds: f32,       // how many tufts of down there are, up to 1
}
/** Where spores rise from, and what that plant gives. */
struct Spring { at: vec3f, wide: f32, light: vec3f, spare: f32 }

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> adrift: Adrift;
@group( 0 ) @binding( 2 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 3 ) var<storage, read> springs: array<Spring>;

/** So many of each, one kind after another; and hairs to a tuft. */
const MOTES = 4096u;
const SEEDS = 64u;
const HAIRS = 32u;
const SPORES = 1024u;
const SPARKS = 64u;

/** How fast the air goes among the stems in a fresh breeze over the crowns, metres a second. */
const AIR = 0.5;
/** The air's own eddies: along what, how fast, which way they move things and how far, metres. (Each moves across its own way, so that nothing ever gathers.) */
const EDDIES = array<Wave, 5>(
	Wave( vec3f( 1.6, 0.5, 0.9 ), 0.5, vec3f( 0.108, 0, -0.192 ), 0.4 ),
	Wave( vec3f( -1.1, 0.7, 1.9 ), 0.7, vec3f( 0.091, 0.143, 0 ), 2.3 ),
	Wave( vec3f( 2.9, -1.7, 1.2 ), 1.1, vec3f( 0, 0.052, 0.074 ), 5.1 ),
	Wave( vec3f( -3.7, 2.1, -4.4 ), 1.7, vec3f( 0.038, 0, -0.032 ), 1.7 ),
	Wave( vec3f( 5.2, 6.1, -3.9 ), 2.6, vec3f( 0.023, -0.0196, 0 ), 3.6 ),
);

/** How far the eddies have moved what hangs round a place. */
fn eddying( p: vec3f, time: f32 ) -> vec3f {

	var by = vec3f( 0 );
	for ( var w = 0u; w < 5; w ++ ) { by += EDDIES[ w ].moves * sin( dot( EDDIES[ w ].along, p ) - EDDIES[ w ].fast * time + EDDIES[ w ].begins ); }
	return by * ( 0.4 + 0.6 * wind.strength );

}

/** How far the wind has carried what hangs round a place, but for what it does on the whole: the gusts are those that lean the crowns (wind.wgsl). */
fn gusting( p: vec3f, time: f32 ) -> vec3f { return vec3f( wind.toward.x, 0, wind.toward.y ) * ( AIR * 0.33 * wind.strength * cos( 0.33 * dot( p.xz, wind.toward ) - 1.05 * time ) ); }

/** Where something hangs at a second in a room `side` wide round `mid`; `rest`: any place, its own; `sinks`: how fast, metres a second. */
fn hangs( rest: vec3f, sinks: f32, mid: vec3f, side: vec3f, time: f32 ) -> vec3f {

	let gone = rest + vec3f( wind.toward.x * AIR * 0.65 * wind.strength, - sinks, wind.toward.y * AIR * 0.65 * wind.strength ) * time;
	let p = mid + ( fract( ( gone - mid ) / side + 0.5 ) - 0.5 ) * side;
	return p + gusting( p, time ) + eddying( p, time );

}

fn inSight( p: vec3f ) -> bool {

	let clip = eye.toClip * vec4f( p, 1 );
	return clip.w > 0.15 && all( abs( clip.xy ) < vec2f( 1.1 * clip.w + 0.1 ) );

}

/** Three axes that turn slowly; `own`: three numbers from 0 to 1. */
fn turning( own: vec3f, fast: f32, time: f32 ) -> mat3x3f {

	let a = 2 * PI * own.x + fast * ( own.y - 0.5 ) * time;
	let tilt = 0.9 * sin( 2 * PI * own.z + 0.7 * fast * time ) + 0.5 * own.y;
	let up = normalize( vec3f( sin( tilt ) * cos( a ), cos( tilt ), sin( tilt ) * sin( a ) ) );
	let u = normalize( cross( up, vec3f( sin( a ), 0.1, - cos( a ) ) ) );
	return mat3x3f( u, up, cross( u, up ) );

}

/** Dust, and what else is too small to tell what it is. Most are far smaller than a pixel: they show where the sun is on
 * them and what lies behind is dark, seen toward the sun most of all, for they turn light mostly ahead. */
@compute @workgroup_size( 64 ) fn motes( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( i, 41, 1 ), 0 );
	let lot = chances( vec3u( i, 42, 1 ), 0 );
	if ( lot.y >= adrift.motes ) { return; }
	// (three in four close round the eye, where such small ones can be seen at all; the rest far and wide, and larger)
	let close = i % 4 != 0;
	let side = select( vec3f( 13, 5, 13 ), vec3f( 4.5, 3, 4.5 ), close );
	let wide = min( select( 0.0003, 0.00015, close ) * pow( max( 1 - lot.x, 1e-4 ), - 0.45 ), 0.0012 );
	let p = hangs( own * side, 0.004, select( adrift.mid, eye.at.xyz + eye.ahead.xyz * 2.4, close ), side, adrift.moment );
	if ( inSight( p ) ) { specks[ i ] = Speck( p, wide, p, 1, vec3f( 0 ), 0.4, 0.75, adrift.shown, i, 0 ); }

}

/** Down: the tufts a willow lets go, white hairs every way round a grain, and the parachutes of a dandelion, a ring
 * of hairs over a stalk with its seed. Hair by hair, for what shows a tuft is how the light catches on them. */
@compute @workgroup_size( 64 ) fn seeds( @builtin( global_invocation_id ) id: vec3u ) {

	let which = id.x / HAIRS;
	let k = id.x % HAIRS;
	let i = MOTES + id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( which, 51, 2 ), 0 );
	if ( ( f32( which ) + 0.5 ) / f32( SEEDS ) > adrift.seeds ) { return; }
	// (every other one close to the eye, where it is seen for what it is; the rest far and wide)
	let side = select( vec3f( 14, 4.5, 14 ), vec3f( 5, 2.6, 5 ), which % 2 == 0 );
	let lone = which % 8 > 5;
	let p = hangs( own * side, select( 0.05, 0.09, lone ) + 0.05 * own.x, select( adrift.mid, eye.at.xyz + eye.ahead.xyz * 2.9, which % 2 == 0 ), side, adrift.moment );
	if ( ! inSight( p ) ) { return; }
	let axes = turning( chances( vec3u( which, 52, 2 ), 0 ), select( 0.9, 0.5, lone ), adrift.moment );
	let lot = chances( vec3u( id.x, 53, 2 ), 0 );
	let size = 0.75 + 0.6 * own.z;
	var foot = vec3f( 0 );
	var tip = vec3f( 0 );
	var wide = 0.00007;
	var white = 0.95;
	var cover = 0.85;
	var soft = 0.0;
	if ( lone ) {

		// (as wide as a thumbnail; its hairs stand out like the ribs of an umbrella)
		let round = 2 * PI * ( f32( k ) + 0.4 * lot.x ) / f32( HAIRS - 2 );
		let lift = 0.25 + 0.3 * lot.y;
		foot = vec3f( 0, 0.0045, 0 );
		tip = foot + vec3f( cos( round ) * cos( lift ), sin( lift ), sin( round ) * cos( lift ) ) * ( 0.0075 * size * ( 0.85 + 0.3 * lot.z ) );
		if ( k == HAIRS - 2 ) { foot = vec3f( 0, -0.006, 0 ); tip = vec3f( 0, 0.0045, 0 ); white = 0.7; }
		if ( k == HAIRS - 1 ) { foot = vec3f( 0, -0.009, 0 ); tip = vec3f( 0, -0.006, 0 ); wide = 0.0005; white = 0.12; }

	} else {

		let y = 2 * lot.x - 1;
		let round = 2 * PI * lot.y;
		let out = vec3f( sqrt( 1 - y * y ) * cos( round ), 0.75 * y, sqrt( 1 - y * y ) * sin( round ) );
		foot = out.zxy * ( 0.0022 * lot.z );
		tip = foot + out * ( size * mix( 0.003, 0.0105, lot.z * lot.z ) );
		wide = 0.0001;
		if ( k < 3 ) {

			// (where its hairs lie closest: too many to tell apart)
			foot = out * ( size * 0.0022 );
			tip = foot;
			wide = size * mix( 0.0022, 0.0038, lot.z );
			cover = 0.4;
			soft = 1;

		}

	}
	specks[ i ] = Speck( p + axes * foot, wide, p + axes * tip, cover, vec3f( 0 ), soft, 0.45, white, i, 0 );

}

/** Spores: a glowing plant lets them go by ones, and the air takes them up. */
@compute @workgroup_size( 64 ) fn spores( @builtin( global_invocation_id ) id: vec3u ) {

	const LIVES = 16.0;
	let i = MOTES + SEEDS * HAIRS + id.x;
	specks[ i ].cover = 0;
	if ( adrift.springs == 0 ) { return; }
	let own = chances( vec3u( id.x, 61, 3 ), 0 );
	let turns = own.x * 64 + adrift.moment / LIVES;
	let age = fract( turns ) * LIVES;
	let lot = chances( vec3u( id.x, 62, u32( floor( turns ) ) ), 0 );
	let spring = springs[ min( u32( lot.x * f32( adrift.springs ) ), adrift.springs - 1 ) ];
	let round = 2 * PI * own.y;
	let born = spring.at + vec3f( cos( round ), 0.6 * lot.y, sin( round ) ) * ( spring.wide * sqrt( lot.z ) );
	// (carried from where it began: by what the wind and the eddies have done there since)
	let since = adrift.moment - age;
	let rises = 0.035 + 0.06 * own.z;
	let p = born + vec3f( wind.toward.x * AIR * 0.4 * wind.strength, rises, wind.toward.y * AIR * 0.4 * wind.strength ) * age + gusting( born, adrift.moment ) - gusting( born, since ) + eddying( born, adrift.moment ) - eddying( born, since );
	if ( ! inSight( p ) ) { return; }
	let shines = smoothstep( 0.0, 2.0, age ) * ( 1 - smoothstep( 0.45 * LIVES, LIVES, age ) ) * ( 0.75 + 0.25 * sin( 1.3 * adrift.moment + 40 * own.y ) );
	// (few are large and bright, most are a haze of points)
	let few = pow( own.z, 6 );
	specks[ i ] = Speck( p, 0.0006 + 0.0016 * few, p, 1, spring.light * ( adrift.spores * shines * ( 0.7 + 1.6 * few ) ), 0.5, 0, 0, i, 0 );

}

/** How bright something hot is over how bright it is at 1400 K, red, green and blue (Wien's law). */
fn hot( kelvin: f32 ) -> vec3f { return exp( vec3f( 23590, 26160, 30940 ) * ( 1.0 / 1400 - 1 / kelvin ) ); }

/** Sparks: bits of glowing wood that the fire's hot air throws up, and that whirl, cool and go out. */
@compute @workgroup_size( 64 ) fn sparks( @builtin( global_invocation_id ) id: vec3u ) {

	const EVERY = 3.6;
	let i = MOTES + SEEDS * HAIRS + SPORES + id.x;
	specks[ i ].cover = 0;
	if ( adrift.burns <= 0 ) { return; }
	let own = chances( vec3u( id.x, 71, 4 ), 0 );
	let turns = own.x * 64 + adrift.moment / EVERY;
	let age = fract( turns ) * EVERY;
	let lot = chances( vec3u( id.x, 72, u32( floor( turns ) ) ), 0 );
	let more = chances( vec3u( id.x, 73, u32( floor( turns ) ) ), 0 );
	let lives = mix( 0.7, 3.2, lot.x * lot.x );
	// (a fire crackles: now and then it throws up many at once, else few)
	if ( age > lives || more.z > 0.35 + 0.65 * smoothstep( 0.3, 0.9, sin( 1.7 * ( adrift.moment - age ) ) * sin( 0.61 * ( adrift.moment - age ) + 1 ) ) ) { return; }
	let from_ = sparkAt( age, own, lot, more );
	let to = sparkAt( age + adrift.open, own, lot, more );
	if ( ! inSight( from_ ) ) { return; }
	let glimmers = 0.7 + 0.3 * sin( ( 30 + 30 * more.x ) * age + 6 * more.y );
	specks[ i ] = Speck( from_, mix( 0.0009, 0.0026, more.y * more.y ), to, 1, adrift.embers * hot( 1400 - 330 * age / lives ) * glimmers, 0.3, 0, 0, i, 0 );

}

/** Where a spark is so many seconds after it flew up. */
fn sparkAt( age: f32, own: vec3f, lot: vec3f, more: vec3f ) -> vec3f {

	const SLOWS = 0.9;
	let round = 2 * PI * own.y;
	let up = mix( 0.8, 2.1, lot.y ) * SLOWS * ( 1 - exp( - age / SLOWS ) ) + 0.25 * age;
	let whirl = round + ( 3 + 4 * lot.z ) * age * select( - 1.0, 1.0, own.z > 0.5 );
	let out = 0.5 * adrift.burns * sqrt( more.x ) * exp( - 2 * age );       // (drawn in over the fire, then spread)
	let begun = adrift.fire + vec3f( cos( round ), 0, sin( round ) ) * out;
	let wide = 0.02 + 0.13 * age;
	let blown = vec3f( wind.toward.x, 0, wind.toward.y ) * ( AIR * wind.strength * age * age / ( age + 0.8 ) );
	return begun + vec3f( cos( whirl ) * wide, up, sin( whirl ) * wide ) - vec3f( cos( round ), 0, sin( round ) ) * 0.02 + blown + eddying( begun + vec3f( 0, up, 0 ), adrift.moment ) * min( 0.6 * age, 1 );

}
