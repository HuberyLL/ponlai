// needs: common.wgsl, floor.wgsl, shape.wgsl, power.wgsl, lumps.wgsl, speck.wgsl, ice.wgsl, icefern.wgsl
// Ice as it grows on a shape: where each crystal is at a second, how far it has grown, and how it breaks off and falls.
//
// Tall crystals stand in herds, one that leads and smaller ones that lean away from it; small ones and the flakes of the
// crust cover all of the shape between them. What has its turn when goes by where it is, so that a front of ice creeps over
// the shape, and each grows by jerks: it waits, and shoots on.
struct Rimed {
	form: u32,        // which shape holds it, and which energy it is
	first: u32,       // the first of its crystals
	spires: u32,      // how many tall ones, how many small ones, how many flakes of the crust
	druse: u32,
	crust: u32,
	herd: u32,        // how many tall ones stand together
	tall: f32,        // how long the longest tall one is, metres; half how wide, over that
	slim: f32,
	short: f32,       // how long the longest small one is
	plate: f32,       // half how wide the widest flake is, and how far it stands out
	thick: f32,
	clear: f32,       // what part of the crystals is clear
	leans: f32,       // how far they lean the way the shape goes
	splays: f32,      // how far those of a herd lean apart
	grows: f32,       // how long the longest takes to grow, seconds
	stays: f32,       // how long each stands where it grew, seconds; 0: it goes along with the shape
	bare: f32,        // what part of the shape stays bare
	rime: f32,        // how much frost settles on them
	fern: u32,        // the first of its ferns of frost, and how many it has
	ferns: u32,
	frond: f32,       // how long the longest of those is, metres
	creeps: f32,      // how long before the ice they are there, seconds
	dusts: u32,       // the first of the grains that hang round it, and how many
	dust: u32,
	deep: f32,        // how much more ice there seems to be under the crust, metres
	turns: f32,       // how fast all of it turns about its shape's middle, radians a second
	glows: f32,       // how bright what is white in it shines by itself
	dips: f32,        // how far the ground sinks in between the herds, metres
	sweeps: vec3f,    // which way all of them are swept besides, in the shape's own room, and how far
	leads: f32,       // how much longer the one that leads a herd is than the others are for it
	tapers: f32,      // how much smaller and fewer they are where its lines begin than where they end, 0 to 1; below 0: where they end
	flat_: f32,       // how thick the tall ones are, over how wide: they lie flat on the shape then
	roots: f32,       // 1: they stand on the ground under the shape
	seams: f32,       // how white the seam is that runs up the middle of the tall ones: 1 as a feather's shaft
	pales: f32,       // how much the colour of each thins out from its foot to its tip, 0 to 1
	spreads: f32,     // how far frost goes out from the places below, metres
	thickest: array<vec4f, PLACES>,      // where it is thickest, in the shape's own room, and how far round there; that below 0: there is none; 0: no more of them
}
const PLACES = 8u;
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                    // x: the second; y: how many energies there are; z: how long the frame is open, seconds
@group( 0 ) @binding( 1 ) var<storage, read> rimed: array<Rimed>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> ice: array<Crystal>;
@group( 0 ) @binding( 4 ) var<storage, read_write> ferns: array<Fern>;
@group( 0 ) @binding( 5 ) var<storage, read_write> motes: array<Speck>;

const FALLS = 9.81;
/** How long what has fallen lies there until it is gone, seconds. */
const LIES = 0.5;
/** So many small ones stand together. */
const BUNCH = 9u;
/** So many ferns branch off one another, the first of them among them. */
const BRANCHES = 7u;

/** A way that leans by so much of a quarter turn from `d`, to a side by chance. */
fn astray( d: vec3f, by: f32, turn: f32 ) -> vec3f {

	let u = normalize( cross( select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( d.y ) > 0.9 ), d ) );
	let v = cross( d, u );
	return normalize( d * cos( by ) + ( u * cos( turn ) + v * sin( turn ) ) * sin( by ) );

}

/** How far something has grown, 0 to 1, that began so long ago, over how long it takes: by jerks. */
fn jerked( x: f32, lot: f32 ) -> f32 {

	if ( x <= 0 ) { return 0; }
	if ( x >= 1 ) { return 1; }
	let k = x * 3 + 0.35 * lot;
	return clamp( ( floor( k ) + smoothstep( 0.0, 0.3, fract( k ) ) ) / 3.35, 0, 1 );

}

/** How far it has come on with what is left, 0 to 1: a step now and then, each a little less than the last, and one at another moment than the others. */
fn slowly( x: f32, lot: f32 ) -> f32 {

	let k = x + lot;
	let n = floor( k ) + smoothstep( 0.75, 1.0, fract( k ) ) - smoothstep( 0.75, 1.0, lot );
	return 1 - exp( - 0.5 * max( n, 0 ) );

}

/** When a place on a shape has its turn, as a share of all there is: neighbours one after another. */
fn turnOf( r: Rimed, f: Form, spot: Spot, along: f32, lot: f32 ) -> f32 {

	let patch_ = clamp( 0.5 + 0.9 * lumpsAt( spot.own / ( 2.2 * max( f.size, 0.2 ) ) + 0.37 ).x, 0, 1 );
	// (over the ground it runs out from the middle, ring after ring)
	let creeps = select( mix( along, patch_, mix( 0.3, 0.06, r.roots ) ), patch_, f.round > 0 );
	return clamp( mix( creeps, lot, mix( 0.14, 0.05, r.roots ) ), 0, 0.999 );

}

/** How much grows at a place, about 0 to 1: a few parts of a shape have most of it, and between them it is quiet. */
fn lushAt( f: Form, spot: Spot ) -> f32 { return clamp( 0.5 + 1.1 * lumpsAt( spot.own / ( 0.5 * clamp( f.size, 0.2, 1.5 ) ) + 0.7 ).z, 0, 1 ); }

/** On how many places there is ice. */
fn placesOf( r: Rimed ) -> u32 {

	var n = 0u;
	for ( var i = 0u; i < PLACES; i ++ ) { n += select( 0u, 1u, r.thickest[ i ].w > 0 ); }
	return n;

}

/** How much of the ice there is at a place, 0 to 1, where its numbers say where it is thickest: all of it, where they do not. */
fn thickAt( r: Rimed, spot: Spot ) -> f32 {

	if ( r.thickest[ 0 ].w == 0 ) { return 1; }
	let ragged = 0.3 * lumpsAt( spot.own * 9 ).x;
	var most = 0.0;
	var free = 1.0;
	for ( var i = 0u; i < PLACES; i ++ ) {

		let own = r.thickest[ i ];
		let near = 1 - smoothstep( 0.6, 1.1, distance( spot.own, own.xyz ) / max( abs( own.w ), 1e-3 ) + ragged );
		if ( own.w > 0 ) { most = max( most, near ); }
		if ( own.w < 0 ) { free = min( free, 1 - near ); }

	}
	return most * free;

}

/** Whether a place is one of those that stay free of all ice, frost too. */
fn freeAt( r: Rimed, spot: Spot ) -> bool {

	for ( var i = 0u; i < PLACES; i ++ ) { if ( distance( spot.own, r.thickest[ i ].xyz ) < - 0.9 * r.thickest[ i ].w ) { return true; } }
	return false;

}

/** One of the places on a shape, which of its lines that is on, and how far along it. */
struct Found { spot: Spot, line_: u32, along: f32 }

/** How near ice is, 0 to 1, where there is none: frost runs out from its rim, and thins out. */
fn rimAt( r: Rimed, spot: Spot ) -> f32 {

	var near = 0.0;
	for ( var i = 0u; i < PLACES; i ++ ) { if ( r.thickest[ i ].w > 0 ) { near = max( near, 1 - smoothstep( 0.0, r.spreads, distance( spot.own, r.thickest[ i ].xyz ) - 0.8 * r.thickest[ i ].w ) ); } }
	return near;

}

/** What it looks for: any place, those where most ice grows, those near its rim, or the one that is a herd's own. (Places where it is thickest are told before those where there is none.) */
const ANY = 0u;
const LUSH = 1u;
const RIM = 2u;
const HERD = 3u;

/** A place for something on a shape, by chance: on its surface, for the lines of a body go on above it as flames would, and there the way along them is the way off it. `seeks`: which of some places it takes. */
fn foundOn( r: Rimed, f: Form, nth: u32, who: vec3u, copy: u32, from_: f32, to: f32, second: f32, seeks: u32 ) -> Found {

	let stands = standing( f, copy, second );
	let faces_ = normalize( vec3f( stands[ 0 ].z, stands[ 1 ].z, stands[ 2 ].z ) );
	var best: Found;
	var most = - 100.0;
	// (where there are places for it, each herd has one of them for its own, and it takes more looking to find it)
	// (the first stands in the middle of it, and the others round that)
	let places = placesOf( r );
	let own = r.thickest[ nth % max( places, 1 ) ];
	let aims = own.xyz + select( vec3f( 0 ), 0.7 * own.w * normalize( 2 * chances( vec3u( nth, 31, who.z ), 0 ) - 0.999 ), nth >= places );
	// (round something each looks another way: evenly over all ways, as seeds lie in a flower)
	let herds = f32( max( r.spires / max( r.herd, 1 ), 1 ) );
	let high = 1 - 2 * ( f32( nth ) + 0.5 ) / herds;
	let round_ = 2.39996 * f32( nth ) + 6.28 * chances( vec3u( who.z, 3, 1 ), 0 ).x;
	let apart = vec3f( cos( round_ ) * sqrt( max( 1 - high * high, 0 ) ), high, sin( round_ ) * sqrt( max( 1 - high * high, 0 ) ) );
	let looks = select( select( 6u, 24u, places > 0 ), select( 24u, 256u, places > 0 ), seeks == HERD );
	for ( var n = 0u; n < select( looks, 6u, seeks == ANY ); n ++ ) {

		let c = chances( who, 10 + n );
		// (over something open they follow one another at even steps, and from line to line)
		let evenly_ = seeks == HERD && f.round == 0 && places == 0;
		let line_ = min( u32( select( c.x, fract( 0.381966 * f32( nth ) + 0.3 * c.x ), evenly_ && r.herd == 1 ) * f32( f.lines ) ), f.lines - 1 );
		let along = mix( from_, to, select( c.y, pow( fract( 0.618034 * f32( nth ) + 0.2 * c.y / r.leads ), 1 - 0.45 * r.tapers ), evenly_ ) );
		let spot = spotOf( f, line_, along, 0, copy, second );
		let on = abs( dot( spot.off, spot.along ) ) < 0.4;
		var good = select( - 10.0, 0.0, on );
		if ( seeks == LUSH ) { good += lushAt( f, spot ) + 3 * thickAt( r, spot ); }
		if ( seeks == HERD ) { good += select( 0.3 * lushAt( f, spot ) + select( 0.0, dot( normalize( spot.own + 1e-5 ), apart ), f.round > 0 ), - distance( spot.own, aims ), places > 0 ) + 0.03 * c.z; }
		// (flat ones lie on the broad side of a shape: what is flat faces along its own z)
		if ( seeks == HERD && r.flat_ < 1 && r.herd > 1 ) { good += 3 * abs( dot( spot.off, faces_ ) ); }
		if ( seeks == RIM ) { good += 0.6 * min( rimAt( r, spot ), 0.8 ) + 0.7 * c.z; }
		if ( good > most ) {

			most = good;
			best = Found( spot, line_, along );

		}
		if ( on && seeks == ANY ) { break; }

	}
	return best;

}

/** One of the places on a shape, and which line that is on, and how far along it. */
struct Grown { spot: Spot, line_: u32, along: f32, copy: u32, begins: f32, ends: f32, there: bool, who: vec3u }

/** A place on the shape for one of so many, and from when until when it is iced over, seconds. `kind`: another number for each layer. */
fn placed( r: Rimed, f: Form, k: u32, kind: u32, seed: u32 ) -> Grown {

	var out: Grown;
	var who = vec3u( k, kind, seed );
	let a = chances( who, 0 );
	let copy = min( u32( chances( who, 1 ).x * f32( f.copies ) ), f.copies - 1 );
	out.copy = copy;
	if ( r.stays > 0 ) {

		// (the ice is made where the front of the shape is, and stays there: each comes again and again, every time as another one)
		let round_ = now.x / r.stays + a.y;
		let born = ( floor( round_ ) - a.y ) * r.stays;
		who = vec3u( k, kind + 64 * u32( max( floor( round_ ), 0 ) ), seed );
		let c = chances( who, 2 );
		let found = foundOn( r, f, k, who, copy, 0.72, 0.88, born, select( ANY, HERD, kind == 1 ) );
		out.spot = found.spot;
		out.line_ = found.line_;
		out.along = found.along;
		out.begins = born;
		out.ends = min( born + r.stays * select( select( mix( 0.4, 0.96, c.z ), mix( 0.35, 0.7, c.z ), kind == 3 ), mix( 0.5, 0.85, c.z ), kind == 1 ) - 0.35 * smoothstep( 0.8, 1.0, c.z ), f.begins + dueAt( f, true, c.z ).x );
		out.there = muchAt( f, born - f.begins ).x > a.z;
		out.who = who;
		return out;

	}
	let placed_ = r.thickest[ 0 ].w != 0;
	// (frost lies on a skin itself: the lines of a body begin there, and leave it the farther they go)
	let found = foundOn( r, f, k, who, copy, 0, select( 1.0, 0.0, placed_ && kind == 4 ), now.x, select( select( select( ANY, LUSH, placed_ || kind == 2 ), HERD, kind == 1 ), select( ANY, RIM, placed_ ), kind == 4 ) );
	out.spot = found.spot;
	out.line_ = found.line_;
	out.along = found.along;
	let turn = turnOf( r, f, out.spot, select( found.along, a.y, placed_ ), a.z );
	out.begins = f.begins + dueAt( f, false, turn ).x;
	// (the largest break off first, and what they held follows)
	out.ends = f.begins + dueAt( f, true, clamp( ( 0.65 * turn + 0.35 * a.z ) * select( 1.0, 0.3, kind == 1 ) + select( 0.12, 0.0, kind == 1 ), 0, 0.999 ) ).x;
	if ( r.turns != 0 ) {

		let stands = standing( f, copy, now.x );
		let middle = vec3f( stands[ 0 ].w, stands[ 1 ].w, stands[ 2 ].w );
		let by = r.turns * ( min( now.x, out.ends ) - f.begins );
		let axis = normalize( vec3f( stands[ 0 ].y, stands[ 1 ].y, stands[ 2 ].y ) );
		out.spot.at = middle + turnedAbout( out.spot.at - middle, axis, by );
		out.spot.off = turnedAbout( out.spot.off, axis, by );
		out.spot.along = turnedAbout( out.spot.along, axis, by );

	}
	if ( r.roots > 0 ) {

		out.spot.at.y = floorAt( out.spot.at );
		out.spot.off = floorNormal( out.spot.at, 0.08 );
		out.spot.along = normalize( out.spot.along - out.spot.off * dot( out.spot.along, out.spot.off ) );

	}
	if ( kind != 1 ) { out.spot.at -= out.spot.off * ( r.dips * ( 1 - lushAt( f, out.spot ) ) ); }
	out.there = true;
	out.who = who;
	return out;

}

/** Where bare places are: some part of the shape, in patches. */
fn covered( f: Form, spot: Spot, bare: f32 ) -> f32 {

	if ( bare <= 0 ) { return 1; }
	let q = spot.own / ( 1.1 * clamp( f.size, 0.15, 1.2 ) );
	let v = 0.5 + 0.75 * lumpsAt( q ).y + 0.25 * lumpsAt( q * 2.7 ).z;
	return smoothstep( bare - 0.08, bare + 0.1, v );

}

/** Writes a crystal down with its corners and its faces. `taper`: how much of its width it loses on its way up; `tip`: how long its tip is, over its width; `slants`: how far the tip leans to a side; `thick`: how thick it is at the most, over how wide. */
fn cut( i: u32, c: Crystal, taper: f32, tip: f32, slants: f32, thick: f32 ) {

	let who = vec3u( c.seed, 81, 5 );
	var lots = array<vec3f, 6>( chances( who, 0 ), chances( who, 1 ), chances( who, 2 ), chances( who, 3 ), chances( who, 4 ), chances( who, 5 ) );
	let more = chances( who, 7 );
	let up = cross( c.axis, c.side );
	// (its sides run toward one point, far above it: so each of them is flat)
	let point = c.long / max( taper, 0.02 );
	let flat_ = mix( 0.62, 1.0, more.x ) * thick;
	let leans = 2 * PI * more.y;
	let high = min( tip * c.wide * ( 1 - 0.5 * taper ), 0.92 * c.long );
	let sunk = 0.25 * c.wide;
	var p: array<vec3f, 13>;
	for ( var k = 0u; k < 6; k ++ ) {

		let turn = 2 * PI * ( f32( k ) + 0.42 * ( lots[ k ].x - 0.5 ) ) / 6;
		let far = c.wide * mix( 0.8, 1.12, lots[ k ].y );
		let q = vec2f( cos( turn ), flat_ * sin( turn ) ) * far;
		let shoulder = c.long - high * ( 1 - slants * cos( turn - leans ) + 0.7 * ( lots[ k ].z - 0.5 ) );
		let foot = 1 + sunk / point;
		let top = 1 - clamp( shoulder, 0, 0.98 * c.long ) / point;
		p[ k ] = c.at + ( c.side * q.x + up * q.y ) * foot - c.axis * sunk;
		p[ k + 6 ] = c.at + ( c.side * q.x + up * q.y ) * top + c.axis * clamp( shoulder, 0, 0.98 * c.long );

	}
	let off = c.wide * ( 1 - taper ) * 0.55 * slants;
	p[ 12 ] = c.at + c.axis * c.long + ( c.side * cos( leans ) + up * sin( leans ) * flat_ ) * off;
	for ( var k = 0u; k < 13; k ++ ) { ice[ i ].corners[ k ] = vec4f( p[ k ], 1 ); }
	for ( var k = 0u; k < 6; k ++ ) {

		let next = ( k + 1 ) % 6;
		let side = normalize( cross( p[ next ] - p[ k ], p[ k + 6 ] - p[ k ] ) );
		let slope = normalize( cross( p[ next + 6 ] - p[ k + 6 ], p[ 12 ] - p[ k + 6 ] ) );
		ice[ i ].faces[ k ] = vec4f( side, dot( side, p[ k ] ) );
		ice[ i ].faces[ k + 6 ] = vec4f( slope, dot( slope, p[ 12 ] ) );

	}
	ice[ i ].faces[ 12 ] = vec4f( - c.axis, dot( - c.axis, p[ 0 ] ) );
	ice[ i ].at = c.at;
	ice[ i ].wide = c.wide;
	ice[ i ].axis = c.axis;
	ice[ i ].long = c.long;
	ice[ i ].side = c.side;
	ice[ i ].clear = c.clear;
	ice[ i ].seed = c.seed;
	ice[ i ].glass = c.glass;
	ice[ i ].deep = c.deep;
	ice[ i ].cracked = c.cracked;
	ice[ i ].rime = c.rime;
	ice[ i ].glows = c.glows;
	ice[ i ].open = c.open;
	ice[ i ].seam = c.seam;
	ice[ i ].pales = c.pales;

}

/** A way turned about an axis. */
fn turnedAbout( v: vec3f, axis: vec3f, by: f32 ) -> vec3f { return v * cos( by ) + cross( axis, v ) * sin( by ) + axis * ( dot( axis, v ) * ( 1 - cos( by ) ) ); }

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	if ( i >= arrayLength( &ice ) ) { return; }
	ice[ i ].wide = 0;
	var r: Rimed;
	var found = false;
	for ( var n = 0u; n < u32( now.y ); n ++ ) {

		let own = rimed[ n ];
		if ( i >= own.first && i < own.first + own.spires + own.druse + own.crust ) { r = own; found = true; }

	}
	if ( ! found ) { return; }
	let f = formOf( r.form );
	let e = powers[ r.form ];
	let k = i - r.first;
	var c: Crystal;
	var g: Grown;
	var taper = 0.4;
	var tip = 1.4;
	var slants = 0.4;
	var takes = r.grows;
	var thick = 1.0;
	let beat = chances( vec3u( k, 90, e.seed ), 3 ).y;
	let own = vec3u( k, 90, e.seed );
	if ( k < r.spires + r.druse ) {

		// one of a herd: the first leads, the others stand round it, smaller the farther off. Tall ones lean apart; small ones grow side by side, as a bunch
		let tall = k < r.spires;
		let many = select( BUNCH, r.herd, tall );
		let i_ = select( k - r.spires, k, tall );
		g = placed( r, f, i_ / many, select( 2u, 1u, tall ), e.seed );
		let n = i_ % many;
		let herd = vec3u( g.who.x, g.who.y + 7, e.seed + 11 );
		let own_ = vec3u( i_, g.who.y + 13, e.seed + 5 );
		let a = chances( herd, 0 );
		let a2 = chances( herd, 1 );
		let b = chances( own_, 0 );
		let d = chances( own_, 1 );
		let lush = lushAt( f, g.spot );
		var large = select( r.short * mix( 0.22, 1.0, pow( a.x, 1.6 ) ) * mix( 0.3, 1.25, lush ), r.tall * mix( select( 0.5, 0.8, r.thickest[ 0 ].w != 0 || r.herd == 1 || r.leads > 1 ), 1.0, a.x ), tall );
		// (where a place has several herds, the first of them has the longest)
		if ( tall && r.thickest[ 0 ].w != 0 && i_ / many >= placesOf( r ) ) { large *= 0.62; }
		// (neighbours lean the same way)
		let flows = lumpsAt( g.spot.own / clamp( f.size, 0.2, 1.5 ) + 3.1 ).xyz;
		let swept = vec4f( r.sweeps, 0 ) * standing( f, g.copy, now.x );
		let way = astray( normalize( g.spot.off + g.spot.along * select( min( r.leans, 1.2 ), r.leans, tall ) + swept + 0.7 * flows * ( 1 - 0.6 * min( length( r.sweeps ), 1 ) ) ), select( 0.5, 0.2, tall ) * a.y, 2 * PI * a.z );
		let rank = f32( n ) / f32( many );
		let far = sqrt( rank );
		let turn = 2.39996 * f32( n ) + 6 * a2.x;
		let u = normalize( cross( way, select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( way.y ) > 0.9 ) ) );
		let out = u * cos( turn ) + cross( way, u ) * sin( turn );
		// (some herds are of slender ones, some of stout ones; and the smaller, the stouter)
		let stout = select( mix( 0.13, 0.26, a2.y ), r.slim * mix( mix( 0.7, 0.85, f32( r.leads > 1 ) ), mix( 1.6, 1.2, f32( r.leads > 1 ) ), a2.z ), tall );
		let tapers = 1 - abs( r.tapers ) * select( g.along, 1 - g.along, r.tapers > 0 );
		large *= tapers;
		if ( tall ) {

			// from the one that leads down to those that hide its foot they go without a break: the crust is what the least of them are
			c.long = large * select( mix( 0.95, 0.1, pow( rank, 0.42 ) ) * mix( 0.7, 1.2, b.x ) / r.leads, 1.0, n == 0 );
			// (one that lies along a line ends where that does)
			if ( r.leans > 3 && f.round == 0 ) { c.long = min( c.long, select( 1.2, mix( 0.7, 1.35, d.y ), n > 0 || r.herd == 1 ) * ( 1 - g.along ) * longOf( f, g.line_, g.copy, now.x ) ); }
			c.wide = clamp( c.long * stout * mix( 1.0, 2.4, rank ) * mix( 0.8, 1.25, b.y ), 0.003, 0.09 );
			let apart = large * stout * 0.72 * sqrt( f32( n ) ) / sqrt( r.leads );
			c.axis = astray( normalize( way + out * ( r.splays * ( 0.25 * far + 1.1 * rank ) ) ), 0.16 * b.z, 2 * PI * d.x );
			// (one that lies along the shape lies in it, not on it)
			c.at = g.spot.at + out * apart - way * ( 0.3 * apart ) - c.axis * ( min( 0.1 * c.long, 2 * c.wide ) ) - g.spot.off * ( c.wide * r.flat_ * ( 1 - abs( dot( way, g.spot.off ) ) ) );
			// (the flatter it is, the more it runs out into a point, as a feather or a blade does)
			taper = mix( mix( 0.95, 0.04, r.flat_ ), mix( 0.9, 0.3, r.flat_ ), b.x * b.x );
			tip = mix( 0.7, 2.0, b.z ) / r.flat_;
			slants = mix( 0.35, 0.95, d.z );
			c.glass = select( 0u, 1u, d.x < r.clear + 0.25 * ( 1 - rank ) );
			c.clear = mix( 0.95, 0.15, clamp( rank + 0.4 * ( b.y - 0.5 ), 0, 1 ) );

		} else {

			c.long = large * mix( 0.5, 1.0, b.x ) * ( 1 - 0.5 * far );
			c.wide = c.long * stout * mix( 0.8, 1.3, b.y );
			c.axis = astray( normalize( way + out * ( 0.55 * far ) ), 0.2 * b.z, 2 * PI * d.x );
			c.at = g.spot.at + out * ( large * stout * 0.62 * sqrt( f32( n ) ) ) - c.axis * ( 0.16 * c.long );
			taper = mix( 0.03, 0.3, b.z );
			tip = mix( 0.6, 1.5, d.y );
			slants = mix( 0.3, 1.0, d.z );
			takes *= 0.4;
			c.glass = select( 0u, 1u, d.x < 0.8 * r.clear );
			c.clear = mix( 0.2, 0.85, a2.z * b.y );

		}
		// the small ones are there first; the tall wait for them, and shoot out one after another, the leader of a herd among the last. Later on a new small one comes up here and there
		if ( tall ) {

			g.begins += r.grows * ( 0.25 + 0.15 * ( 1 - rank ) + 0.1 * a.z + select( 0.45, 0.2, r.stays > 0 ) * d.z );
			takes *= 0.55;

		} else {

			g.begins += takes * 0.35 * rank;
			if ( d.y > 0.82 && r.stays == 0 ) { g.begins += r.grows + 4 * d.z; }

		}
		if ( min( covered( f, g.spot, r.bare ), select( thickAt( r, g.spot ), 1.0, tall ) ) < select( 0.1 + 0.8 * a2.z, 0.6, tall ) || ( ! tall && tapers < a2.x ) || ( ! tall && r.dips > 0 && lush < 0.2 + 0.4 * a2.y ) ) { c.long = 0; }

	} else {

		// a plate of the crust: broad and nearly flat, longer the way the shape goes; they lie over one another, and where two meet is an edge
		g = placed( r, f, k, 3, e.seed );
		let a = chances( vec3u( k, g.who.y + 5, e.seed + 9 ), 0 );
		let b = chances( vec3u( k, g.who.y + 5, e.seed + 9 ), 1 );
		let stands_ = r.thick * mix( 0.4, 1.3, a.y ) * mix( 0.6, 2.4, lushAt( f, g.spot ) );
		c.wide = r.plate * mix( 0.3, 1.0, a.x * a.x );
		let sinks = 0.3 * c.wide;
		c.long = sinks + stands_;
		// (those of a thin crust lie flat)
		c.axis = astray( g.spot.off, min( 0.34, 2 * r.thick / r.plate ) * a.z, 2 * PI * b.x );
		c.at = g.spot.at - c.axis * sinks;
		c.side = normalize( cross( cross( c.axis, astray( g.spot.along, 0.5 * b.y, 2 * PI * a.z ) ), c.axis ) );
		c.glass = select( 0u, 1u, b.z < r.clear );
		c.clear = mix( 0.3, 1.0, b.z );
		taper = 0.12;
		tip = 0.6 * stands_ / c.wide;
		slants = mix( 0.2, 1.0, b.y );
		takes *= 0.35;
		if ( min( covered( f, g.spot, r.bare ), thickAt( r, g.spot ) ) < 0.2 + 0.6 * b.y ) { c.long = 0; }

	}
	c.seam = select( 0.0, 1.4 * r.seams / ( c.wide * r.flat_ ), k < r.spires );
	let since = now.x - g.begins;
	let lot = chances( own, 3 );
	if ( ! g.there || since <= 0 || c.long <= 0 ) { return; }
	// (first a needle, then it fills out)
	// (it is most of what it will be soon, and goes on growing step by small step as long as it stands)
	let grown = 0.8 * jerked( since / ( takes * mix( 0.9, 1.1, lot.x ) ), beat ) + 0.2 * slowly( since / 0.7, lot.z );
	c.long *= grown;
	c.wide *= smoothstep( 0.0, 1.0, grown ) * 0.75 + 0.25 * grown;
	if ( grown <= 0.001 ) { return; }
	let across = astray( c.axis, 0.5 * PI, 2 * PI * lot.z );
	if ( k < r.spires + r.druse ) { c.side = across; }
	if ( k < r.spires && r.flat_ < 1 ) {

		c.side = normalize( cross( g.spot.off, c.axis ) );
		thick = r.flat_;

	}
	c.seed = g.who.x * 7 + g.who.y * 131 + g.who.z * 1021 + 1;
	c.rime = r.rime;
	c.glows = r.glows;
	c.pales = r.pales;
	c.open = select( mix( 0.4, 1.0, smoothstep( 0.15, 0.7, lushAt( f, g.spot ) ) ), 1.0, k < r.spires );
	// (a sheet on the ground or on a skin lies on that, and not on more ice)
	c.deep = select( r.deep, 0.0, ( r.roots > 0 || r.thickest[ 0 ].w != 0 ) && k >= r.spires + r.druse );
	// it cracks, breaks off, falls, turns over as it does, and lies there for a moment
	let gone = now.x - g.ends;
	c.cracked = smoothstep( - 0.22, 0.0, gone );
	if ( gone > 0 ) {

		let away = normalize( g.spot.off * 0.7 + astray( vec3f( 0, 1, 0 ), 1.4 * lot.x, 2 * PI * lot.y ) );
		let fast = away * mix( 0.25, 1.1, lot.z * lot.z ) + vec3f( 0, 0.25, 0 );
		let middle = c.at + c.axis * ( 0.45 * c.long );
		let ground_ = floorAt( middle ) + 0.6 * c.wide;
		let over_ = max( middle.y - ground_, 0 );
		let lands = ( fast.y + sqrt( fast.y * fast.y + 2 * FALLS * over_ ) ) / FALLS;
		let t = min( gone, lands );
		let shrinks = 1 - smoothstep( 0.0, LIES, gone - lands );
		if ( shrinks <= 0.01 ) { return; }
		let turns = normalize( cross( away, c.axis ) + 0.3 * across );
		let by = t * mix( 2.0, 11.0, lot.x );
		let at = middle + fast * t - vec3f( 0, 0.5 * FALLS * t * t, 0 );
		c.axis = turnedAbout( c.axis, turns, by );
		c.side = normalize( turnedAbout( c.side, turns, by ) );
		// (a plate goes to pieces as it comes off)
		let breaks = smoothstep( 0.0, 0.1, gone );
		if ( k >= r.spires + r.druse ) {

			c.long = mix( c.long, c.wide * mix( 0.5, 1.1, lot.x ), breaks );
			c.wide *= mix( 1.0, 0.2, breaks );
			taper = mix( taper, 0.6, breaks );
			tip = mix( tip, 2.0, breaks );
			c.glass = 1;
			c.clear = 0.9;
			if ( lot.z > 0.45 ) { c.long *= 1 - breaks; }

		}
		c.long *= shrinks;
		c.wide *= shrinks;
		if ( c.long < 1e-4 ) { return; }
		c.deep = 0;
		c.at = at - c.axis * ( 0.45 * c.long );

	}
	cut( i, c, taper, tip, slants, thick );

}

/** How round a skin is where something lies on it, the way that goes and to the left of that: one over how far off the middle of the bend is, a metre. The places where the lines of a body begin lie all over it, and the ways that those near by face tell it. */
fn bendsOf( f: Form, g: Grown, way: vec3f, aside: vec3f ) -> vec2f {

	let stands = standing( f, g.copy, now.x );
	let large = length( vec3f( stands[ 0 ].x, stands[ 1 ].x, stands[ 2 ].x ) );
	let u = ( stands[ 0 ].xyz * way.x + stands[ 1 ].xyz * way.y + stands[ 2 ].xyz * way.z ) / large;
	let v = ( stands[ 0 ].xyz * aside.x + stands[ 1 ].xyz * aside.y + stands[ 2 ].xyz * aside.z ) / large;
	let off = cross( u, v );
	var turned = vec2f( 0 );
	var far = vec2f( 1e-5 );
	for ( var i = 0u; i < f.lines; i ++ ) {

		let near = beadOf( f.points + i * f.long );
		let q = near.at - g.spot.own;
		let away = dot( q, q ) / ( 0.08 * 0.08 );
		let n = normalize( near.off );
		// (not the other side of an arm)
		if ( away > 1 || dot( n, off ) < 0.1 ) { continue; }
		let d = vec2f( dot( q, u ), dot( q, v ) );
		turned += ( 1 - away ) * d * vec2f( dot( n, u ), dot( n, v ) );
		far += ( 1 - away ) * d * d;

	}
	return clamp( turned / far, vec2f( - 5 ), vec2f( 30 ) ) / large;

}

/** Ferns of frost. Most of them creep over the shape ahead of the ice, one with others that branch off it; the others stand on the edges of crystals. */
@compute @workgroup_size( 64 ) fn frosted( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	if ( i >= arrayLength( &ferns ) ) { return; }
	ferns[ i ].long = 0;
	var r: Rimed;
	var found = false;
	for ( var n = 0u; n < u32( now.y ); n ++ ) {

		let own = rimed[ n ];
		if ( i >= own.fern && i < own.fern + own.ferns ) { r = own; found = true; }

	}
	if ( ! found ) { return; }
	let f = formOf( r.form );
	let e = powers[ r.form ];
	let k = i - r.fern;
	var fern: Fern;
	if ( k < r.ferns * 4 / 5 ) {

		let n = k % BRANCHES;
		let g = placed( r, f, k / BRANCHES, 4, e.seed );
		let a = chances( vec3u( g.who.x, g.who.y + 9, e.seed ), 0 );
		let b = chances( vec3u( k, g.who.y + 9, e.seed ), 1 );
		if ( ! g.there || now.x > g.ends || freeAt( r, g.spot ) ) { return; }
		let skin = r.thickest[ 0 ].w != 0;
		let rim = rimAt( r, g.spot );
		if ( skin && ( rim < 0.05 + 0.75 * a.x || thickAt( r, g.spot ) > 0.8 ) ) { return; }
		let turned = 1.1 * ( 2 * a.x - 1 );
		let off = g.spot.off;
		let along = normalize( g.spot.along - off * dot( g.spot.along, off ) );
		let way = along * cos( turned ) + cross( off, along ) * sin( turned );
		let aside = cross( off, way );
		var long = r.frond * mix( 0.35, 1.0, a.y * a.y );
		// it goes on over the bend of what it lies on: on a skin that is known, on another shape a place a little farther on tells it
		var bends: vec2f;
		var sinks = 0.0;
		if ( skin ) {

			bends = bendsOf( f, g, way, aside );
			long = min( long * mix( 0.45, 1.0, rim ), min( 0.8 / max( bends.x, 1.0 ), 1.3 / max( bends.y, 1.0 ) ) );

		} else {

			let on = spotOf( f, g.line_, g.along, 0.3 * long, g.copy, select( now.x, g.begins, r.stays > 0 ) );
			if ( abs( dot( on.off, on.along ) ) > 0.4 ) { return; }
			sinks = select( clamp( dot( on.at - g.spot.at, off ) / ( 0.09 * long ), - 0.9, 0.5 ), 0.0, r.roots > 0 ) * mix( 1.0, 0.4, a.z );

		}
		let since = now.x - g.begins + r.creeps;
		let grown = jerked( since / ( 0.8 * r.grows ), a.z );
		if ( grown <= 0 ) { return; }
		fern = Fern( g.spot.at + off * ( 0.0015 + 0.3 * r.thick * b.x ), long * grown, way, sinks - 0.5 * bends.x * long * grown, normalize( off + select( 0.2, 0.0, skin ) * aside * ( 2 * b.y - 1 ) ), k, bends.y );
		if ( n > 0 ) {

			let s = mix( 0.1, 0.65, f32( n ) / f32( BRANCHES ) );
			if ( grown < s ) { return; }
			let side = select( - 1.0, 1.0, ( n & 1 ) == 1 );
			fern.at += ( way * s + fern.off * ( fern.bends * s * s ) ) * fern.long;
			fern.off = normalize( fern.off + way * ( bends.x * s * fern.long ) );
			fern.ahead = way * 0.5 + aside * ( side * 0.866 ) + off * select( 0.1 * b.z, 0.0, skin );
			fern.ahead = normalize( fern.ahead - fern.off * select( 0.0, dot( fern.ahead, fern.off ), skin ) );
			fern.long = long * 0.75 * ( 1 - s ) * mix( 0.6, 1.1, b.z ) * ( grown - s ) / ( 1 - s );
			// (it goes off slantwise, and bends as what lies that way does)
			if ( skin ) { fern.bends = - 0.5 * dot( bends, vec2f( 0.25, 0.75 ) ) * fern.long; }
			fern.curls = dot( bends, vec2f( 0.75, 0.25 ) );

		}
		fern.off = normalize( fern.off - fern.ahead * dot( fern.off, fern.ahead ) );

	} else {

		// on an edge of a crystal, leaning the way that grew
		let lot = chances( vec3u( k, 5, e.seed ), 0 );
		let more = chances( vec3u( k, 5, e.seed ), 1 );
		let which = r.first + min( u32( lot.x * lot.x * f32( r.spires + r.druse ) ), r.spires + r.druse - 1 );
		if ( ice[ which ].wide <= 0 ) { return; }
		let edge = u32( lot.y * 5.99 );
		let s = lot.z * mix( 0.3, 1.0, more.x );
		let foot = ice[ which ].corners[ edge ].xyz;
		let at = mix( foot, ice[ which ].corners[ edge + 6 ].xyz, s );
		let axis = ice[ which ].axis;
		let q = at - ice[ which ].at;
		let out = normalize( q - axis * dot( q, axis ) );
		let long = min( r.frond * 0.45, 1.1 * ice[ which ].wide + 0.004 ) * mix( 0.3, 1.0, more.y ) * r.rime;
		let ahead = normalize( out * 0.87 + axis * 0.5 );
		let off = normalize( cross( ahead, axis ) );
		fern = Fern( at, long, ahead, 0.15 * ( 2 * more.z - 1 ), off, k, 0 );

	}
	ferns[ i ] = fern;

}

/** Dust of ice that hangs round it and sinks: flat grains that turn over, and flash when they face the light and the eye. */
@compute @workgroup_size( 64 ) fn dusty( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	if ( i >= arrayLength( &motes ) ) { return; }
	motes[ i ].cover = 0;
	var r: Rimed;
	var found = false;
	for ( var n = 0u; n < u32( now.y ); n ++ ) {

		let own = rimed[ n ];
		if ( i >= own.dusts && i < own.dusts + own.dust ) { r = own; found = true; }

	}
	if ( ! found ) { return; }
	let f = formOf( r.form );
	let e = powers[ r.form ];
	let first = chances( vec3u( i, 6, e.seed ), 0 );
	var long = mix( 1.0, 2.6, first.x );
	let round_ = now.x / long + first.y;
	var since = fract( round_ ) * long;
	var who = vec3u( i, 6 + u32( floor( round_ ) ), e.seed );
	// (nearly half of it is let go as the ice breaks, and hangs there when that has long fallen)
	let breaks = first.z < 0.45;
	if ( breaks ) {

		long = mix( 1.2, 3.0, first.x );
		since = now.x - f.begins - dueAt( f, true, first.y ).x;
		who = vec3u( i, 5, e.seed );
		if ( since < 0 || since > long ) { return; }

	}
	let born = now.x - since;
	if ( born < f.begins || ( ! breaks && muchAt( f, born - f.begins ).x < 0.3 ) ) { return; }
	let a = chances( who, 1 );
	let b = chances( who, 2 );
	let c = chances( who, 3 );
	// (behind something that runs on it hangs where the last of the ice was)
	let from_ = spotOf( f, min( u32( a.x * f32( f.lines ) ), f.lines - 1 ), a.y * select( 1.0, 0.55, r.stays > 0 ), 0, min( u32( b.x * f32( f.copies ) ), f.copies - 1 ), born );
	// (thrown out, it is held by the air at once, and sinks)
	let thrown = select( mix( 0.02, 0.22, a.z * a.z ), mix( 0.1, 0.9, a.z ), breaks );
	let slows = 0.3 * ( 1 - exp( - since / 0.3 ) );
	let sinks = mix( 0.05, 0.3, c.x * c.x );
	let sways = 0.012 * vec3f( sin( 5 * since + 6 * b.y ), 0, cos( 4 * since + 6 * b.z ) );
	let at = from_.at + from_.off * ( r.thick + 0.5 * r.short * a.z + thrown * slows ) + vec3f( b.y - 0.5, 0, b.z - 0.5 ) * ( 0.12 * since ) - vec3f( 0, sinks * since, 0 ) + sways;
	let fast = from_.off * ( thrown * exp( - since / 0.3 ) ) - vec3f( 0, sinks, 0 );
	let turns = abs( cos( mix( 3.0, 9.0, c.y ) * now.x + 40 * c.z ) );
	let there = smoothstep( 0.0, 0.15, since ) * ( 1 - smoothstep( 0.7 * long, long, since ) );
	motes[ i ] = Speck( at, mix( 2.5e-4, 1.1e-3, a.z * a.z * c.y ), at + fast * now.z, 0.7 * there, vec3f( 0 ), 0.6, 0.35, 0.6 + 6 * pow( turns, 60 ), i, 0 );

}
