// needs: common.wgsl, speck.wgsl ( of the light ), frame.wgsl
// What drifts in the air round the eye ( Drift.ts ): snow, sand, ash, embers, petals, motes of light and dew. Where each is, is told by its number and the second alone.
//
// Every one of them goes with the wind through a box that has no ends: what leaves it on one side comes in on the other. The box stands in the
// world and not with the eye, so that one walks through what is there.
struct Drifting {
	moment: f32,      // the second the frame opens
	open: f32,        // and for how long
	level: f32,       // how high the ground lies there, about
	far: f32,         // how far beyond the middle that of what falls farther off is
	mid: vec3f,       // where what is near the eye is thickest
	shines: f32,      // how brightly an ember glows
	much: array<vec4f, 2>,      // how much there is of each, 0 to 1
	tint: vec4f,      // the motes' colour
}
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<uniform> drifting: Drifting;
@group( 0 ) @binding( 2 ) var<storage, read_write> specks: array<Speck>;
@group( 0 ) @binding( 3 ) var<uniform> frame: Frame;

/** so many altogether, shared among them by how much there is of each */
const DRIFTS = 32768u;
const SNOW = 0u;
const SAND = 1u;
const ASH = 2u;
const EMBER = 3u;
const PETAL = 4u;
const MOTE = 5u;
const DEW = 6u;

/** The one of all the places so far apart from each other that lies in the box round a middle. */
fn boxed( p: vec3f, mid: vec3f, side: vec3f ) -> vec3f { return mid + ( fract( ( p - mid ) / side + 0.5 ) - 0.5 ) * side; }

@compute @workgroup_size( 64 ) fn drift( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	specks[ i ].cover = 0;
	let own = chances( vec3u( i, 31, 3 ), 0 );
	let more = chances( vec3u( i, 32, 3 ), 0 );
	// ( a quarter of them lies far off, and there each stands for many )
	let farther = ( i & 3u ) == 0u;
	let much = drifting.much;
	let drawn = fract( more.x * 17.0 ) * max( dot( much[ 0 ] + much[ 1 ], vec4f( 1 ) ), 1.0 );
	var kind = SNOW;
	var upTo = much[ 0 ].x;
	while ( kind < DEW && drawn >= upTo ) { kind ++; upTo += much[ kind >> 2u ][ kind & 3u ]; }
	if ( drawn >= upTo ) { return; }
	let t = drifting.moment;
	let blows = vec3f( frame.wind.x, 0, frame.wind.y ) * frame.wind.z;
	let turns = 6.2831853 * more;
	var goes = vec3f( 0 );            // m/s: how it goes on the whole
	var aside = vec3f( 0 );           // m: and what it swings beside that
	var wide = 0.0;
	var hides = 0.0;
	var white = 0.0;
	var tint = vec3f( 1 );
	var wisp = false;
	var along = vec3f( 0 );           // m: how long it is itself
	var lasts = drifting.open;      // s: for how long a way of its own it is seen
	var side = select( vec3f( 20, 11, 20 ), vec3f( 90, 40, 90 ), farther );
	// ( a storm throws coarse grains up as high as a house )
	let thrown = smoothstep( 0.6, 1.0, much[ 0 ].y );
	if ( kind == SNOW ) {

		goes = blows * 1.6 + vec3f( 0, -0.9 - 0.5 * own.x, 0 );
		aside = 0.22 * sin( vec3f( 1.1, 0.7, 0.9 ) * t * ( 0.7 + 0.6 * own.y ) + turns );
		// ( flakes that cling together; and light goes on through one as much as it is turned back )
		wide = mix( 0.0022, 0.0062, own.z * own.z );
		hides = 1.0;
		white = 1.3;

	} else if ( kind == SAND ) {

		// ( it runs over the ground in snakes: gusts that go with it )
		goes = blows * mix( 5.0, 11.0, own.x );
		aside = vec3f( 0, 0.12, 0 ) * sin( 5.0 * t + turns );
		wide = mix( 0.0008, 0.0016, own.y ) * mix( 1.0, 2.2, thrown );
		hides = mix( 0.3, 0.55, thrown );
		white = 0.75;
		tint = vec3f( 1.0, 0.82, 0.58 );
		side.y = select( mix( 5.0, 11.0, thrown ), mix( 16.0, 34.0, thrown ), farther );
		// ( farther off no eye tells the grains apart: there some of them are wisps of very many, drawn out by the wind )
		wisp = farther && ( i & 12u ) == 0u;
		if ( wisp ) {

			wide = mix( 0.12, 0.4, own.y );
			hides = 0.15 * thrown;
			lasts = 0.25;

		}

	} else if ( kind == ASH ) {

		goes = blows * 0.8 + vec3f( 0, -0.35 - 0.3 * own.x, 0 );
		aside = 0.35 * sin( vec3f( 1.3, 2.1, 1.1 ) * t * ( 0.6 + 0.6 * own.y ) + turns );
		wide = mix( 0.002, 0.0055, own.z * own.z * own.z );
		hides = 0.8;
		white = 0.22;
		tint = vec3f( 1.0, 0.95, 0.9 );

	} else if ( kind == PETAL ) {

		// ( it sails from side to side as it sinks, and turns over )
		goes = blows * 1.4 + vec3f( 0, -0.35 - 0.35 * own.x, 0 );
		aside = 0.55 * sin( vec3f( 1.2, 1.9, 1.0 ) * t * ( 0.6 + 0.5 * own.y ) + turns );
		wide = mix( 0.0045, 0.009, own.z );
		let rolls = ( 1.4 + 1.6 * own.y ) * t + turns.x;
		hides = 0.35 + 0.65 * abs( sin( rolls ) );
		along = normalize( vec3f( cos( rolls + turns.y ), 0.5 * sin( 1.3 * rolls ), sin( rolls + turns.z ) ) ) * wide * 1.3;
		white = 0.95;
		tint = mix( vec3f( 1.0, 0.72, 0.78 ), vec3f( 1.0, 0.93, 0.92 ), more.y );

	} else if ( kind == MOTE ) {

		goes = blows * 0.15 + vec3f( 0, 0.12 + 0.3 * own.x, 0 );
		aside = 0.9 * sin( vec3f( 0.41, 0.33, 0.37 ) * t * ( 0.6 + 0.8 * own.y ) + turns );
		wide = mix( 0.0025, 0.007, own.z * own.z );
		hides = 0.85;

	} else if ( kind == DEW ) {

		// ( it comes down as if it weighed next to nothing, and is long for how it falls )
		goes = blows * 0.12 + vec3f( 0, -0.45 - 0.45 * own.x, 0 );
		aside = vec3f( 0.12, 0, 0.12 ) * sin( vec3f( 0.7, 0, 0.6 ) * t * ( 0.6 + 0.8 * own.y ) + turns );
		wide = mix( 0.0014, 0.0034, own.z * own.z );
		along = vec3f( 0, -5.0 * wide, 0 );
		hides = 0.45;
		white = 0.8;

	} else {

		goes = blows * 1.2 + vec3f( 0, 0.5 + 1.1 * own.x, 0 );
		aside = 0.3 * sin( vec3f( 2.3, 1.7, 2.9 ) * t * ( 0.6 + 0.7 * own.y ) + turns );
		wide = mix( 0.0012, 0.0028, own.z );
		hides = 0.7;

	}
	var mid = drifting.mid;
	if ( farther ) { mid += normalize( vec3f( eye.ahead.x, 0, eye.ahead.z ) + vec3f( 1e-6, 0, 0 ) ) * drifting.far; }
	if ( kind == SAND ) { mid.y = max( drifting.level + 0.5 * side.y, mid.y - 6.0 ); }
	let from_ = boxed( ( own + 0.01 * more ) * side * 7.0 + goes * t, mid, side ) + aside;
	let off = distance( from_, eye.at.xyz );
	if ( farther && off < 11.0 ) { return; }
	// ( while the picture is open it is nowhere for long )
	let way = goes * lasts + along;
	// ( but in a storm of sand so many go the same way that where one was the next is )
	hides *= clamp( 5.0 * wide / max( length( goes * lasts ), 1e-5 ), select( 0.25, mix( 0.25, 0.7, thrown ), kind == SAND ), 1.0 );
	// ( at the box's sides it goes out, or it would be seen to end there )
	let edge = max( abs( from_ - mid ) / ( 0.5 * side ), vec3f( 0 ) );
	var cover = hides * smoothstep( 1.0, 0.75, max( edge.x, max( edge.y, edge.z ) ) ) * select( 1.0, 4.0, farther && ! wisp );
	if ( kind == SAND ) {

		// ( low over the ground the most of it, and it comes in waves )
		let gust = 0.5 + 0.5 * sin( 0.35 * dot( from_.xz, vec2f( 0.8, 0.55 ) ) - 3.0 * t + 2.0 * sin( 0.13 * from_.x + 0.9 * t ) );
		cover *= exp( -max( from_.y - drifting.level, 0.0 ) / mix( 2.2, 9.0, thrown ) ) * ( 0.25 + 0.75 * gust );

	}
	let clip = eye.toClip * vec4f( from_, 1 );
	if ( cover < 0.004 || clip.w < 0.5 || any( abs( clip.xy ) > vec2f( 1.1 * clip.w + 0.1 ) ) ) { return; }
	var shines = vec3f( 0 );
	if ( kind == EMBER ) {

		// ( the wind makes it glow and it dies down, again and again )
		let lives = fract( t * ( 0.12 + 0.1 * own.y ) + more.y );
		let heat = smoothstep( 0.0, 0.08, lives ) * ( 1.0 - smoothstep( 0.35, 1.0, lives ) ) * ( 0.65 + 0.35 * sin( ( 9.0 + 8.0 * more.z ) * t + turns.x ) );
		shines = drifting.shines * mix( vec3f( 0.9, 0.12, 0.012 ), vec3f( 1.0, 0.42, 0.08 ), heat ) * heat;
		cover *= step( 0.02, heat );

	}
	if ( kind == MOTE ) {

		// ( each breathes at its own pace )
		let breath = pow( 0.5 + 0.5 * sin( ( 0.5 + 0.7 * own.y ) * t + turns.x ), 2.0 );
		shines = drifting.shines * 0.55 * mix( drifting.tint.rgb, vec3f( 1 ), 0.25 * breath ) * breath;
		// ( one before the very eye is a disc and no spark )
		cover *= step( 0.02, breath ) * smoothstep( 1.2, 3.0, off );

	}
	if ( kind == DEW ) {

		// ( now and then one catches the light )
		let glints = pow( 0.5 + 0.5 * sin( ( 1.1 + 1.3 * own.y ) * t + turns.y ), 4.0 );
		shines = drifting.shines * mix( drifting.tint.rgb, vec3f( 1 ), 0.3 ) * ( 0.1 + 0.5 * glints );
		cover *= smoothstep( 1.0, 2.5, off );

	}
	specks[ i ] = Speck( from_, wide, from_ + way, cover, shines, select( 0.5, 1.0, wisp ), 0.35, white, i, pack4x8unorm( vec4f( tint, 1 ) ) );

}
