// needs: common.wgsl, speck.wgsl, rain.wgsl, weather.wgsl, wind.wgsl
// What falls and splashes when it rains. Where each drop is, is told by its number and the second alone
// (Airborne.ts).
//
// Between the crowns the rain comes straight down; under one it is gathered by the leaves and falls from
// them, less often and in larger drops (HESS 24, 4675, 2020: in a wood two thirds of it), and goes on when the
// rain has stopped. Where a drop lands a crown of water stands up for a moment and throws smaller drops: high from
// water and stone, hardly any from soil.
// Near the camera each low leaf has its own drop, which grows at its tip and lets go.
struct Falling {
	moment: f32,      // the second the frame opens
	open: f32,        // and for how long
	seen: f32,        // how much more is seen of a drop than it truly hides: a film's rain is
	tips: f32,        // how many leaves let drops fall
	mid: vec3f,       // where the rain round the camera is thickest
	ground: f32,      // the height of the lowest ground
}

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> falling: Falling;
@group( 0 ) @binding( 2 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 3 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 4 ) var kind: texture_2d<u32>;
@group( 0 ) @binding( 5 ) var<storage, read> tips: array<vec4f>;      // where leaves end, at rest; w: their kind

/** How much brighter than it is a splash is shown: like the rain itself, a true one is lost on a film. */
const WHITER = 2.4;

/** So many of each, one kind after another. */
const STREAKS = 65536u;
const DRIPS = 16384u;
const SPLASHES = 8192u;
const THROWN = 8u;       // its crown, and the drops that it throws up
const TIPS = 16384u;     // (each has one drop that hangs and one that falls)

/** How fast a drop falls at last, metres a second; `wide`: across, millimetres (Atlas et al. 1973). */
fn fallOf( wide: f32 ) -> f32 { return 9.65 - 10.3 * exp( - 0.6 * wide ); }

/** A drop on its way while the frame is open, half as wide as this: a lens that gathers light from all round what
 * lies behind it. What more is seen of it than there truly is makes its streak denser, then longer. */
fn drop( p: vec3f, velocity: vec3f, wide: f32, much: f32, turn: u32 ) -> Speck {

	let way = velocity * falling.open;
	let hides = falling.seen * much * 1.57 * wide / max( length( way ), 2 * wide );
	return Speck( p, wide, p + way * clamp( hides / 0.9, 1, 4 ), min( hides, 0.9 ), vec3f( 0 ), 0, 0.5, 1, turn, 0 );

}

/** Whether a place lies in the picture, or close beside it; what passes right before the lens is left out: it would be a scratch across it. */
fn inSight( p: vec3f ) -> bool {

	let clip = eye.toClip * vec4f( p, 1 );
	return clip.w > 1.1 && all( abs( clip.xy ) < vec2f( 1.1 * clip.w + 0.1 ) );

}

@compute @workgroup_size( 64 ) fn streaks( @builtin( global_invocation_id ) id: vec3u ) {

	const SIDE = 18.0;
	const HIGH_UP = 8.0;
	let i = id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( i, 7, 3 ), 0 );
	let wide = 1.3 - 0.55 * log( max( own.x, 0.002 ) );      // millimetres across
	let fast = fallOf( wide );
	let turns = own.y * 64 + falling.moment * fast / HIGH_UP;
	let down = fract( turns ) * HIGH_UP;
	let spot = chances( vec3u( i, 8, u32( floor( turns ) ) ), 0 );
	if ( spot.z >= rainAt( falling.moment ) ) { return; }
	let velocity = vec3f( weather.falls.x, - fast, weather.falls.z ) + vec3f( own.z - 0.5, 0, fract( own.z * 61 ) - 0.5 ) * 0.7;
	var p = vec3f( spot.x * SIDE, falling.mid.y + 0.7 * HIGH_UP - down, spot.y * SIDE ) + vec3f( velocity.x, 0, velocity.z ) * ( down / fast );
	p = vec3f( falling.mid.x + ( fract( ( p.x - falling.mid.x ) / SIDE + 0.5 ) - 0.5 ) * SIDE, p.y, falling.mid.z + ( fract( ( p.z - falling.mid.z ) / SIDE + 0.5 ) - 0.5 ) * SIDE );
	if ( ! inSight( p ) || underHigh( p ) > 0 || underLow( p ) > 0.01 ) { return; }
	// (a drop trembles as it falls, and its streak is bright and dim by turns: Garg and Nayar 2006)
	let trembles = 0.65 + 0.35 * sin( 2 * PI * ( falling.moment * 300 / wide + own.x * 9 ) );
	specks[ i ] = drop( p, velocity, wide * 0.0005, trembles, i );

}

/** How hard it drips from the crowns at a second: with the rain, and long after it. */
fn dripsAt( time: f32 ) -> f32 { return weather.hard * mix( exp( - max( time - weather.ends.y, 0 ) / 14 ), 1, 1 - smoothstep( weather.ends.x, weather.ends.y, time ) ); }

/** How far a drop has fallen after so many seconds that began at rest; `last`: how fast it falls in the end. */
fn fallen( age: f32, last: f32 ) -> f32 {

	let x = 9.81 * age / last;
	return last * last / 9.81 * ( x + log( 0.5 * ( 1 + exp( - 2 * x ) ) ) );

}

@compute @workgroup_size( 64 ) fn drips( @builtin( global_invocation_id ) id: vec3u ) {

	const SIDE = 13.0;
	const EVERY = 2.4;
	let i = STREAKS + id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( id.x, 11, 5 ), 0 );
	let turns = own.x * 64 + falling.moment / EVERY;
	let age = fract( turns ) * EVERY;
	let spot = chances( vec3u( id.x, 12, u32( floor( turns ) ) ), 0 );
	if ( spot.z >= dripsAt( falling.moment - age ) ) { return; }
	let foot = falling.mid.xz + ( fract( ( ( own.yz + 0.03 * spot.xy ) * SIDE - falling.mid.xz ) / SIDE + 0.5 ) - 0.5 ) * SIDE;
	// (from a leaf somewhere between the top of the crown over this spot and three metres under it)
	let up = underHigh( vec3f( foot.x, falling.ground, foot.y ) );
	if ( up <= 0 ) { return; }
	let wide = 4 + 1.8 * fract( spot.z * 17 );
	let last = fallOf( wide );
	let begins = max( falling.ground + up * highRain[ 0 ].toward.y - 3 * fract( spot.z * 53 ), falling.ground + 1.2 );
	let p = vec3f( foot.x, begins - fallen( age, last ), foot.y );
	if ( ! inSight( p ) || underLow( p ) > 0.01 ) { return; }
	specks[ i ] = drop( p, vec3f( 0, - last * tanh( 9.81 * age / last ), 0 ), wide * 0.0005, 0.08, i );

}

@compute @workgroup_size( 64 ) fn splashes( @builtin( global_invocation_id ) id: vec3u ) {

	const SIDE = 8.0;
	const EVERY = 0.42;
	let which = id.x / THROWN;
	let i = STREAKS + DRIPS + id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( which, 21, 9 ), 0 );
	let turns = own.x * 64 + falling.moment / EVERY;
	let age = fract( turns ) * EVERY;
	let spot = chances( vec3u( which, 22, u32( floor( turns ) ) ), 0 );
	let toward = lowRain[ 0 ].toward.xyz;
	// (near by, where they are seen)
	let mid = eye.at.xz + normalize( eye.ahead.xz + vec2f( 1e-6 ) ) * ( 0.5 * SIDE );
	let foot = mid + ( fract( ( spot.xy * SIDE - mid ) / SIDE + 0.5 ) - 0.5 ) * SIDE;
	var land = vec3f( foot.x, falling.ground, foot.y );
	land += toward * max( underLow( land ), 0 );
	let level = waterAt( land );
	let water = level > land.y;
	if ( water ) { land.y = level; }
	if ( ! inSight( land ) ) { return; }
	// (in the open the rain itself, under a crown its large drops, a third as many)
	let under = underHigh( land ) > 0;
	let born = falling.moment - age;
	if ( spot.z >= select( rainAt( born ), 0.35 * dripsAt( born ), under ) ) { return; }
	// what it lands on: seen in the picture, or as good as soil
	let clip = eye.toClip * vec4f( land, 1 );
	let size = vec2f( eye.right.w, eye.up.w );
	let pixel = vec2i( ( clip.xy / clip.w * vec2f( 0.5, - 0.5 ) + 0.5 ) * size );
	var what = 0u;
	if ( all( pixel >= vec2i( 0 ) ) && all( pixel < vec2i( size ) ) && abs( eye.at.w / max( textureLoad( depth, pixel, 0 ), 1e-9 ) - clip.w ) < 0.06 ) { what = max( textureLoad( kind, pixel, 0 ).x, 1 ) - 1; }
	let stone = ( what & ( THICK | GROUND ) ) == THICK;
	let leaf = ( what & LEAF ) > 0;
	let much = select( select( select( 0.35, 0.55, leaf ), 1, stone ), 1, water );
	let k = id.x % THROWN;
	let lot = chances( vec3u( id.x, 23, u32( floor( turns ) ) ), 0 );
	if ( ( f32( k ) + 0.5 ) / f32( THROWN ) > much ) { return; }
	let big = select( 1.0, 1.7, under );
	let round = 2 * PI * ( ( f32( k ) + 0.7 * lot.x ) / f32( THROWN ) );
	let steep = mix( 0.7, 1.25, lot.y );                // radians up from the ground
	var speed = mix( 0.8, 2.3, lot.z * lot.z ) * sqrt( big ) * select( 0.75, 1, water || stone );
	var out = vec3f( cos( round ) * cos( steep ), sin( steep ), sin( round ) * cos( steep ) ) * speed;
	var wide = mix( 0.0004, 0.0011, pow( fract( lot.y * 31 ), 2 ) ) * big;
	var begins = 0.0;
	if ( k == 1 ) {

		// (the crown: a thin wall of water as wide as a finger, up and down again in a few hundredths of a second)
		const STANDS = 0.055;
		if ( age > STANDS || leaf ) { return; }
		let grown = sin( PI * age / STANDS );
		let at = land + vec3f( 0, 0.0015, 0 );
		specks[ i ] = Speck( at, ( 0.0025 + 0.05 * age ) * big, at + vec3f( 0, 0.011 * grown * big * ( 0.6 + lot.x ), 0 ), 0.7 * grown, vec3f( 0 ), 0.6, 0.35, WHITER, i, 0 );
		return;

	}
	if ( water && k == 0 ) {

		// (the water closes again under the drop and throws one straight up)
		out = vec3f( 0.05 * ( lot.x - 0.5 ), 0.75 + 0.4 * lot.y, 0.05 * ( lot.z - 0.5 ) ) * sqrt( big );
		wide = 0.0011 * big;
		begins = 0.05;

	}
	let t = age - begins;
	if ( t < 0 ) { return; }
	let p = land + out * t - vec3f( 0, 4.905 * t * t, 0 );
	if ( p.y < land.y - 0.002 ) { return; }
	specks[ i ] = drop( p, out - vec3f( 0, 9.81 * t, 0 ), wide, 1, i );
	specks[ i ].white = WHITER;

}

/** The leaves gather rain as fast as it falls, and when it has stopped what is left on them, ever more slowly: how many
 * seconds of rain a tip has got by a second; and the second by which it has got so many. */
const RUNS_OFF = 22.0;
fn gathered( time: f32 ) -> f32 { return select( weather.ends.x + RUNS_OFF * ( 1 - exp( ( weather.ends.x - time ) / RUNS_OFF ) ), time, time < weather.ends.x ); }
fn gatheredBy( much: f32 ) -> f32 { return select( weather.ends.x - RUNS_OFF * log( max( 1 - ( much - weather.ends.x ) / RUNS_OFF, 1e-6 ) ), much, much < weather.ends.x ); }

@compute @workgroup_size( 64 ) fn hanging( @builtin( global_invocation_id ) id: vec3u ) {

	let which = id.x / 2;
	let i = STREAKS + DRIPS + SPLASHES * THROWN + id.x;
	specks[ i ].cover = 0;
	if ( which >= u32( falling.tips ) || weather.hard <= 0 ) { return; }
	let own = chances( vec3u( which, 31, 6 ), 0 );
	let every = mix( 2.5, 9, own.x * own.x ) / weather.hard;
	let turns = own.y * 7 + gathered( falling.moment ) / every;
	let tip = swayed( tips[ which ].xyz, vec3f( 0, 1, 0 ), u32( tips[ which ].w ) ).place;
	if ( ! inSight( tip ) ) { return; }
	let most = 0.0012 + 0.0011 * own.z;
	if ( id.x % 2 == 0 ) {

		// (it hangs by its neck, longer the heavier it is)
		let wide = most * pow( 0.15 + 0.85 * fract( turns ), 1.0 / 3 );
		let p = tip - vec3f( 0, 0.6 * wide, 0 );
		specks[ i ] = Speck( p, wide, p - vec3f( 0, 0.5 * wide, 0 ), 0.85, vec3f( 0 ), 0.25, 0.75, 1, i, 0 );
		return;

	}
	let age = falling.moment - gatheredBy( ( floor( turns ) - own.y * 7 ) * every );
	if ( age < 0 || age > 1 ) { return; }
	specks[ i ] = drop( tip - vec3f( 0, 1.5 * most + 4.905 * age * age, 0 ), vec3f( 0, - 9.81 * age, 0 ), most, 0.5, i );

}
