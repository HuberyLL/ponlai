// needs: common.wgsl, shape.wgsl, power.wgsl, curled.wgsl, volume.wgsl, floor.wgsl, poison.wgsl
// Where every corner of every sheet is at a second. Ink that is heavier than what it is in sinks in fingers, and each finger's
// head rolls up into a ring as it goes (Thomson and Newall, On the Formation of Vortex Rings by Drops Falling into Liquids,
// 1885): the skin that began as a cap is drawn back round it, and hangs from it as a stem. So each sheet is what a small ring on
// the shape lets go for a while, and is followed from the moment each part of it left, through the flow of its head and the eddies
// that all of them share. Nothing is kept: a corner's whole way is gone again for each frame.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second; y: how many sheets there are
@group( 0 ) @binding( 1 ) var<storage, read> brews: array<Brew>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> sheets: array<Sheet>;
@group( 0 ) @binding( 4 ) var<storage, read_write> corners: array<Corner>;

const STEPS = 12u;
const DOWN = vec3f( 0, - 1, 0 );
/** How long what is let go still goes the way it was let go, and how long until it sinks as fast as it will, seconds. */
const STOPS = 0.3;
const FALLS = 0.45;

fn anyWay( lot: vec2f ) -> vec3f {

	let y = 2 * lot.x - 1;
	let a = 2 * PI * lot.y;
	return vec3f( sqrt( max( 1 - y * y, 0 ) ) * cos( a ), y, sqrt( max( 1 - y * y, 0 ) ) * sin( a ) );

}

/** What carries one sheet: how it is let go and how it sinks, its head, and the eddies round it. */
struct Carried { out: vec3f, sinks: vec3f, rolls: f32, wide: f32, eddy: f32, stirs: f32, frays: f32 }

/** How far ink has come that was let go so long ago, but for its head and the eddies; and how fast it goes then. */
fn wayOf( c: Carried, t: f32 ) -> vec3f { return c.out * ( STOPS * ( 1 - exp( - t / STOPS ) ) ) + c.sinks * ( t - FALLS * ( 1 - exp( - t / FALLS ) ) ); }
fn paceOf( c: Carried, t: f32 ) -> vec3f { return c.out * exp( - t / STOPS ) + c.sinks * ( 1 - exp( - t / FALLS ) ); }

/** How the ink goes at a place `x` off the middle of the sheet's head, which was let go `t` seconds before. A ring as smooth as can be: the curl of a bell's worth of turning about the way it goes, so nowhere squeezed together. */
fn headAt( c: Carried, x: vec3f, t: f32 ) -> vec3f {

	let pace = paceOf( c, t );
	let fast = length( pace );
	let d = pace / max( fast, 1e-5 );
	let wide = c.wide * ( 1 + 0.4 * t );
	let q = dot( x, x ) / ( wide * wide );
	let g = 2 * c.rolls * fast * exp( - q );
	return d * ( g * ( 1 - q ) ) + x * ( g * dot( d, x ) / ( wide * wide ) );

}

/** And how the eddies carry it, at a place in the shape's own room and a second. */
fn stirredAt( c: Carried, q: vec3f, second: f32 ) -> vec3f {

	var by = vec3f( 0 );
	var wide = c.eddy;
	var much = c.stirs;
	for ( var o = 0u; o < 3; o ++ ) {

		// (small ones are slower, but turn over sooner: Kolmogorov, 1941)
		let fast = 0.1 * pow( wide, 0.333 );
		by += ( much * fast ) * curled( q / wide + vec3f( 0.31, - 0.17, 0.23 ) * ( 0.5 * second * fast / wide + 7.7 * f32( o ) ) );
		wide *= 0.42;
		much *= c.frays;

	}
	// (it is heavy: they hold it up, or draw it aside, and hardly ever lift it)
	return vec3f( by.x, by.y - 0.85 * max( by.y, 0 ), by.z );

}

/** A bubble that swells on it and bursts; or a drop that hangs from it by a thread, tears off and falls. */
fn blistered( b: Brew, e: Power, f: Form, own: Sheet, i: u32, j: u32 ) -> Corner {

	let since = now.x - f.begins;
	let drop = own.what == DROP;
	let first = chances( vec3u( own.own, 23 + own.what, e.seed ), 0 );
	let period = mix( 1.3, 3.0, first.y ) * select( 1.0, 0.8, drop );
	let turn = floor( since / period + first.x );
	let begins = ( turn - first.x ) * period;
	let who = vec3u( own.own, 43 + own.what + 8 * u32( max( turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let l = chances( who, 1 );
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let t = since - begins;
	let part = t / period;
	let round = 2 * PI * f32( i ) / f32( ROUND );
	let p = spotOf( f, line_, a.y * b.among, 0, copy, f.begins + max( begins, 0 ) + select( t, e.clings * ( 1 - exp( - t / e.clings ) ), drop ) );
	let there = muchAt( f, begins ).x * select( 0.0, 1.0, begins > 0 );
	if ( ! drop ) {

		let wide = 0.5 * b.blisters * mix( 0.35, 1, l.x * l.x );
		let bursts = smoothstep( 0.94, 1.0, part );
		let r = wide * ( 1 - exp( - 3.5 * part ) ) * ( 1 + 0.25 * bursts );
		let tip = PI * f32( j ) / f32( ALONG - 1 );
		let up = normalize( p.off + vec3f( 0, 0.15, 0 ) );
		let side = cross( p.along, p.off );
		let at = p.at + p.off * ( e.broad * ( 0.7 + 0.9 * l.y ) + 0.6 * r );
		return Corner( at + ( up * cos( tip ) + ( side * cos( round ) + cross( up, side ) * sin( round ) ) * sin( tip ) ) * r, there * ( 1 - bursts ) * mix( 0.9, 0.4, part ) * step( 1e-4, r ) );

	}
	let r = 0.4 * b.blisters * mix( 0.35, 1, l.x * l.x ) * smoothstep( 0.0, 0.25, part );
	let tears = 0.55;
	let hangs = min( part, tears ) * period;
	// (it is drawn out slowly at first, and faster the longer its thread: honey's way)
	let long = r * ( exp( 3.4 * hangs / ( tears * period ) ) - 1 );
	let falls = max( part - tears, 0 ) * period;
	let end = p.at - vec3f( 0, 0.3 * e.broad + long + 1.1 * falls + 0.35 * ( exp( - 3 * falls ) - 1 ), 0 );
	let torn = smoothstep( 0.0, 0.12, falls );
	let fades = there * smoothstep( 1.0, 0.9, part ) * step( floorAt( end ), end.y );
	const THREAD = 12u;
	if ( j < THREAD ) {

		// its thread: thick where it leaves, thinnest above the drop, and drawn back up when it has torn
		let x = f32( j ) / f32( THREAD - 1 ) * mix( 1, 0.12, torn );
		let thin = r * ( 0.9 * exp( - 7 * x ) + 0.35 * exp( - 2.6 * hangs / ( tears * period ) ) * ( 1 - torn ) );
		return Corner( p.at - vec3f( 0, 0.3 * e.broad + ( long - 0.8 * r ) * x, 0 ) + vec3f( cos( round ), 0, sin( round ) ) * thin, 3 * fades * ( 1 - smoothstep( 0.1, 0.25, falls ) ) );

	}
	let tip = PI * f32( j - THREAD ) / f32( ALONG - 1 - THREAD );
	let slim = 0.45 * exp( - 5 * falls );
	return Corner( end + vec3f( cos( round ) * sin( tip ) * ( 1 - slim * cos( tip ) ), cos( tip ) * ( 1 + slim ), sin( round ) * sin( tip ) * ( 1 - slim * cos( tip ) ) ) * r, 3 * fades );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let sheet = id.x / CORNERS;
	if ( sheet >= u32( now.y ) ) { return; }
	let own = sheets[ sheet ];
	let b = brews[ own.brew ];
	let e = powers[ b.form ];
	let f = formOf( b.form );
	if ( own.what != SHEET ) {

		corners[ id.x ] = blistered( b, e, f, own, id.x % ROUND, id.x % CORNERS / ROUND );
		return;

	}
	let i = id.x % ROUND;
	let j = id.x % CORNERS / ROUND;
	let since = now.x - f.begins;
	let first = chances( vec3u( own.own, 21, e.seed ), 0 );
	let long = e.long * mix( 0.7, 1.3, first.y );
	let life = e.lives * mix( 0.7, 1.3, first.z );
	// one after another, as long as there is any of it; and each once, where all of it is over sooner than that
	let period = long + life;
	let once = f.until <= f.holds && f.lasts < period;
	let turn = select( floor( since / period + first.x ), 0, once );
	let begins = select( ( turn - first.x ) * period, 0.6 * first.x * f.lasts, once );
	let who = vec3u( own.own, 41 + 8 * u32( max( turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let l = chances( who, 1 );
	let m = chances( who, 2 );
	let n = chances( who, 3 );
	let o = chances( who, 4 );
	let pools = o.x < b.pools;
	let open = ! pools && n.x < b.veils;
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	var wide = e.broad * mix( 0.45, 1, l.z * l.z ) * select( select( 1.0, 1.7, open ), 2.2, pools );
	let x = pow( f32( j ) / f32( ALONG - 1 ), 1.25 );
	let round = 2 * PI * f32( i ) / f32( ROUND );
	let across = 2 * f32( i ) / f32( ROUND - 1 ) - 1;
	var leaves = begins + x * long;
	if ( open ) { leaves += 0.2 * long * ( 1 - x ) * ( 1 + sin( 3.1 * across + 6 * n.y ) * 0.6 + 0.4 * sin( 7.3 * across + 6 * n.z ) ); }
	let age = clamp( since - leaves, 0, life );
	let part = age / life;
	// A shape that stands lets it go where it is. One that goes by leaves it where it was: a sheet would be drawn out into
	// straight threads if it were let go all along the way, so it is poured out at one place, and hardly comes along. Some of it
	// stays on the shape itself, and slides back over it: the dense body that goes ahead of what hangs in the air behind.
	let starts = f.begins + max( begins, 0 );
	var from_line = a.y * b.among;
	let was = spotOf( f, line_, from_line, 0, copy, starts );
	let fast = distance( spotOf( f, line_, from_line, 0, copy, starts + 0.04 ).at, was.at ) / 0.04;
	let rides = fast * long > 6 * wide && o.y < b.rides;
	// (most of that toward its head, where nothing hangs behind yet)
	if ( rides ) { from_line = 1 - pow( 1 - from_line, 1.7 ); }
	let pours = min( 1, 2.5 * wide / max( fast * long, 1e-4 ) );
	let clings = min( e.clings, 1.5 * wide / max( fast, 1e-4 ) );
	// (it runs down along what it is on, whichever way that lies)
	let run = select( - was.along.y * e.runs, - 0.3 * fast, rides ) * mix( 0.5, 1.5, m.z );
	// (and stays on it: past the end of a line it would go on the way the lines go, which may be up)
	let far_ = longOf( f, line_, copy, starts );
	let back = select( - from_line * far_, - 1e3, f.round > 0 );
	let on = select( ( 1 - from_line ) * far_, 1e3, f.round > 0 );
	let led = max( since - begins, 0 );
	var p = spotOf( f, line_, from_line, clamp( run * age, back, on ), copy, select( starts + pours * max( min( leaves, since ) - max( begins, 0 ), 0 ) + clings * ( 1 - exp( - age / clings ) ), now.x, rides ) );
	var h = spotOf( f, line_, from_line, clamp( run * led, back, on ), copy, select( starts + clings * ( 1 - exp( - led / clings ) ), now.x, rides ) );
	var near = 1.0;
	if ( pools ) {

		// what has come down creeps away over the ground, in the same fingers
		let low = floorAt( was.at );
		near = smoothstep( 1.3, 0.4, was.at.y - low );
		let away = normalize( vec3f( was.off.x, 0, was.off.z ) + 0.6 * vec3f( l.x - 0.5, 0, l.y - 0.5 ) + vec3f( 1e-4, 0, 0 ) );
		p = Spot( vec3f( was.at.x, low, was.at.z ), away, vec3f( 0, 1, 0 ), was.own );
		h = p;

	}
	if ( rides ) { wide *= 1.7; }
	let side = cross( p.along, p.off );
	var foot: vec3f;
	var ink = 1.0;
	if ( open ) {

		foot = side * ( across * wide ) + p.along * ( 0.35 * wide * sin( 2.6 * across + 6 * n.z ) ) + p.off * ( 0.3 * wide * sin( 3.7 * across + 6 * n.y ) );
		ink = pow( 1 - across * across, 1.5 ) * smoothstep( 0.0, 0.2, x );

	} else {

		// a cap first, then the stem that hangs from it, thinner and thinner until it comes off
		let cap = min( x / 0.25, 1 );
		let far = sqrt( 1 - ( 1 - cap ) * ( 1 - cap ) ) * mix( 1, 0.25, smoothstep( 0.2, 1.0, x ) );
		let uneven = 1 + 0.22 * sin( 2 * round + 6 * n.y ) + 0.12 * sin( 3 * round + 6 * n.z );
		foot = ( side * cos( round ) + p.along * sin( round ) ) * ( wide * far * uneven );
		ink = far;

	}
	var c: Carried;
	c.out = normalize( h.off + 0.5 * anyWay( l.xy ) ) * ( e.lifts * mix( 0.3, 1.5, m.x ) );
	// (what lies on top of something slides down over it before it falls)
	let slides = DOWN - h.off * min( dot( DOWN, h.off ), 0 );
	c.sinks = mix( slides, DOWN, 0.35 ) * ( b.sinks * mix( 0.6, 1.35, m.y ) );
	// (it is heavy: what leaves a top does not go up from there)
	c.out.y = min( c.out.y, 0.25 * length( c.out ) );
	if ( rides ) { c.sinks *= 0.3; }
	if ( pools ) { c.out = h.off * e.lifts; c.sinks = h.off * ( 0.6 * b.sinks * mix( 0.4, 1.4, m.y ) ); }
	c.rolls = b.rolls * select( mix( 0.7, 1.2, n.z ), 0.5, open );
	c.wide = 1.15 * wide;
	c.eddy = clamp( 0.6 * f.size, 0.1, 0.8 );
	c.stirs = e.curls;
	c.frays = e.frays;
	var y = foot;
	let long_ = age / f32( STEPS );
	let from_ = p.at - h.at;
	let room = p.own + vec3f( vec3u( e.seed ) % vec3u( 17, 13, 11 ) );
	for ( var k = 0u; k < STEPS; k ++ ) {

		// (to the middle of each step first, and from there all of it)
		let t = f32( k ) * long_;
		let half = t + 0.5 * long_;
		let led_ = leaves - begins;
		var goes = paceOf( c, t ) + headAt( c, from_ + y - wayOf( c, t + led_ ) * ( 1 + c.rolls ), t + led_ ) + stirredAt( c, room + y, leaves + t );
		let z = y + goes * ( 0.5 * long_ );
		goes = paceOf( c, half ) + headAt( c, from_ + z - wayOf( c, half + led_ ) * ( 1 + c.rolls ), half + led_ ) + stirredAt( c, room + z, leaves + half );
		y += goes * long_;

	}
	var at = p.at + y + p.off * 0.004;
	// on the ground it spreads, and creeps on
	let low = floorAt( at ) + 0.006 + 0.03 * n.y * ( 1 - part );
	if ( pools ) { at.y = low + 0.22 * max( y.y + 0.6 * wide, 0 ); } else if ( at.y < low ) {

		let away = y.xz + 2 * foot.xz + 1e-4;
		at += vec3f( away.x, 0, away.y ) * ( 1.3 * ( low - at.y ) / length( away ) );
		at.y = floorAt( at ) + 0.006 + 0.03 * n.y * ( 1 - part );

	}
	// (what slides along the shape is drawn out by that, and what creeps over the ground is wide: there is as much the more of it)
	ink *= near * select( select( 1.0, 3.0, pools ), clamp( 0.5 * abs( run ) / ( e.lifts + b.sinks ), 1, 4 ), rides );
	ink *= smoothstep( 1.0, 0.45, part ) * smoothstep( 0.0, 0.03, age ) * muchAt( f, leaves ).x;
	ink = select( max( ink, 1e-6 ), 0, part >= 1 || since < leaves );
	corners[ id.x ] = Corner( at, select( ink, - ink, open ) );

}
