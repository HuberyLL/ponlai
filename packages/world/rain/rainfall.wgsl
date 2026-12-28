// needs: common.wgsl, speck.wgsl ( of the light ), frame.wgsl, rained.wgsl
// What falls and splashes round the eye when it rains ( Rainfall.ts ). Where each drop is, is told by its number and the second alone.
//
// In the open the rain comes straight down, near the eye drop by drop and farther off a few for many. Under a crown it is gathered by the
// leaves and falls from them, less often and in larger drops ( HESS 24, 4675, 2020: in a wood two thirds of it ), and goes on
// when the rain has stopped. Where a drop lands a crown of water stands up for a moment and throws smaller drops: high from water and stone,
// hardly any from soil.
struct Falling {
	moment: f32,      // the second the frame opens
	open: f32,        // and for how long
	seen: f32,        // how much more is seen of a drop than it truly hides: a film's rain is
	ground: f32,      // how high the ground lies there, about
	mid: vec3f,       // where the rain near the eye is thickest
	far: f32,         // how far beyond that it is for what falls farther off
}

@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> falling: Falling;
@group( 0 ) @binding( 2 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 3 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 4 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 5 ) var fronts: texture_depth_2d;       // with the water before it
@group( 0 ) @binding( 6 ) var moves: texture_2d<f32>;
@group( 0 ) @binding( 7 ) var facing: texture_2d<f32>;

/** how much brighter than it is a splash is shown: like the rain itself, a true one is lost on a film */
const WHITER = 1.7;

/** so many of each, one kind after another */
const STREAKS = 49152u;
const VEILS = 49152u;
const DRIPS = 16384u;
const SPLASHES = 8192u;
const THROWN = 8u;       // its crown, and the drops that it throws up

/** How fast a drop falls at last, metres a second; `wide`: across, millimetres ( Atlas et al. 1973 ). */
fn fallOf( wide: f32 ) -> f32 { return 9.65 - 10.3 * exp( -0.6 * wide ); }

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
/** The one of all the places so far apart from each other that lies in the square round a middle. */
fn round_( p: vec2f, mid: vec2f, side: f32 ) -> vec2f { return mid + ( fract( ( p - mid ) / side + 0.5 ) - 0.5 ) * side; }

/** One drop of the rain in a box `side` wide and `tall` high round a middle: from its number, where it is at this moment. */
fn fallen_( i: u32, salt: u32, mid: vec3f, side: f32, tall: f32, much: f32 ) -> Speck {

	var none: Speck;
	let own = chances( vec3u( i, 7 + salt, 3 ), 0 );
	let wide = 1.3 - 0.55 * log( max( own.x, 0.002 ) );      // millimetres across
	let fast = fallOf( wide );
	// ( its height is one of the world's, so that it does not go along with the eye )
	let turns = own.y * 64 + ( falling.moment * fast + mid.y ) / tall;
	let down = fract( turns ) * tall;
	let spot = chances( vec3u( i, 8 + salt, u32( i32( floor( turns ) ) + 65536 ) ), 0 );
	if ( spot.z >= frame.rain.x ) { return none; }
	let velocity = vec3f( frame.falls.x * 7.5, -fast, frame.falls.y * 7.5 ) + vec3f( own.z - 0.5, 0, fract( own.z * 61 ) - 0.5 ) * 0.7;
	let y = mid.y + 0.65 * tall - down;
	let p = vec3f( round_( spot.xy * side + velocity.xz * ( down / fast ), mid.xz, side ), y ).xzy;
	if ( ! inSight( p ) ) { return none; }
	let over = roofsOver( p );
	if ( over.x > p.y || over.y > p.y + 0.01 ) { return none; }
	// ( a drop trembles as it falls, and its streak is bright and dim by turns: Garg and Nayar 2006 )
	let trembles = 0.65 + 0.35 * sin( 2 * PI * ( falling.moment * 300 / wide + own.x * 9 ) );
	return drop( p, velocity, wide * 0.0005, trembles * much, i );

}
@compute @workgroup_size( 64 ) fn streaks( @builtin( global_invocation_id ) id: vec3u ) { specks[ id.x ] = fallen_( id.x, 0, falling.mid, 18.0, 8.0, 1.0 ); }
/** What falls farther off: each stands for many. */
@compute @workgroup_size( 64 ) fn veils( @builtin( global_invocation_id ) id: vec3u ) {

	let ahead = normalize( vec3f( eye.ahead.x, 0, eye.ahead.z ) + vec3f( 1e-6, 0, 0 ) );
	var one = fallen_( id.x, 100, falling.mid + ahead * falling.far, 72.0, 24.0, 5.0 );
	one.cover *= smoothstep( 11.0, 18.0, distance( one.from_, eye.at.xyz ) );
	specks[ STREAKS + id.x ] = one;

}

/** How far a drop has fallen after so many seconds that began at rest; `last`: how fast it falls in the end. */
fn fallenBy( age: f32, last: f32 ) -> f32 {

	let x = 9.81 * age / last;
	return last * last / 9.81 * ( x + log( 0.5 * ( 1 + exp( -2 * x ) ) ) );

}
@compute @workgroup_size( 64 ) fn drips( @builtin( global_invocation_id ) id: vec3u ) {

	const SIDE = 13.0;
	const EVERY = 2.4;
	let i = STREAKS + VEILS + id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( id.x, 11, 5 ), 0 );
	let turns = own.x * 64 + falling.moment / EVERY;
	let age = fract( turns ) * EVERY;
	let spot = chances( vec3u( id.x, 12, u32( floor( turns ) ) ), 0 );
	if ( spot.z >= frame.rain.z ) { return; }
	let foot = round_( ( own.yz + 0.03 * spot.xy ) * SIDE, falling.mid.xz, SIDE );
	// ( from a leaf somewhere between the top of the crown over this spot and three metres under it )
	let over = roofsOver( vec3f( foot.x, falling.ground, foot.y ) );
	if ( over.x < falling.ground + 1.2 ) { return; }
	let wide = 4 + 1.8 * fract( spot.z * 17 );
	let last = fallOf( wide );
	let begins = max( over.x - 3 * fract( spot.z * 53 ), falling.ground + 1.2 );
	let p = vec3f( foot.x, begins - fallenBy( age, last ), foot.y );
	if ( ! inSight( p ) || roofsOver( p ).y > p.y + 0.01 ) { return; }
	specks[ i ] = drop( p, vec3f( 0, -last * tanh( 9.81 * age / last ), 0 ), wide * 0.0005, 0.08, i );

}

/** Which pixel shows a place; outside of the picture where none does. */
fn pixelOf( p: vec3f ) -> vec2i {

	let clip = eye.toClip * vec4f( p, 1 );
	return vec2i( floor( ( clip.xy / clip.w * vec2f( 0.5, -0.5 ) + 0.5 ) * vec2f( eye.right.w, eye.up.w ) ) );

}
@compute @workgroup_size( 64 ) fn splashes( @builtin( global_invocation_id ) id: vec3u ) {

	const EVERY = 0.42;
	let which = id.x / THROWN;
	// ( close by they lie dense, and farther off, where one is hardly seen, a few stand for all )
	let side = select( 7.0, 26.0, ( which & 3 ) == 0 );
	let i = STREAKS + VEILS + DRIPS + id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( which, 21, 9 ), 0 );
	let turns = own.x * 64 + falling.moment / EVERY;
	let age = fract( turns ) * EVERY;
	let spot = chances( vec3u( which, 22, u32( floor( turns ) ) ), 0 );
	let mid = eye.at.xz + normalize( eye.ahead.xz + vec2f( 1e-6 ) ) * ( 0.4 * side );
	let foot = round_( spot.xy * side, mid, side );
	if ( fract( spot.z * 41 ) < smoothstep( 0.22, 0.5, distance( foot, mid ) / side ) ) { return; }
	let over = roofsOver( vec3f( foot.x, falling.ground, foot.y ) );
	if ( over.z <= 0 || over.y < -1e3 ) { return; }
	let up = over.y - falling.ground;
	var land = vec3f( foot.x - frame.falls.x * up, over.y, foot.y - frame.falls.y * up );
	// what it lands on: seen in the picture, or as good as soil. Where water stands there, that says how high
	let size = vec2f( eye.right.w, eye.up.w );
	var what = 0.0;
	var leaf = false;
	var water = false;
	for ( var k = 0; k < 2; k ++ ) {

		let pixel = pixelOf( land );
		if ( ! inSight( land ) || any( pixel < vec2i( 0 ) ) || any( pixel >= vec2i( size ) ) ) { return; }
		let front = textureLoad( fronts, pixel, 0 );
		let there = eye.at.xyz + rayOf( eye, vec2u( pixel ) ) * ( eye.at.w / max( front, 1e-9 ) );
		water = front > textureLoad( depths, pixel, 0 );
		// ( what stands before it hides it )
		if ( water && there.y > land.y - 0.02 ) { land.y = there.y; }
		else if ( distance( there, land ) > 0.08 ) { return; }
		what = textureLoad( moves, pixel, 0 ).w;
		leaf = ! water && throughOf( textureLoad( facing, pixel, 0 ).w ) > 0.15;

	}
	// ( in the open the rain itself, under a crown its large drops, a third as many )
	let under = over.x > land.y;
	if ( spot.z >= select( frame.rain.x, 0.35 * frame.rain.z, under ) ) { return; }
	let stone = what > 2.5 && ! leaf && ! water;
	let much = select( select( select( 0.35, 0.55, leaf ), 1, stone ), 1, water );
	let k = id.x % THROWN;
	let lot = chances( vec3u( id.x, 23, u32( floor( turns ) ) ), 0 );
	if ( ( f32( k ) + 0.5 ) / f32( THROWN ) > much ) { return; }
	let big = select( 1.0, 1.7, under );
	let turn = 2 * PI * ( ( f32( k ) + 0.7 * lot.x ) / f32( THROWN ) );
	let steep = mix( 0.7, 1.25, lot.y );                // radians up from the ground
	var speed = mix( 0.8, 2.3, lot.z * lot.z ) * sqrt( big ) * select( 0.75, 1, water || stone );
	var out = vec3f( cos( turn ) * cos( steep ), sin( steep ), sin( turn ) * cos( steep ) ) * speed;
	var wide = mix( 0.0004, 0.0011, pow( fract( lot.y * 31 ), 2 ) ) * big;
	var begins = 0.0;
	if ( k == 1 ) {

		// ( the crown: a thin wall of water as wide as a finger, up and down again in a few hundredths of a second )
		const STANDS = 0.055;
		if ( age > STANDS || leaf ) { return; }
		let grown = sin( PI * age / STANDS );
		let at = land + vec3f( 0, 0.0015, 0 );
		specks[ i ] = Speck( at, ( 0.0025 + 0.05 * age ) * big, at + vec3f( 0, 0.011 * grown * big * ( 0.6 + lot.x ), 0 ), 0.7 * grown, vec3f( 0 ), 0.6, 0.35, WHITER, i, 0 );
		return;

	}
	if ( water && k == 0 ) {

		// ( the water closes again under the drop and throws one straight up )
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
