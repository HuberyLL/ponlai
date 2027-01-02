// trail.wgsl: the light inside the clouds ( glow.wgsl ) for a sky that is seen live: only those grains are followed whose light somebody asked for,
// and what is known of them goes on from frame to frame.
//
// A path goes a few steps in every frame and stays where it is until the next one: so a frame's work is always the same, however long a path is,
// and none waits for the longest. Whatever has come to its end tells what it found and is free for another.
//
// It ends once it is out of the clouds, or after as many turns as the pictures made at leisure follow one ( V.bounces ): so no grain waits for what others
// know, and a sky that closes is dark as soon as its own paths tell it.
//
// What is kept is the mean over the paths of their light, times how much cloud each found where it began, and that alone; and how many
// paths tell it, and in which frame the last did: what is old counts for less. All light is kept by the lamp's own of the time, so it
// goes with the hour by itself.
//!use glow.wgsl
//!use about.wgsl
//!use grains.wgsl
//!use strides.wgsl

struct Trails {
	frame: u32,				// ( 24 bits of it )
	count: u32,				// where in the list it is told how many are asked for, and where they begin; how many it holds
	first: u32,
	room: u32,
	start: u32,				// which is the first this time
	most: u32,				// how many are gone through at most
	young: u32,				// so many paths begin at once from a grain of which fewer are known
	share: f32,				// when these have had their choice, so much of the free ways may be given away
	known: f32,				// so many paths count
	more: f32,				// and so many begin at once from a grain of which enough are known
	forgets: f32,			// frames in which what is known counts for half
	since: u32,				// and what was found before this one counts for nothing
	round_: vec4f,			// m: only grains so near ( w ) to this place are followed; all if it is 0
	ways: u32,				// so many paths are under way at once,
	steps: u32,				// and go so many steps in a frame
	foot: f32,				// m, under which there is no cloud, and over which
	top: f32,
	under: f32,				// m, up to where the light in clear air is followed too, under a closed sky
	rains: f32,				// m, up to where rain may fall; 0 if none does
	ahead: f32,				// frames by which the clouds that the nets are told of are ahead of those that are seen
	piece: f32,				// which of the pictures that share a frame's steps this is: each has luck of its own
};
@group( 0 ) @binding( 47 ) var<uniform> R: Trails;
@group( 0 ) @binding( 48 ) var<storage, read> grains: array<u32>;
@group( 0 ) @binding( 49 ) var<storage, read_write> lore: array<vec2u>;		// half floats
@group( 0 ) @binding( 50 ) var<storage, read_write> tries: array<u32>;		// `Tried`
@group( 0 ) @binding( 51 ) var<storage, read_write> next: array<atomic<u32>>;
@group( 0 ) @binding( 52 ) var<storage, read_write> deeper: array<atomic<u32>>;	// what paths ask for: how many; then which, from 16 on; and a bit for each
@group( 0 ) @binding( 55 ) var<storage, read> about: array<About>;
@group( 0 ) @binding( 78 ) var<storage, read> crests: array<array<u32, 16>>;	// how thick the cloud is at most in each grain of a block ( crest.wgsl )

// A path under way.
struct Way {
	o: vec3f,				// the last drop that it came to,
	t: f32,					// and how far it is from there, m
	d: vec3f,
	thick: f32,				// by day how much cloud was known to be in its grain as it began
	l: vec3f,				// the light that it found
	much: f32,				// how much say it has
	bolt: vec4f,			// the way to the place in a stroke of lightning that it looks at, as long as that is far; and how much light it finds if nothing hides it. By day the light that was known as it began, and how old that was ( `then_known` )
	at: u32,				// its grain
	turns: u32,
	since: u32,				// the frame in which it began
	how: u32,
};
@group( 0 ) @binding( 73 ) var<storage, read_write> ways: array<Way>;
const RESTS = 0u;			// free for another path
const GOES = 1u;
const LOOKS = 2u;			// on its way to a stroke of lightning, to see whether that is hidden
const ENDS = 3u;			// it was turned as often as any is followed
const OUT = 4u;				// or is out of the clouds
const TELLS = 5u;			// or was the one to put down what it and others of its grain found

// What `next` holds: how many ways are free, how many of them were given to a grain; then which, and to which; the first of those ways that ended in this
// frame by their grains' slots, and for each of them the next of the same slot, all by their numbers and 1.
const FREE = 0u;
const GIVEN = 1u;
const WAYS = 65536u;
const SLOTS = 32768u;
const OF_FREE = 16u;
const OF_GIVEN = OF_FREE + WAYS;
const SLOT = OF_GIVEN + WAYS;
const AFTER = SLOT + SLOTS;
const FOUND = AFTER + WAYS;		// for every part of the nets sixteen numbers, by colour, of the light that its paths found in this frame: what was more than one may bring ( `LUCKY` ), and one that is free;
								// what was not, and one that is free; the same of those alone whose grain was known as they began, and how many they are; and what was known, and how old that was;
const PAST = FOUND + PARTS * 16u;	// the same of all frames up to now, the older the less;
const THERE = PAST + PARTS * 16u;	// and what follows from it: by how much the light there is to be raised, and how it goes ( `there` );
const WIDELY = THERE + PARTS * 6u;	// and the last eight of the sixteen once more, for all parts at one place taken together: those of this frame,
const WIDELY_PAST = WIDELY + WHOLE * 8u;	// and those up to now

const DEEPER = 65536u;
const ASKS = 0.25;			// so many of the paths that see the air over the sea ask for the light there
const WAITS = 6u;			// frames before a grain has its turn again: its path is under way so long
const SETTLED = 0.5;		// a grain that has so great a share of the paths that count comes after those that have less
override ALL: bool = false;	// their turn is after that of the others
override STARTS: u32 = 8u;	// places that a path chooses from to begin

fn grain_of( at: u32 ) -> vec4u {

	let s = vec3u( at % GRAINS.x, ( at / GRAINS.x ) % GRAINS.y, ( at / ( GRAINS.x * GRAINS.y ) ) % GRAINS.z );
	let k = at / ( GRAINS.x * GRAINS.y * GRAINS.z );
	return vec4u( ( s.xy - vec2u( N[ k ].first ) / 2u ) & ( GRAINS.xy - 1u ), s.z, k );

}

// Of every grain it is kept in which frame it had its last turn, how old on the mean is what was known then, in frames, and how many paths tell it. Of
// the frame there are 18 bits: what is over an hour old may look new, but then there are other clouds ( `since_when` ).
struct Tried { then: u32, age: f32, many: f32 };
fn tried( at: u32 ) -> Tried {

	let v = tries[ at ];
	return Tried( R.frame - ( ( R.frame - ( v >> 14u ) ) & 0x3ffffu ), 4.0 * f32( ( v >> 8u ) & 63u ), f32( v & 255u ) );

}
fn age_now( v: Tried ) -> f32 { return v.age + f32( R.frame - v.then ); }

// ( both numbers are rounded either way: or a few paths would never be forgotten, and what is touched often would not grow old )
fn try_now( at: u32, age: f32, many: f32 ) { tries[ at ] = ( R.frame << 14u ) | ( u32( min( age / 4.0 + rnd(), 63.0 ) ) << 8u ) | u32( min( many + rnd(), 255.0 ) ); }

// What was found before that frame is of another cloud.
fn since_when( k: u32, c: vec3u ) -> u32 { return max( about[ block_at( k, stored( k, c / 4u ) ) ].since & 0xffffffu, R.since ); }

// Whether what is known of a grain is the light of the clear air under a closed sky.
const AIR = 1e-3;			// g/m3: a grain that holds less is such a one
fn in_air( at: u32 ) -> bool { return ! ALONE && V.flash.w > 0.0 && kept( at ).w <= AIR; }

// How many paths tell of a grain, for what they still count.
const LASTS = 8.0;	// that light is so much longer remembered: few paths tell it, and it changes as the whole sky does, not as one cloud
fn told_of( at: u32, k: u32, c: vec3u ) -> f32 {

	let v = tried( at );
	if ( v.many == 0.0 || v.then < since_when( k, c ) ) { return 0.0; }
	return v.many * exp2( - f32( R.frame - v.then ) / ( R.forgets * select( 1.0, LASTS, in_air( at ) ) ) );

}

// Asks for the light at a place ( `want_light` ).
fn ask_deeper( w: vec3f ) {

	let k = net_of( w );
	if ( k == NETS ) { return; }
	let i = grain_by( k, w );
	let bit = 1u << ( i & 31u );
	let at = 16u + DEEPER + ( i >> 5u );
	if ( ( atomicLoad( &deeper[ at ] ) & bit ) != 0u || ( atomicOr( &deeper[ at ], bit ) & bit ) != 0u ) { return; }
	let n = atomicAdd( &deeper[ 0 ], 1u );
	if ( n < DEEPER ) { atomicStore( &deeper[ 16u + n ], i ); }

}

fn middle( k: u32, g: vec3u ) -> vec3f { return N[ k ].lo + ( vec3f( g ) + 0.5 ) * 2.0 * vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall ); }

// Which ways are free.
@compute @workgroup_size( 64 )
fn rest( @builtin( global_invocation_id ) which: vec3u ) {

	if ( which.x >= R.ways ) { return; }
	// ( those that looked for the stroke before this one end here )
	if ( ALONE && ways[ which.x ].since < R.since ) { ways[ which.x ].how = RESTS; }
	if ( ways[ which.x ].how != RESTS ) { return; }
	atomicStore( &next[ OF_FREE + atomicAdd( &next[ FREE ], 1u ) ], which.x );

}

// Which of the grains that are asked for get one of them.
@compute @workgroup_size( 64 )
fn choose( @builtin( global_invocation_id ) which: vec3u ) {

	let many = min( grains[ R.count ], R.room );
	let room = u32( R.share * f32( atomicLoad( &next[ FREE ] ) ) );
	if ( which.x >= min( many, R.most ) || atomicLoad( &next[ GIVEN ] ) >= room ) { return; }
	var at = grains[ R.first + ( R.start + which.x ) % many ];
	if ( ALONE ) {

		// ( many small ones ask for the same broad one: about one of them is enough )
		let small = grain_of( at );
		state = hash3( vec3u( at, R.frame, 76u ) ).x;
		if ( small.w < BROAD && rnd() >= exp2( - 2.0 * f32( BROAD - small.w ) ) ) { return; }
		at = grain_by( broad_net( small.w ), middle( small.w, small.xyz ) );

	}
	let before = tried( at );
	if ( R.frame - before.then < WAITS && tries[ at ] > 0u ) { return; }
	let g = grain_of( at );
	if ( R.round_.w > 0.0 && distance( middle( g.w, g.xyz ), R.round_.xyz ) > R.round_.w + 2.0 * N[ g.w ].cell ) { return; }

	let told = told_of( at, g.w, g.xyz );
	if ( ! ALL && told > SETTLED * R.known ) { return; }
	let each = max( R.young, u32( told + R.more ) ) - u32( told );
	let i = atomicAdd( &next[ GIVEN ], each );
	if ( i + each > room ) { atomicSub( &next[ GIVEN ], each ); return; }
	for ( var s = i; s < i + each; s ++ ) { atomicStore( &next[ OF_GIVEN + s ], at ); }

	state = hash3( vec3u( at, R.frame, 77u ) ).x;
	try_now( at, age_now( before ), told );

}

var<private> own: Way;

// The path is at a drop: what it finds there, and where it goes on.
fn stands() {

	let kind = kind_there();
	own.t = 0.0;
	if ( ALONE ) {

		let f = flare( kind );
		own.bolt = vec4f( f.way * f.far, f.much );
		own.how = LOOKS;
		return;

	}
	arrives( kind );
	own.how = select( ENDS, GOES, goes_on( kind ) );

}

fn begun() -> Path { return Path( own.o, own.d, own.l, pow( 1.0 - LOST, f32( max( own.turns, 23u ) - 23u ) ), select( easy_after( own.turns ), 1.0, own.turns == 0u ), own.turns ); }
fn stays( i: u32 ) {

	own.o = path.o;
	own.d = path.d;
	own.l = path.l;
	own.turns = path.turns;
	ways[ i ] = own;

}

// Where the new paths begin ( as in `follow` ).
@compute @workgroup_size( 64 )
fn begin( @builtin( global_invocation_id ) which: vec3u ) {

	if ( which.x >= atomicLoad( &next[ GIVEN ] ) ) { return; }
	let i = atomicLoad( &next[ OF_FREE + which.x ] );
	let at = atomicLoad( &next[ OF_GIVEN + which.x ] );
	let g = grain_of( at );
	let k = g.w;
	let size = 2.0 * vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let mid = middle( k, g.xyz );
	let haze = select( 0.0, HAZE, V.flash.w > 0.0 && mid.z < R.under );
	let look = rising( mid, normalize( vec3f( mid.xy, mid.z - dot( mid.xy, mid.xy ) * BEND ) - V.eye.xyz ) );
	state = hash3( vec3u( i, R.frame, 78u ) ).x;
	var w = vec3f( 0.0 );
	var m = 0.0;
	var holds = 0.0;
	for ( var j = 0u; j < STARTS; j ++ ) {

		let p = mid + ( vec3f( rnd(), rnd(), rnd() ) - 0.5 ) * size;
		let here = thick_at( k, p ) + haze;
		let v = here * shows( k, p, look );
		holds += here;
		m += v;
		if ( rnd() * m < v ) { w = p; }

	}
	let o = vec3f( w.xy, w.z - dot( w.xy, w.xy ) * BEND );
	own = Way( o, 0.0, normalize( o - V.eye.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 ) ), 0.0, vec3f( 0.0 ), sqrt( m * holds ), vec4f( 0.0 ), at, 0u, R.frame, ENDS );
	path = begun();
	if ( m > 0.0 ) { stands(); }
	if ( ! ALONE ) { own.bolt = then_known( at ); own.thick = kept( at ).w; }
	stays( i );

}

// How far a path may go from a place without meeting any cloud or rain ( `clear_for` ), 0 where it may meet some at once. The strides know nothing
// of rain: up to where it begins only a block without any is gone through at once.
fn free_for( k: u32, w: vec3f, e: vec3f ) -> f32 {

	let far = clear_for( k, w, e );
	if ( far <= 0.0 || R.rains <= 0.0 ) { return far; }
	if ( w.z > R.rains ) { return select( far, min( far, ( R.rains - w.z ) / min( e.z, - 1e-6 ) + 0.01 * N[ k ].tall ), e.z < 0.0 ); }
	let block = stay( k, w, e );
	return select( 0.0, min( far, block.far ), peak[ block.block ] <= 0.0 );

}

// Through the grain of a net where a line is: how thick the cloud is there at most, and how far the line goes yet till it is out of it.
struct Through { most: f32, far: f32 };
fn through( k: u32, w: vec3f, e: vec3f ) -> Through {

	let size = 2.0 * vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let g = clamp( vec3i( floor( ( w - N[ k ].lo ) / size ) ), vec3i( 0 ), vec3i( GRAINS ) - 1 );
	let i = u32( g.x & 3 ) + 4u * u32( g.y & 3 ) + 16u * u32( g.z & 3 );
	let told = crests[ block_at( k, stored( k, vec3u( g ) / 4u ) ) ][ i >> 2u ];
	return Through( crest_of( ( told >> ( 8u * ( i & 3u ) ) ) & 0xffu ), leaves( w, e, N[ k ].lo + vec3f( g ) * size, N[ k ].lo + vec3f( g + 1 ) * size ) + 0.002 * size.x );

}

// On with all that are under way. As often as the thickest place of a grain asks for, a path may meet a drop there; and it does as often as the
// place that it has come to is as thick as that. So nothing of how rough a cloud is gets lost, as it would between a place and the next a cell
// further, and how far a path goes yet does not depend on how far it came: it may stay anywhere.
@compute @workgroup_size( 64 )
fn go( @builtin( global_invocation_id ) which: vec3u ) {

	let i = which.x;
	if ( i >= R.ways || ( ways[ i ].how != GOES && ways[ i ].how != LOOKS ) ) { return; }
	own = ways[ i ];
	path = begun();
	state = hash3( vec3u( i, R.frame, 79u + 256u * u32( R.piece ) ) ).x;
	for ( var n = 0u; n < R.steps && ( own.how == GOES || own.how == LOOKS ); n ++ ) {

		let looks = ALONE && own.how == LOOKS;
		var d = path.d;
		var till = 1e9;
		if ( looks ) { till = max( length( own.bolt.xyz ), 1e-3 ); d = own.bolt.xyz / till; }
		let w = risen( path.o + d * own.t );
		let e = rising( w, d );
		let k = net_of( w );
		let gone = k == NETS || own.t > FAR_AIR || ( w.z > R.top && e.z > 0.0 ) || ( w.z < R.foot && d.z < - 0.015 );
		var met = false;
		if ( ! gone ) {

			let here = through( k, w, e );
			var far = here.far;
			if ( here.most > 0.0 ) {

				let s = - log( 1.0 - rnd() ) / ( V.thick * select( path.easy, min( path.easy, V.wide ), looks ) * here.most );
				if ( s < far ) {

					far = s;
					met = rnd() * here.most < thick_at( k, risen( path.o + d * ( own.t + s ) ) );

				}

			} else { far = max( far, free_for( k, w, e ) ); }
			own.t += far;

		}

		if ( looks ) {

			// it is there, or the stroke is hidden
			let there = gone || own.t >= till;
			if ( ! there && ! met ) { continue; }
			if ( there ) { path.l += V.flash.xyz * own.bolt.w; }
			own.t = 0.0;
			own.how = select( ENDS, GOES, goes_on( kind_there() ) );

		} else if ( gone ) { own.how = OUT; } else if ( met ) {

			path.o += d * own.t;
			stands();

		}

	}
	stays( i );

}

fn slot_of( at: u32 ) -> u32 { return SLOT + ( ( at * 2654435769u ) >> 17u ); }

// What those that got out see there. And those of one grain that end in the same frame find each other.
@compute @workgroup_size( 64 )
fn finish( @builtin( global_invocation_id ) which: vec3u ) {

	let i = which.x;
	if ( i >= R.ways || ways[ i ].how < ENDS ) { return; }
	own = ways[ i ];
	let g = grain_of( own.at );
	if ( own.since < since_when( g.w, g.xyz ) ) { ways[ i ].how = RESTS; return; }
	if ( own.how == OUT && ! ALONE ) {

		state = hash3( vec3u( i, R.frame, 80u ) ).x;
		passed = vec3f( 0.0, 0.0, - 1.0 );
		ways[ i ].l = own.l + begun().alive * away( own.o, own.d, max( own.t, 1.0 ) );
		if ( V.flash.w > 0.0 && passed.z >= 0.0 && rnd() < ASKS ) { ask_deeper( vec3f( passed.xy, max( passed.z, 5.0 ) ) ); }

	}
	atomicStore( &next[ AFTER + i ], atomicExchange( &next[ slot_of( own.at ) ], i + 1u ) );

}

// ( the light deep in a storm is a ten thousandth of the lamp's own, where a half float has few steps left; and it is rounded to the nearest, whatever the
// card would do: a little less each time would add up )
const DARKS = vec4f( vec3f( 64.0 ), 1.0 );
fn kept( at: u32 ) -> vec4f { return vec4f( unpack2x16float( lore[ at ].x ), unpack2x16float( lore[ at ].y ) ) / DARKS; }
fn keep( at: u32, v: vec4f ) {

	let n = bitcast<vec4f>( ( bitcast<vec4u>( min( v * DARKS, vec4f( 65000.0 ) ) ) + 0x1000u ) & vec4u( 0xffffe000u ) );
	lore[ at ] = vec2u( pack2x16float( n.xy ), pack2x16float( n.zw ) );

}

// Puts what they found to what was known of their grain: the first of them does it for all.
@compute @workgroup_size( 64 )
fn learn( @builtin( global_invocation_id ) which: vec3u ) {

	let i = which.x;
	if ( i >= R.ways || ways[ i ].how < ENDS ) { return; }
	let at = ways[ i ].at;
	var all_ = vec4f( 0.0 );
	var over = vec3f( 0.0 );
	var found = vec4f( 0.0 );
	var was = vec4f( 0.0 );
	var many = 0.0;
	var took = 0.0;
	let g = grain_of( at );
	// ( in the clear air what is guessed has to do for what is not known yet: the first path of all may be the one that has luck )
	var round_ = known_round( g );
	if ( round_ <= 0.0 && ways[ i ].much <= AIR && ! ALONE ) { round_ = glow_guessed( middle( g.w, g.xyz ) ).y / glowing(); }
	for ( var j = atomicLoad( &next[ slot_of( at ) ] ); j > 0u; j = atomicLoad( &next[ AFTER + j - 1u ] ) ) {

		if ( ways[ j - 1u ].at != at ) { continue; }
		if ( many == 0.0 && j - 1u != i ) { return; }
		let much = ways[ j - 1u ].much;
		let l = ways[ j - 1u ].l / glowing();
		let left = select( vec2f( 1.0 ), min( vec2f( LUCKY, SPECKS ) * round_ / max( l.y, 1e-20 ), vec2f( 1.0 ) ), round_ > 0.0 );
		all_ += much * vec4f( l * left.x, 1.0 );
		over += much * l * ( left.y - left.x );
		let then = ways[ j - 1u ].bolt;
		if ( ! ALONE && then.w >= 0.0 ) {

			let say = min( much / ways[ j - 1u ].thick, 4.0 );
			found += say * vec4f( l * left.x, 1.0 );
			was += say * then;

		}
		took += f32( ( R.frame - ways[ j - 1u ].since ) & 0xffffffu );
		many += 1.0;

	}
	if ( round_ > 0.0 && all_.w > 0.0 ) {

		// ( each grain counts alike, however bright it is and however much cloud it holds )
		let part = FOUND + 16u * part_of( at, u32( level_of( round_ ) + 0.5 ) );
		let unit = MUCH * many / ( all_.w * round_ );
		for ( var c = 0u; c < 3u; c ++ ) {

			atomicAdd( &next[ part + c ], u32( min( over[ c ] * unit, MOST ) + 0.5 ) );
			atomicAdd( &next[ part + 4u + c ], u32( min( all_[ c ] * unit, MOST ) + 0.5 ) );

		}
		let light = MUCH * vec4f( vec3f( 1.0 / round_ ), 1.0 );
		let place = WIDELY + 8u * whole_of( at );
		for ( var c = 0u; c < 4u; c ++ ) {

			let now = u32( min( found[ c ] * light[ c ], MOST ) + 0.5 );
			let then = u32( min( was[ c ] * light[ c ], MOST ) + 0.5 );
			atomicAdd( &next[ part + 8u + c ], now );
			atomicAdd( &next[ part + 12u + c ], then );
			atomicAdd( &next[ place + c ], now );
			atomicAdd( &next[ place + 4u + c ], then );

		}

	}
	let v = tried( at );
	let known = min( v.many + many, R.known );
	let share = min( many / known, 1.0 );
	keep( at, mix( kept( at ), all_ / many, share ) );
	state = hash3( vec3u( i, R.frame, 81u ) ).x;
	try_now( at, mix( age_now( v ), took / many, share ), known );
	ways[ i ].how = TELLS;

}

const SURE = 16.0;			// a neighbour of which so many paths are known has its full say

// Most of the light deep in a dark cloud is brought by a few paths of many, which happen on some bright place far off. With tens of paths a grain, one would have
// such luck and the next would not, and a cloud that is all but even would be full of blotches. So no path brings more than so many times the light that is
// known round there, and what is over goes to all grains of that part of the sky, each by how bright it is: nothing is lost, and none stands out by luck.
const LUCKY = 6.0;
const SPECKS = 60.0;	// what is over so many times that light is lost, as it is where a picture is made at leisure ( `settled` )
fn number( at: u32 ) -> f32 { return bitcast<f32>( atomicLoad( &next[ at ] ) ); }

// The light of a gram that is known in and round a grain; 0 if none is.
fn known_round( g: vec4u ) -> f32 {

	if ( ALONE ) { return 0.0; }
	let mid = middle( g.w, g.xyz );
	var v = vec4f( 0.0 );
	for ( var i = 0u; i < 8u; i ++ ) { v += in_net( glow, g.w, mid + ( vec3f( f32( i & 1u ), f32( ( i >> 1u ) & 1u ), f32( i >> 2u ) ) * 2.0 - 1.0 ) * vec3f( N[ g.w ].cell, N[ g.w ].cell, N[ g.w ].tall ) ); }
	return select( glow_at( mid ).y / glowing(), v.y / max( v.w, 1e-9 ), v.w > 1e-4 );

}

// What is known of a grain was found over the last second and more, of one that has only just come into sight in the last moment. Where a front comes in, the
// light falls to a half in that time: the one would be too bright yet, and the other, whose paths go through the clouds of a little later, too dark
// already. So all light is taken to what it is now, by its age and by how the light goes in that part of the sky: this is told by all grains there
// together, whose new paths find so much less or more than was known of them. Each path is held against what was known as it began: those that get
// out soon and those that wander for long find different light, and of a grain just come into sight the one kind would be old and the other new.
const PART = 16u;			// grains a side has such a part, over the whole height of its net,
const ALONG = 8u;			// and so many of them lie side by side
const LEVELS = 14u;		// for each its light by how bright it is, in steps of twice: a dark place next to a bright one has more of its light by luck, and loses it sooner
const FLOORS = 5u;			// and for each the lowest layers of grains by themselves: right over the sea light comes in from far off under the clouds, and none of that belongs higher up; and the clear air under a closed sky by itself, where more is luck than in any cloud
const PARTS = 7u * ALONG * ALONG * LEVELS * FLOORS;
const WHOLE = 7u * ALONG * ALONG;	// all of these at one place taken together
const EVERY = 4u;			// a part is gone over in every so many frames
const OLD = 4.0;			// a grain of which so many paths are known has something to tell
const VARIES = 4.0;	// what one path finds is as good as anything: so great is the square of its spread against the mean
const GOES_BY = 0.006;		// and so fast light goes, a frame, if it does
const FASTEST = 0.015;		// a frame
fn floor_of( at: u32 ) -> u32 { return at / ( GRAINS.x * GRAINS.y * GRAINS.z ) * FLOORS + select( min( ( at / ( GRAINS.x * GRAINS.y ) ) % GRAINS.z, FLOORS - 2u ), FLOORS - 1u, in_air( at ) ); }
fn part_of( at: u32, level: u32 ) -> u32 { return ( ( floor_of( at ) * LEVELS + level ) * ALONG + ( at / GRAINS.x ) % GRAINS.y / PART ) * ALONG + at % GRAINS.x / PART; }
fn whole_of( at: u32 ) -> u32 { return ( at / ( GRAINS.x * GRAINS.y * GRAINS.z ) * ALONG + ( at / GRAINS.x ) % GRAINS.y / PART ) * ALONG + at % GRAINS.x / PART; }
fn level_of( light: f32 ) -> f32 { return clamp( - log2( max( light, 1e-9 ) ), 0.0, f32( LEVELS - 1u ) ); }

// By how much the light at a grain is to be raised, for what luck brought elsewhere; and how much brighter it grows in a frame, as a share of it, less than 0 where it falls. Each
// colour by itself: as a front takes the sun, what is left is ever more the sky's, and light that is a second old would be too red.
struct Goes { more: vec3f, grows: vec3f };
fn there( at: u32, light: f32 ) -> Goes {

	var sum = Goes( vec3f( 0.0 ), vec3f( 0.0 ) );
	if ( ALONE ) { return sum; }
	let p = vec3f( ( vec2f( f32( at % GRAINS.x ), f32( ( at / GRAINS.x ) % GRAINS.y ) ) + 0.5 ) / f32( PART ) + f32( ALONG ) - 0.5, level_of( light ) );
	let f = fract( p );
	let high = floor_of( at );
	for ( var i = 0u; i < 8u; i ++ ) {

		let c = vec3u( i & 1u, ( i >> 1u ) & 1u, i >> 2u );
		let q = vec3u( ( vec2u( p.xy ) + c.xy ) % ALONG, min( u32( p.z ) + c.z, LEVELS - 1u ) );
		let w = mix( 1.0 - f, f, vec3f( c ) );
		let one = THERE + 6u * ( ( ( high * LEVELS + q.z ) * ALONG + q.y ) * ALONG + q.x );
		sum.more += w.x * w.y * w.z * vec3f( number( one ), number( one + 1u ), number( one + 2u ) );
		sum.grows += w.x * w.y * w.z * vec3f( number( one + 3u ), number( one + 4u ), number( one + 5u ) );

	}
	return sum;

}

// What is known of a grain, for a path that begins there: the light of a gram, and how old that is, frames; less than 0 if few paths tell it.
fn then_known( at: u32 ) -> vec4f {

	let v = tried( at );
	let was = kept( at );
	if ( v.many < OLD || was.w <= 0.0 ) { return vec4f( vec3f( 0.0 ), - 1.0 ); }
	return vec4f( was.xyz / was.w, age_now( v ) );

}

// What is known of a grain as it is now: its light, raised by its share of what luck brought, and how much say it has. by: what is held of the layer that it lies in,
// for right over the sea less is luck than a little higher.
var<private> told_by: f32;	// how many paths tell of the grain that was asked last
fn known_now( k: u32, q: vec3i, by: Goes ) -> vec4f {

	if ( any( q < vec3i( 0 ) ) || any( q >= vec3i( GRAINS ) ) ) { return vec4f( 0.0 ); }
	let j = grain_at( k, vec3u( q ) );
	told_by = told_of( j, k, vec3u( q ) );
	let sure = min( told_by / SURE, 1.0 );
	let v = kept( j );
	if ( sure <= 0.0 || v.w <= 0.0 ) { return vec4f( 0.0 ); }
	let now = exp( clamp( by.grows * ( age_now( tried( j ) ) + abs( N[ k ].late ) - R.ahead ), vec3f( - 0.7 ), vec3f( 0.7 ) ) );
	return vec4f( v.xyz / v.w * now * ( 1.0 + by.more ), v.w * sure );

}

// How bright a grain is told to be up to now; 0 if nothing is.
fn told_now( k: u32, q: vec3i ) -> f32 {

	let j = grain_at( k, vec3u( q ) );
	let v = textureLoad( glow, vec3u( j % GRAINS.x, ( j / GRAINS.x ) % GRAINS.y, j / ( GRAINS.x * GRAINS.y ) ), 0 );
	return select( 0.0, v.y / max( v.w, 1e-9 ), v.w > 1e-4 );

}

// Few paths find the light that is left under a front that comes in, and by some twenty of them each grain would stand out from the next. So all within two
// grains of it tell of it too, those farther off the more the fewer paths it has itself: some `TOGETHER` paths in all. But the more unlike the light is that one
// is told to have, the less it has to say: under a gap in the clouds it is bright and next to that dark, and right over the sea light comes in from far off
// that never gets a hundred metres higher.
//
// How unlike two are is known no better than their paths tell it. In the clear air under a closed sky a handful tell each grain, and the one of them that finds the
// sun through a thin place brings more than all others: such a grain would be unlike all round it, and so nobody would set it right. So there only what is more than
// chance counts as unlike.
const TOGETHER = 500.0;
const UNLIKE = 1.0;			// half as bright or twice as bright: as if it were so much farther off
const BY_CHANCE = VARIES / ( 0.6931 * 0.6931 );	// the square of how many times twice as bright one path alone may make a grain
var<private> goes: array<Goes, 5>;	// by the layers under and over it
fn together( k: u32, c: vec3i, paths: f32, airy: bool ) -> vec4f {

	// ( so many grains count as one that has all the say where each step takes so much of it, in all three ways: ( 2 pi / ( soft ln 2 ) ) ^ 1.5 )
	let soft = softness( k, c, clamp( 9.0647 * pow( max( paths, 1.0 ) / TOGETHER, 2.0 / 3.0 ), 0.05 * H.soft, H.soft ) );
	let most = brightest();
	let here = told_now( k, c );
	var s = vec4f( 0.0 );
	for ( var i = 0; i < 125; i ++ ) {

		let e = vec3i( i % 5, ( i / 5 ) % 5, i / 25 ) - 2;
		let v = known_now( k, c + e, goes[ e.z + 2 ] );
		if ( v.w <= 0.0 ) { continue; }
		let there = told_now( k, c + e );
		// ( of a stroke of lightning so few paths tell that what is unlike is luck )
		let times = select( 0.0, log2( max( there, 1e-20 ) / max( here, 1e-20 ) ), ! ALONE && min( there, here ) > 0.0 );
		let chance = select( 0.0, BY_CHANCE * ( 1.0 / max( paths, 1.0 ) + 1.0 / max( told_by, 1.0 ) ), airy );
		s += v.w * exp2( - dot( vec3f( e * e ), soft ) - UNLIKE * times * times / ( 1.0 + chance ) ) * vec4f( min( v.xyz, most ), 1.0 );

	}
	return s;

}

// What is told of a grain by what is known of it and round it.
fn told( at: u32, g: vec4u, airy: bool ) -> vec4f {

	let c = vec3i( g.xyz );
	for ( var n = 0; n < 5; n ++ ) {

		let z = c.z + n - 2;
		if ( ALONE || z < 0 || z >= i32( GRAINS.z ) ) { continue; }
		let q = vec4u( g.xy, u32( z ), g.w );
		let j = grain_at( q.w, q.xyz );
		let light = known_round( q );
		goes[ n ] = there( j, select( kept( j ).y / max( kept( j ).w, 1e-9 ), light, light > 0.0 ) );

	}
	for ( var n = 0; n < 27; n ++ ) {

		let e = vec3i( n % 3, ( n / 3 ) % 3, n / 9 ) - 1;
		near[ n ] = known_now( g.w, c + e, goes[ e.z + 2 ] );

	}
	return told_light( together( g.w, c, told_of( at, g.w, g.xyz ), airy ), 1.0 );

}

// What is known of those grains now, for whoever looks ( `settle` ).
@compute @workgroup_size( 64 )
fn tell( @builtin( global_invocation_id ) which: vec3u ) {

	let i = which.x;
	if ( i >= R.ways || ways[ i ].how < ENDS ) { return; }
	if ( ways[ i ].how != TELLS ) { ways[ i ].how = RESTS; return; }
	let at = ways[ i ].at;
	let g = grain_of( at );
	let v = told( at, g, in_air( at ) );
	ways[ i ].l = v.xyz;
	ways[ i ].much = v.w;

}

// ( and only then puts it where they look: a texture is not read and written at once )
@compute @workgroup_size( 64 )
fn put( @builtin( global_invocation_id ) which: vec3u ) {

	let i = which.x;
	if ( i >= R.ways || ways[ i ].how != TELLS ) { return; }
	ways[ i ].how = RESTS;
	let at = ways[ i ].at;
	textureStore( glow_out, vec3u( at % GRAINS.x, ( at / GRAINS.x ) % GRAINS.y, at / ( GRAINS.x * GRAINS.y ) ), vec4f( ways[ i ].l, ways[ i ].much ) );

}

// A grain in the clear air is told again and again by all that is known round it, whether a path of its own ended or not. So few are asked for there that one is told
// seldom, and for the first time while next to nothing is known round it: a path that had luck stood as a bright block in the haze until the next one came,
// seconds later. And those between them that nobody followed are told too, or the light would break off at their sides. In every frame it is the turn of one
// grain of each column, in one net.
@group( 0 ) @binding( 87 ) var<storage, read_write> again: array<vec4f>;
fn turn_of( g: vec2u ) -> vec4u {

	var layers: array<u32, 7>;
	var all_ = 0u;
	for ( var k = 0u; k < 7u; k ++ ) { layers[ k ] = min( u32( max( R.under / ( 2.0 * N[ k ].tall ) + 0.5, 0.0 ) ), GRAINS.z ); all_ += layers[ k ]; }
	if ( all_ == 0u ) { return vec4u( g, 0u, 7u ); }
	var n = ( R.frame + ( ( ( g.y * GRAINS.x + g.x ) * 2654435769u ) >> 16u ) ) % all_;
	var k = 0u;
	while ( n >= layers[ k ] ) { n -= layers[ k ]; k ++; }
	return vec4u( g, n, k );

}

@compute @workgroup_size( 8, 8 )
fn retell( @builtin( global_invocation_id ) which: vec3u ) {

	let i = which.y * GRAINS.x + which.x;
	again[ i ] = vec4f( 0.0 );
	let g = turn_of( which.xy );
	if ( g.w == 7u ) { return; }
	let at = grain_at( g.w, g.xyz );
	let crest = crests[ block_at( g.w, stored( g.w, g.xyz / 4u ) ) ][ ( g.y & 3u ) + 4u * ( g.z & 3u ) ];
	if ( select( ( ( crest >> ( 8u * ( g.x & 3u ) ) ) & 0xffu ) != 0u, kept( at ).w > AIR, kept( at ).w > 0.0 ) ) { return; }
	again[ i ] = told( at, g, true );

}

@compute @workgroup_size( 8, 8 )
fn reput( @builtin( global_invocation_id ) which: vec3u ) {

	let v = again[ which.y * GRAINS.x + which.x ];
	if ( v.w <= 0.0 ) { return; }
	let g = turn_of( which.xy );
	let at = grain_at( g.w, g.xyz );
	textureStore( glow_out, vec3u( at % GRAINS.x, ( at / GRAINS.x ) % GRAINS.y, at / ( GRAINS.x * GRAINS.y ) ), v );

}

// What follows from what the paths of each part found, up to now.
const MUCH = 256.0;				// what stands for 1 in the sums of a frame,
const MOST = 4000.0 * MUCH;		// and the most that the paths of one grain bring
const ENOUGH = MUCH * 50.0;		// of so many paths and more it is believed how much is luck

// How much brighter the light grows in a frame, as a share of it, by the last eight numbers of the sixteen; and if they do not tell, what is held to be so anyway.
// ( What may be chance alone counts for nothing: a sky that does not change must not flicker. )
fn goes_by( found: vec4f, was: vec4f, anyway: vec3f ) -> vec3f {

	if ( found.w <= MUCH || any( min( found.xyz, was.xyz ) <= vec3f( 0.0 ) ) ) { return anyway; }
	let age = was.w / found.w;
	let gone = log( found.xyz / was.xyz ) - anyway * age;
	let doubt = VARIES * MUCH / found.w;
	return anyway + max( 1.0 - 4.0 * doubt / max( dot( gone, gone ) / 3.0, 1e-9 ), 0.0 ) * age / ( age * age + doubt / ( GOES_BY * GOES_BY ) ) * gone;

}
fn four( at: u32 ) -> vec4f { return vec4f( number( at ), number( at + 1u ), number( at + 2u ), number( at + 3u ) ); }

@compute @workgroup_size( 64 )
fn weigh( @builtin( global_invocation_id ) which: vec3u ) {

	let part = EVERY * which.x + R.frame % EVERY;
	if ( part >= PARTS ) { return; }

	// with those round it, so that they go on evenly from one to the next
	let own = vec2u( part % ALONG, ( part / ALONG ) % ALONG );
	var sums: array<vec4f, 4>;
	var whole: array<vec4f, 2>;
	let level = ( part / ( ALONG * ALONG ) ) % LEVELS;
	for ( var n = 0u; n < 11u; n ++ ) {

		if ( ( n == 9u && level == 0u ) || ( n == 10u && level + 1u == LEVELS ) ) { continue; }
		let q = select( ( own + vec2u( n % 3u, n / 3u ) + ALONG - 1u ) % ALONG, own, n > 8u );
		let at = PAST + 16u * ( part - own.y * ALONG - own.x + q.y * ALONG + q.x + select( 0u, ALONG * ALONG, n == 10u ) - select( 0u, ALONG * ALONG, n == 9u ) );
		let w = select( 0.25, 1.0, n == 4u );
		for ( var j = 0u; j < 4u; j ++ ) { sums[ j ] += w * four( at + 4u * j ); }
		if ( n > 8u ) { continue; }
		let all_ = WIDELY_PAST + 8u * ( ( part / ( PARTS / 7u ) * ALONG + q.y ) * ALONG + q.x );
		for ( var j = 0u; j < 2u; j ++ ) { whole[ j ] += w * four( all_ + 4u * j ); }

	}
	// ( a front takes everything at a place with it: what is only of this height and this light is told by few paths, and counts beside that )
	let more = min( sums[ 0 ].xyz / ( sums[ 1 ].xyz + ENOUGH ), vec3f( 4.0 ) );
	let grows = clamp( goes_by( sums[ 2 ], sums[ 3 ], goes_by( whole[ 0 ], whole[ 1 ], vec3f( 0.0 ) ) ), vec3f( - FASTEST ), vec3f( FASTEST ) );
	for ( var c = 0u; c < 3u; c ++ ) {

		atomicStore( &next[ THERE + 6u * part + c ], bitcast<u32>( more[ c ] ) );
		atomicStore( &next[ THERE + 6u * part + 3u + c ], bitcast<u32>( grows[ c ] ) );

	}

}

// What was found in this frame goes to what was found before. ( How much of it is luck is remembered no longer than the light itself: a front takes first of all what comes from
// far off through the last gaps. )
@compute @workgroup_size( 64 )
fn sum_up( @builtin( global_invocation_id ) which: vec3u ) {

	for ( var j = 0u; j < 8u && which.x < WHOLE; j ++ ) {

		let at = 8u * which.x + j;
		atomicStore( &next[ WIDELY_PAST + at ], bitcast<u32>( number( WIDELY_PAST + at ) * exp2( - 1.0 / R.forgets ) + f32( atomicExchange( &next[ WIDELY + at ], 0u ) ) ) );

	}
	let part = EVERY * which.x + R.frame % EVERY;
	if ( part >= PARTS ) { return; }
	for ( var j = 0u; j < 16u; j ++ ) {

		let at = 16u * part + j;
		atomicStore( &next[ PAST + at ], bitcast<u32>( number( PAST + at ) * exp2( - f32( EVERY ) / R.forgets ) + f32( atomicExchange( &next[ FOUND + at ], 0u ) ) ) );

	}

}

// Forgets all light that is told.
@compute @workgroup_size( 4, 4, 4 )
fn wipe( @builtin( global_invocation_id ) g: vec3u ) {

	textureStore( glow_out, g, vec4f( 0.0 ) );

}
