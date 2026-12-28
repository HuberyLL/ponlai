// needs: common.wgsl, floor.wgsl, shape.wgsl, power.wgsl, lumps.wgsl, speck.wgsl, ice.wgsl, icefern.wgsl
// Where ice grows on a shape, and when. What has its turn when goes by where it is, so that a front of ice creeps over the
// shape, and each grows by jerks: it waits, and shoots on.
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
