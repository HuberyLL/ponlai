// needs: common.wgsl, speck.wgsl, rain.wgsl, weather.wgsl
// What falls and splashes when it rains. Where each drop is, is told by its number and the second alone
// (Airborne.ts).
//
// Between the crowns the rain comes straight down; under one it is gathered by the leaves and falls from
// them, less often and in larger drops (HESS 24, 4675, 2020: in a wood two thirds of it), and goes on when the
// rain has stopped. Where a drop lands it throws up smaller ones: high from water and stone, hardly any from soil.
struct Falling {
	moment: f32,      // the second the frame opens
	open: f32,        // and for how long
	seen: f32,        // how much more is seen of a drop than it truly hides: a film's rain is
	spare: f32,
	mid: vec3f,       // where the rain round the camera is thickest
	ground: f32,      // the height of the lowest ground
}

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> falling: Falling;
@group( 0 ) @binding( 2 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 3 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 4 ) var kind: texture_2d<u32>;

/** So many of each, one kind after another. */
const STREAKS = 16384u;
const DRIPS = 8192u;
const SPLASHES = 2048u;
const THROWN = 8u;       // drops that one splash throws up

/** How fast a drop falls at last, metres a second; `wide`: across, millimetres (Atlas et al. 1973). */
fn fallOf( wide: f32 ) -> f32 { return 9.65 - 10.3 * exp( - 0.6 * wide ); }

/** How much of what lies behind it a drop hides that goes so fast, half as wide as this, metres. */
fn hides( wide: f32, fast: f32 ) -> f32 { return min( falling.seen * 1.57 * wide / max( fast * falling.open, 2 * wide ), 0.9 ); }

/** A drop on its way: a lens that gathers light from all round what lies behind it. */
fn drop( from_: vec3f, to: vec3f, wide: f32, cover: f32, turn: u32 ) -> Speck { return Speck( from_, wide, to, cover, vec3f( 0 ), 0, 0.72, 1, turn, 0 ); }

/** Whether a place lies in the picture, or close beside it. */
fn inSight( p: vec3f ) -> bool {

	let clip = eye.toClip * vec4f( p, 1 );
	return clip.w > 0.15 && all( abs( clip.xy ) < vec2f( 1.1 * clip.w + 0.1 ) );

}

@compute @workgroup_size( 64 ) fn streaks( @builtin( global_invocation_id ) id: vec3u ) {

	const SIDE = 22.0;
	const HIGH_UP = 9.0;
	let i = id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( i, 7, 3 ), 0 );
	let wide = 1.7 * ( 0.7 - 0.3 * log( max( own.x, 0.002 ) ) );      // millimetres across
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
	specks[ i ] = drop( p, p + velocity * falling.open, wide * 0.0005, hides( wide * 0.0005, fast ) * trembles, i );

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
	let q = vec3f( foot.x, begins - fallen( age + falling.open, last ), foot.y );
	specks[ i ] = drop( p, q, wide * 0.0005, hides( wide * 0.0005, ( p.y - q.y ) / falling.open ), i );

}

@compute @workgroup_size( 64 ) fn splashes( @builtin( global_invocation_id ) id: vec3u ) {

	const SIDE = 9.0;
	const EVERY = 0.42;
	let which = id.x / THROWN;
	let i = STREAKS + DRIPS + id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( which, 21, 9 ), 0 );
	let turns = own.x * 64 + falling.moment / EVERY;
	let age = fract( turns ) * EVERY;
	let spot = chances( vec3u( which, 22, u32( floor( turns ) ) ), 0 );
	let toward = lowRain[ 0 ].toward.xyz;
	let foot = falling.mid.xz + ( fract( ( spot.xy * SIDE - falling.mid.xz ) / SIDE + 0.5 ) - 0.5 ) * SIDE;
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
	var wide = mix( 0.00022, 0.0005, fract( lot.y * 31 ) ) * big;
	var begins = 0.0;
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
	let t1 = t + falling.open;
	let q = land + out * t1 - vec3f( 0, 4.905 * t1 * t1, 0 );
	specks[ i ] = drop( p, q, wide, hides( wide, length( q - p ) / falling.open ), i );

}
