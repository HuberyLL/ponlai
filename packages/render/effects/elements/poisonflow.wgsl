// needs: common.wgsl, shape.wgsl, power.wgsl, curled.wgsl, volume.wgsl, floor.wgsl, poison.wgsl
// Where every corner of every sheet is at a second. Ink that is heavier than what it is in sinks in fingers, and each finger's
// head rolls up into a ring as it goes (Thomson and Newall, On the Formation of Vortex Rings by Drops Falling into Liquids,
// 1885): what comes down through the middle of the ring meets what is before it, spreads into a cap, and is drawn up again and
// in round the edge; behind it only a thin stem is left. Then the cap comes apart into a few smaller ones, each with a ring of
// its own. So each sheet is what a small ring on the shape lets go for a while, and is followed from the moment each part of it
// left, through the flow of its heads and the eddies that all of them share. Nothing is kept: a corner's whole way is gone again
// for each frame.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second; y: how many sheets there are
@group( 0 ) @binding( 1 ) var<storage, read> brews: array<Brew>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> sheets: array<Sheet>;
@group( 0 ) @binding( 4 ) var<storage, read_write> laid: array<Corner>;

const STEPS = 14u;
const DOWN = vec3f( 0, - 1, 0 );
/** How long what is let go still goes the way it was let go, and how long until it sinks as fast as it will, seconds. */
const STOPS = 0.3;
const FALLS = 0.45;
/** How long a ring goes on turning: it grows as it goes, and what is in it is slower and slower. */
const TURNS_FOR = 1.2;
/** How wide a finger is where it is let go, over how wide its head becomes. */
const FOOT = 0.4;

fn anyWay( lot: vec2f ) -> vec3f {

	let y = 2 * lot.x - 1;
	let a = 2 * PI * lot.y;
	return vec3f( sqrt( max( 1 - y * y, 0 ) ) * cos( a ), y, sqrt( max( 1 - y * y, 0 ) ) * sin( a ) );

}

/** What carries one sheet: how it is let go and how it sinks; the way its head goes on the whole, and two ways square to that; how fast that turns, and how wide it is; the eddies round it; what tells its smaller heads apart; and how far it lies on a top. */
struct Carried { tops: f32, out: vec3f, sinks: vec3f, axis: vec3f, u: vec3f, v: vec3f, turns: f32, wide: f32, eddy: f32, stirs: f32, frays: f32, parts: f32, lots: vec3f }
/** So many smaller heads a cap comes apart into, and when that begins, seconds. */
const HEADS = 3u;
const PARTS_AT = 0.6;

/** How far ink has come that was let go so long ago, but for its head and the eddies; and how fast it goes then. */
fn wayOf( c: Carried, t: f32 ) -> vec3f { return c.out * ( STOPS * ( 1 - exp( - t / STOPS ) ) ) + c.sinks * ( t - FALLS * ( 1 - exp( - t / FALLS ) ) ); }
fn paceOf( c: Carried, t: f32 ) -> vec3f { return c.out * exp( - t / STOPS ) + c.sinks * ( 1 - exp( - t / FALLS ) ); }

/** How a ring carries what is at `x` off its middle, over how fast it turns. As smooth as can be: the curl of a bell's worth of turning about its axis, so nowhere squeezed together. */
fn ringAt( x: vec3f, axis: vec3f, wide: f32 ) -> vec3f {

	let q = dot( x, x ) / ( wide * wide );
	return 2 * exp( - q ) * ( axis * ( 1 - q ) + x * ( dot( axis, x ) / ( wide * wide ) ) );

}

/** How the ink goes at a place `y` off where its sheet is let go, which left `t` seconds before; `led`: how much sooner the sheet began. */
fn carriedAt( c: Carried, y: vec3f, t: f32, led: f32 ) -> vec3f {

	let since = t + led;
	let head = wayOf( c, since );
	let wide = c.wide * ( 1 + 0.35 * since );
	let x = y - head;
	let turns = c.turns * min( since / 0.2, 1 ) * exp( - since / TURNS_FOR );
	// (what is in the head goes with it, what is still behind goes as it did when it left)
	var by = mix( paceOf( c, t ), paceOf( c, since ), exp( - dot( x, x ) / ( wide * wide ) ) ) + turns * ringAt( x, c.axis, wide );
	let on = c.parts * smoothstep( 0.0, 0.7, since - PARTS_AT );
	if ( on <= 0 ) { return by; }
	for ( var k = 0u; k < HEADS; k ++ ) {

		let n = f32( k );
		let much = 0.55 + 0.45 * sin( 2.4 * n + 6 * c.lots.x );
		let a = 2 * PI * ( n + 0.3 * sin( 4.1 * n + 6 * c.lots.y ) ) / f32( HEADS ) + 6 * c.lots.z;
		let small = 0.7 * wide * ( 0.8 + 0.3 * sin( 1.7 * n + 9 * c.lots.x ) );
		let z = x - ( c.u * cos( a ) + c.v * sin( a ) ) * wide - c.sinks * ( 1.2 * ( since - PARTS_AT ) * much );
		by += on * much * ( 0.4 * turns * ringAt( z, c.axis, small ) + c.sinks * ( 1.2 * exp( - dot( z, z ) / ( small * small ) ) ) );

	}
	return by;

}

/** On a top nothing rolls up higher than it lies: it would stand there as petals do. */
fn heldAt( c: Carried, by: vec3f ) -> vec3f { return vec3f( by.x, by.y - 0.8 * c.tops * max( by.y, 0 ), by.z ); }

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

/** Where on a line something is let go, 0 to 1. */
fn placeOn( b: Brew, lot: f32 ) -> f32 { return select( lot * b.among, 1 + lot * b.among, b.among < 0 ); }

/** What it wells up in at first: a thick drop that swells, sags a little, and comes apart as the first of it rolls off. */
fn welled( b: Brew, e: Power, f: Form, own: Sheet, i: u32, j: u32 ) -> Corner {

	let t = now.x - f.begins;
	let a = chances( vec3u( own.own, 61, e.seed ), 0 );
	let l = chances( vec3u( own.own, 61, e.seed ), 1 );
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let from_line = placeOn( b, a.y );
	let p = spotOf( f, line_, from_line, 0, copy, max( now.x, f.begins ) );
	// (they lie in the middle of what is round there, so that they are one drop)
	let other = spotOf( f, line_, fract( from_line + 0.27 ), 0, copy, max( now.x, f.begins ) );
	let deep = min( distance( p.at, other.at ) / max( distance( p.off, other.off ), 0.1 ), 3 * e.broad );
	let tip = PI * f32( j ) / f32( ALONG - 1 );
	let round = 2 * PI * f32( i ) / f32( ROUND );
	let way = vec3f( cos( round ) * sin( tip ), cos( tip ), sin( round ) * sin( tip ) );
	// (it is never quite round: it wobbles as what it is filled with comes in)
	let bulges = 1 + 0.12 * sin( 3 * way.x + 4 * l.x + 5 * t ) + 0.1 * sin( 3.7 * way.z + 2.1 * way.y + 6 * l.y - 4 * t ) + 0.6 * smoothstep( 0.35, 1.2, t ) * dot( curled( 1.3 * way + 7 * l ), way ) * 0.35;
	let swells = smoothstep( 0.0, 0.5, t ) * ( 1 + 0.35 * smoothstep( 0.4, 1.3, t ) );
	let r = e.broad * mix( 1.2, 1.9, l.z ) * swells * bulges;
	let sinks = b.sinks * 0.7 * max( t - 0.3, 0 );
	let at = p.at - p.off * deep + ( l - 0.5 ) * vec3f( 1.4, 0.7, 1.4 ) * e.broad * swells + way * vec3f( 1.12, 1, 1.12 ) * r - vec3f( 0, 0.4 * e.broad + sinks, 0 );
	return Corner( at, mix( 4.0, 0.8, b.clear ) * smoothstep( mix( 1.4, 1.05, b.clear ), 0.45, t ) * step( 1e-3, t ) * min( muchAt( f, t ).x * 4, 1 ) );

}

/** A stroke of a brush: it lies along a line of the shape and goes with it, its end and its rims a little late, as in water. The line is where the brush bore down; both rims curl over here and there. */
fn stroked( b: Brew, e: Power, f: Form, own: Sheet, i: u32, j: u32 ) -> Corner {

	let apart = max( u32( b.apart ), 1 );
	let n = own.own * apart + apart / 2;
	let line_ = n % f.lines;
	let copy = n / f.lines % f.copies;
	let since = now.x - f.begins;
	let x = f32( j ) / f32( ALONG - 1 );
	let a = 2 * f32( i ) / f32( ROUND - 1 ) - 1;
	let lot = chances( vec3u( own.own, 81, e.seed ), 0 );
	let second = max( now.x - 0.12 * x * x - 0.05 * a * a, f.begins );
	// (short ones lie anywhere along it, and a few more of them at its ends, so that these are as full as the rest; those that
	// go nearly all the way round a ring begin together, so that one sees where the brush came down and where it left off)
	let free = 1 - b.reach;
	let from_start = select( clamp( mix( - 0.2, 0.2 + free, lot.z ), 0, free ), select( lot.z, 0.025 * lot.z, b.reach > 0.7 ), f.round > 0 ) + x * b.reach;
	// (each runs from where the shape has more ink to where it has less: a dragon's back from its head)
	let on_line = select( from_start, 1 - from_start, b.loads < 0 );
	var p = spotOf( f, line_, on_line, 0, copy, second );
	let side = normalize( cross( select( p.along, - p.along, b.loads < 0 ), p.off ) + vec3f( 0, 0, 1e-5 ) );
	// (where the lines lie close together, at the root of a wing or round a neck, so do the strokes)
	let next = spotOf( f, ( line_ + apart ) % f.lines, on_line, 0, copy, second ).at;
	// (a brush that is full comes down broad)
	let bold = saturate( b.loads );
	// (and a circle is drawn by a hand: it bears down at first and lifts toward the end, the hairs of its brush hold more ink or
	// less, and a few of them stray)
	let circles = select( 0, bold, f.round > 0 );
	let hand = chances( vec3u( 82, 7, e.seed ), 0 );
	let presses = 1.5 - 1.2 * smoothstep( 0.05, 0.95, x ) + 0.18 * sin( 5.3 * x + 6.3 * hand.x ) + 0.1 * sin( 13 * x + 6.3 * hand.y );
	let opposite = spotOf( f, ( line_ + f.lines / 2 ) % f.lines, on_line, 0, copy, second ).at;
	let strays = pow( max( sin( 9 * x + 6.3 * lot.x ), 0 ), 2 ) * 2 * max( lot.z - 0.6, 0 ) * b.pen;
	p.at += circles * ( 0.5 * ( p.at - opposite ) * ( presses - 1 ) + strays * p.off );
	let holds = mix( 1, 0.12 + 1.5 * lot.y * lot.y, circles );
	// (of the two strokes of a blade one leads, and the other is only seen where that one is thin: they never make a cross)
	let lesser = 1 - 0.5 * b.keen * f32( own.own % 2 );
	let wide = clamp( max( 1.5 * distance( p.at, next ), b.keen * b.pen ), 0.22 * b.pen, b.pen * mix( 0.85, 1.15, lot.x ) ) * mix( mix( 0.35, 0.75, bold ), 1, smoothstep( 0.0, mix( 0.35, 0.05, bold ), x ) ) * mix( 1, 0.4 + 0.8 * lot.y, circles ) * lesser * pow( max( 1 - x * x * x * x, 0 ), 0.8 ) + 1e-4;
	let curl = 0.02 + 2.8 * smoothstep( 0.2, 0.95, sin( 8 * x + 6.3 * lot.y + 2.1 * sign( a ) - 0.7 * now.x ) ) * smoothstep( 0.05, 0.4, x ) * select( 1, 1 - b.keen, a > 0 );
	let turn = curl * max( abs( a ) - 0.62, 0 ) / 0.38;
	let r = 0.38 * wide / curl;
	// (what is sharp is sharp where the shape ends, and all that runs out lies behind it)
	let across = sign( a ) * ( min( abs( a ), 0.62 ) * wide + r * sin( turn ) ) - 0.36 * b.keen * wide;
	let up = r * ( 1 - cos( turn ) ) + 0.2 * wide * ( 1 - a * a );
	let much = muchAt( f, since ).x;
	let goes = select( 0, 1 - much, since > f.until );
	var at = p.at + side * across + p.off * ( up + 0.003 * f32( own.own % 5 ) + b.stands * lot.y * lot.y * x * x );
	at += curled( p.own / 0.4 + vec3f( 0.1, - 0.3, 0.2 ) * now.x + 0.6 * lot ) * ( 0.03 * ( 0.15 * x + 0.6 * x * x + 0.3 * a * a ) * ( 1 + 3 * goes ) );
	// (when it is over it comes off, its end first, and sinks)
	at.y -= goes * goes * ( 0.15 + 0.35 * x );
	// It is painted from its root to its tip. They do not all go at once, nor at the last moment: ink glows most where there is
	// little left of it, and what still glows when the shape is over would be cut off from one picture to the next.
	let late = 0.05 + 0.45 * lot.x + 0.12 * x;
	let painted = select( smoothstep( 0.85 * x, 0.85 * x + 0.15, much ), smoothstep( late, late + 0.36, much ), since > f.until );
	let left = exp( 1.6 * b.loads * ( 0.5 - select( on_line, x, f.round > 0 ) ) );
	return Corner( at, - max( painted * mix( 1.15, 0.7, x ) * left * holds * lesser, 1e-6 ) );

}

/** A head of a flood, cut through the way it runs: how far its nose has come, how long it is behind its top and before that, how high it stands, how far it runs while something goes over it, and how high what follows it lies, over that. All metres. */
struct Head { far: f32, back: f32, front: f32, high: f32, turn: f32, lies: f32 }
/** Where on that way something is, ahead and up, that began to go over the head so many of its turns ago: behind it, it is carried along; then up its long back, over it, and down its front, which hangs over; and there it stays, and is run over. */
fn overAt( h: Head, q: f32 ) -> vec2f {

	let top = h.far - h.front;
	if ( q <= 0 ) { return vec2f( top - h.back + 0.75 * h.turn * q, h.high * h.lies * exp( 0.8 * q ) ); }
	if ( q >= 1 ) { return vec2f( h.far - ( q - 1 ) * h.turn, 0 ); }
	let a = PI * q;
	let up = pow( sin( a ), 0.8 );
	if ( q < 0.5 ) { return vec2f( top - h.back * cos( a ), h.high * mix( h.lies, 1, up ) ); }
	return vec2f( top - h.front * cos( a ) + 0.4 * h.front * up * smoothstep( 0.5, 0.85, q ), h.high * up );

}

/** A film of a flood of ink. What is heavier than what it is in runs out over the ground with a head higher than what follows it, and that is never one wall but a few round ones, side by side, some ahead of the others (Simpson, Gravity Currents in the Laboratory, Atmosphere and Ocean, 1982). Each goes round as the track of a digger does: what is on top is faster than it, falls down in front, stays where it falls, and is run over. So how far a film has gone over depends on nothing but how far its head has come, and where that has been the ground is covered. */
fn flooded( b: Brew, e: Power, f: Form, own: Sheet, i: u32, j: u32 ) -> Corner {

	let since = now.x - f.begins;
	let x = f32( j ) / f32( ALONG - 1 );          // 1 is its lip, which goes over first
	let a = 2 * f32( i ) / f32( ROUND - 1 ) - 1;
	// (each lot by a name of its own: the next of the same name is the first and a little more, and where a film goes would say when)
	var l = chances( vec3u( own.own, 91, e.seed ), 0 );
	var m = chances( vec3u( own.own, 92, e.seed ), 0 );
	// (those that carry the light lie on the outside of every head, over all of it)
	let lit = own.own >= LIT;
	let turns = floor( f32( own.own - select( own.own, LIT, lit ) ) / b.heads );
	if ( lit ) { l = vec3f( ( f32( own.own - LIT ) - turns * b.heads + 0.5 ) / b.heads, 1, 1 ); m = vec3f( m.x, 0.25, 0.5 ); }
	let n = chances( vec3u( own.own, 93, e.seed ), 0 );
	let copy = min( u32( n.z * f32( f.copies ) ), f.copies - 1 );
	let line_ = min( u32( n.y * f32( f.lines ) ), f.lines - 1 );
	// It lies over one of the heads, nearly as wide as that; but for a few that lie low, anywhere, and fill what is between them.
	let low = own.own % 5 == 4 && ! lit;
	let which = floor( l.x * b.heads );
	let g = chances( vec3u( u32( which ), 94, e.seed ), 0 );
	let r = chances( vec3u( u32( which ), 95, e.seed ), 0 );
	let half = select( ( 0.46 + 0.26 * g.z ) / b.heads, 0.5 / b.heads, low );
	let spans = mix( 0.55, 1, l.z );
	let u = a * spans + ( 1 - spans ) * ( 2 * m.z - 1 );
	let from_ = select( ( which + 0.5 + 0.5 * ( g.x - 0.5 ) ) / b.heads, l.x, low ) + u * half;
	let start = spotOf( f, line_, from_, 0, copy, f.begins );
	let comes = spotOf( f, line_, from_, 0, copy, now.x ).at - start.at;
	let goes = spotOf( f, line_, from_, 0, copy, f.begins + f.lasts ).at - start.at;
	let ahead = normalize( vec3f( goes.x, 0, goes.z ) + 1e-4 * vec3f( start.off.x, 0, start.off.z ) + vec3f( 1e-6, 0, 0 ) );
	let whole = length( goes.xz );
	let middle = longOf( f, line_, copy, f.begins ) / ( 2 * PI );
	// (as what drives it wears off a head falls in, and what it was made of runs out in front of it)
	let much = muchAt( f, since ).x;
	let stands = smoothstep( 0.12, 0.95, much );
	let large = select( mix( 0.6, 1.25, g.z ), 0.4, low );
	let size = b.high * large;
	// (round from side to side as well: a dome, and not a piece of a wall)
	let dome = sqrt( max( 1 - 0.94 * u * u, 0.03 ) );
	let grown = 1 - exp( - ( length( comes.xz ) + 0.06 ) / 0.25 );
	// (and its nose is as round as it is wide)
	let far = length( comes.xz ) * ( 1 + b.tongues * select( 2.2 * r.x - 1, - 0.7, low ) ) + 0.45 * size * ( 1 - stands ) - 1.3 * min( size, half * 2 * PI * ( middle + length( comes.xz ) ) ) * grown * ( 1 - dome );
	// (one lies in the other, and they are not all as large as the head)
	let within = mix( 0.72, 1, sqrt( l.y ) );
	let h = Head( far, 1.25 * size * within * grown, 0.6 * size * within * grown, size * within * grown * stands * dome, 1.7 * size, 0.22 );
	let long = b.enters * mix( 0.8, 1.6, m.y );
	// (those with the light as far apart as leaves one of them on top, or two)
	let born = select( whole * mix( - 0.35, 0.95, m.x ), h.turn * ( 0.5 * ( turns + 0.3 * m.x + r.x ) - 0.65 ), lit );
	let bends = 0.18 * a * a + 0.03 * sin( 3.1 * a + 6.3 * n.x );
	// Its lip does not lie on the others: it peels off them and rolls up.
	// (one with the light lies open: rolled up, the light would be inside)
	let curls = select( 0.09, 0.012, lit ) * size;
	let most = 4.2;
	let rolled = min( curls * most / ( OVER_ * long ), 0.35 );
	let flat_ = min( x, 1 - rolled );
	let entered = born + ( 1 - flat_ ) * long;
	var q = ( far - entered ) / h.turn - bends;
	// (some of it is left behind on top, and sinks after the head has gone by)
	let veil = n.y < b.veils && ! low && ! lit;
	let parts = 0.4 + 0.15 * m.z;
	let left = select( 0, max( q - parts, 0 ) * h.turn, veil );
	if ( veil ) { q = min( q, parts ); }
	var at = overAt( h, q );
	let on = normalize( overAt( h, q + 0.04 ) - overAt( h, q - 0.04 ) + vec2f( 1e-5, 0 ) );
	let off = vec2f( - on.y, on.x );
	// (and a head has smaller ones on it, which go over with the ink)
	let over = smoothstep( 0.0, 0.25, q ) * smoothstep( 1.0, 0.8, q );
	at += off * ( 0.17 * size * grown * stands * over * dome * sin( 5.5 * u + 6.3 * r.y ) * sin( 6.5 * entered / h.turn + 6.3 * r.z + 1.5 * u ) );
	at += off * select( 0, 0.03 * over, lit );
	let turn = most * max( x - flat_, 0 ) / rolled;
	at += curls * grown * ( 0.3 + 0.7 * stands ) * smoothstep( 1.2, 0.9, q ) * smoothstep( - 0.1, 0.2, q ) * ( on * sin( turn ) + off * ( 1 - cos( turn ) ) );
	at -= vec2f( 0.72 * left, at.y * ( 1 - exp( - 1.6 * left ) ) );
	// (nothing goes back over the middle it came from, and there it is low)
	if ( at.x < 0 ) { at.x = - middle * ( 1 - exp( at.x / middle ) ); }
	at.y *= mix( smoothstep( - middle, 0.35, at.x ), 1, over );
	// (what has come down still flows, a hand high, and settles)
	at.y += 0.09 * m.y * n.x * smoothstep( 0.95, 1.2, q ) * exp( - 0.9 * max( q - 1, 0 ) ) * stands;
	var p = start.at + ahead * at.x;
	// (it is as wide behind as in front: narrower toward the middle, all of them together would be a flower)
	p += normalize( start.along ) * ( u * half * 2 * PI * 0.6 * clamp( far - at.x, 0, 1.2 ) );
	// The eddies all of it shares bend it, and it hangs in a few wide folds that run the way it goes.
	let up = at.y / max( b.high, 1e-3 );
	p += curled( vec3f( p.x, 1.5 * at.y, p.z ) / 0.55 + vec3f( 0.3, - 0.8, 0.2 ) * since ) * ( 0.022 * ( 0.4 + min( up, 1 ) + left ) );
	let folds = 0.016 * sin( 5 * a + 6.3 * m.x + 2 * q ) + 0.008 * sin( 11 * a + 6.3 * m.z - 3 * q );
	p.y = floorAt( p ) + max( at.y + folds * smoothstep( 0.0, 0.35, up ), 0 ) + 0.008 + 0.03 * n.x;
	// It is seen from when it nears the head. Where it has come down it is a veil; and it soaks away here sooner and there later,
	// and what lies on top last.
	let spot = 0.5 + 0.25 * ( sin( 5.3 * p.x + 1.7 * sin( 3.1 * p.z ) ) + sin( 4.7 * p.z + 1.3 * sin( 3.7 * p.x ) ) );
	let late = 0.55 * spot * ( 1 - 0.5 * min( 2 * up, 1 ) ) + 0.1 * n.x;
	let soaks = smoothstep( late, late + 0.33, much );
	let ink = spans * ( 0.75 + 0.5 * n.y ) * smoothstep( - 1.5, - 0.4, q ) * smoothstep( 0.0, 0.25, x ) * smoothstep( 1.0, 0.45, abs( a ) ) * mix( 1, 0.3, smoothstep( 0.95, 1.5, q ) ) * soaks * exp( - 1.3 * left );
	// (its lip glows while it goes over the top, and there alone: down the sides of the head it would be ribs. So it is no longer
	// than an arm, however wide the head has become)
	let glows = select( 0, smoothstep( 0.3, 0.45, q ) * smoothstep( 1.0, 0.8, q ) * smoothstep( 0.8, 1.0, stands ) * smoothstep( 0.1, 0.6, far ) * smoothstep( 0.95, 0.35, abs( u ) * half * 2 * PI * ( middle + length( comes.xz ) ) / b.enters ), lit );
	return Corner( p, - told_( ink * select( 1, 0.04, lit ) * step( 0.0, since ), glows ) );

}

/** How far to the side a thread hangs, so far along it (0 to 1), over how long it is. */
fn swayed( turns: vec2f, x: f32 ) -> vec3f { return 0.1 * vec3f( sin( 3.4 * x + turns.x ) - sin( turns.x ), 0, sin( 2.7 * x + turns.y ) - sin( turns.y ) ); }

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
	let p = spotOf( f, line_, placeOn( b, a.y ), 0, copy, f.begins + max( begins, 0 ) + select( t, e.clings * ( 1 - exp( - t / e.clings ) ), drop ) );
	let there = muchAt( f, begins ).x * select( 0.0, 1.0, begins > 0 );
	if ( ! drop ) {

		let wide = 0.5 * b.blisters * mix( 0.35, 1, l.x * l.x );
		let bursts = smoothstep( 0.94, 1.0, part );
		// (filled at an even rate; and when it bursts its wall draws back from the top)
		let r = wide * pow( part, 0.45 ) * ( 1 + 0.12 * bursts );
		let tip = PI * f32( j ) / f32( ALONG - 1 );
		let up = normalize( p.off + vec3f( 0, 0.15, 0 ) );
		let side = cross( p.along, p.off );
		let at = p.at + p.off * ( e.broad * ( 0.4 + 0.6 * l.y ) + 0.6 * r );
		return Corner( at + ( up * cos( tip ) + ( side * cos( round ) + cross( up, side ) * sin( round ) ) * sin( tip ) ) * r, there * 0.12 * ( 1 - 0.7 * bursts ) * smoothstep( PI * bursts - 0.3, PI * bursts, tip + 1e-3 ) * step( 1e-4, r ) );

	}
	let r = 0.4 * b.blisters * mix( 0.35, 1, l.x * l.x ) * smoothstep( 0.0, 0.25, part );
	let tears = 0.55;
	let hangs = min( part, tears ) * period;
	// (it is drawn out slowly at first, and faster the longer its thread, honey's way; and that never hangs quite straight)
	let long = 1.4 * b.blisters * mix( 0.7, 1.3, l.y ) * ( exp( 2.5 * hangs / ( tears * period ) ) - 1 ) / ( exp( 2.5 ) - 1 );
	let falls = max( part - tears, 0 ) * period;
	let sways = vec2f( 6.3 * a.x + hangs, 6.3 * l.z - 0.8 * hangs );
	let end = p.at - vec3f( 0, 0.3 * e.broad + long + 1.1 * falls + 0.35 * ( exp( - 3 * falls ) - 1 ), 0 ) + swayed( sways, 1 ) * long;
	let torn = smoothstep( 0.0, 0.12, falls );
	let fades = there * smoothstep( 1.0, 0.9, part ) * step( floorAt( end ), end.y );
	if ( j < THREAD ) {

		// its thread: thick where it leaves, thinnest above the drop. When it tears it draws together into two small drops, as
		// every thread of water does, and these fall after the large one
		let x = f32( j ) / f32( THREAD - 1 );
		let k = j / ( THREAD / 2 );
		let small = r * mix( 0.28, 0.42, chances( who, 2 + k ).x );
		let u = PI * f32( j % ( THREAD / 2 ) ) / f32( THREAD / 2 - 1 );
		let middle = p.at.y - 0.3 * e.broad - long * mix( 0.28, 0.68, f32( k ) ) - 1.1 * falls - 0.35 * ( exp( - 3 * falls ) - 1 );
		// (its root is round: nothing hides it where the ink has moved on)
		let thin = r * ( 0.6 * exp( - 3.5 * x ) + 0.18 * exp( - 2 * hangs / ( tears * period ) ) ) * sqrt( min( x / 0.12, 1 ) );
		let high = mix( p.at.y - 0.3 * e.broad - ( long - 0.8 * r ) * x, middle + small * cos( u ), torn );
		return Corner( vec3f( p.at.x, high, p.at.z ) + swayed( sways, mix( x, mix( 0.28, 0.68, f32( k ) ), torn ) ) * long + vec3f( cos( round ), 0, sin( round ) ) * mix( thin, small * sin( u ), torn ), 3 * there * smoothstep( 1.0, 0.9, part ) * step( floorAt( vec3f( p.at.x, middle, p.at.z ) ), middle ) );

	}
	let tip = PI * f32( j - THREAD ) / f32( ALONG - 1 - THREAD );
	let slim = 0.45 * exp( - 5 * falls );
	return Corner( end + vec3f( cos( round ) * sin( tip ) * ( 1 - slim * cos( tip ) ), cos( tip ) * ( 1 + slim ), sin( round ) * sin( tip ) * ( 1 - slim * cos( tip ) ) ) * r, 3 * fades );

}

// (in groups of 256: with fewer in each, all the sheets there may be need more groups than WebGPU takes at once)
@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let sheet = id.x / CORNERS;
	if ( sheet >= u32( now.y ) ) { return; }
	let own = sheets[ sheet ];
	let b = brews[ own.brew ];
	let e = powers[ b.form ];
	let f = formOf( b.form );
	if ( own.what != SHEET ) {

		let i = id.x % ROUND;
		let j = id.x % CORNERS / ROUND;
		if ( own.what == STROKE ) { laid[ id.x ] = stroked( b, e, f, own, i, j ); } else if ( own.what == FLOOD ) { laid[ id.x ] = flooded( b, e, f, own, i, j ); } else if ( own.what == WELL ) { laid[ id.x ] = welled( b, e, f, own, i, j ); } else { laid[ id.x ] = blistered( b, e, f, own, i, j ); }
		return;

	}
	let i = id.x % ROUND;
	let j = id.x % CORNERS / ROUND;
	let since = now.x - f.begins;
	let first = chances( vec3u( own.own, 21, e.seed ), 0 );
	var long = e.long * mix( 0.7, 1.3, first.y );
	var life = e.lives * mix( 0.7, 1.3, first.z );
	// one after another, as long as there is any of it; and each once, where all of it is over sooner than that
	let period = long + life;
	let once = f.until <= f.holds && f.lasts < period;
	let turn = select( floor( since / period + first.x ), 0, once );
	var begins = select( ( turn - first.x ) * period, 0.35 * first.x * f.lasts, once );
	if ( turn == 0 && ! once ) {

		// Each is somewhere in its turn at any time, so at the first moment most would have to have begun before that. Those begin
		// at once instead, and are over the sooner, in time for their next turn.
		let when = chances( vec3u( own.own, 22, e.seed ), 0 ).x;
		// (where it wells up first, it rolls off that)
		begins = 1.3 * when * when + select( 0.0, 0.38, b.wells > 0 );
		let left = clamp( ( 1 - first.x ) - begins / period, 0.05, 1 );
		long *= left;
		life *= left;

	}
	let who = vec3u( own.own, 41 + 8 * u32( max( turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let l = chances( who, 1 );
	let m = chances( who, 2 );
	let n = chances( who, 3 );
	let o = chances( who, 4 );
	let g = chances( who, 5 );
	let pools = o.x < b.pools;
	let heart = ! pools && o.z < b.hearts;
	let open = ! pools && ! heart && n.x < b.veils;
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	// (a few are large and most are small, five times from one end to the other: small ones hang under large ones)
	var wide = e.broad * select( exp( mix( - 1.25, 0.35 + 0.2 * b.clear, pow( l.z, 1.5 + b.clear ) ) ), mix( 0.7, 1.4, l.z ), heart );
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
	var from_line = placeOn( b, a.y );
	let was = spotOf( f, line_, from_line, 0, copy, starts );
	let fast = distance( spotOf( f, line_, from_line, 0, copy, starts + 0.04 ).at, was.at ) / 0.04;
	let rides = fast * long > 6 * wide && o.y < b.rides;
	// (most of that toward its head, where nothing hangs behind yet)
	if ( rides ) { from_line = 1 - pow( 1 - from_line, 1.7 ); }
	// (so that each lies along the way it went, twice as long as it is wide, and what was let go last is a veil behind it)
	let pours = min( 1, 5 * wide / max( fast * long, 1e-4 ) );
	let trails = smoothstep( 3.0, 8.0, fast * long / wide );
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
		var from_there = select( was.at, h.at, rides );
		if ( rides ) {

			// (what runs out runs out in front: on something round, all of it is let go near the rim)
			let other = spotOf( f, line_, fract( from_line + 0.27 ), 0, copy, now.x );
			let far = distance( h.at, other.at ) / max( distance( h.off, other.off ), 0.1 );
			let flat_ = max( length( h.off.xz ), 1e-3 );
			from_there += vec3f( h.off.x, 0, h.off.z ) * ( ( 1 / flat_ - 1 ) * mix( 0.6, 1.0, g.z ) * far );

		}
		let low = floorAt( from_there );
		near = smoothstep( 2.4, 1.4, from_there.y - low );
		let away = normalize( vec3f( was.off.x, 0, was.off.z ) + 0.6 * vec3f( l.x - 0.5, 0, l.y - 0.5 ) + vec3f( 1e-4, 0, 0 ) );
		p = Spot( vec3f( from_there.x, low, from_there.z ), away, vec3f( 0, 1, 0 ), was.own );
		h = p;

	}
	if ( rides ) { wide *= 1.3; }
	// What leaves a top turns outward over it and down, small, so that it lies round there and nothing stands up from it.
	let tops = select( smoothstep( 0.2, 0.8, h.off.y ), 0, pools );
	wide *= 1 - 0.3 * tops;
	var c: Carried;
	c.tops = tops;
	c.out = normalize( h.off + 0.5 * anyWay( l.xy ) ) * ( e.lifts * mix( 0.4, 1.4, m.x ) );
	// (it is heavy: what leaves a top does not go up from there)
	c.out.y = min( c.out.y, 0.25 * length( c.out ) * ( 1 - tops ) );
	// (what lies on top of something slides down over it before it falls)
	let slides = DOWN - h.off * min( dot( DOWN, h.off ), 0 );
	let aside = normalize( vec3f( h.off.x, 0, h.off.z ) + 0.5 * vec3f( l.x - 0.5, 0, l.y - 0.5 ) + vec3f( 1e-4, 0, 0 ) );
	c.sinks = mix( mix( slides, DOWN, 0.35 ), 0.6 * aside + 0.6 * DOWN, tops ) * ( b.sinks * mix( 0.6, 1.35, m.y ) * ( 1 - 0.4 * tops ) );
	if ( rides ) { c.sinks *= 0.3; }
	if ( heart ) { c.out *= 0; c.sinks = DOWN * ( 0.35 * b.sinks ); }
	if ( pools ) { c.out = h.off * e.lifts; c.sinks = h.off * ( 0.6 * b.sinks * mix( 0.4, 1.4, m.y ) ); }
	let creeps = pools && ! rides;
	c.axis = normalize( c.out * STOPS + c.sinks * ( 0.5 * life ) + vec3f( 0, - 1e-5, 0 ) );
	c.u = normalize( cross( c.axis, select( vec3f( 0, 0, 1 ), vec3f( 1, 0, 0 ), abs( c.axis.z ) > 0.7 ) ) );
	c.v = cross( c.axis, c.u );
	c.wide = wide;
	// (on the ground it is held back by that, and runs out in fingers more than it rolls)
	c.turns = b.rolls * wide * mix( 0.7, 1.2, n.z ) * select( select( 1.0, 0.45, open ), 0.4, creeps );
	c.eddy = clamp( 0.6 * f.size, 0.1, 0.8 );
	c.stirs = e.curls;
	c.frays = e.frays;
	c.parts = b.parts;
	c.lots = vec3f( n.y, m.z, l.x );
	var foot: vec3f;
	// (wide ones that turn fast let go more; and what comes last is less and less, so that no stem ends as a pipe does)
	var ink = wide / e.broad * ( b.sinks + 2 * c.turns ) / ( b.sinks + 2 * b.rolls * e.broad ) * smoothstep( 1.0, select( 0.8, 0.3, heart ), x );
	// (some are veils, through which the next is seen)
	ink *= select( select( 0.7 + 0.8 * g.x, 0.3, g.x < b.gauze ), mix( 4.0, 1.5, b.clear ), heart );
	// (and none of it is there at once: where it is let go it only begins to be seen, else the end of each would be cut off flat)
	ink *= smoothstep( 0.0, select( 0.12, 0.4, heart ), age );
	if ( open ) {

		foot = c.u * ( across * 2.2 * wide ) + c.v * ( 0.6 * wide * sin( 2.6 * across + 6 * n.z ) ) + c.axis * ( 0.3 * wide * sin( 3.7 * across + 6 * n.y ) );
		ink *= pow( 1 - across * across, 1.5 ) * smoothstep( 0.0, 0.2, x );

	} else {

		// A cap first; then the stem that hangs from it, thin, now a little more of it and now less, let go from a place that wanders,
		// so that it hangs bent; and before long there is only a wisp that comes and goes, and then none.
		let cap = min( x / 0.2, 1 );
		let stem = smoothstep( 0.15, 0.6, x );
		// (where one sees into it, one sees each cap by itself: notched from the first, that it is no shell)
		let rough = step( 1e-3, b.clear );
		let far = sqrt( 1 - ( 1 - cap ) * ( 1 - cap ) ) * mix( 1, mix( 0.2, 0.75, trails ) * ( 1 + mix( 0.55, 0.2, trails ) * sin( 11 * x + 6 * n.y ) ), stem );
		foot = ( c.u * cos( round ) + c.v * sin( round ) ) * ( FOOT * wide * far * ( 1 + 0.14 * sin( 2 * round + 6 * n.y ) + 0.09 * sin( 3 * round + 6 * n.z ) + rough * ( 0.12 * sin( 4 * round + 6 * l.y ) + 0.1 * sin( 7 * round + 6 * m.x ) ) ) );
		foot += ( c.u * sin( 6 * x + 6 * n.z ) + c.v * sin( 4.7 * x + 6 * m.z ) - c.u * sin( 6 * n.z ) - c.v * sin( 6 * m.z ) ) * ( 0.45 * wide * x );
		ink *= mix( 1, smoothstep( 1.0, 0.6, x ) * smoothstep( - 0.7, 0.3, sin( 17 * x + 6 * n.y ) + 1.6 * ( 0.7 - x ) + 2 * trails ) * mix( 1, 0.4, trails ), stem );
		if ( heart ) { ink *= 1 - smoothstep( 0.12, 0.45, x ); }
		ink *= far;

	}
	var y = foot;
	// (small ones begin a little farther down, under the large)
	let under = select( slides * ( 2.4 * max( e.broad - wide, 0 ) * g.y ), vec3f( 0 ), pools || rides );
	let deep = select( under, h.off * ( - e.broad * mix( 0.8, 2.2, l.x ) ), heart );
	let from_ = p.at - h.at;
	let room = p.own + vec3f( vec3u( e.seed ) % vec3u( 17, 13, 11 ) );
	for ( var k = 0u; k < STEPS; k ++ ) {

		// (short ones first, while it turns fast; to the middle of each step, and from there all of it)
		let t = age * pow( f32( k ) / f32( STEPS ), 1.5 );
		let long_ = age * pow( f32( k + 1 ) / f32( STEPS ), 1.5 ) - t;
		let half = t + 0.5 * long_;
		let led_ = leaves - begins;
		let z = y + ( heldAt( c, carriedAt( c, from_ + y, t, led_ ) ) + stirredAt( c, room + y, leaves + t ) ) * ( 0.5 * long_ );
		y += ( heldAt( c, carriedAt( c, from_ + z, half, led_ ) ) + stirredAt( c, room + z, leaves + half ) ) * long_;

	}
	// (half a head off what it runs over, which would hide it)
	var at = p.at + y + p.off * ( 0.004 + select( 0.35 * wide, 0, heart ) ) + deep;
	// on the ground it spreads, and creeps on
	let low = floorAt( at ) + 0.006 + 0.03 * n.y * ( 1 - part );
	if ( pools ) { at.y = low + select( 0.05, 0.5, rides ) * max( y.y + 0.8 * wide, 0 ); } else if ( at.y < low ) {

		let away = y.xz + 2 * foot.xz + 1e-4;
		at += vec3f( away.x, 0, away.y ) * ( 1.3 * ( low - at.y ) / length( away ) );
		at.y = floorAt( at ) + 0.006 + 0.03 * n.y * ( 1 - part );

	}
	// (what slides along the shape is drawn out by that, and what creeps over the ground is wide: there is as much the more of it)
	ink *= near * select( 1.0, 1.8, rides );
	if ( creeps ) {

		// a puddle: thick along the middle of each finger, and next to nothing at its rim
		let off = y - wayOf( c, led );
		let ahead = dot( off, c.axis );
		ink *= 1.6 * mix( 1, 0.12, smoothstep( 0.35, 1.0, length( vec2f( length( off.xz - c.axis.xz * ahead ), max( ahead, 0 ) ) ) / ( wide * ( 1 + 0.35 * led ) ) ) );

	}
	ink *= smoothstep( 1.0, 0.45, part ) * smoothstep( 0.0, 0.03, age ) * muchAt( f, leaves ).x;
	ink = select( max( ink, 1e-6 ), 0, part >= 1 || since < leaves );
	laid[ id.x ] = Corner( at, select( ink, - ink, open ) );

}
