// needs: common.wgsl, floor.wgsl, shape.wgsl, power.wgsl
// Stones that a shape was broken into (EarthCut.ts), and lumps between them: where each is at a second. A stone comes up out
// of the ground, slow to start and hard to stop, and closes with its neighbours; now and then a few that lie together come
// loose, hang there and shut again one after the other; at the end each breaks off and falls. The lumps fall out from
// between them, or hang about them and go slowly along the shape.
struct Stone {
	at: vec3f,        // where it lies in the whole, metres, and half how wide it is
	wide: f32,
	along: vec3f,     // which way is along the shape there, and how far it is from the end of its line; on a shape that does not move, what part of the way along
	far: f32,
	off: vec3f,       // which way is off it, and when its turn is to come
	comes: f32,
	line_: f32,
	first: f32,       // the first of its sides, and how many it has
	many: f32,
	nest: f32,        // with which others it comes loose, how much of that it feels, and how far along the lines it lies from their middle, over how far they reach
	feels: f32,
	aside: f32,
	goes: f32,        // when its turn is to go
	owner: f32,       // whose it is, and which copy of the shape
	across: vec3f,    // the way across its beds
}
/** One earth. */
struct Earthen {
	form: u32,        // which shape holds it, and which energy it is
	first: u32,       // the first of its lumps, and how many it has
	many: u32,
	large: f32,       // how much larger than told its shape stood when it was broken
	loose: f32,       // how far its stones come off, over how wide they are; how often, seconds from one time to the next; and what part of the times
	beats: f32,
	often: f32,
	turns: f32,       // how fast all of it turns round, radians a second
	apart: f32,       // how far its stones always stand off each other, over how wide they are
	hangs: f32,       // what part of the lumps hang about it, and how far off, metres
	about: f32,
	lump: f32,        // half how wide the widest lump is, metres
	wide: f32,        // and the widest stone
	pours: f32,       // how many joints sand runs out of
	from_: u32,       // the first of its stones, and how many it has
	of_: u32,
	covers: f32,      // what part of each line, from its foot, it lies on
	dusty: f32,       // how much dust there is about it
}
/** What it is made of: the colour of a fresh break and of the old outside, and how much moss there is on that; how strongly it is banded, and how thick its beds are, metres; what shines out of a joint that strikes shut; and how damp its outside is. */
struct Rock { fresh: vec3f, moss: f32, old: vec3f, bands: f32, heat: vec3f, beds: f32, damp: f32 }
/** Where a stone or a lump is: three rows, a place in it to one in the world. */
struct Set {
	x: vec4f,
	y: vec4f,
	z: vec4f,
	at: vec3f,        // where in the whole it was broken from, metres, and how large it is over how it is told; 0: it is not there
	size: f32,
	moved: vec3f,     // how far it is from where it closes with the others, in the room of the whole; and how long ago it shut, seconds
	shut: f32,
	first: u32,       // its sides
	many: u32,
	wide: f32,
	owner: u32,
	across: vec3f,    // the way across its beds
}

@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second; y: how many earths there are; z: how many stones; w: how long the frame is open
@group( 0 ) @binding( 1 ) var<storage, read> earths: array<Earthen>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> stones: array<Stone>;

const GRAVITY = 9.81;

fn spun( axis: vec3f, angle: f32 ) -> mat3x3f {

	let s = sin( angle );
	let c = cos( angle );
	let t = 1 - c;
	return mat3x3f( vec3f( t * axis.x * axis.x + c, t * axis.x * axis.y + s * axis.z, t * axis.x * axis.z - s * axis.y ), vec3f( t * axis.x * axis.y - s * axis.z, t * axis.y * axis.y + c, t * axis.y * axis.z + s * axis.x ), vec3f( t * axis.x * axis.z + s * axis.y, t * axis.y * axis.z - s * axis.x, t * axis.z * axis.z + c ) );

}

fn anyWay( lot: vec3f ) -> vec3f { let y = 2 * lot.x - 1; let a = 2 * PI * lot.y; return vec3f( sqrt( 1 - y * y ) * cos( a ), y, sqrt( 1 - y * y ) * sin( a ) ); }

/** Three axes: along, off, and across both. */
fn axesOf( along: vec3f, off: vec3f ) -> mat3x3f {

	let up = normalize( off - along * dot( off, along ) );
	return mat3x3f( along, up, cross( along, up ) );

}

/** A place on a shape that turns round as a whole. */
fn turned( f: Form, e: Earthen, s: Spot, copy: u32, second: f32 ) -> Spot {

	if ( e.turns == 0 ) { return s; }
	let stands = standing( f, copy, second );
	let middle = vec3f( stands[ 0 ].w, stands[ 1 ].w, stands[ 2 ].w );
	let by = spun( powers[ e.form ].toward, e.turns * ( second - f.begins ) );
	return Spot( middle + by * ( s.at - middle ), by * s.off, by * s.along, s.own );

}

/** What part of the way along a line lies so far before its end, in the shape's own room, as it is told for a second: a body that moves draws its lines out, and no stone goes with that. */
fn walked( f: Form, line_: u32, far: f32, second: f32 ) -> f32 {

	let m = clamp( ( second - f.from_ ) / max( f.moment, 1e-6 ), 0, f32( f.moments - 1 ) );
	let base = f.points + ( u32( m ) * f.lines + line_ ) * f.long;
	let next = select( 0, f.lines * f.long, u32( m ) + 1 < f.moments );
	var k = f.long - 1;
	var last = mix( beadOf( base + k ).at, beadOf( base + k + next ).at, fract( m ) );
	var left = far;
	loop {

		k --;
		let at = mix( beadOf( base + k ).at, beadOf( base + k + next ).at, fract( m ) );
		let step_ = distance( at, last );
		if ( left <= step_ || k == 0 ) { return ( f32( k ) + 1 - left / max( step_, 1e-6 ) ) / f32( f.long - 1 ); }
		left -= step_;
		last = at;

	}

}

/** Where a stone belongs at a second. */
fn homeOf( f: Form, e: Earthen, s: Stone, copy: u32, second: f32 ) -> Spot {

	var along = s.far;
	if ( f.moments > 1 ) { along = walked( f, u32( s.line_ ), s.far, second ); }
	return turned( f, e, spotOf( f, u32( s.line_ ), along, 0, copy, second ), copy, second );

}

/** How far those are open that come loose together, 0 shut to 1, and how long ago they last shut, seconds. `late`: how much later than the others this one is, over a beat. */
struct Open { much: f32, ago: f32 }
fn openAt( e: Earthen, nest: u32, seed: u32, late: f32, since: f32 ) -> Open {

	let own = chances( vec3u( nest, 31, seed ), 0 );
	let beat = e.beats * mix( 0.75, 1.3, own.x );
	let t = since / beat + own.y - late;
	let turn = floor( t );
	let part = t - turn;
	let opens = chances( vec3u( nest, 32 + u32( max( turn + 8, 0 ) ), seed ), 0 ).x < e.often;
	// (a crack at first, all at once; then it is lifted out, hangs, and is drawn back faster and faster until it strikes)
	let much = 0.1 * smoothstep( 0.0, 0.012, part ) + 0.9 * smoothstep( 0.05, 0.42, part );
	let back = clamp( ( part - 0.6 ) / 0.17, 0, 1 );
	let shut = part - 0.77;
	return Open( select( 0, much * ( 1 - back * back ), opens && part < 0.77 ), select( 1e3, shut * beat, opens && shut >= 0 ) );

}

/** A second on the way, 0 to 1, as what part of it has been gone: heavy things are slow to start, go on evenly and are stopped by what they strike. */
fn heavily( t: f32 ) -> f32 { let k = 0.45; return select( ( 2 * t - k ) / ( 2 - k ), t * t / ( k * ( 2 - k ) ), t < k ); }

/** One that falls from a place with a speed: where it is after so many seconds, how long it had been under way when it struck the ground (`x`), and how long it is that it lies. */
struct Fallen { at: vec3f, flew: f32, lies: f32 }
fn fallen( from_: vec3f, goes: vec3f, long: f32, wide: f32, again: f32 ) -> Fallen {

	// (the ground is asked where it comes down, twice: it is nowhere so steep that more would tell)
	var takes = 0.0;
	var floor_ = floorAt( from_ ) + wide;
	for ( var k = 0; k < 3; k ++ ) {

		let high = max( from_.y - floor_, 0 );
		takes = ( goes.y + sqrt( goes.y * goes.y + 2 * GRAVITY * high ) ) / GRAVITY;
		floor_ = floorAt( from_ + goes * takes ) + wide;

	}
	if ( long < takes ) { return Fallen( from_ + goes * long - vec3f( 0, 0.5 * GRAVITY * long * long, 0 ), long, 0 ); }
	let lies = long - takes;
	let up = again * ( GRAVITY * takes - goes.y );
	var at = from_ + goes * takes;
	at += vec3f( goes.x, 0, goes.z ) * ( 0.12 * ( 1 - exp( - lies / 0.16 ) ) );
	at.y = floorAt( at ) + wide + max( up * lies - 0.5 * GRAVITY * lies * lies, 0 );
	return Fallen( at, takes, lies );

}

fn nowhere() -> Set { return Set( vec4f( 0 ), vec4f( 0 ), vec4f( 0 ), vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0, vec3f( 0, 1, 0 ) ); }

fn lying( axes: mat3x3f, at: vec3f, s: Stone, size: f32, moved: vec3f, shut: f32, form: u32 ) -> Set {

	return Set( vec4f( axes[ 0 ].x, axes[ 1 ].x, axes[ 2 ].x, at.x ), vec4f( axes[ 0 ].y, axes[ 1 ].y, axes[ 2 ].y, at.y ), vec4f( axes[ 0 ].z, axes[ 1 ].z, axes[ 2 ].z, at.z ), s.at, size, moved, shut, u32( s.first ), u32( s.many ), s.wide, form, s.across );

}

/** Where a stone is. */
fn stoneAt( id: u32, second: f32 ) -> Set {

	let s = stones[ id ];
	let whose = u32( s.owner );
	let e = earths[ whose & 255 ];
	let copy = whose >> 8;
	let p = powers[ e.form ];
	let f = formOf( e.form );
	let own = chances( vec3u( id, 41, p.seed ), 0 );
	let more = chances( vec3u( id, 42, p.seed ), 0 );
	let since = second - f.begins;
	let heavy = sqrt( s.wide / e.wide );
	// (what is there from the first moment does not come)
	let due = select( - 1e3, dueAt( f, false, s.comes ).x, f.comes > 0.02 );
	let takes = p.arrives * mix( 0.62, 1.0, heavy ) * mix( 0.9, 1.1, own.x );
	let left = dueAt( f, true, s.goes ).x;
	if ( since < max( due - takes, select( - 1e3, 0.0, f.comes <= 0.02 ) ) ) { return nowhere(); }
	let home = homeOf( f, e, s, copy, min( second, f.begins + left ) );
	let room = axesOf( s.along, normalize( s.off ) );
	var axes = axesOf( home.along, home.off ) * transpose( room );
	let axis = anyWay( more );
	let size = 1 - 0.6 * e.apart;
	var moved = vec3f( 0 );
	var at = home.at;
	var shut = 1e3;
	if ( since < due ) {

		// on its way up from the ground round about
		let t = ( since - due + takes ) / takes;
		let gone = heavily( t );
		let ring = 2 * PI * own.y;
		let out = p.reach * mix( 0.15, 0.6, own.z );
		var from_ = home.at + vec3f( cos( ring ), 0, sin( ring ) ) * out;
		from_.y = floorAt( from_ ) - 1.2 * s.wide;
		let bends = cross( normalize( home.at - from_ + vec3f( 1e-4, 0, 0 ) ), axis ) * ( 0.22 * out * sin( PI * gone ) * ( 1 - gone ) );
		at = mix( from_, home.at, gone ) + bends;
		axes = axes * spun( axis, ( 1.2 + 2.2 * more.z ) * ( 1 - gone ) * ( 1 - gone ) );
		moved = s.off * ( 0.6 * distance( at, home.at ) );
		return lying( axes, at, s, size, moved, 1e3, e.form );

	}
	// at its place, or a little way out of it
	let held = min( since, left );
	let open = openAt( e, u32( s.nest ), p.seed, 0.045 * s.aside + 0.03 * ( own.x - 0.5 ), held );
	let there = smoothstep( 0.2, 0.9, held - due );
	let lift = s.wide * ( e.loose * s.feels * mix( 0.55, 1.35, own.y ) * open.much + e.apart * ( more.x * more.x * 1.6 - 0.2 ) ) * there;
	shut = min( since - due, select( 1e3, open.ago, s.feels * there > 0.15 ) );
	// (before it falls it breaks from the others)
	let breaks = 0.12 * smoothstep( left - 0.3, left - 0.25, since );
	let aside = anyWay( own ) - s.off * dot( anyWay( own ), s.off );
	moved = s.off * ( lift + breaks * s.wide * own.z ) + aside * ( 0.28 * lift );
	let tilt = spun( axis, ( 0.16 * more.z + 0.05 ) * min( lift / max( s.wide, 1e-4 ), 1.5 ) + 0.25 * breaks * more.z );
	at += axes * moved;
	axes = axes * tilt;
	if ( since > left ) {

		let before = homeOf( f, e, s, copy, f.begins + left - 0.02 );
		let goes = ( home.at - before.at ) / 0.02;
		let fast = length( goes );
		let fell = fallen( at, goes * ( 0.75 * min( 1, 4 / max( fast, 1e-3 ) ) ) + home.off * ( p.throws * mix( 0.2, 1, more.x ) ), since - left, 0.55 * s.wide, 0.16 );
		at = fell.at;
		// (it lies a while and is drawn into the ground)
		at.y -= 2.4 * s.wide * smoothstep( 1.0 + 0.6 * more.y, 1.7 + 0.8 * more.y, fell.lies );
		axes = spun( normalize( axis + vec3f( goes.z, 0, - goes.x ) * 0.5 ), ( 1 + 4 * more.z ) * mix( 1.4, 0.7, heavy ) * ( fell.flew + 0.12 * ( 1 - exp( - fell.lies / 0.1 ) ) ) ) * axes;
		moved = s.off * 10;
		shut = 1e3;

	}
	return lying( axes, at, s, size, moved, shut, e.form );

}

/** One that comes out of the shape again and again: of which time it is, how long ago that was, and whether there was any of the shape then. */
struct Again { turn: u32, age: f32, born: f32, there: bool }
fn againAt( f: Form, lot: vec2f, long: f32, second: f32 ) -> Again {

	let t = ( second - f.begins ) / long + lot.x;
	let turn = floor( t );
	let born = f.begins + ( turn - lot.x ) * long;
	return Again( u32( max( turn, 0 ) ), second - born, born, born >= f.begins && muchAt( f, born - f.begins ).x > 0.02 + 0.98 * lot.y );

}
