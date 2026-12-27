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
	level: f32,       // how flat its ropes lie on the shape: 0 not at all, 1 as a skin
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
const NOTHING = Knot( vec3f( 0 ), 0, vec3f( 0 ), 0, 0, 0, 0, 0, vec3f( 0 ), 0 );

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

/** What pulls at the water where the shape carries it round as it does: its weight, and what throws it out of a turn; metres a second a second. */
fn pullAt( w: Poured, e: Power, f: Form, line_: u32, along: f32, ahead: f32, copy: u32, second: f32 ) -> vec3f {

	const STEP = 0.08;
	let was = spotOf( f, line_, along, ahead - e.runs * STEP, copy, second - STEP ).at;
	let is_ = spotOf( f, line_, along, ahead, copy, second ).at;
	let comes = spotOf( f, line_, along, ahead + e.runs * STEP, copy, second + STEP ).at;
	return vec3f( 0, - 9.8 * w.weighs, 0 ) - ( was + comes - 2 * is_ ) / ( STEP * STEP );

}

/** How much of what might leave the water does so where its skin faces `off`: only what is pulled away from it. */
fn leaves_( pull: vec3f, off: vec3f ) -> f32 { return smoothstep( 0.0, 0.8, dot( normalize( pull + vec3f( 0, - 1e-3, 0 ) ), off ) ); }

/** How far a line of the shape still lies on it: one that leaves it goes off it, and no water follows that. */
fn clings( p: Spot ) -> f32 { return smoothstep( 0.45, 0.2, dot( p.off, p.along ) ); }

/** The body of the water: knot `n` of so many along one of its thick strands, which goes from one end of a line to the other. */
fn bodyAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.x - f.begins;
	let along = ( f32( n ) - 0.5 ) / f32( w.parts * PIECES );
	let share = select( clamp( along, 0, 1 ), 1 - abs( 2 * fract( along ) - 1 ), f.round > 0 );
	let l = lifeOf( f, share, 0, NEVER, NEVER, 0.9 );
	if ( l.left <= 0 ) { return NOTHING; }
	let who = vec3u( own * 8 + BODY, 61, e.seed );
	let a = chances( who, 0 );
	let line_ = u32( ( f32( own ) + 0.37 ) / f32( w.bodies ) * f32( f.lines ) ) % f.lines;
	let copy = own % f.copies;
	let held = min( since, l.lets );
	let loose = max( since - l.lets, 0 );
	let second = f.begins + held;
	let whole = longOf( f, line_, copy, second );
	let p = spotOf( f, line_, along, 0, copy, second );
	let r = spotOf( f, ( line_ + f.lines / 2 ) % f.lines, along, 0, copy, second );
	let half = 0.5 * distance( p.at, r.at );

	// (what it is like goes along with the water)
	let q = spotOf( f, line_, along, - e.runs * held, copy, f.begins ).at / w.eddy;
	let slow = 0.35 * held / sqrt( w.eddy );
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow + 3.7 * f32( own ) );
	let second_ = curled( q * 2.3 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 * f32( own ) );
	var wide = w.thick * clamp( 0.8 + 0.6 * first.x + 0.35 * second_.x, 0.3, 1.5 );
	if ( w.core > 0 ) { wide = min( wide, 0.72 * half ); }
	if ( f.round == 0 ) { wide *= sqrt( smoothstep( 0.0, 0.1, along ) * smoothstep( 1.0, 0.95, along ) ); }
	wide *= sqrt( l.left ) * smoothstep( 0.0, 0.6, l.came ) * clings( p );
	var at = mix( p.at, r.at, 0.5 * w.core ) - p.off * w.deep + w.sways * ( 0.8 * first + 0.5 * second_ );
	var goes = ( p.at - spotOf( f, line_, along, - e.runs * 0.02, copy, second - 0.02 ).at ) / 0.02;
	if ( loose > 0 ) {

		goes = goes * w.keeps + 0.4 * e.lifts * ( second_ + 0.5 * p.off );
		at += goes * loose - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );
		goes.y -= 9.8 * w.weighs * loose;

	}
	let far = 1 - l.came;
	at += ( p.off + 0.5 * first ) * ( ( 0.1 + 0.4 * f.size ) * far * far );
	let side = cross( p.along, p.off );
	let turned = ( 2 * PI * w.twists * along * whole + 0.8 * first.y ) * ( 1 - w.level );
	// (where a line closes on itself, what is counted along it goes there and back)
	let on = select( along * whole - e.runs * held, whole * abs( fract( along - e.runs * held / max( whole, 1e-4 ) ) - 0.5 ), f.round > 0 );
	return Knot( at, wide * mix( 1, 0.4, w.level ), side * cos( turned ) + p.off * sin( turned ), 2 * w.level * wide, along * whole / ( APART * w.thick ), smoothstep( 0.12, 0.7, loose ), w.froths * smoothstep( 0.2, 1.0, first.z ), 0, goes, on );

}

/** What of any other strand is where: `u` of the way from its foot to its tip. */
fn strandAt( w: Poured, e: Power, f: Form, what: u32, own: u32, many: u32, u: f32 ) -> Knot {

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
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	// (they lie evenly along it, whichever line they are on)
	let along = fract( ( f32( own ) + 0.37 * l.turn + 0.3 * a.y ) * 0.618034 );

	// a thread leaves tip first; the rest goes all at once
	var span = w.span * mix( 0.6, 1.25, b.x );
	if ( what == VEIL ) { span = w.span * mix( 0.25, 0.6, b.x ); }
	if ( what == THREAD ) { span = w.span * mix( 0.05, 0.4, b.x * b.x ); }
	let lag = select( 0.0, mix( 0.04, 0.16, b.y ), what == THREAD );
	let lets = l.lets - lag * u;
	let held = min( since, lets );
	let loose = max( since - lets, 0 );
	let x = ( u - 0.5 ) * span;
	let ahead = e.runs * ( held - l.born - 0.5 * min( long, stays ) ) + x;
	let whole = longOf( f, line_, copy, f.begins + held );
	let p = spotOf( f, line_, along, ahead, copy, f.begins + held );
	let side = cross( p.along, p.off );

	// it sways with what is round it, and that goes along with it: so what sways is the water, and not a wind that blows through it
	let q = spotOf( f, line_, along, ahead - e.runs * held, copy, f.begins ).at / w.eddy;
	let slow = 0.35 * held / sqrt( w.eddy );
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * slow );
	let second = curled( q * 2.6 + vec3f( - 0.27, 0.33, 0.12 ) * slow + 7.7 );
	let gathers = 0.5 + 0.5 * clamp( curled( q * 0.7 + 19.3 + vec3f( 0.2, 0.1, - 0.3 ) * slow ).y, - 1, 1 );
	var at = p.at + w.sways * ( first + 0.35 * second );
	var under = w.deep * mix( 0.35, 1, gathers );
	if ( what == VEIL ) { under *= 0.6; }
	if ( what == THREAD ) { under *= mix( 0.9, 0.2, u ); }
	at -= p.off * under;
	// what leaves it does so where it is pulled away; a veil stands out from it there, or hangs from it, and lags behind
	var pulled = 1.0;
	var out_ = side;
	if ( what == VEIL || what == THREAD ) {

		let pull = pullAt( w, e, f, line_, along, ahead - x, copy, f.begins + held );
		let foot = spotOf( f, line_, along, ahead - x, copy, f.begins + held );
		pulled = leaves_( pull, foot.off );
		if ( what == VEIL && fixed_.z > 0.3 ) {

			out_ = normalize( pull - p.along * dot( pull, p.along ) + p.off * ( 0.3 * length( pull ) ) + vec3f( 0, - 1e-3, 0 ) );
			at += out_ * ( 0.75 * w.broad );
			out_ = normalize( out_ - p.along * ( 0.5 * b.y ) );

		} else if ( what == VEIL ) { pulled = 1; }

	}

	// what is let go flies on as it went, and falls
	let before = spotOf( f, line_, along, ahead - e.runs * 0.02, copy, f.begins + held - 0.02 ).at;
	var goes = ( p.at - before ) / 0.02;
	if ( loose > 0 ) {

		var way = 0.25 * e.lifts * second;
		if ( what == THREAD ) { way = e.lifts * ( p.off * mix( 0.3, 1.6, c.y * c.y ) + 0.35 * anyWay( b.yz ) + 0.3 * first ); }
		goes = goes * w.keeps + way;
		at += goes * loose - vec3f( 0, 4.9 * w.weighs * loose * loose, 0 );
		goes.y -= 9.8 * w.weighs * loose;

	}
	// and at first it comes together from round about
	let far = 1 - l.came;
	at += ( p.off + 0.7 * anyWay( b.yz ) + 0.5 * first ) * ( ( 0.12 + 0.6 * f.size ) * far * far );

	// how thick it is: nothing at either end of its life and of itself, so that none is seen to begin or to end
	let part = clamp( ( held - l.born ) / min( long, stays ), 0, 1 );
	var there = l.left * smoothstep( 0.0, 0.35, l.came ) * pulled * clings( p );
	if ( what != THREAD ) { there *= smoothstep( 0.0, 0.3, part ) * smoothstep( 1.0, 0.7, part ); }
	// (a line that is open has an end: what runs past that is no more)
	if ( f.round == 0 && what != THREAD ) {

		let k = along * whole + ahead;
		there *= smoothstep( - 0.02, 0.12, k / whole ) * smoothstep( 1.03, 0.94, k / whole );

	}
	let free = smoothstep( 0.05, 0.6, loose );
	var out = Knot( at, 0, side, 0, 0, 0, 0, 0, goes, x + 5 * c.y );
	let turned = 2 * PI * ( c.x + w.twists * x ) + 0.6 * first.x;
	if ( what == ROPE ) {

		let ends = smoothstep( 0.0, 0.4, u ) * smoothstep( 1.0, 0.6, u );
		let round_ = w.wide * mix( 0.4, 1.1, fixed_.z ) * sqrt( ends * there ) * ( 0.75 + 0.45 * clamp( second.x, - 1, 1 ) );
		out.wide = max( round_, 0 ) * mix( 1, 0.22, w.level );
		out.broad = 2.4 * w.level * max( round_, 0 );
		out.across = side * cos( turned * ( 1 - w.level ) ) + p.off * sin( turned * ( 1 - w.level ) );
		out.froth = w.froths * smoothstep( 0.1, 0.9, 0.5 * ( first.z + second.y ) );

	} else if ( what == VEIL ) {

		let opens = pow( max( sin( PI * u ), 0 ), 0.8 ) * there * ( 1 - free );
		out.wide = w.fine * mix( 0.6, 1.1, c.z ) * sqrt( there ) * smoothstep( 0.0, 0.08, u ) * smoothstep( 1.0, 0.92, u );
		out.broad = w.broad * mix( 0.35, 1, fixed_.x ) * opens;
		out.across = normalize( out_ + 0.35 * second );
		out.parted = free;
		out.beads = u * span / ( APART * w.fine );

	} else {

		let thick = w.fine * mix( 0.3, 1.0, a.z * a.z ) * there;
		out.wide = thick * mix( 1.5, 0.75, smoothstep( 0.0, 0.5, u ) );
		// (the thinner it is, the sooner it parts)
		out.parted = smoothstep( 0.5, 1.6, loose / ( 0.12 + 60 * w.fine * mix( 0.3, 1.0, a.z * a.z ) ) );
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
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let held = min( since, l.lets );
	let loose = max( since - held, 0 );
	let p = spotOf( f, line_, a.y, 0, copy, f.begins + held );
	let before = spotOf( f, line_, a.y, - e.runs * 0.02, copy, f.begins + held - 0.02 ).at;
	let went = ( p.at - before ) / 0.02 * w.keeps;
	let q = spotOf( f, line_, a.y, - e.runs * held, copy, f.begins ).at / w.eddy;
	// (they leave where threads do: together, here many and there none)
	let first = curled( q + vec3f( 0.31, - 0.17, 0.23 ) * ( 0.35 * held / sqrt( w.eddy ) ) );
	let way = went + e.lifts * ( p.off * mix( 0.2, 2.0, c.y * c.y ) + 0.6 * anyWay( b.xy ) * c.z + 0.5 * first );
	let slowed = select( ( 1 - exp( - holdsBack * loose ) ) / holdsBack, loose, holdsBack < 1e-3 );
	let at = p.at + w.sways * first - p.off * ( 0.5 * w.deep ) + way * slowed - vec3f( 0, 4.9 * w.weighs * loose * slowed, 0 );
	let many_ = smoothstep( - 0.5, 0.7, first.y ) * leaves_( pullAt( w, e, f, line_, a.y, 0, copy, f.begins + held ), p.off ) * clings( p );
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
		if ( own < body ) { out = bodyAt( w, e, f, own / w.parts, own % w.parts * PIECES + id.x % KNOTS ); continue; }
		own -= body;
		let u = f32( id.x % KNOTS ) / f32( KNOTS - 1 );
		var what = ROPE;
		var many = w.ropes;
		if ( own >= w.ropes + w.veils ) { what = THREAD; many = w.threads; own -= w.ropes + w.veils; } else if ( own >= w.ropes ) { what = VEIL; many = w.veils; own -= w.ropes; }
		out = strandAt( w, e, f, what, own, many, u );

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
		out = Knot( d.at, wide, vec3f( 1, 0, 0 ), 0, 0, 0, 0, 0, d.goes, 0 );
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
