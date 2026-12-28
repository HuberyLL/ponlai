// needs: common.wgsl, floor.wgsl, shape.wgsl, power.wgsl
// Stones that a shape was broken into (EarthCut.ts), and lumps between them: where each is at a second. The stones come up out
// of the ground, slow to start, and wait close before their places; then all of them strike shut within a moment. Parts of it
// take turns to come loose, hang there and shut again; at the end each breaks off and falls. Or they lie in the ground, and are
// thrown up out of it as something runs under them, and fall back. The lumps break off where stones strike, or hang about them
// and go slowly along the shape.
struct Stone {
	at: vec3f,        // where it lies in the whole, metres, and half how wide it is
	wide: f32,
	along: vec3f,     // which way is along the shape there, and how far it is from the end of its line; on a shape that does not move, what part of the way along
	far: f32,
	off: vec3f,       // which way is off it, and when its turn is to come
	comes: f32,
	line_: f32,
	first: f32,       // the first of its sides, among those of all that broke with it, and how many it has
	many: f32,
	nest: f32,        // with which others it comes loose, how much of that it feels, and how far along the lines it lies from their middle, over how far they reach
	feels: f32,
	aside: f32,
	goes: f32,        // when its turn is to go
	spare: f32,
	across: vec3f,    // the way across its beds, and how far under the lines its middle lies, metres
	under: f32,
	ends: f32,        // how near it is to where the shape crumbles, 0 to 1; and of which colour it is: a whole number, and how light behind the point; less than - 1 for one within the others
	tone: f32,
	vent: f32,        // how bright it is as an ember in an open joint; 0 for a stone
	bears: f32,       // how many stones it knows of that lie on it, behind its sides: earth that they are set in
}
/** One earth. */
struct Earthen {
	form: u32,        // which shape holds it, and which energy it is
	first: u32,       // the first of its lumps, and how many it has
	many: u32,
	loose: f32,       // how far its stones come off where they come loose, over how wide they are; how many parts do so by themselves; and how often one of them, times a second
	nests: f32,
	often: f32,
	turns: f32,       // how fast all of it turns round, radians a second
	apart: f32,       // how far its stones always stand off each other, over how wide they are
	hangs: f32,       // what part of the lumps hang about it, and how far off, metres
	about: f32,
	lump: f32,        // half how wide the widest lump is, metres
	wide: f32,        // and the widest stone
	pours: f32,       // how many joints sand runs out of
	from_: u32,       // the first of its stones as they lie (`Set`), and how many it has, in all copies of the shape
	of_: u32,
	covers: f32,      // what part of each line, from its foot, it lies on
	dusty: f32,       // how much dust there is about it
	heaves: f32,      // how high its stones are pushed up out of the ground, metres; 0: they gather
	closed: f32,      // 1: what is behind its near side is not seen while all of it holds
	told: u32,        // the first of its stones as they are told (`Stone`), and how many a copy has: the copies are alike
	each: u32,
	grains: u32,      // the first of its grains; how many are sand, how many dust that is driven out, and how many dust that hangs in the air, in that order
	sands: u32,
	drives: u32,
	hazes: u32,
	small: f32,       // how wide the motes of its dust are, over what they are else: as it says, and finer where all of it is smaller than it is told, or they would hide it
}
/** What it is made of: the colour of a fresh break and of the old outside, and how much moss there is on that; how strongly it is banded, and how thick its beds are, metres; what shines deep in its joints; how damp its outside is, how much powder lies on what faces up, and how far its stones reach under the shape, metres. */
struct Rock { fresh: vec3f, moss: f32, old: vec3f, bands: f32, heat: vec3f, beds: f32, damp: f32, dusted: f32, deep: f32, veiled: f32 }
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
	owner: u32,       // which earth it is of
	across: vec3f,    // the way across its beds, and of which colour it is; less than - 1: it lies within the others
	tone: f32,
	off: vec3f,       // which way is out of the whole there, and how much light there is under it: 1 where all is shut, more where the joints stand open
	glows: f32,
	hides: f32,       // 1: it is not seen from behind
	below: f32,       // how much light falls on it out of the ground it was thrown up from
	vent: f32,        // how bright it is as an ember at the bottom of an open joint; 0 for a stone
	bears: u32,       // how many stones it knows of that lie on it (`Stone`)
}

@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second; y: how many earths there are; z: how many stones, all copies; w: how long the frame is open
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
	let on = turned( f, e, spotOf( f, u32( s.line_ ), along, 0, copy, second ), copy, second );
	return Spot( on.at - on.off * s.under, on.off, on.along, on.own );

}

/** One of its stones, by chance, counted from its first: what is told of it, and which copy of the shape it is in. */
fn stoneOf( e: Earthen, lot: f32 ) -> u32 { return min( u32( lot * f32( e.of_ ) ), max( e.of_, 1 ) - 1 ); }
fn toldOf( e: Earthen, k: u32 ) -> Stone { return stones[ e.told + k % e.each ]; }
fn copyOf( e: Earthen, k: u32 ) -> u32 { return k / e.each; }

/** One of the times that a part of it comes loose: which part, and when, seconds since the event began. Every so often it is another's turn. */
struct Turn { nest: u32, begins: f32 }
fn turnOf( e: Earthen, seed: u32, k: i32 ) -> Turn {

	let lot = chances( vec3u( u32( k + 64 ), 31, seed ), 0 );
	return Turn( min( u32( lot.x * e.nests ), u32( e.nests ) - 1 ), ( f32( k ) + 0.7 * lot.y ) / e.often );

}

/** How long a part is loose, seconds; it is shut again after so much of that, and what follows from it is over after so long. */
const LOOSE = 1.9;
const SHUTS = 0.77;
const AFTER = 1.5;

/** How far those are open that come loose together, 0 shut to 1, and how long ago they last shut, seconds. `late`: how much later than the others this one is. */
struct Open { much: f32, ago: f32 }
fn openAt( e: Earthen, nest: u32, seed: u32, late: f32, since: f32 ) -> Open {

	var out = Open( 0, 1e3 );
	let last = i32( floor( ( since - late ) * e.often ) );
	for ( var k = last; k >= last - i32( ( LOOSE + AFTER ) * e.often ) - 1; k -- ) {

		let turn = turnOf( e, seed, k );
		let part = ( since - late - turn.begins ) / LOOSE;
		if ( turn.nest != nest || part < 0 ) { continue; }
		// (a crack at first, all at once; then it is pushed out, hangs, and is drawn back faster and faster until it strikes)
		let much = 0.12 * smoothstep( 0.0, 0.012, part ) + 0.88 * smoothstep( 0.05, 0.4, part );
		let back = clamp( ( part - 0.62 ) / ( SHUTS - 0.62 ), 0, 1 );
		if ( part < SHUTS ) { out.much = max( out.much, much * ( 1 - back * back ) ); } else { out.ago = min( out.ago, ( part - SHUTS ) * LOOSE ); }

	}
	return out;

}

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

fn nowhere() -> Set { return Set( vec4f( 0 ), vec4f( 0 ), vec4f( 0 ), vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0, vec3f( 0, 1, 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0 ); }

/** How long the ground takes to be pushed up, seconds. */
const PUSHED = 0.15;

/** How high one is pushed up, metres: the higher the farther out. */
fn heavedBy( e: Earthen, s: Stone, own: vec3f ) -> f32 { return e.heaves * mix( 0.25, 1.1, s.comes ) * mix( 0.55, 1.1, own.y ) * pow( s.wide / e.wide, 0.35 ); }

/** How a stone comes: out of which place in the ground and when, when it is where it waits, close before its place, and when all of them strike shut; seconds since the event began. */
struct Coming { from_: vec3f, leaves: f32, waits: f32, shuts: f32 }
fn comingOf( id: u32, s: Stone, e: Earthen, p: Power, f: Form, copy: u32 ) -> Coming {

	// (what is there from the first moment does not come)
	if ( f.comes <= 0.02 ) { return Coming( vec3f( 0 ), - 1e3, - 1e3, - 1e3 ); }
	let own = chances( vec3u( id, 41, p.seed ), 0 );
	// (the first of them leave at once, and the last are there when it is full: no stone is quicker for being due soon)
	let takes = p.arrives * mix( 0.72, 1.0, sqrt( s.wide / e.wide ) ) * mix( 0.9, 1.1, own.x );
	let full = dueAt( f, false, 0.999 ).x;
	let due = max( mix( takes, full, dueAt( f, false, s.comes ).x / max( full, 1e-3 ) ), takes );
	// (they gather, and wait for the last of them, but not for long: then they close from below upward, all within a moment)
	let shuts = max( min( due + 0.6, max( full, 1.1 * p.arrives ) + 0.12 + 0.13 * s.comes ), due + 0.13 );
	if ( e.heaves > 0 ) {

		let out = dueAt( f, false, s.comes ).x + 0.05 * own.x;
		let lies = homeOf( f, e, s, copy, f.begins + out ).at;
		return Coming( vec3f( lies.x, floorAt( lies ) - 1.2 * s.wide, lies.z ), out, out, out + PUSHED + sqrt( 2 * heavedBy( e, s, own ) / GRAVITY ) );

	}
	let ring = 2 * PI * own.y;
	var from_ = homeOf( f, e, s, copy, f.begins + due ).at + vec3f( cos( ring ), 0, sin( ring ) ) * ( p.reach * mix( 0.15, 0.6, own.z ) );
	from_.y = floorAt( from_ ) - 1.2 * s.wide;
	return Coming( from_, due - takes, due, shuts );

}

/** Where stone `id` of an earth is. */
fn stoneAt( which: u32, id: u32, second: f32 ) -> Set {

	let e = earths[ which ];
	let s = toldOf( e, id );
	let copy = copyOf( e, id );
	let p = powers[ e.form ];
	let f = formOf( e.form );
	let own = chances( vec3u( id, 41, p.seed ), 0 );
	let more = chances( vec3u( id, 42, p.seed ), 0 );
	let since = second - f.begins;
	let comes = comingOf( id, s, e, p, f, copy );
	if ( since < max( comes.leaves, 0 ) ) { return nowhere(); }
	let left = dueAt( f, true, s.goes ).x;
	let home = homeOf( f, e, s, copy, min( second, f.begins + left ) );
	let room = axesOf( s.along, normalize( s.off ) );
	var axes = axesOf( home.along, home.off ) * transpose( room );
	if ( e.heaves > 0 ) {

		// the ground is thrown up under it, the farther side first; it falls back, and lies there broken until it sinks
		let high = heavedBy( e, s, own );
		let t = since - comes.leaves;
		let falls = t - PUSHED;
		let sinks = smoothstep( 0.0, 1.0, since - left );
		if ( sinks >= 1 ) { return nowhere(); }
		let up = select( high * ( 1 - pow( 1 - t / PUSHED, 2 ) ), max( high - 0.5 * GRAVITY * falls * falls, 0 ), falls > 0 );
		let lies = smoothstep( 0.0, 0.1, t );
		let stands = standing( f, copy, second );
		let out = normalize( vec3f( home.at.x - stands[ 0 ].w, 0, home.at.z - stands[ 2 ].w ) + vec3f( 1e-4, 0, 0 ) );
		let tilts = ( mix( 0.5, 1.05, own.z ) * mix( 0.7, 1.0, s.comes ) * sqrt( up / high ) + 0.16 * ( more.x - 0.35 ) * lies );
		var at = home.at;
		at.y = floorAt( at ) + up + s.wide * ( 0.28 * ( more.y - 0.3 ) * lies - 0.25 * ( 1 - lies ) - 2 * sinks );
		axes = spun( cross( out, vec3f( 0, 1, 0 ) ), tilts ) * axes * spun( anyWay( more ), 0.12 * lies * more.z );
		// (the light in the ground is brightest where it breaks open, and dies down once it has closed again)
		let glows = ( 1 - sinks ) * lies * mix( 0.4 * exp( - max( since - comes.shuts, 0 ) / 1.2 ), 1.0, sqrt( up / high ) ) * mix( 0.6, 1.3, s.comes );
		return Set( vec4f( axes[ 0 ].x, axes[ 1 ].x, axes[ 2 ].x, at.x ), vec4f( axes[ 0 ].y, axes[ 1 ].y, axes[ 2 ].y, at.y ), vec4f( axes[ 0 ].z, axes[ 1 ].z, axes[ 2 ].z, at.z ), s.at, 0.97, s.off * up, select( 1e3, since - comes.shuts, since > comes.shuts ), u32( s.first ), u32( s.many ), s.wide, which, s.across, s.tone, s.off, glows, 0, glows, 0, 0 );

	}
	let axis = anyWay( more );
	// (the looser the nearer to where all of it crumbles)
	let apart = e.apart * ( 1 + 8 * s.ends * s.ends );
	let size = 1 - 0.6 * apart;
	let held = min( since, left ) - comes.shuts;
	let there = smoothstep( 0.2, 0.9, held );
	let open = openAt( e, u32( s.nest ), p.seed, 0.12 * s.aside + 0.06 * own.x, min( since, left ) );
	// how far it is off its place: where it waits, and then drawn in faster and faster until it strikes; and, later, where it comes loose
	let waits = clamp( - held / 0.13, 0, 1 );
	let lift = s.wide * ( ( 0.5 + 0.7 * own.y ) * ( 1 - ( 1 - waits ) * ( 1 - waits ) ) + ( e.loose * s.feels * mix( 0.55, 1.35, own.y ) * open.much + apart * ( more.x * more.x * 1.6 - 0.2 ) ) * there );
	var shut = select( 1e3, min( held, select( 1e3, open.ago, s.feels * there > 0.15 ) ), held >= 0 );
	// (before it falls it breaks from the others)
	let breaks = 0.12 * smoothstep( left - 0.3, left - 0.25, since );
	let aside = anyWay( own ) - s.off * dot( anyWay( own ), s.off );
	let drifts = sin( 2 * PI * ( since * mix( 0.12, 0.3, own.z ) + own.x ) ) * apart * apart;
	var moved = s.off * ( lift + ( breaks * own.z + 0.5 * drifts ) * s.wide ) + aside * ( 0.28 * lift + 0.5 * apart * s.ends * s.wide );
	var at = home.at + axes * moved;
	axes = axes * spun( axis, ( 0.16 * more.z + 0.05 ) * min( lift / max( s.wide, 1e-4 ), 1.5 ) + 0.25 * breaks * more.z );
	if ( since < comes.waits ) {

		// on its way up from the ground round about
		let t = ( since - comes.leaves ) / max( comes.waits - comes.leaves, 1e-3 );
		let gone = t * t * ( 3 - 2 * t ) * mix( 0.6 + 0.4 * t, 1.0, t );
		let bends = cross( normalize( at - comes.from_ + vec3f( 1e-4, 0, 0 ) ), axis ) * ( 0.1 * p.reach * sin( PI * gone ) * ( 1 - gone ) );
		moved = s.off * ( 0.6 * distance( comes.from_, at ) * ( 1 - gone ) ) + moved;
		at = mix( comes.from_, at, gone ) + bends;
		axes = axes * spun( axis, ( 1.2 + 2.2 * more.z ) * ( 1 - gone ) * ( 1 - gone ) );

	}
	if ( since > left ) {

		let before = homeOf( f, e, s, copy, f.begins + left - 0.02 );
		let goes = ( home.at - before.at ) / 0.02;
		let fast = length( goes );
		let fell = fallen( at, goes * ( 0.75 * min( 1, 4 / max( fast, 1e-3 ) ) ) + home.off * ( p.throws * mix( 0.2, 1, more.x ) ), since - left, 0.55 * s.wide, 0.16 );
		at = fell.at;
		// (it lies a while and is drawn into the ground)
		at.y -= 2.4 * s.wide * smoothstep( 1.0 + 0.6 * more.y, 1.7 + 0.8 * more.y, fell.lies );
		axes = spun( normalize( axis + vec3f( goes.z, 0, - goes.x ) * 0.5 ), ( 1 + 4 * more.z ) * mix( 1.4, 0.7, sqrt( s.wide / e.wide ) ) * ( fell.flew + 0.12 * ( 1 - exp( - fell.lies / 0.1 ) ) ) ) * axes;
		moved = s.off * 10;
		shut = select( 1e3, fell.lies, fell.lies > 0 );

	}
	return Set( vec4f( axes[ 0 ].x, axes[ 1 ].x, axes[ 2 ].x, at.x ), vec4f( axes[ 0 ].y, axes[ 1 ].y, axes[ 2 ].y, at.y ), vec4f( axes[ 0 ].z, axes[ 1 ].z, axes[ 2 ].z, at.z ), s.at, size, moved, shut, u32( s.first ), u32( s.many ), s.wide, which, s.across, s.tone, s.off, ( 1 - smoothstep( 0.1, 0.45, s.ends ) ) * ( 1 + 3.5 * open.much * s.feels * there ), e.closed * f32( held > 0.05 && open.much < 0.1 && since > dueAt( f, false, 0.999 ).x + 0.4 && since < dueAt( f, true, 0.0 ).x - 0.3 ), 0, s.vent, u32( s.bears ) );

}

/** One that comes out of the shape again and again: of which time it is, how long ago that was, and whether there was any of the shape then. */
struct Again { turn: u32, age: f32, born: f32, there: bool }
fn againAt( f: Form, lot: vec2f, long: f32, second: f32 ) -> Again {

	let t = ( second - f.begins ) / long + lot.x;
	let turn = floor( t );
	let born = f.begins + ( turn - lot.x ) * long;
	return Again( u32( max( turn, 0 ) ), second - born, born, born >= f.begins && muchAt( f, born - f.begins ).x > 0.02 + 0.98 * lot.y );

}
