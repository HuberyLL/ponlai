// needs: common.wgsl, shape.wgsl, curled.wgsl, power.wgsl, waterknots.wgsl, speck.wgsl
// Where all of the water is at a second. Its body is a few thick strands that never end, as long as the shape's lines are, now
// thick and now thin. Ropes run along them, wind about them and are gone again. Veils are drawn out of it, open and close.
// Threads and drops leave it where its own way throws it, out of its turns and down, fly on as they went, as anything
// does that has weight, and fall. What lets go of the shape for good does the same.
//
// Nothing is kept from picture to picture: where a knot is follows from the second alone.
struct Poured {
	form: u32,        // which shape holds it, and which energy it is
	first: u32,       // the first of its strands; how many of them are its body, and one after another in each part of that; how many are ropes, veils and threads, in that order
	bodies: u32,
	parts: u32,
	ropes: u32,
	veils: u32,
	threads: u32,
	drop: u32,        // the first of its drops, and how many there are
	drops: u32,
	level: f32,       // how flat it lies on the shape: 0 not at all, 1: as a film on what is there
	thick: f32,       // half how thick its body, how thick a rope, how broad a veil and how thick a thread is, metres
	wide: f32,
	broad: f32,
	fine: f32,
	span: f32,        // how long a rope is, metres
	core: f32,        // how far its body lies in from a line toward the one opposite: 0 on it, 1 in the middle between them
	deep: f32,        // how far under the shape's lines all of it gathers
	sways: f32,       // how far they sway to and fro
	eddy: f32,        // how wide the largest eddies are, metres
	twists: f32,      // how often they turn round themselves on a metre
	weighs: f32,      // how much of its weight it has once it is let go
	froths: f32,
	keeps: f32,       // how much of the speed that it had what leaves keeps
	winds: f32,       // how steeply all of it climbs up one slanting axis that it goes round, 0: it goes along the shape's lines
	ripples: f32,     // how steep the small waves on it are
	crowns: f32,      // 1: its body is a crown: a wall all round, whose ridges go on past its rim as fingers
	swells: f32,      // how far its body is thicker here and thinner there
	airs: f32,        // how much air is in it, as fine bubbles
	mist: u32,        // the first of the droplets round it, and how many there are
	mists: u32,
	tears: u32,       // how many of its ropes are what a mass that is wrung tears into once it is let go; the first of them
	spills: u32,      // how many of its drops are what it all falls apart into then; the last of them
	pours: u32,       // and how many it pours in as at first; those after them
	edges: u32,       // and how many lie still along what of the shape stands out farthest; those after them
	lands: f32,       // how far below its middle the ground lies, 0: none that is near
	along: f32,       // where among the shape's lines its body lies, 0 to 1 of the room that each strand of it has there
	before: u32,      // how many strands and drops its own event's other energies have that are told before it: what they count up to begins there (waterknots.wgsl `own`)
	dripped: u32,
	sort: u32,        // which sort of water it is
	coils: u32,       // 1: its body winds round the limbs of somebody (watercoils.wgsl); where the points of the sleeves that it goes along begin, and how long the ways are on the one and on the other, in the shape's own room
	sleeve: u32,
	far: f32,
	farther: f32,
	sheets: u32,      // how many curtains there are between those of its streams that go together; the first of its ropes, as many parts of each as its body has
	swings: f32,      // how far a mass that is wrung is drawn out to two sides and to three, over how thick it is; and how many tongues it puts out: of its ropes those after its edges
	tongues: u32,
	soaks: u32,       // how many of its ropes are what runs down the skin and lies on it; those after them
}
@group( 0 ) @binding( 0 ) var<uniform> now: Now;
@group( 0 ) @binding( 1 ) var<storage, read> poured: array<Poured>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> knots: array<Knot>;
@group( 0 ) @binding( 4 ) var<storage, read_write> mist: array<Speck>;

/** Whether this run is for the water that winds round somebody or for all other: each has a kernel of its own (Water.ts), so that the one costs the other nothing and does not change it in the least. */
override COILS: bool = false;
fn winding( w: Poured ) -> bool { return COILS && w.coils > 0; }

const ROPE = 0u;
const VEIL = 1u;
const THREAD = 2u;
const DROP = 3u;
const MIST = 4u;
const WHOLE_BODY = 5u;
const NEVER = 1e6;
const NOTHING = Knot( vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0, 0, 0, 0, 0 );

/** A way by chance, evenly to all sides. */
fn anyWay( lot: vec2f ) -> vec3f {

	let y = 2 * lot.x - 1;
	let a = 2 * PI * lot.y;
	return vec3f( sqrt( max( 1 - y * y, 0 ) ) * cos( a ), y, sqrt( max( 1 - y * y, 0 ) ) * sin( a ) );

}

/** One life of a bit of water, seconds since the event began: which life it is, when it began and when the shape lets go of it; how far it has come together at first, and how much of it is left now. */
struct Life { turn: f32, born: f32, lets: f32, came: f32, left: f32 }

/** `share`: when it is due among its like; `phase`: where in its life it is at the start; `long`: how long that is, and `stays`: after how long it leaves the shape by itself; `falls`: how long it is seen after that. */
fn lifeOf( f: Form, share: f32, phase: f32, long: f32, stays: f32, falls: f32 ) -> Life {

	let since = now.time - f.begins;
	var comes = 0.0;
	var goes = NEVER;
	if ( f.comes > 0.02 ) { comes = dueAt( f, false, share ).x; }
	if ( f.goes > 0.02 ) { goes = dueAt( f, true, share ).x; }
	// (what has been let go begins no new life)
	let turn = floor( min( since, goes ) / long + phase );
	let born = ( turn - phase ) * long;
	let lets = min( goes, born + stays );
	let came = clamp( ( min( since, lets ) - comes ) / 0.45, 0, 1 );
	return Life( turn, born, lets, came, step( comes, since ) * step( born, since ) * smoothstep( falls, 0.75 * falls, since - lets ) );

}

/** Where the middle of a copy of the shape is. */
fn standsAt( f: Form, copy: u32, second: f32 ) -> vec3f { let m = standing( f, copy, second ); return vec3f( m[ 0 ].w, m[ 1 ].w, m[ 2 ].w ); }

/** What the water goes round where it winds, and one way square to that. */
const AXIS = normalize( vec3f( 0.42, 0.85, 0.31 ) );
const ASIDE = normalize( cross( AXIS, vec3f( 0, 0, 1 ) ) );

/** A place on a ball round the shape's middle: how high it is up the axis and how far round, both as angles; what goes there goes round, and climbs. */
fn roundAt( middle: vec3f, reach: f32, high: f32, turn: f32, climbs: f32 ) -> Spot {

	let third = cross( AXIS, ASIDE );
	let out_ = ASIDE * cos( turn ) + third * sin( turn );
	let off = AXIS * sin( high ) + out_ * cos( high );
	return Spot( middle + reach * off, off, normalize( third * cos( turn ) - ASIDE * sin( turn ) + climbs * ( AXIS * cos( high ) - out_ * sin( high ) ) ), off );

}

/** How a mass of water that hangs still has turned at a second: what its bulges lie by goes round once in a second and a half. */
struct Turned { one: vec3f, two: vec3f }
fn turnedAt( since: f32 ) -> Turned {

	const ROUND = normalize( vec3f( 0.25, 0.3, 0.92 ) );
	let aside = normalize( cross( ROUND, vec3f( 0, 1, 0 ) ) );
	let turn = 2 * PI * since / 1.5;
	return Turned( aside * cos( turn ) + cross( ROUND, aside ) * sin( turn ), ROUND );

}

/** How much of a mass has come at a second, 0 to 1: it is poured in (`pouredAt`). */
fn cameBy( f: Form, since: f32 ) -> f32 { return select( 1.0, smoothstep( 0.2, 0.75, since ), f.comes > 0.02 ); }

/** How far its bulges stand out then, metres: more while it still rocks from being poured. */
fn standsOut( w: Poured, f: Form, since: f32 ) -> f32 {

	let rocks = select( 0.0, 0.7 * exp( - 3.5 * max( since - 0.75, 0 ) ), f.comes > 0.02 );
	return w.sways * ( 1 + 0.12 * sin( 2 * PI * since / 1.25 ) + rocks ) * pow( cameBy( f, since ), 1.0 / 3.0 );

}

/** How far it is drawn out to two sides then, and to three, metres: when the one is least the other is most, so that it is never round. */
fn swingsAt( w: Poured, f: Form, since: f32 ) -> vec2f {

	let on = 2 * PI * since / 2.3;
	return w.swings * w.thick * pow( cameBy( f, since ), 1.0 / 3.0 ) * vec2f( cos( on ) + 0.35 * sin( 1.7 * on + 1 ), 0.65 * sin( on ) + 0.25 * cos( 2.3 * on ) );

}

/** How deep its hollow is, over that. */
const HOLLOW = 0.67;

/** How far out the skin of a mass is toward `off` at a second, metres. */
fn skinAt( w: Poured, f: Form, since: f32, off: vec3f ) -> f32 {

	let turned = turnedAt( since );
	let by = bulged( off, turned.one, turned.two );
	return MASS * w.thick * pow( cameBy( f, since ), 1.0 / 3.0 ) + standsOut( w, f, since ) * ( by.x - HOLLOW * by.y ) + dot( drawnOut( off, turned.one, turned.two ), swingsAt( w, f, since ) );

}

/** Where the water is that set out from a place on the shape and is `run` metres on: along the shape's line, or, where it winds, round the axis on the skin of the mass. */
fn wayOf( w: Poured, f: Form, line_: u32, along: f32, run: f32, copy: u32, second: f32 ) -> Spot {

	if ( winding( w ) ) { return onCoil( w, powers[ w.form ], f, line_, along, run, copy, second ); }
	if ( w.winds <= 0 ) { return spotOf( f, line_, along, run, copy, second ); }
	let middle = standsAt( f, copy, second );
	let from_ = spotOf( f, line_, along, 0, copy, second ).at - middle;
	let reach = max( length( from_ ), 1e-4 );
	let high = clamp( dot( from_, AXIS ) / reach, - 0.6, 0.6 );
	let turn = atan2( dot( from_, cross( AXIS, ASIDE ) ), dot( from_, ASIDE ) + 1e-6 );
	var p = roundAt( middle, reach, asin( high ) + w.winds * run / reach, turn + run / ( reach * sqrt( 1 - high * high ) ), w.winds );
	p.at = middle + p.off * skinAt( w, f, second - f.begins, p.off );
	return p;

}

/** How long the way is that it goes there, metres. */
fn wholeOf( w: Poured, f: Form, line_: u32, copy: u32, second: f32 ) -> f32 {

	if ( winding( w ) ) { return wound( w, f, line_ % w.bodies, copy, second ); }
	return longOf( f, line_, copy, second );

}

/** Where on the shape a bit of water sets out: where it was told, or, where it winds, at the place farthest out of a few. */
fn placeOf( w: Poured, f: Form, who: vec3u, first: vec2f, copy: u32, second: f32 ) -> vec2f {

	if ( w.winds <= 0 ) { return first; }
	var best = first;
	var most = 0.0;
	for ( var i = 0u; i < 8; i ++ ) {

		let one = select( chances( who, 3 + i ).xy, first, i == 0 );
		let out_ = distance( spotOf( f, min( u32( one.x * f32( f.lines ) ), f.lines - 1 ), one.y, 0, copy, second ).at, standsAt( f, copy, second ) );
		if ( out_ > most ) { most = out_; best = one; }

	}
	return best;

}

/** What pulls at the water where the shape carries it round as it does: its weight, and what throws it out of a turn; metres a second a second. */
fn pullAt( w: Poured, e: Power, f: Form, line_: u32, along: f32, ahead: f32, copy: u32, second: f32 ) -> vec3f {

	const STEP = 0.08;
	let was = wayOf( w, f, line_, along, ahead - e.runs * STEP, copy, second - STEP ).at;
	let is_ = wayOf( w, f, line_, along, ahead, copy, second ).at;
	let comes = wayOf( w, f, line_, along, ahead + e.runs * STEP, copy, second + STEP ).at;
	return vec3f( 0, - 9.8 * w.weighs, 0 ) - ( was + comes - 2 * is_ ) / ( STEP * STEP );

}

/** How much of what might leave the water does so where its skin faces `off`: only what is pulled away from it. */
fn leaves_( pull: vec3f, off: vec3f ) -> f32 { return smoothstep( 0.2, 0.8, dot( normalize( pull + vec3f( 0, - 1e-3, 0 ) ), off ) ); }

/** How much of it is broken up into foam: only where it is thrown outward, and more here than there by `lot`, about - 1 to 1. */
fn broken( pull: vec3f, off: vec3f, lot: f32 ) -> f32 { return smoothstep( 0.4, 1.1, leaves_( pull, off ) + 0.5 * lot ); }

/** How far a line of the shape still lies on it: one that leaves it goes off it, and no water follows that. */
fn clings( p: Spot ) -> f32 { return smoothstep( 0.45, 0.2, dot( p.off, p.along ) ); }

/** How thick its body is on the whole, over the most. */
const MASS = 0.85;

/** The body of the water: knot `n` of so many along one of its thick strands, which goes from one end of a line to the other. */
fn bodyAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.time - f.begins;
	let along = ( f32( n ) - 0.5 ) / f32( w.parts * PIECES );
	let share = select( clamp( along, 0, 1 ), 1 - abs( 2 * fract( along ) - 1 ), f.round > 0 );
	let l = lifeOf( f, share, 0, NEVER, NEVER, 0.9 );
	if ( l.left <= 0 ) { return NOTHING; }
	let who = vec3u( own * 8 + WHOLE_BODY, 61, e.seed );
	let a = chances( who, 0 );
	let copy = own % f.copies;
	let line_ = min( u32( ( f32( own ) + w.along ) / f32( w.bodies ) * f32( f.lines ) ), f.lines - 1 );
	let held = min( since, l.lets );
	let loose = max( since - l.lets, 0 );
	let second = f.begins + held;
	let whole = longOf( f, line_, copy, second );
	let p = spotOf( f, line_, along, 0, copy, second );
	let there = spotOf( f, ( line_ + f.lines / 2 ) % f.lines, along, 0, copy, second ).at;
	let half = 0.5 * distance( p.at, there );

	// (what it is like goes along with the water)
	let q = ownOf( w, f, line_, along, - e.runs * held, copy, second );
	let slow = 0.35 * held / sqrt( w.eddy );
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow + 3.7 * f32( own ) );
	let second_ = curled( q * 2.3 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 * f32( own ) );
	var wide = w.thick * clamp( MASS + w.swells * ( 0.6 * first.x + 0.35 * second_.x ), 0.3, 1.5 );
	if ( w.core > 0 ) { wide = min( wide, 0.72 * half ); }
	if ( f.round == 0 ) { wide *= sqrt( smoothstep( 0.0, 0.1, along ) * smoothstep( 1.0, 0.95, along ) ); }
	wide *= sqrt( l.left ) * smoothstep( 0.0, 0.6, l.came ) * clings( p );
	var at = mix( p.at, there, 0.5 * w.core ) - p.off * w.deep + w.sways * ( 0.8 * first + 0.5 * second_ );
	if ( loose > 0 ) {

		var goes = ( p.at - spotOf( f, line_, along, - e.runs * 0.02, copy, second - 0.02 ).at ) * ( w.keeps / 0.02 ) + 0.4 * e.lifts * ( second_ + 0.5 * p.off );
		// (nothing throws it up any more)
		goes.y = min( goes.y, 0.3 );
		// (it is drawn out and comes apart, and so gets thinner)
		wide *= mix( 1, 0.2, smoothstep( 0.0, 0.4, loose ) );
		at += goes * loose - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );

	}
	let far = 1 - l.came;
	at += ( p.off + 0.5 * first ) * ( ( 0.1 + 0.4 * f.size ) * far * far );
	let level = w.level;
	let side = cross( p.along, p.off );
	let turned = ( 2 * PI * w.twists * along * whole + 0.8 * first.y ) * ( 1 - level );
	// (where a line closes on itself, what is counted along it goes there and back)
	let on = select( along * whole - e.runs * held, whole * abs( fract( along - e.runs * held / max( whole, 1e-4 ) ) - 0.5 ), f.round > 0 );
	// (so much water has no time to draw itself together as a jet does: it tears into more and smaller drops. All the way round there is a whole number of them)
	let beads = max( round( 4 * whole / ( APART * w.thick ) ), 7 );
	// (what is let go is round before it parts)
	let flat_ = level * smoothstep( 0.12, 0.0, loose );
	return Knot( at, wide * mix( 1, 0.4, flat_ ), side * cos( turned ) + p.off * sin( turned ), 2 * flat_ * wide, along * beads, smoothstep( 0.12, 0.5, loose ), w.froths * broken( pullAt( w, e, f, line_, along, 0, copy, second ), p.off, first.z + 0.5 * second_.z ), 0.1 * w.airs * smoothstep( - 0.2, 0.9, second_.y ), on, w.ripples + 1.5 * smoothstep( 0.0, 0.15, loose ), 0, 0 );

}

/** A place of the water in its own room, so many eddies across, where it keeps still while it runs along the shape and the shape goes about: as all of it was when it began, but as large as the shape is now. */
fn ownOf( w: Poured, f: Form, line_: u32, along: f32, run: f32, copy: u32, second: f32 ) -> vec3f {

	if ( winding( w ) ) { return vec3f( along * wound( w, f, line_ % w.bodies, copy, second ) + run, 0.04 * f32( line_ % 7 ), f32( line_ % w.bodies ) ) / w.eddy; }
	let was = standing( f, copy, f.begins );
	let is_ = standing( f, copy, second );
	let grown = length( vec3f( is_[ 0 ].x, is_[ 1 ].x, is_[ 2 ].x ) ) / max( length( vec3f( was[ 0 ].x, was[ 1 ].x, was[ 2 ].x ) ), 1e-6 );
	let middle = standsAt( f, copy, f.begins );
	return ( middle + ( wayOf( w, f, line_, along, run / grown, copy, f.begins ).at - middle ) * grown ) / w.eddy;

}

/** How far round a ring that the shape's lines stand in one of the ridges of a crown is, 0 to 1: now farther from the next and now nearer. */
fn ridgeAt( own: u32, many: u32, seed: u32 ) -> f32 { return ( f32( own ) + 0.6 * chances( vec3u( own % many, 101, seed ), 0 ).x ) / f32( many ); }

/** A place on such a ring, between two lines. */
fn onRing( f: Form, round_: f32, along: f32, second: f32 ) -> Spot {

	let on = fract( round_ ) * f32( f.lines );
	let line_ = u32( on ) % f.lines;
	let a = spotOf( f, line_, along, 0, 0, second );
	let b = spotOf( f, ( line_ + 1 ) % f.lines, along, 0, 0, second );
	return Spot( mix( a.at, b.at, fract( on ) ), normalize( mix( a.off, b.off, fract( on ) ) ), normalize( mix( a.along, b.along, fract( on ) ) ), mix( a.own, b.own, fract( on ) ) );

}

/** How high up the shape's lines the wall of a crown reaches there, 1: to their end. */
fn reaches( round_: f32 ) -> f32 { return 0.84 + 0.09 * sin( 2 * PI * 5 * round_ + 1.3 ) + 0.07 * sin( 2 * PI * 11 * round_ + 0.4 ); }

/** The finger that a ridge ends in: where on the rim it stands, which way it goes, how long it is, metres, and a number of its own. It grows as the crown rises, and no two are alike. */
struct Finger { foot: vec3f, goes: vec3f, long: f32, lot: f32 }
fn fingerOf( w: Poured, e: Power, f: Form, own: u32, since: f32 ) -> Finger {

	let a = chances( vec3u( own, 107, e.seed ), 0 );
	let round_ = ridgeAt( own, w.bodies / 3, e.seed );
	let p = onRing( f, round_, reaches( round_ ), f.begins + since );
	let grown = smoothstep( 0.02, 0.35, since ) * ( 1 + 0.25 * sin( 9 * since + 6 * a.z ) );
	return Finger( p.at, normalize( p.along + 0.35 * ( a.x - 0.3 ) * p.off + 0.5 * ( a.y - 0.5 ) * cross( p.along, p.off ) ), mix( 0.05, 0.2, a.z * a.z ) * grown, a.x );

}

/** The body as a crown, such as a drop throws up (Zhang et al., Wavelength Selection in the Crown Splash, 2010): knot `n` of a strand that goes as the water does, from the ground before the wall
 * up to its rim. One in three is a ridge that goes on past the rim as a finger, whose tip gathers into a ball and parts; two broad ones between each and the next are the wall, thick at its foot,
 * the thinner the higher, with a round rim. */
fn crownAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	const RIM = 16.0;
	let since = now.time - f.begins;
	let many = w.bodies / 3;
	let ridge = own % 3 == 0;
	let here = ridgeAt( own / 3, many, e.seed );
	let gap = fract( ridgeAt( own / 3 + 1, many, e.seed ) - here );
	let round_ = here + gap * select( 0.5 * f32( own % 3 ) - 0.25, 0.0, ridge );
	// (`up`: how far up the wall, `past`: how far along the finger)
	let up = clamp( ( f32( n ) - 0.5 ) / select( f32( PIECES ), RIM, ridge ), 0, 1 );
	let past = select( 0.0, clamp( ( f32( n ) - 0.5 - RIM ) / ( f32( PIECES ) - RIM ), 0, 1 ), ridge );
	let along = up * reaches( round_ ) * select( 0.95, 1.0, ridge );
	let l = lifeOf( f, along, 0, NEVER, NEVER, 0.9 );
	if ( l.left <= 0 ) { return NOTHING; }
	let held = min( since, l.lets );
	let loose = max( since - l.lets, 0 );
	let p = onRing( f, round_, along, f.begins + held );
	let whole = longOf( f, u32( fract( round_ ) * f32( f.lines ) ), 0, f.begins + held );
	// (what it is like goes up along the lines with the water, and out with the shape)
	let ring = normalize( vec2f( p.own.x, p.own.z ) + vec2f( 1e-9, 0 ) ) * 1.5;
	let q = vec3f( ring.x, along * whole - e.runs * held, ring.y ) / w.eddy;
	let slow = 0.35 * held / sqrt( w.eddy );
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow );
	let second_ = curled( q * 2.3 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 );
	let foot = smoothstep( 0.1, 0.32, along ) * smoothstep( 0.62, 0.36, along );
	// (when it falls it tears from its rim down)
	let torn = mix( 1, smoothstep( - 0.35, 0.3, second_.x + 0.4 * first.y ), smoothstep( 0.55, 0.95, up ) * smoothstep( 0.4 * f.lasts, 0.6 * f.lasts, since ) );
	let swells = clamp( 1 + w.swells * 0.4 * first.x, 0.5, 1.5 );
	var wide = w.thick * ( mix( 0.17, 0.06, smoothstep( 0.3, 0.9, up ) ) + 0.4 * foot + 0.09 * smoothstep( 0.9, 1.0, up ) );
	// (they lie over one another, or there would be grooves between them)
	var broad = 1.8 * distance( p.at, onRing( f, round_ + 0.25 * gap, along, f.begins + held ).at );
	var at = p.at;
	var parted = 0.0;
	if ( ridge ) {

		let finger = fingerOf( w, e, f, own / 3, held );
		let round_tip = smoothstep( 0.6, 0.85, past );
		at = select( at, finger.foot + finger.goes * ( finger.long * past ) - vec3f( 0, 0.35 * finger.long * past * past, 0 ), past > 0 );
		wide = mix( w.thick * ( mix( 0.21, 0.13, up ) + 0.4 * foot ), w.fine * mix( 1.1, 1.5 + finger.lot, round_tip ), smoothstep( 0.0, 0.35, past ) );
		broad = 1.4 * wide * smoothstep( 0.25, 0.0, past ) * smoothstep( 1.0, 0.85, up );
		parted = 0.85 * smoothstep( 0.45, 0.8, past ) * smoothstep( 0.35, 0.8, finger.lot );

	}
	// (its front is where the lines are: how thick it is goes to its back)
	at += w.sways * first * smoothstep( 0.1, 0.5, along ) + p.off * ( 0.7 * foot * wide );
	if ( loose > 0 ) {

		at += ( p.at - onRing( f, round_, along, f.begins + held - 0.02 ).at ) * ( w.keeps / 0.02 * loose ) - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );
		parted = max( parted, smoothstep( 0.15, 0.5, loose ) * smoothstep( 0.3, 0.6, up ) );
		// (what is flat is round before it parts)
		broad *= smoothstep( 0.15, 0.0, loose );

	}
	// (it is white only where it breaks over the ground)
	let foams = smoothstep( 0.3, 0.06, along ) * clamp( 0.55 + 0.6 * first.z + 0.4 * second_.z, 0, 1 );
	let on = along * whole + 0.15 * past;
	return Knot( at, wide * swells * torn * sqrt( l.left ) * smoothstep( 0.0, 0.6, l.came ), cross( p.along, p.off ), broad, 24 * along + 4 * past, parted, w.froths * foams, 0, on - e.runs * held, w.ripples, 0, 0 );

}

/** What a wave leaves behind on what it has run over: a strip that it wetted, from where it began to where its foot is now, and that dries. (It is broad enough to find the ground where that is not even.) */
fn wettedAt( w: Poured, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.time - f.begins;
	let ran = f.lasts * f32( n ) / f32( KNOTS - 1 );
	if ( ran > since + f.lasts / f32( KNOTS - 1 ) ) { return NOTHING; }
	let long = min( ran, since );
	let line_ = u32( ( f32( own ) + 0.5 ) / f32( w.ropes ) * f32( f.lines ) ) % f.lines;
	let p = spotOf( f, line_, 0.3, 0, 0, f.begins + long );
	let next = spotOf( f, ( line_ + max( f.lines / w.ropes, 1 ) ) % f.lines, 0.3, 0, 0, f.begins + long );
	// (all of it dries at once, and is dry when the last of the water has gone)
	let wet = smoothstep( f.lasts + 1.1, 0.6 * f.lasts, since ) * smoothstep( 0.0, 0.1, since );
	return Knot( vec3f( p.at.x, min( p.at.y, next.at.y ) - 0.06, p.at.z ), 0.0025 * wet, normalize( next.at - p.at ), max( distance( p.at, next.at ), 0.15 ) * sqrt( wet ), 0, 0, 0, 0, distance( p.at, spotOf( f, line_, 0.3, 0, 0, f.begins ).at ), 0.5, 0, FILM );

}

/** Which part of what goes has gone when a mass is let go. */
const LETS = 0.12;

/** The life of what runs over a mass: it comes bit by bit, but all of it is let go together, for it is one mass and falls as one. */
fn heldAsOne( w: Poured, f: Form, l: Life, falls: f32 ) -> Life {

	if ( w.winds <= 0 ) { return l; }
	let all = lifeOf( f, LETS, 0, NEVER, NEVER, falls );
	return Life( l.turn, l.born, all.lets, l.came, all.left * step( 1e-4, l.came ) );

}

/** Seconds since a mass was let go. */
fn looseFor( f: Form ) -> f32 { return select( - 1.0, now.time - f.begins - dueAt( f, true, LETS ).x, f.goes > 0.02 ); }

/** The body of what is wrung: one mass that hangs still but for its bulges, which go round. Its three knots are one place. Let go it wrinkles, falls, and is gone while what it tears into falls on. */
fn massAt( w: Poured, f: Form, n: u32 ) -> Knot {

	let loose = max( looseFor( f ), 0 );
	let held = now.time - f.begins - loose;
	let left = smoothstep( 0.27, 0.0, loose );
	let wide = MASS * w.thick * pow( cameBy( f, held ), 1.0 / 3.0 ) * left;
	if ( n > 2 || wide <= 0 ) { return NOTHING; }
	let turned = turnedAt( held );
	let stands = standsOut( w, f, held ) * left;
	let swings = swingsAt( w, f, held ) * left;
	return Knot( standsAt( f, 0, f.begins + held ) - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 ), wide, select( turned.one, turned.two, n == 2 ), stands * select( 1.0, 2 * HOLLOW - 1, n == 2 ), select( swings.x, 2 * swings.y - swings.x, n == 2 ), 0, 0, 0.01 * w.airs, 0, w.ripples + 1.5 * smoothstep( 0.0, 0.15, loose ), 0, LUMP );

}

/** A tongue that a mass puts out now and then, and that falls back into it: knot `n` of it from its root, which lies in the mass. */
fn tongueAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	const LAST = 9u;
	let since = now.time - f.begins;
	if ( n > LAST || looseFor( f ) > 0 ) { return NOTHING; }
	let fixed_ = chances( vec3u( own, 121, e.seed ), 0 );
	let each = 1.9 * mix( 0.8, 1.25, fixed_.x );
	let turn = floor( since / each + fixed_.y );
	let age = since - ( turn - fixed_.y ) * each;
	let lasts = 1.1;
	if ( age > lasts || since - age < 0.8 * f32( f.comes > 0.02 ) ) { return NOTHING; }
	let a = chances( vec3u( own, 122 + u32( turn + 1 ), e.seed ), 0 );
	let turned = turnedAt( since - age );
	// (it goes out where the mass goes round, and lags behind that)
	let way = 2 * PI * a.x;
	var toward = normalize( turned.one * cos( way ) + cross( turned.one, turned.two ) * sin( way ) + turned.two * ( a.y - 0.5 ) );
	toward.y = abs( toward.y );
	let aside = normalize( cross( turned.two, toward ) );
	let part = age / lasts;
	let out_ = pow( sin( PI * part ), 1.5 ) * mix( 0.6, 1.2, a.z );
	let u = f32( n ) / f32( LAST );
	let long = w.thick * ( 0.5 + 0.95 * out_ );
	// (it bends over the way the mass goes round, hangs, and is drawn back in)
	let at = standsAt( f, 0, now.time ) + toward * ( long * u * ( 1 - 0.25 * u * part ) + 0.35 * w.thick ) + aside * ( w.thick * out_ * u * u * mix( 0.35, 1.15, part ) ) - vec3f( 0, 0.4 * w.thick * out_ * u * u * part, 0 );
	let wide = w.thick * ( 0.42 * exp( - 4 * u ) + 0.075 + 0.07 * smoothstep( 0.65, 0.95, u ) ) * sqrt( smoothstep( 0.0, 0.3, out_ ) );
	return Knot( at, wide, aside, 0, 0, 0, 0, 0, long * u, w.ripples, 0, DOMED );

}

/** The edge of something: knot `n` of a line of water that lies still along the shape's line that is farthest out, or along the one farthest from that, white with the air that it takes in there. */
fn edgeAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.time - f.begins;
	let along = clamp( ( f32( n ) - 0.5 ) / f32( PIECES ), 0, 1 );
	let l = lifeOf( f, along, 0, NEVER, NEVER, 0.9 );
	if ( l.left <= 0 ) { return NOTHING; }
	let held = min( since, l.lets );
	let loose = max( since - l.lets, 0 );
	var line_ = 0u;
	for ( var turn = 0u; turn <= own % 2; turn ++ ) {

		let from_ = spotOf( f, line_, 0.5, 0, 0, f.begins ).at;
		var most = - 1.0;
		for ( var i = 0u; i < min( f.lines, 32 ); i ++ ) { let far = distance( from_, spotOf( f, i, 0.5, 0, 0, f.begins ).at ); if ( far > most + 1e-4 ) { most = far; line_ = i; } }

	}
	let p = spotOf( f, line_, along, 0, 0, f.begins + held );
	let first = curled( vec3f( 9 * along - 2 * held, 3.7 * f32( own ), 0.4 * held ) );
	let at = p.at + ( w.sways + 0.3 * e.lifts * loose ) * first - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );
	let wide = 1.6 * w.fine * ( 1 + 0.25 * first.y ) * smoothstep( 0.0, 0.05, along ) * smoothstep( 0.0, 0.6, l.came ) * sqrt( l.left );
	return Knot( at, wide, p.off, 0, along * 20, smoothstep( 0.05, 0.5, loose ), 1, 0.6, along * longOf( f, line_, 0, f.begins + held ) - e.runs * held, 0.3, 0, 0 );

}

/** What a mass is poured in as: a stream that comes from below or from the side in one wide bend, thickens as it comes near, and ends in the middle of it. Its knot `n`, from its head on. */
fn pouredAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.time - f.begins - 0.05 * f32( own );
	if ( f.comes <= 0.02 || since <= 0 || since > 0.75 ) { return NOTHING; }
	/** which way from the middle of the mass the middle of its bend lies, and which way it goes at last */
	const BENDS = array( vec3f( - 0.2, - 0.95, - 0.24 ), vec3f( - 0.9, - 0.35, - 0.3 ), vec3f( 0.25, - 0.6, - 0.76 ) );
	const ENDS = array( vec3f( 1, - 0.2, 0 ), vec3f( 0.35, - 0.94, 0 ), vec3f( - 0.8, - 0.6, 0.2 ) );
	const FAR = 2.3;
	let bend = normalize( BENDS[ own % 3 ] );
	let ends = normalize( ENDS[ own % 3 ] - bend * dot( ENDS[ own % 3 ], bend ) );
	let u = f32( n ) / f32( KNOTS - 1 );
	let head = FAR * ( 1 - smoothstep( - 0.15, 0.32, since ) );
	let tail = FAR * ( 1 - smoothstep( 0.12, 0.72, since ) );
	let turn = mix( head, tail, u );
	let wide = 2 * w.thick;
	let near = 1 - turn / FAR;
	let at = standsAt( f, 0, now.time ) + wide * ( bend * ( 1 - cos( turn ) ) - ends * sin( turn ) ) + 0.012 * curled( vec3f( 2 * turn, 3.7 * f32( own ), since ) );
	let thick = w.wide * mix( 0.12, 0.75, near * near ) * sqrt( smoothstep( 0.0, 0.12, u ) * smoothstep( 1.0, 0.7, u ) ) * smoothstep( 0.0, 0.3, tail - head ) * smoothstep( 0.0, 0.12, since );
	return Knot( at, thick, bend, 0, 0, 0, 0, 0, wide * turn, 1, 0, 0 );

}

/** How a bit of a mass flies that lay at `from_` in it when that was let go: with what it had from going round, and a little to all sides; never up. */
fn goesFrom( w: Poured, e: Power, from_: vec3f, lot: vec3f ) -> vec3f {

	let r = MASS * w.thick;
	let goes = e.runs * cross( AXIS, from_ ) / r + 0.3 * from_ / r + 0.4 * lot;
	return vec3f( goes.x, min( goes.y, 0 ), goes.z );

}

/** What a mass tears into once nothing holds it: a rope or a ribbon that lay curled up in it, falls, the lower the sooner, is drawn out by that and parts into drops. And the first of them: the wet spot that all of it leaves where it lands. */
fn tornAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let loose = looseFor( f );
	if ( loose <= 0 ) { return NOTHING; }
	let middle = standsAt( f, 0, now.time - loose );
	let u = f32( n ) / f32( KNOTS - 1 );
	if ( own == 0 ) {

		let fell = loose - sqrt( 2 * w.lands / ( 9.8 * w.weighs ) );
		if ( w.lands <= 0 || fell <= 0 ) { return NOTHING; }
		let far = 2.6 * w.thick * mix( 0.4, 1, smoothstep( 0.0, 0.3, fell ) );
		let wet = smoothstep( 1.3, 0.6, fell );
		let x = 2 * u - 1;
		return Knot( middle + vec3f( x * far, - w.lands, 0 ), 0.0025 * wet, vec3f( 0, 0, 1 ), max( far * sqrt( max( 1 - x * x, 0 ) ) * ( 0.85 + 0.25 * curled( vec3f( 3 * x, 0.5, 9 * chances( vec3u( 0, 81, e.seed ), 0 ).x ) ).x ), 0.01 ), 0, 0, 0, 0, x * far, 0.5, 0, FILM );

	}
	let who = vec3u( own, 81, e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let r = MASS * w.thick;
	let pole = anyWay( a.xy );
	let side = normalize( cross( pole, vec3f( 0.31, 0.2, 0.93 ) ) );
	let turn = 2 * PI * ( a.z + u * mix( 0.35, 0.8, b.x ) );
	let ring = r * mix( 0.35, 0.8, b.y );
	let from_ = pole * ( 0.8 * ( 2 * b.z - 1 ) * sqrt( r * r - ring * ring ) ) + ring * ( side * cos( turn ) + cross( pole, side ) * sin( turn ) );
	let falls = max( loose - 0.15 * clamp( 0.5 + 0.5 * from_.y / r, 0, 1 ), 0 );
	let goes = goesFrom( w, e, from_, curled( 1.4 * from_ / r + 7.3 * f32( own ) ) );
	let at = middle + from_ + goes * falls - vec3f( 0, 4.9 * w.weighs * falls * falls, 0 );
	// (drawn out to twice its length it is thinner by a third)
	let thick = 0.17 * r * mix( 0.6, 1.3, c.x ) / sqrt( 1 + 5 * falls ) * smoothstep( 0.0, 0.07, loose ) * smoothstep( 0.0, 0.25, u ) * smoothstep( 1.0, 0.75, u );
	let flat_ = select( 0.0, smoothstep( 0.24, 0.1, loose ), own % 2 == 0 );
	let above = select( 1.0, smoothstep( - 0.02, 0.03, at.y - middle.y + w.lands ), w.lands > 0 );
	return Knot( at, thick * mix( 1, 0.45, flat_ ) * above * smoothstep( 1.0, 0.7, loose ), normalize( pole + 0.4 * from_ / r ), 2.6 * thick * flat_, u * 6, smoothstep( 0.17, 0.42, loose - 0.12 * c.y ), 0, 0, u * 0.4, 1.5, 0, RIMMED );

}

/** A drop of what falls apart when all of it is let go: it was somewhere in it, flies on, and where it lands it throws up a smaller one. */
fn spiltAt( w: Poured, e: Power, f: Form, own: u32 ) -> Flown {

	let none = Flown( vec3f( 0 ), 0, vec3f( 0 ), 0 );
	if ( f.goes <= 0.02 ) { return none; }
	let who = vec3u( own, 91, e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let r = MASS * w.thick;
	let lot = curled( vec3f( f32( own ) * 0.37, 3.1, 0.7 ) );
	var from_ = anyWay( a.xy ) * ( r * pow( a.z, 1.0 / 3.0 ) );
	var goes = goesFrom( w, e, from_, lot );
	var lets = dueAt( f, true, LETS ).x;
	var middle = standsAt( f, 0, f.begins + lets );
	var waits = 0.03 + 0.15 * clamp( 0.5 + 0.5 * from_.y / r, 0, 1 ) + 0.12 * b.x;
	if ( w.winds <= 0 ) {

		let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
		lets = dueAt( f, true, select( a.y, 1 - abs( 2 * a.y - 1 ), f.round > 0 ) ).x;
		let p = wayOf( w, f, line_, a.y, 0, 0, f.begins + lets );
		goes = ( p.at - wayOf( w, f, line_, a.y, - e.runs * 0.02, 0, f.begins + lets - 0.02 ).at ) * ( w.keeps / 0.02 ) + 0.3 * e.lifts * lot;
		goes.y = min( goes.y, 0.3 );
		from_ = p.at - middle;
		waits = 0.3 * b.x;

	}
	var since = now.time - f.begins - lets;
	if ( since < waits ) { return none; }
	let pulls = 9.8 * w.weighs;
	from_ += middle + goes * waits - vec3f( 0, 0.5 * pulls * waits * waits, 0 );
	goes.y -= pulls * waits;
	since -= waits;
	var wide = ( 0.0015 + 0.0035 * b.y + 0.007 * pow( b.y, 9.0 ) ) * smoothstep( 0.0, 0.05, since );
	let lands = select( NEVER, ( goes.y + sqrt( max( goes.y * goes.y + 2 * pulls * ( from_.y - middle.y + w.lands ), 0 ) ) ) / pulls, w.lands > 0 );
	if ( since > lands ) {

		since -= lands;
		from_ += goes * lands - vec3f( 0, 0.5 * pulls * lands * lands, 0 );
		let out_ = normalize( vec2f( from_.x - middle.x, from_.z - middle.z ) + 0.3 * r * ( 2 * c.xy - 1 ) + 1e-5 );
		let far = mix( 0.3, 1.6, c.z );
		goes = vec3f( out_.x * far, mix( 0.5, 2.0, b.z * b.z ), out_.y * far );
		if ( since > 2 * goes.y / pulls ) { return none; }
		wide *= mix( 0.35, 0.7, c.x );

	}
	return Flown( from_ + goes * since - vec3f( 0, 0.5 * pulls * since * since, 0 ), wide * smoothstep( 1.3, 1.0, since ), goes - vec3f( 0, pulls * since, 0 ), b.y );

}

/** What of any other strand is where: its knot `n`. */
fn strandAt( w: Poured, e: Power, f: Form, what: u32, own: u32, many: u32, n: u32 ) -> Knot {

	let since = now.time - f.begins;
	let fixed_ = chances( vec3u( own, 51 + what, e.seed ), 0 );
	var long = e.lives * mix( 0.7, 1.3, fixed_.y );
	var stays = NEVER;
	var falls = 0.8 * mix( 0.7, 1.2, fixed_.z );
	if ( what == VEIL ) { long *= 0.4; }
	if ( what == THREAD ) { stays = 0.1; falls = mix( 0.35, select( 0.9, 0.55, winding( w ) ), fixed_.z ); long = stays + falls; }
	var l = lifeOf( f, ( f32( own ) + fixed_.x ) / f32( many ), fixed_.x, long, stays, falls );
	if ( what != THREAD ) { l = heldAsOne( w, f, l, falls ); } else if ( w.winds > 0 && f.comes > 0.02 && l.born < 0.8 ) { return NOTHING; }
	if ( l.left <= 0 || ( f.goes > 0.02 && l.born > l.lets ) ) { return NOTHING; }
	let who = vec3u( own * 8 + what, 61 + u32( max( l.turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	// (they lie evenly along it, whichever line they are on)
	let place = placeOf( w, f, who, vec2f( a.x, fract( ( f32( own ) + 0.37 * l.turn + 0.3 * a.y ) * 0.618034 ) ), copy, f.begins + max( l.born, 0 ) );
	let line_ = min( u32( place.x * f32( f.lines ) ), f.lines - 1 );
	let along = place.y;

	// a thread leaves tip first; the rest goes all at once
	var span = w.span * mix( 0.6, 1.25, b.x );
	if ( what == VEIL ) { span = w.span * mix( 0.25, 0.6, b.x ); }
	if ( what == THREAD ) { span = w.span * mix( 0.05, select( 0.4, 0.16, winding( w ) ), b.x * b.x ); }
	// (what is broad needs fewer knots)
	// (where it lies on something, half of it is all over that and half runs over it in narrow streams)
	let films = what == ROPE && w.level >= 1 && fixed_.x < 0.5;
	let level = select( min( w.level, 0.9 ), 0.4, w.level >= 1 );
	var across_ = w.fine;
	if ( what == VEIL ) { across_ = w.broad; } else if ( what == ROPE ) { across_ = w.wide * ( 0.7 + 2 * level ); }
	let last = clamp( u32( span / ( 0.7 * across_ ) ) + 3, 6, KNOTS - 1 );
	if ( n > last ) { return NOTHING; }
	let u = f32( n ) / f32( last );
	let lag = select( 0.0, mix( 0.04, 0.16, b.y ), what == THREAD );
	let lets = l.lets - lag * u;
	let held = min( since, lets );
	let loose = max( since - lets, 0 );
	let x = ( u - 0.5 ) * span;
	let ahead = e.runs * ( held - l.born - 0.5 * min( long, stays ) ) + x;
	let whole = wholeOf( w, f, line_, copy, f.begins + held );
	let p = wayOf( w, f, line_, along, ahead, copy, f.begins + held );
	let side = cross( p.along, p.off );

	// it sways with what is round it, and that goes along with it: so what sways is the water, and not a wind that blows through it
	let q = ownOf( w, f, line_, along, ahead - e.runs * held, copy, f.begins + held );
	let slow = 0.35 * held / sqrt( w.eddy );
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow );
	let second = curled( q * 2.6 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 );
	let gathers = 0.5 + 0.5 * clamp( curled( q * 0.7 + 19.3 + vec3f( 0.2, 0.1, - 0.3 ) * slow ).y, - 1, 1 );
	var at = p.at + select( w.sways, 0.0, w.winds > 0 ) * ( first + 0.35 * second );
	var under = w.deep * mix( 0.35, 1, gathers );
	if ( what == VEIL ) { under *= 0.6; }
	if ( what == THREAD ) { under *= mix( 0.9, 0.2, u ); }
	if ( w.winds > 0 ) { under = select( 0.0, under, what == THREAD ); }
	at -= p.off * under;
	// what leaves it does so where it is pulled away; a veil stands out from it there, or hangs from it, and lags behind: unless it lies flat, as all that does
	var pulled = 1.0;
	var out_ = side;
	if ( what == VEIL || what == THREAD ) {

		let pull = pullAt( w, e, f, line_, along, ahead - x, copy, f.begins + held );
		let foot = wayOf( w, f, line_, along, ahead - x, copy, f.begins + held );
		pulled = leaves_( pull, foot.off );
		if ( what == VEIL && fixed_.z > 0.3 + 0.7 * w.level ) {

			out_ = normalize( pull - p.along * dot( pull, p.along ) + p.off * ( 0.3 * length( pull ) ) + vec3f( 0, - 1e-3, 0 ) );
			at += out_ * ( 0.75 * w.broad + 0.5 * e.lifts * max( ( held - l.born ) - 0.62 * long, 0 ) );
			out_ = normalize( out_ - p.along * ( 0.5 * b.y ) );

		} else if ( what == VEIL ) { pulled = 1; }

	}

	// what is let go flies on as it went, and falls
	var flies = vec3f( 0 );
	if ( loose > 0 ) {

		var way = 0.15 * e.lifts * ( first + 0.3 * second );
		if ( what == THREAD ) { way = e.lifts * ( p.off * mix( 0.3, 1.6, c.y * c.y ) + 0.35 * anyWay( b.yz ) + 0.3 * first ); }
		let before = wayOf( w, f, line_, along, ahead - e.runs * 0.02, copy, f.begins + held - 0.02 ).at;
		way += ( p.at - before ) * ( w.keeps / 0.02 );
		if ( what != THREAD ) { way.y = min( way.y, 0.3 ); }
		at += way * loose - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );
		flies = way - vec3f( 0, 9.8 * w.weighs * loose, 0 );

	}
	// and at first it comes together from round about
	// (but what is on a mass only once that is there: it is poured)
	// (and what winds round somebody comes along its way)
	let far = select( 1 - l.came, 0.0, w.winds > 0 || w.soaks > 0 );
	at += ( p.off + 0.7 * anyWay( b.yz ) + 0.5 * first ) * ( ( 0.12 + 0.6 * f.size ) * far * far );

	// how thick it is: nothing at either end of its life and of itself, so that none is seen to begin or to end
	let part = clamp( ( held - l.born ) / min( long, stays ), 0, 1 );
	var there = l.left * smoothstep( 0.0, 0.35, l.came ) * pulled * clings( p );
	if ( what == ROPE ) { there *= smoothstep( 0.0, 0.3, part ) * smoothstep( 1.0, 0.7, part ); }
	// (what ran along a stream falls as drops: `spiltAt`)
	if ( winding( w ) && what != THREAD ) { there *= smoothstep( 0.3, 0.05, loose ); }
	if ( what == VEIL ) { there *= smoothstep( 0.0, 0.3, part ) * smoothstep( 1.0, 0.9, part ); }
	// (a line that is open has an end: what runs past that is no more)
	if ( f.round == 0 && what != THREAD ) {

		let k = along * whole + ahead;
		if ( winding( w ) ) { there *= reached( f, k / whole, held ); }
		there *= smoothstep( - 0.02, 0.12, k / whole ) * smoothstep( 1.03, 0.94, k / whole );

	}
	let free = smoothstep( 0.05, 0.6, loose );
	var out = Knot( at, 0, side, 0, 0, 0, 0, 0, x + 5 * c.y, w.ripples, 0, select( DOMED, RIMMED, what == VEIL ) );
	let turned = 2 * PI * ( c.x + w.twists * x ) + 0.6 * first.x;
	if ( what == ROPE ) {

		let ends = smoothstep( 0.0, 0.4, u ) * smoothstep( 1.0, 0.6, u );
		let round_ = w.wide * mix( 0.4, 1.1, fixed_.z ) * sqrt( ends * there ) * ( 0.75 + 0.45 * clamp( second.x, - 1, 1 ) );
		// (what is let go is round before it parts)
		let flat_ = level * smoothstep( 0.1, 0.0, loose );
		out.wide = max( round_, 0 ) * mix( 1, 0.3, flat_ );
		out.broad = 2.4 * flat_ * max( round_, 0 );
		if ( films ) {

			out.wide = 0.25 * max( round_, 0 );
			out.broad = 8 * w.wide * sqrt( clamp( ends * there, 0, 1 ) );
			out.made = FILM;

		}
		if ( w.winds > 0 ) {

			// (on a mass it is a low broad ridge: a round one that lies in it but for its back, and all of it does where it ends)
			let rise = smoothstep( 0.0, 1.0, ends * there ) * select( 1.0, smoothstep( 0.8, 1.1, held ), f.comes > 0.02 );
			out.at += p.off * ( mix( - 0.006, w.deep, rise ) - out.wide );
			out.wide *= mix( 1, 0.6, free );

		}
		out.across = side * cos( turned * ( 1 - level ) ) + p.off * sin( turned * ( 1 - level ) );
		out.froth = w.froths * broken( pullAt( w, e, f, line_, along, ahead, copy, f.begins + held ), p.off, first.z + 0.5 * second.y );
		// (it parts into drops as it falls)
		if ( w.level < 1 ) { out.parted = smoothstep( 0.1, 0.55, loose - 0.15 * fixed_.y ); out.beads = u * span / ( APART * 0.6 * w.wide ); }
		// (some of them carry much of it and most none: so it is seen to go along in streaks)
		out.airy = w.airs * smoothstep( 0.6, 1.0, c.z ) * smoothstep( - 0.6, 0.6, second.z );

	} else if ( what == VEIL ) {

		// (at last it bursts: what is left are its rims, and they part)
		let bursts = max( free, smoothstep( 0.6, 0.75, part + 0.12 * second.x ) );
		let opens = pow( max( sin( PI * u ), 0 ), 0.8 ) * there * smoothstep( 0.5, 0.0, bursts );
		out.wide = w.fine * mix( 0.6, 1.1, c.z ) * sqrt( there ) * smoothstep( 0.0, 0.08, u ) * smoothstep( 1.0, 0.92, u );
		out.broad = w.broad * mix( 0.35, 1, fixed_.x ) * opens;
		out.across = normalize( out_ + 0.35 * second );
		out.parted = smoothstep( 0.5, 1.0, bursts );
		out.froth = w.froths * smoothstep( 0.3, 0.7, part ) * smoothstep( - 0.2, 0.6, first.z );
		out.beads = u * span / ( APART * w.fine );

	} else {

		let thick = w.fine * mix( 0.3, 1.0, a.z * a.z ) * there;
		out.froth = 0.5 * w.froths;
		out.wide = thick * mix( 1.5, 0.75, smoothstep( 0.0, 0.5, u ) );
		// (the thinner it is, the sooner it parts)
		out.parted = smoothstep( 0.5, 1.6, loose / ( 0.12 + 60 * w.fine * mix( 0.3, 1.0, a.z * a.z ) ) );
		out.beads = u * ( span + 0.7 * lag * ( e.lifts + e.runs ) ) / ( APART * max( w.fine * mix( 0.3, 1.0, a.z * a.z ), 5e-4 ) );

	}
	// (what leaves a stream side by side falls side by side: were it all beads, they would be seen as rows of them. It thins out, and drops are drops of their own)
	if ( winding( w ) && loose > 0 ) {

		out.parted *= select( 0.5, 0.0, what == THREAD );
		// (while the picture is open it goes sideways: it is as broad as that, and so much fainter)
		let aside = flies - p.along * dot( flies, p.along );
		let far = min( 0.5 * length( aside ) * now.long, 8 * out.wide );
		if ( what == THREAD && far > 0.5 * out.wide && out.wide > 0 ) {

			out.across = aside / max( length( aside ), 1e-6 );
			out.broad = far;
			out.wide *= sqrt( out.wide / ( out.wide + far ) );
			out.made = SMEARED;

		}

	}
	return out;

}

/** A drop: where it is, which way it goes, and how large it is. */
struct Flown { at: vec3f, wide: f32, goes: vec3f, lot: f32 }
/** A drop that a finger of a crown has let go at its tip: it flies on as that went, a little faster or slower, and falls. */
fn thrownAt( w: Poured, e: Power, f: Form, own: u32 ) -> Flown {

	let none = Flown( vec3f( 0 ), 0, vec3f( 0 ), 0 );
	let fixed_ = chances( vec3u( own, 57, e.seed ), 0 );
	let falls = mix( 0.35, 0.75, fixed_.y );
	let l = lifeOf( f, 1, fixed_.z, falls, 0, falls );
	if ( l.left <= 0 || l.born > l.lets || l.born < 0.04 ) { return none; }
	let who = vec3u( own, 67 + u32( max( l.turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let from_ = u32( a.x * f32( w.bodies / 3 ) );
	let one = fingerOf( w, e, f, from_, l.born );
	let was = fingerOf( w, e, f, from_, l.born - 0.02 );
	let tip = one.foot + one.goes * ( one.long * ( 0.9 + 0.2 * a.z ) );
	// (where the wall does not stand any more nothing is thrown)
	let stands = smoothstep( 0.1, 0.25, one.foot.y - onRing( f, ridgeAt( from_, w.bodies / 3, e.seed ), 0, f.begins + l.born ).at.y );
	let goes = ( one.foot - was.foot ) / 0.02 + ( one.goes * mix( 0.3, 2.2, b.z * b.z ) + 0.7 * anyWay( b.xy ) * fixed_.x ) * e.lifts;
	let aged = now.time - f.begins - l.born;
	return Flown( tip + goes * aged - vec3f( 0, 4.9 * w.weighs * aged * aged, 0 ), l.left * stands * smoothstep( 0.0, 0.05, aged ), goes - vec3f( 0, 9.8 * w.weighs * aged, 0 ), a.y );

}
fn dropAt( w: Poured, e: Power, f: Form, what: u32, own: u32, many: u32, holdsBack: f32 ) -> Flown {

	let none = Flown( vec3f( 0 ), 0, vec3f( 0 ), 0 );
	let since = now.time - f.begins;
	let fixed_ = chances( vec3u( own, 51 + what, e.seed ), 0 );
	let falls = mix( 0.45, 1.1, fixed_.y );
	let l = lifeOf( f, ( f32( own ) + fixed_.x ) / f32( many ), fixed_.z, falls, 0, falls );
	if ( l.left <= 0 || l.born > l.lets || ( w.winds > 0 && f.comes > 0.02 && l.born < 0.8 ) ) { return none; }
	let who = vec3u( own * 8 + what, 61 + u32( max( l.turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let held = min( since, l.lets );
	let loose = max( since - held, 0 );
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let along = select( a.y, 1 - 0.3 * a.y * a.y, w.crowns > 0 );
	let p = wayOf( w, f, line_, along, 0, copy, f.begins + held );
	let before = wayOf( w, f, line_, along, - e.runs * 0.02, copy, f.begins + held - 0.02 ).at;
	let went = ( p.at - before ) / 0.02 * w.keeps;
	let q = ownOf( w, f, line_, along, - e.runs * held, copy, f.begins + held );
	// (they leave where threads do: together, here many and there none)
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * ( 0.35 * held / sqrt( w.eddy ) ) );
	let way = went + e.lifts * ( p.off * mix( 0.2, 2.0, c.y * c.y ) + 0.6 * anyWay( b.xy ) * c.z + 0.5 * first );
	let slowed = select( ( 1 - exp( - holdsBack * loose ) ) / holdsBack, loose, holdsBack < 1e-3 );
	let at = p.at + w.sways * first - p.off * ( 0.5 * w.deep ) + way * slowed - vec3f( 0, 4.9 * w.weighs * loose * slowed, 0 );
	var many_ = smoothstep( - 0.5, 0.7, first.y ) * leaves_( pullAt( w, e, f, line_, along, 0, copy, f.begins + held ), p.off ) * clings( p );
	if ( winding( w ) ) {

		// (its head throws them all round)
		let come = held - dueAt( f, false, along ).x;
		many_ = select( max( many_, smoothstep( 0.2, 0.1, come ) ), 0, come < 0.02 );

	}
	return Flown( at, l.left * smoothstep( 0.0, 0.08, loose ) * many_, way * exp( - holdsBack * loose ) - vec3f( 0, 9.8 * w.weighs * slowed, 0 ), b.z );

}

/** What water that winds round somebody leaves on the skin under it: a film here and there, and narrow streams that run down. */
fn soakedAt( w: Poured, e: Power, f: Form, own: u32, k: u32 ) -> Knot {

	var wet = w;
	wet.coils = 0;
	wet.level = 1;
	wet.deep = 0;
	wet.froths = 0;
	// (let go it stays where it is, and dries)
	wet.weighs = 0;
	wet.keeps = 0;
	wet.wide = 0.8 * w.wide;
	wet.span = 0.5 * w.span;
	wet.sways = 0.5 * w.sways;
	wet.eddy = 0.6 * w.eddy;
	var runs = e;
	runs.runs = - 0.4 * e.runs;
	runs.lives = 0.4 * e.lives;
	runs.lifts = 0;
	var out = strandAt( wet, runs, f, ROPE, own, w.soaks, k );
	let comes = select( 1.0, smoothstep( 0.5, 1.0, now.time - f.begins ), f.comes > 0.02 );
	// (a face stays free of it: there it is a mere trace)
	let head = headAt( w, f, now.time );
	let wets = comes * mix( 0.15, 1, smoothstep( 1.2, 2.0, distance( out.at, head.xyz ) / head.w ) );
	out.wide *= wets;
	out.broad *= wets;
	return out;

}

/** Knot `k` of a strand of one energy, `strand` being which of its own that is. */
fn knotAt( w: Poured, strand: u32, k: u32 ) -> Knot {

	let e = powers[ w.form ];
	let f = formOf( w.form );
	let body = w.bodies * w.parts;
	let n = strand % max( w.parts, 1 ) * PIECES + k;
	if ( strand < body && winding( w ) ) { return streamAt( w, e, f, strand / w.parts, n ); }
	if ( strand < body && w.winds > 0 ) { return massAt( w, f, k ); }
	if ( strand < body && w.crowns > 0 ) { return crownAt( w, e, f, strand, n ); }
	if ( strand < body ) { return bodyAt( w, e, f, strand / w.parts, n ); }
	let own = strand - body;
	if ( own >= w.ropes + w.veils ) { return strandAt( w, e, f, THREAD, own - w.ropes - w.veils, w.threads, k ); }
	if ( own >= w.ropes ) { return strandAt( w, e, f, VEIL, own - w.ropes, w.veils, k ); }
	if ( w.crowns > 0 ) { return wettedAt( w, f, own, k ); }
	if ( winding( w ) ) {

		let sheets = w.sheets * w.parts;
		if ( own < sheets ) { return curtainAt( w, e, f, own / w.parts, own % w.parts * PIECES + k ); }
		if ( own < sheets + w.soaks ) { return soakedAt( w, e, f, own - sheets, k ); }
		return strandAt( w, e, f, ROPE, own - sheets - w.soaks, w.ropes - sheets - w.soaks, k );

	}
	if ( own < w.tears ) { return tornAt( w, e, f, own, k ); }
	if ( own < w.tears + w.pours ) { return pouredAt( w, e, f, own - w.tears, k ); }
	if ( own < w.tears + w.pours + w.edges ) { return edgeAt( w, e, f, own - w.tears - w.pours, k ); }
	if ( w.tongues > 0 && own < w.tears + w.pours + w.edges + w.tongues ) { return tongueAt( w, e, f, own - w.tears - w.pours - w.edges, k ); }
	return strandAt( w, e, f, ROPE, own, w.ropes, k );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let strand = id.x / KNOTS;
	if ( strand >= now.strands ) { return; }
	var out = NOTHING;
	for ( var i = 0u; i < now.energies; i ++ ) {

		let w = poured[ i ];
		let own = strand - w.first;
		if ( strand < w.first || own >= w.bodies * w.parts + w.ropes + w.veils + w.threads ) { continue; }
		if ( ( w.coils > 0 ) != COILS ) { return; }
		out = knotAt( w, own, id.x % KNOTS );
		out.own = ( w.before + own ) | ( w.sort << 16 );

	}
	knots[ id.x ] = out;

}

/** Drops count on from here, so that they are not like their event's strands. */
const FIRST = 768u;

@compute @workgroup_size( 64 ) fn dropping( @builtin( global_invocation_id ) id: vec3u ) {

	let first = now.strands * KNOTS + id.x * 3;
	if ( id.x >= now.drops ) { return; }
	var out = NOTHING;
	var goes = vec3f( 0 );
	for ( var i = 0u; i < now.energies; i ++ ) {

		let w = poured[ i ];
		if ( id.x < w.drop || id.x >= w.drop + w.drops ) { continue; }
		if ( ( w.coils > 0 ) != COILS ) { return; }
		let own = id.x - w.drop;
		let runs = w.drops - w.spills;
		var d: Flown;
		var wide: f32;
		if ( own < runs && w.crowns > 0 ) {

			// (from a few millimetres to two centimetres, most of them small)
			d = thrownAt( w, powers[ w.form ], formOf( w.form ), own );
			wide = w.fine * mix( 0.25, 1.7, pow( d.lot, 5 ) ) * d.wide;

		} else if ( own < runs ) {

			d = dropAt( w, powers[ w.form ], formOf( w.form ), DROP, own, runs, 0 );
			wide = w.fine * mix( 0.35, 1.7, d.lot * d.lot * d.lot ) * d.wide;

		} else {

			d = spiltAt( w, powers[ w.form ], formOf( w.form ), own - runs );
			wide = d.wide;

		}
		out = Knot( d.at, wide, vec3f( 1, 0, 0 ), 0, 0, 0, 0, 0, 0, w.ripples, ( FIRST + w.dripped + own ) | ( w.sort << 16 ), DOMED );
		// (a drop is as good as round; it still trembles from being torn off)
		goes = normalize( d.goes + vec3f( 0, 1e-4, 0 ) ) * ( wide * ( 0.35 + 0.3 * sin( 40 * now.time * mix( 0.6, 1.4, d.lot ) + 60 * d.lot ) ) );
		if ( winding( w ) && wide > 0 ) {

			// (it is as long as its way is while the picture is open, and so much fainter)
			let far = min( 0.5 * length( d.goes ) * now.long, 8 * wide );
			goes *= 1 + far / max( length( goes ), 1e-6 );
			out.wide = wide * sqrt( wide / ( wide + far ) );
			if ( far > wide ) { out.made = SMEARED; }

		}

	}
	knots[ first ] = out;
	knots[ first + 1 ] = out;
	knots[ first + 2 ] = out;
	knots[ first ].at -= goes;
	knots[ first + 2 ].at += goes;

}

@compute @workgroup_size( 64 ) fn misting( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &mist ) ) { return; }
	var out: Speck;
	for ( var i = 0u; i < now.energies; i ++ ) {

		let w = poured[ i ];
		if ( id.x < w.mist || id.x >= w.mist + w.mists ) { continue; }
		if ( ( w.coils > 0 ) != COILS ) { return; }
		// (the finer one is, the sooner the air has slowed it)
		let lot = chances( vec3u( id.x - w.mist, 71, powers[ w.form ].seed ), 0 );
		let wide = mix( 3e-4, 1.5e-3, lot.x * lot.x * lot.x );
		let d = dropAt( w, powers[ w.form ], formOf( w.form ), MIST, id.x - w.mist, w.mists, 0.0035 / wide );
		let moved = d.goes * ( 0.5 * now.long );
		if ( d.wide > 0 ) { out = Speck( d.at - moved, wide, d.at + moved, 0.9 * min( d.wide, 1 ), vec3f( 0 ), 0.5, 0.75, 0.97, id.x - w.mist, 0 ); }

	}
	mist[ id.x ] = out;

}
