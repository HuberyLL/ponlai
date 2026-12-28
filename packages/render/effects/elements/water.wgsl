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
	sheets: f32,      // 1: its body is a sheet: its strands lie side by side across the shape's lines, from the beginning of those to their end
	swells: f32,      // how far its body is thicker here and thinner there
	airs: f32,        // how much air is in it, as fine bubbles
	mist: u32,        // the first of the droplets round it, and how many there are
	mists: u32,
}
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second; y: how many energies there are; z: how long the frame is open, seconds
@group( 0 ) @binding( 1 ) var<storage, read> poured: array<Poured>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> knots: array<Knot>;
@group( 0 ) @binding( 4 ) var<storage, read_write> mist: array<Speck>;

const ROPE = 0u;
const VEIL = 1u;
const THREAD = 2u;
const DROP = 3u;
const MIST = 4u;
const BODY = 5u;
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

	let since = now.x - f.begins;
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

/** How far a ball of water is drawn out along both ways at a second, metres: it wobbles as one, slowly, now longer and now broader. */
fn drawnOut( w: Poured, since: f32 ) -> vec2f { let t = 2 * PI * since / 1.15; return w.sways * vec2f( 1 + sin( t ), 1 - sin( t + 0.5 ) ); }

/** Where the water is that set out from a place on the shape and is `run` metres on: along the shape's line, or, where it winds, round the axis. */
fn wayOf( w: Poured, f: Form, line_: u32, along: f32, run: f32, copy: u32, second: f32 ) -> Spot {

	if ( w.winds <= 0 ) { return spotOf( f, line_, along, run, copy, second ); }
	let middle = standsAt( f, copy, second );
	let from_ = spotOf( f, line_, along, 0, copy, second ).at - middle;
	let reach = max( length( from_ ), 1e-4 );
	let high = clamp( dot( from_, AXIS ) / reach, - 0.85, 0.85 );
	let turn = atan2( dot( from_, cross( AXIS, ASIDE ) ), dot( from_, ASIDE ) + 1e-6 );
	var p = roundAt( middle, reach, asin( high ) + w.winds * run / reach, turn + run / ( reach * sqrt( 1 - high * high ) ), w.winds );
	let drawn = drawnOut( w, second - f.begins );
	p.at += ASIDE * ( dot( p.off, ASIDE ) * drawn.x ) + AXIS * ( dot( p.off, AXIS ) * drawn.y );
	return p;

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

/** Where the body of the water is, and the place opposite: on two lines of the shape, or, where it winds, in the midst of the ball, on a small ring that is as long and as broad as the ball is drawn out. */
struct Across { here: Spot, there: vec3f }
fn acrossOf( w: Poured, f: Form, line_: u32, along: f32, run: f32, copy: u32, second: f32 ) -> Across {

	if ( w.winds <= 0 ) { return Across( spotOf( f, line_, along, run, copy, second ), spotOf( f, ( line_ + f.lines / 2 ) % f.lines, along, run, copy, second ).at ); }
	let middle = standsAt( f, copy, second );
	let reach = max( distance( spotOf( f, line_, 0, 0, copy, second ).at, middle ), 1e-4 );
	let turn = 2 * PI * along + run / reach;
	let drawn = drawnOut( w, second - f.begins );
	var here = roundAt( middle, reach, 0, turn, 0 );
	here.at = middle + ASIDE * ( cos( turn ) * drawn.x ) + AXIS * ( sin( turn ) * drawn.y );
	return Across( here, middle );

}

/** The body of the water: knot `n` of so many along one of its thick strands, which goes from one end of a line to the other. */
fn bodyAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.x - f.begins;
	let along = ( f32( n ) - 0.5 ) / f32( w.parts * PIECES );
	let share = select( clamp( along, 0, 1 ), 1 - abs( 2 * fract( along ) - 1 ), f.round > 0 );
	let l = lifeOf( f, share, 0, NEVER, NEVER, 0.9 );
	if ( l.left <= 0 ) { return NOTHING; }
	let who = vec3u( own * 8 + BODY, 61, e.seed );
	let a = chances( who, 0 );
	let copy = own % f.copies;
	let place = placeOf( w, f, who, vec2f( ( f32( own ) + 0.37 ) / f32( w.bodies ), 0 ), copy, f.begins );
	let line_ = min( u32( place.x * f32( f.lines ) ), f.lines - 1 );
	let held = min( since, l.lets );
	let loose = max( since - l.lets, 0 );
	let second = f.begins + held;
	let whole = longOf( f, line_, copy, second );
	let across = acrossOf( w, f, line_, along, 0, copy, second );
	let p = across.here;
	let half = 0.5 * distance( p.at, across.there );

	// (what it is like goes along with the water)
	let q = ownOf( w, f, line_, along, - e.runs * held, copy, second );
	let slow = 0.35 * held / sqrt( w.eddy );
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow + 3.7 * f32( own ) );
	let second_ = curled( q * 2.3 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 * f32( own ) );
	var wide = w.thick * clamp( 0.85 + w.swells * ( 0.6 * first.x + 0.35 * second_.x ), 0.3, 1.5 );
	if ( w.core > 0 ) { wide = min( wide, 0.72 * half ); }
	if ( f.round == 0 ) { wide *= sqrt( smoothstep( 0.0, 0.1, along ) * smoothstep( 1.0, 0.95, along ) ); }
	wide *= sqrt( l.left ) * smoothstep( 0.0, 0.6, l.came ) * clings( p );
	var at = mix( p.at, across.there, 0.5 * w.core ) - p.off * w.deep + select( w.sways, 0.2 * w.sways, w.winds > 0 ) * ( 0.8 * first + 0.5 * second_ );
	if ( loose > 0 ) {

		let goes = ( p.at - acrossOf( w, f, line_, along, - e.runs * 0.02, copy, second - 0.02 ).here.at ) * ( w.keeps / 0.02 ) + 0.4 * e.lifts * ( second_ + 0.5 * p.off );
		at += goes * loose - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );

	}
	let far = 1 - l.came;
	at += ( p.off + 0.5 * first ) * ( ( 0.1 + 0.4 * f.size ) * far * far );
	// (what is wrung is round, and only what runs over it is flat)
	let level = select( w.level, 0.0, w.winds > 0 );
	let side = cross( p.along, p.off );
	let turned = ( 2 * PI * w.twists * along * whole + 0.8 * first.y ) * ( 1 - level );
	// (where a line closes on itself, what is counted along it goes there and back)
	let on = select( along * whole - e.runs * held, whole * abs( fract( along - e.runs * held / max( whole, 1e-4 ) ) - 0.5 ), f.round > 0 );
	// (so much water has no time to draw itself together as a jet does: it tears into more and smaller drops. All the way round there is a whole number of them)
	let beads = max( round( 2 * whole / ( APART * w.thick ) ), 7 );
	// (what is let go is round before it parts)
	let flat_ = level * smoothstep( 0.12, 0.0, loose );
	return Knot( at, wide * mix( 1, 0.4, flat_ ), side * cos( turned ) + p.off * sin( turned ), 2 * flat_ * wide, along * beads, smoothstep( 0.12, 0.7, loose ), w.froths * broken( pullAt( w, e, f, line_, along, 0, copy, second ), p.off, first.z + 0.5 * second_.z ), 0.1 * w.airs * smoothstep( - 0.2, 0.9, second_.y ), on, w.ripples, 0, 0 );

}

/** A place of the water in its own room, so many eddies across, where it keeps still while it runs along the shape and the shape goes about: as all of it was when it began, but as large as the shape is now. */
fn ownOf( w: Poured, f: Form, line_: u32, along: f32, run: f32, copy: u32, second: f32 ) -> vec3f {

	let was = standing( f, copy, f.begins );
	let is_ = standing( f, copy, second );
	let grown = length( vec3f( is_[ 0 ].x, is_[ 1 ].x, is_[ 2 ].x ) ) / max( length( vec3f( was[ 0 ].x, was[ 1 ].x, was[ 2 ].x ) ), 1e-6 );
	let middle = standsAt( f, copy, f.begins );
	return ( middle + ( wayOf( w, f, line_, along, run / grown, copy, f.begins ).at - middle ) * grown ) / w.eddy;

}

/** The body as a sheet: knot `n` of so many round one of the strands that lie across the shape's lines, side by side. It begins thin, on the ground before it, is thickest at the foot of its wall, leans over, and is torn and full of foam where it ends. */
fn sheetAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.x - f.begins;
	let many = f32( w.parts * PIECES );
	// (they lie the closer, the nearer they are to its end)
	let k = ( f32( own ) + 0.5 ) / f32( w.bodies );
	let along = pow( k, 0.7 );
	let l = lifeOf( f, along, 0, NEVER, NEVER, 0.9 );
	if ( l.left <= 0 ) { return NOTHING; }
	let held = min( since, l.lets );
	let loose = max( since - l.lets, 0 );
	let second = f.begins + held;
	// (a knot between two lines is where they lead)
	let on = fract( ( f32( n ) - 1 ) / many + 1 ) * f32( f.lines );
	let line_ = u32( on ) % f.lines;
	let next = ( line_ + 1 ) % f.lines;
	let a = spotOf( f, line_, along, 0, 0, second );
	let b = spotOf( f, next, along, 0, 0, second );
	let p = Spot( mix( a.at, b.at, fract( on ) ), normalize( mix( a.off, b.off, fract( on ) ) ), normalize( mix( a.along, b.along, fract( on ) ) ), a.own );
	let whole = longOf( f, line_, 0, second );
	let slow = 0.35 * held / sqrt( w.eddy );
	// (what it is like goes up along the lines with the water, and out with the shape)
	let own_ = mix( a.own, b.own, fract( on ) );
	let ring = normalize( vec2f( own_.x, own_.z ) + vec2f( 1e-9, 0 ) ) * 1.5;
	let q = vec3f( ring.x, along * whole - e.runs * held, ring.y ) / w.eddy;
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow );
	let second_ = curled( q * 2.3 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 );
	let torn = mix( 1, smoothstep( - 0.35, 0.3, second_.x + 0.4 * first.y ), smoothstep( 0.86, 1.0, along ) );
	let foot = smoothstep( 0.26, 0.46, along ) * smoothstep( 0.84, 0.46, along );
	let wide = w.thick * ( 0.14 + 0.86 * foot + 0.14 * smoothstep( 0.5, 0.75, along ) ) * clamp( 1 + w.swells * 0.4 * first.x, 0.5, 1.5 ) * torn * sqrt( l.left ) * smoothstep( 0.0, 0.6, l.came );
	// (its front is where the lines are: how thick it is goes to its back, which is the gentler side)
	var at = p.at + w.sways * first + p.off * ( 0.8 * foot * wide );
	if ( loose > 0 ) { at += ( a.at - spotOf( f, line_, along, 0, 0, second - 0.02 ).at ) * ( w.keeps / 0.02 * loose ) - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 ); }
	return Knot( at, wide, p.along, 0.8 * whole * 0.7 * pow( k, - 0.3 ) / f32( w.bodies ), along * whole - e.runs * held, 0, w.froths * smoothstep( 0.84, 1.0, along + 0.05 * first.x ) * broken( pullAt( w, e, f, line_, along, 0, 0, second ), p.off, first.z + 0.5 * second_.z ), 0, 0.06 * abs( many * fract( ( f32( n ) - 1 ) / many + 1 ) - 0.5 * many ), w.ripples, 1, 0 );

}

/** What a sheet leaves behind on what it has run over: a strip that it wetted, from where it began to where its foot is now, and that dries. (It is broad enough to find the ground where that is not even.) */
fn wettedAt( w: Poured, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.x - f.begins;
	let ran = f.lasts * f32( n ) / f32( KNOTS - 1 );
	if ( ran > since + f.lasts / f32( KNOTS - 1 ) ) { return NOTHING; }
	let long = min( ran, since );
	let line_ = u32( ( f32( own ) + 0.5 ) / f32( w.ropes ) * f32( f.lines ) ) % f.lines;
	let p = spotOf( f, line_, 0.35, 0, 0, f.begins + long );
	let next = spotOf( f, ( line_ + max( f.lines / w.ropes, 1 ) ) % f.lines, 0.35, 0, 0, f.begins + long );
	// (all of it dries at once, and is dry when the last of the water has gone)
	let wet = smoothstep( f.lasts + 1.1, 0.6 * f.lasts, since ) * smoothstep( 0.0, 0.1, since );
	return Knot( vec3f( p.at.x, min( p.at.y, next.at.y ), p.at.z ), 0.0025 * wet, normalize( next.at - p.at ), max( distance( p.at, next.at ), 0.15 ) * sqrt( wet ), 0, 0, 0, 0, distance( p.at, spotOf( f, line_, 0.35, 0, 0, f.begins ).at ), 0.5, 0, 2 );

}

/** What of any other strand is where: its knot `n`. */
fn strandAt( w: Poured, e: Power, f: Form, what: u32, own: u32, many: u32, n: u32 ) -> Knot {

	let since = now.x - f.begins;
	let fixed_ = chances( vec3u( own, 51 + what, e.seed ), 0 );
	var long = e.lives * mix( 0.7, 1.3, fixed_.y );
	var stays = NEVER;
	var falls = 0.8 * mix( 0.7, 1.2, fixed_.z );
	if ( what == VEIL ) { long *= 0.4; }
	if ( what == THREAD ) { stays = 0.1; falls = mix( 0.35, 0.9, fixed_.z ); long = stays + falls; }
	let l = lifeOf( f, ( f32( own ) + fixed_.x ) / f32( many ), fixed_.x, long, stays, falls );
	if ( l.left <= 0 || ( f.goes > 0.02 && l.born > l.lets ) ) { return NOTHING; }
	let who = vec3u( own * 8 + what, 61 + u32( max( l.turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	// (they lie evenly along it, whichever line they are on)
	let place = placeOf( w, f, who, vec2f( a.x, fract( ( f32( own ) + 0.37 * l.turn + 0.3 * a.y ) * 0.618034 ) ), copy, f.begins + max( l.born, 0 ) );
	let line_ = min( u32( place.x * f32( f.lines ) ), f.lines - 1 );
	// (what leaves a sheet does so where that ends)
	let along = select( place.y, 1 - 0.25 * place.y * place.y, w.sheets > 0 && what == THREAD );

	// a thread leaves tip first; the rest goes all at once
	var span = w.span * mix( 0.6, 1.25, b.x );
	if ( what == VEIL ) { span = w.span * mix( 0.25, 0.6, b.x ); }
	if ( what == THREAD ) { span = w.span * mix( 0.05, 0.4, b.x * b.x ); }
	// (what is broad needs fewer knots)
	// (where it lies on something, half of it is all over that and half runs over it in narrow streams)
	let films = what == ROPE && w.level >= 1 && fixed_.x < 0.5;
	let level = select( min( w.level, 0.9 ), 0.4, w.level >= 1 );
	var across_ = w.fine;
	if ( what == VEIL ) { across_ = w.broad; } else if ( what == ROPE ) { across_ = w.wide * ( 0.7 + 2 * level ); }
	let last = clamp( u32( span / ( 0.7 * across_ ) ) + 3, 6, KNOTS - 1 );
	if ( n > last ) { return NOTHING; }
	let u = f32( n ) / f32( last );
	// (what a wave throws is torn off quickly: tongues and drops, no long threads)
	let quick = select( 1.0, 0.3, w.sheets > 0 );
	let lag = select( 0.0, quick * mix( 0.04, 0.16, b.y ), what == THREAD );
	let lets = l.lets - lag * u;
	let held = min( since, lets );
	let loose = max( since - lets, 0 );
	let x = ( u - 0.5 ) * span;
	let ahead = e.runs * ( held - l.born - 0.5 * min( long, stays ) ) + x;
	let whole = longOf( f, line_, copy, f.begins + held );
	let p = wayOf( w, f, line_, along, ahead, copy, f.begins + held );
	let side = cross( p.along, p.off );

	// it sways with what is round it, and that goes along with it: so what sways is the water, and not a wind that blows through it
	let q = ownOf( w, f, line_, along, ahead - e.runs * held, copy, f.begins + held );
	let slow = 0.35 * held / sqrt( w.eddy );
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow );
	let second = curled( q * 2.6 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 );
	let gathers = 0.5 + 0.5 * clamp( curled( q * 0.7 + 19.3 + vec3f( 0.2, 0.1, - 0.3 ) * slow ).y, - 1, 1 );
	var at = p.at + select( w.sways, 0.2 * w.sways, w.winds > 0 ) * ( first + 0.35 * second );
	var under = w.deep * mix( 0.35, 1, gathers );
	if ( what == VEIL ) { under *= 0.6; }
	if ( what == THREAD ) { under *= mix( 0.9, 0.2, u ); }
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
	if ( loose > 0 ) {

		var way = 0.15 * e.lifts * ( first + 0.3 * second );
		if ( what == THREAD ) { way = e.lifts * ( p.off * mix( 0.3, 1.6, c.y * c.y ) + 0.35 * anyWay( b.yz ) + 0.3 * first ); }
		let before = wayOf( w, f, line_, along, ahead - e.runs * 0.02, copy, f.begins + held - 0.02 ).at;
		at += ( ( p.at - before ) * ( w.keeps / 0.02 ) + way ) * loose - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );

	}
	// and at first it comes together from round about
	let far = 1 - l.came;
	at += ( p.off + 0.7 * anyWay( b.yz ) + 0.5 * first ) * ( ( 0.12 + 0.6 * f.size ) * far * far );

	// how thick it is: nothing at either end of its life and of itself, so that none is seen to begin or to end
	let part = clamp( ( held - l.born ) / min( long, stays ), 0, 1 );
	var there = l.left * smoothstep( 0.0, 0.35, l.came ) * pulled * clings( p );
	if ( what == ROPE ) { there *= smoothstep( 0.0, 0.3, part ) * smoothstep( 1.0, 0.7, part ); }
	if ( what == VEIL ) { there *= smoothstep( 0.0, 0.3, part ) * smoothstep( 1.0, 0.9, part ); }
	// (a line that is open has an end: what runs past that is no more)
	if ( f.round == 0 && what != THREAD ) {

		let k = along * whole + ahead;
		there *= smoothstep( - 0.02, 0.12, k / whole ) * smoothstep( 1.03, 0.94, k / whole );

	}
	let free = smoothstep( 0.05, 0.6, loose );
	var out = Knot( at, 0, side, 0, 0, 0, 0, 0, x + 5 * c.y, w.ripples, 0, select( 0.0, 1.0, what == VEIL ) );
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
			out.rim = 2;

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
		let opens = pow( max( sin( PI * u ), 0 ), 0.8 ) * there * ( 1 - bursts );
		out.wide = w.fine * mix( 0.6, 1.1, c.z ) * sqrt( there ) * smoothstep( 0.0, 0.08, u ) * smoothstep( 1.0, 0.92, u );
		out.broad = w.broad * mix( 0.35, 1, fixed_.x ) * opens;
		out.across = normalize( out_ + 0.35 * second );
		out.parted = bursts;
		out.froth = w.froths * smoothstep( 0.3, 0.7, part ) * smoothstep( - 0.2, 0.6, first.z );
		out.beads = u * span / ( APART * w.fine );

	} else {

		let thick = w.fine * mix( 0.3, 1.0, a.z * a.z ) * there;
		out.froth = 0.5 * w.froths;
		out.wide = thick * mix( 1.5, 0.75, smoothstep( 0.0, 0.5, u ) );
		// (the thinner it is, the sooner it parts)
		out.parted = smoothstep( 0.5, 1.6, loose / ( quick * ( 0.12 + 60 * w.fine * mix( 0.3, 1.0, a.z * a.z ) ) ) );
		out.beads = u * ( span + 0.7 * lag * ( e.lifts + e.runs ) ) / ( APART * max( w.fine * mix( 0.3, 1.0, a.z * a.z ), 5e-4 ) );

	}
	return out;

}

/** A drop: where it is, which way it goes, and how large it is. */
struct Flown { at: vec3f, wide: f32, goes: vec3f, lot: f32 }
fn dropAt( w: Poured, e: Power, f: Form, what: u32, own: u32, many: u32, holdsBack: f32 ) -> Flown {

	let none = Flown( vec3f( 0 ), 0, vec3f( 0 ), 0 );
	let since = now.x - f.begins;
	let fixed_ = chances( vec3u( own, 51 + what, e.seed ), 0 );
	let falls = mix( 0.45, 1.1, fixed_.y );
	let l = lifeOf( f, ( f32( own ) + fixed_.x ) / f32( many ), fixed_.z, falls, 0, falls );
	if ( l.left <= 0 || l.born > l.lets ) { return none; }
	let who = vec3u( own * 8 + what, 61 + u32( max( l.turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let held = min( since, l.lets );
	let loose = max( since - held, 0 );
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let along = select( a.y, 1 - 0.3 * a.y * a.y, w.sheets > 0 );
	let p = wayOf( w, f, line_, along, 0, copy, f.begins + held );
	let before = wayOf( w, f, line_, along, - e.runs * 0.02, copy, f.begins + held - 0.02 ).at;
	let went = ( p.at - before ) / 0.02 * w.keeps;
	let q = ownOf( w, f, line_, along, - e.runs * held, copy, f.begins + held );
	// (they leave where threads do: together, here many and there none)
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * ( 0.35 * held / sqrt( w.eddy ) ) );
	let way = went + e.lifts * ( p.off * mix( 0.2, 2.0, c.y * c.y ) + 0.6 * anyWay( b.xy ) * c.z + 0.5 * first );
	let slowed = select( ( 1 - exp( - holdsBack * loose ) ) / holdsBack, loose, holdsBack < 1e-3 );
	let at = p.at + w.sways * first - p.off * ( 0.5 * w.deep ) + way * slowed - vec3f( 0, 4.9 * w.weighs * loose * slowed, 0 );
	let many_ = smoothstep( - 0.5, 0.7, first.y ) * leaves_( pullAt( w, e, f, line_, along, 0, copy, f.begins + held ), p.off ) * clings( p );
	return Flown( at, l.left * smoothstep( 0.0, 0.08, loose ) * many_, way * exp( - holdsBack * loose ) - vec3f( 0, 9.8 * w.weighs * slowed, 0 ), b.z );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let strand = id.x / KNOTS;
	if ( strand >= STRANDS ) { return; }
	var out = NOTHING;
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let w = poured[ i ];
		var own = strand - w.first;
		let body = w.bodies * w.parts;
		if ( strand < w.first || own >= body + w.ropes + w.veils + w.threads ) { continue; }
		let e = powers[ w.form ];
		let f = formOf( w.form );
		let n = own % max( w.parts, 1 ) * PIECES + id.x % KNOTS;
		if ( own < body && w.sheets > 0 ) { out = sheetAt( w, e, f, own / w.parts, n ); continue; }
		if ( own < body ) { out = bodyAt( w, e, f, own / w.parts, n ); continue; }
		own -= body;
		var what = ROPE;
		var many = w.ropes;
		if ( own >= w.ropes + w.veils ) { what = THREAD; many = w.threads; own -= w.ropes + w.veils; } else if ( own >= w.ropes ) { what = VEIL; many = w.veils; own -= w.ropes; }
		if ( what == ROPE && w.sheets > 0 ) { out = wettedAt( w, f, own, id.x % KNOTS ); continue; }
		out = strandAt( w, e, f, what, own, many, id.x % KNOTS );

	}
	knots[ id.x ] = out;

}

@compute @workgroup_size( 64 ) fn dropping( @builtin( global_invocation_id ) id: vec3u ) {

	let first = STRANDS * KNOTS + id.x * 3;
	if ( first + 2 >= arrayLength( &knots ) ) { return; }
	var out = NOTHING;
	var goes = vec3f( 0 );
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let w = poured[ i ];
		if ( id.x < w.drop || id.x >= w.drop + w.drops ) { continue; }
		let d = dropAt( w, powers[ w.form ], formOf( w.form ), DROP, id.x - w.drop, w.drops, 0 );
		let wide = w.fine * mix( 0.35, 1.7, d.lot * d.lot * d.lot ) * d.wide;
		out = Knot( d.at, wide, vec3f( 1, 0, 0 ), 0, 0, 0, 0, 0, 0, w.ripples, 0, 0 );
		// (a drop is as good as round; it still trembles from being torn off)
		goes = normalize( d.goes + vec3f( 0, 1e-4, 0 ) ) * ( wide * ( 0.35 + 0.3 * sin( 40 * now.x * mix( 0.6, 1.4, d.lot ) + 60 * d.lot ) ) );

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
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let w = poured[ i ];
		if ( id.x < w.mist || id.x >= w.mist + w.mists ) { continue; }
		// (the finer one is, the sooner the air has slowed it)
		let lot = chances( vec3u( id.x - w.mist, 71, w.form ), 0 );
		let wide = mix( 3e-4, 1.5e-3, lot.x * lot.x * lot.x );
		let d = dropAt( w, powers[ w.form ], formOf( w.form ), MIST, id.x - w.mist, w.mists, 0.0035 / wide );
		let moved = d.goes * ( 0.5 * now.z );
		if ( d.wide > 0 ) { out = Speck( d.at - moved, wide, d.at + moved, 0.9 * min( d.wide, 1 ), vec3f( 0 ), 0.5, 0.75, 0.97, id.x, 0 ); }

	}
	mist[ id.x ] = out;

}
