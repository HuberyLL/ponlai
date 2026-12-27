// needs: common.wgsl, floor.wgsl, breeze.wgsl, air.wgsl, curled.wgsl, worn.wgsl, shape.wgsl, events.wgsl
// How what an event lets go flies: one law for all of it, from smoke to clods. Air holds back what goes
// through it, small and light things at once, large and heavy ones hardly; so the first go where the air goes,
// and the others where they were thrown. What a thing is made of and how large it is says all of that.
//
// Where one is now is found by flying it from where it was let go, in steps that are the same at every
// asking: it does not matter which picture was drawn before, and any air will do.
struct Release {
	at: vec3f,        // the middle of where it comes from
	wide: f32,        // and how far round that, metres
	toward: vec3f,    // the way it is thrown
	high: f32,        // how far it comes from along that way, up and down
	begins: f32,      // from which second on it is let go
	ends: f32,        // and until which
	lives: f32,       // how long one is there, seconds
	spreads: f32,     // how fast it begins farther and farther from the middle, metres a second; 0: everywhere at once
	finest: f32,      // how large they are, across, metres
	coarsest: f32,
	law: f32,         // how many more there are of the small ones: as the size to the power of less this
	dense: f32,       // kilograms to a cubic metre; 0: it is light alone, and stays where it was left
	slow: f32,        // how fast they are thrown, metres a second
	fast: f32,
	opens: f32,       // how far to all sides: 0 one way, 0.5 over half of all ways, 1 over all
	shows: f32,       // of what is seen as points: how much one hides, square metres, as it stands for others too, 0: no more than itself; of a cloud's parcel: three times its volume, cubic metres
	white: vec3f,     // what part of the light on it it turns back
	ahead: f32,       // and how far ahead, one that light goes through
	glows: vec3f,     // what it sends to the eye itself when it is let go
	fades: f32,       // how long until a third of that is left, seconds
	hot: f32,         // how hot it is then, kelvin; 0: it does not glow with heat
	cools: f32,       // how long one of a millimetre takes to cool to two thirds of that, seconds
	bounces: f32,     // how much of its speed is left after it has struck the ground; below 0: nothing holds it up
	lies: f32,        // how long it lies where it has landed, seconds
	soft: f32,        // over what part of its width its edge fades
	sways: f32,       // how far one that is flat swings to and fro as it falls, metres
	over: f32,        // smaller ones than this let nothing go in their turn
	burr: f32,        // how many hairs one is made of; 0: it is a grain
	seed: u32,
	first: u32,       // where they begin among all, and how many there are
	count: u32,
	each: u32,        // how many come from one of its parent's
	parent: i32,      // whose flight they come from; below 0: they come from the event itself
	when: u32,        // as that one flies, lands or ends (below)
	places: vec2u,    // they come from these places by chance: the first of them, and how many; none: from `at`
	round: f32,       // how round one is: 1 a drop, 0 a splinter
	frays: f32,       // how far a line is torn to and fro that it draws, metres: lightning is
	clots: f32,       // in how many clots it is let go, 0: each its own way
	clan: u32,        // what all sizes of one release have in common: the same clots
	last: vec3f,      // what it still sends to the eye when the rest of what it shone with has faded
	burns: f32,       // how long one of a millimetre burns before it cools, seconds
	half_: vec3f,     // how far a piece goes from its middle along its own axes, over its size
	spare: f32,
	single: vec3f,    // what part of the light a single grain turns back: more than a heap of them
	grain: f32,       // how large single grains are, metres: what is larger is a lump of them
	form: u32,        // the event's shape (shape.wgsl)
	leaves: u32,      // more than 0: they come off that shape, as long as its energy stays there or as that goes
	along: f32,       // what part of their speed goes along the shape, not off it
	wears: f32,       // 1: each leaves as the place it lies on wears away
}
const STAYING = 1u;
const GOING = 2u;
const FLIES = 1u;
const LANDS = 2u;
const ROOM = 3u;      // they hang in a room without end, of which that round `at` is shown
const TRACES = 4u;    // they lie one after another along its way and are drawn as one line
const PASSES = 5u;    // as that one flies, but from the ground under it

/** One that flies: where it is, how fast, how large, from where and when it was let go and how long it has been there; `struck`: the second it first met the ground, and `hit` where; `landed`: the second it came to rest; none: `NEVER`. */
struct Grain { at: vec3f, size: f32, goes: vec3f, born: f32, began: vec3f, age: f32, hit: vec3f, struck: f32, landed: f32, there: bool }
const NEVER = 1e9;

const GRAVITY = 9.81;
/** Kilograms to a cubic metre of air, and how thick it flows, square metres a second. */
const AIR_DENSE = 1.2;
const AIR_THICK = 1.5e-5;

/** How the air takes hold of a thing: how fast it falls in the end, metres a second (below 0: it rises; Ferguson and Church, A Simple Universal Equation for Grain
 * Settling Velocity, 2004), and what part of its speed against the air it loses in a second, at any speed (y) and more for each metre a second (z), which is what large things feel. */
fn settles( size: f32, dense: f32, round: f32 ) -> vec3f {

	let over = dense / AIR_DENSE - 1;
	let small = 18 * AIR_THICK;
	let large = sqrt( 0.75 * mix( 1, 0.4, round ) * abs( over ) * GRAVITY * size * size * size );
	// (such that it falls so fast in the end; what weighs no more than the air is held as well as anything)
	let more = min( large * ( small + large ) / max( abs( over ) * GRAVITY * pow( size, 4 ), 1e-20 ), 3 / size );
	return vec3f( over * GRAVITY * size * size / ( small + large ), vec2f( small / ( size * size ), more ) * ( AIR_DENSE / max( dense, 1e-3 ) ) );

}

/** So many steps a flight has; the first are the shortest, for that is when it changes most. */
const STEPS = 40u;
fn stepAt( i: u32, lives: f32 ) -> f32 { let k = f32( i ) / f32( STEPS ); return lives * k * k; }

/** What a change of speed that dies away at a rate comes to after so many seconds: in speed, and in way. (Where the air hardly holds, by its series: the difference of two numbers that are nearly the same would be lost.) */
fn held( rate: f32, long: f32 ) -> vec2f {

	let k = rate * long;
	if ( k < 0.03 ) { return vec2f( long * ( 1 - 0.5 * k + k * k / 6 ), long * long * ( 0.5 - k / 6 + k * k / 24 ) ); }
	let left = exp( - k );
	return vec2f( ( 1 - left ) / rate, ( k - 1 + left ) / ( rate * rate ) );

}

/** How high the crumbs of the ground stand, metres. */
const CRUMBS = 0.006;
/** The way the ground faces where a thing strikes it: what is no larger than its crumbs meets most of them on the side it comes from, and is thrown up by them; so does blown sand hop on and on. */
fn uneven( up: vec3f, strikes: vec3f, size: f32, at: vec3f ) -> vec3f {

	let lot = chances( vec3u( bitcast<u32>( at.x ), bitcast<u32>( at.z ), bitcast<u32>( size ) ), 0 );
	let steep = 0.6 * CRUMBS / ( CRUMBS + size ) * lot.x;
	let along = strikes - up * dot( strikes, up );
	let from_ = - along / max( length( along ), 1e-4 );
	return normalize( up + from_ * steep + cross( up, from_ ) * ( 0.4 * ( lot.y - 0.5 ) * steep ) );

}

/** Flies one on until a second, from where it was let go. `at`: where, `goes`: how fast. */
fn flown( r: Release, at: vec3f, goes: vec3f, size: f32, born: f32, until: f32 ) -> Grain {

	var g = Grain( at, size, goes, born, at, until - born, at, NEVER, NEVER, true );
	// (light alone weighs nothing, and no air carries it)
	if ( r.dense <= 0 ) { return g; }
	let fall = settles( size, r.dense, r.round );
	let pull = GRAVITY * abs( 1 - AIR_DENSE / max( r.dense, 1e-3 ) );
	for ( var i = 0u; i < STEPS; i ++ ) {

		let from_ = stepAt( i, r.lives );
		if ( from_ >= g.age ) { break; }
		let long = min( stepAt( i + 1, r.lives ), g.age ) - from_;
		// (the air is asked halfway: so a flight runs on smoothly from step to step)
		let half = g.at + g.goes * min( 0.5 * long, 0.5 / max( fall.y + fall.z * length( g.goes ), 1e-3 ) );
		let air = airAt( half, born + from_ + 0.5 * long );
		let aside = g.goes - air;
		let slows = min( fall.y + fall.z * length( aside ), 1e4 );
		let turns = - aside * slows - vec3f( 0, sign( fall.x ) * pull, 0 );      // how its speed begins to change
		let run = held( slows, long );
		let to = g.at + g.goes * long + turns * run.y;
		if ( r.bounces >= 0 ) {

			// (one that starts in the ground and comes out of it does not strike it)
			let under = to.y - floorAt( to ) - 0.5 * size;
			if ( under < 0 && under < g.at.y - floorAt( g.at ) - 0.5 * size ) {

				// it strikes the ground within this step: when, then where, and how it goes on
				var low = 0.0;
				var part = 1.0;
				var there = to;
				for ( var h = 0; h < 7; h ++ ) {

					let middle = 0.5 * ( low + part );
					there = g.at + g.goes * ( middle * long ) + turns * held( slows, middle * long ).y;
					if ( there.y - floorAt( there ) < 0.5 * size ) { part = middle; } else { low = middle; }

				}
				let short = part * long;
				let runs = held( slows, short );
				there = g.at + g.goes * short + turns * runs.y;
				there.y = floorAt( there ) + 0.5 * size;
				let strikes = g.goes + turns * runs.x;
				let up = uneven( floorNormal( there, max( 2 * size, 0.03 ) ), strikes, size, there );
				if ( g.struck == NEVER ) {

					g.struck = born + from_ + short;
					g.hit = vec3f( there.x, floorAt( there ), there.z );

				}
				let into = dot( strikes, up );
				let away = ( strikes - up * into ) * ( 0.25 + 0.6 * r.bounces ) - up * ( into * r.bounces );
				if ( - into * r.bounces < 0.35 || r.bounces == 0 ) {

					// (what is left of its speed lets it slide a little way)
					g.landed = born + from_ + short;
					let slid = min( g.age - from_ - short, 0.4 );
					g.at = there + ( strikes - up * into ) * ( ( 0.02 + 0.12 * r.bounces ) * ( 1 - exp( - slid / 0.1 ) ) );
					g.at.y = floorAt( g.at ) + 0.4 * size;
					g.goes = vec3f( 0 );
					return g;

				}
				let rest = long - short;
				g.goes = away - vec3f( 0, pull * rest, 0 );
				g.at = there + away * rest - vec3f( 0, 0.5 * pull * rest * rest, 0 );
				g.at.y = max( g.at.y, floorAt( g.at ) + 0.5 * size );
				continue;

			}

		}
		g.goes += turns * run.x;
		g.at = to;

	}
	return g;

}

/** Three axes, the first of which goes a given way. */
fn about( way: vec3f ) -> mat3x3f {

	let aside = normalize( cross( select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( way.y ) > 0.9 ), way ) );
	return mat3x3f( way, aside, cross( way, aside ) );

}

/** How large the one is that chance picks out so: small ones are more. */
fn sized( r: Release, by: f32 ) -> f32 {

	if ( r.coarsest <= r.finest * 1.001 ) { return r.finest; }
	if ( abs( r.law ) < 1e-3 ) { return r.finest * pow( r.coarsest / r.finest, by ); }
	return pow( mix( pow( r.finest, - r.law ), pow( r.coarsest, - r.law ), by ), - 1 / r.law );

}

/** Lets one go: number `i` of a release, as it is at a second. `at` and `born`: where and when the event is, or what it comes from. */
fn letGo( r: Release, i: u32, at: vec3f, wide: f32, begins: f32, time: f32 ) -> Grain {

	var g = Grain( at, 0, vec3f( 0 ), 0, at, - 1, at, NEVER, NEVER, false );
	var own = chances( vec3u( i, 1, r.seed ), 0 );
	// (what lay side by side goes side by side: some clots hold more than others)
	let clot = u32( pow( own.y, 1.5 ) * r.clots );
	if ( r.clots > 0 ) { own.x = fract( chances( vec3u( clot, 5, r.clan ), 0 ).x + 0.1 / r.lives * ( own.x - 0.5 ) ); }
	// one that is let go again and again, as long as the event lasts, or once
	let again = r.ends - begins > r.lives;
	var turn = 0.0;
	if ( again ) {

		turn = floor( ( time - begins ) / r.lives + own.x );
		g.born = begins + ( turn - own.x ) * r.lives;
		if ( g.born < begins || g.born > r.ends ) { return g; }

	} else { g.born = begins + own.x * max( r.ends - begins, 0 ); }
	let who = vec3u( i, 2 + u32( turn ), r.seed );
	let lot = chances( who, 1 );
	var more = chances( who, 2 );
	var last = chances( who, 3 );
	var fast = mix( r.slow, r.fast, last.z * last.z );
	if ( r.clots > 0 ) {

		// a clot has one way and one speed, begins on its own side, and is drawn out along its way as it goes: its hind part is slower
		let its = chances( vec3u( clot, 6 + u32( turn ), r.clan ), 0 );
		let strays = vec2f( more.x, last.x ) - 0.5;
		fast = mix( r.slow, r.fast, its.z * its.z ) * mix( 0.3, 1.05, last.z );
		more = vec3f( its.x + 0.09 * strays.x, 0.3 + 0.7 * more.y, more.z );
		last = vec3f( clamp( 0.2 + 0.8 * its.y + 0.14 * strays.y, 0, 1 ), its.x + 0.09 * strays.x, 0 );

	}
	g.size = sized( r, lot.x );
	if ( r.leaves > 0 ) {

		// it comes off a shape, with the speed that this has itself
		let f = formOf( r.form );
		let line_ = min( u32( more.x * f32( f.lines ) ), f.lines - 1 );
		let copy = min( u32( more.z * f32( f.copies ) ), f.copies - 1 );
		if ( r.leaves == GOING ) {

			let share = select( own.x, wornAt( spotOf( f, line_, more.y, 0, copy, f.begins ).own ), r.wears > 0 );
			let due = dueAt( f, true, share );
			g.born = f.begins + due.x;
			fast *= pow( max( due.y, 0.05 ), 0.4 );

		} else if ( muchAt( f, g.born - f.begins ).x <= chances( who, 4 ).x ) { return g; }
		let p = spotOf( f, line_, more.y, 0, copy, g.born );
		let before = spotOf( f, line_, more.y, 0, copy, g.born - 0.02 );
		let y = 2 * last.x - 1;
		let any = vec3f( sqrt( 1 - y * y ) * cos( 2 * PI * last.y ), y, sqrt( 1 - y * y ) * sin( 2 * PI * last.y ) );
		g.at = p.at + p.off * ( 0.5 * g.size );
		g.goes = normalize( mix( p.off, p.along, r.along ) + r.opens * any ) * fast + ( p.at - before.at ) * 50;
		g.age = time - g.born;
		g.there = g.age >= 0 && g.age < r.lives;
		return g;

	}
	let axes = about( r.toward );
	if ( r.when == ROOM ) {

		// (each has its own place in the world; of the rooms side by side that hold it, that one is shown which `at` is in)
		let side = 2 * vec3f( wide, r.high, wide );
		g.at = at + ( fract( ( more * side - at ) / side + 0.5 ) - 0.5 ) * side;

	} else {

		let round = 2 * PI * more.x;
		let out = wide * sqrt( more.y );
		g.at = at + axes[ 1 ] * ( cos( round ) * out ) + axes[ 2 ] * ( sin( round ) * out ) + axes[ 0 ] * ( r.high * ( 2 * more.z - 1 ) * sqrt( 1 - more.y * 0.999 ) );
		// (as high over the ground where it is as the event is over the ground under it, and never in it)
		g.at.y = floorAt( g.at ) + select( abs( g.at.y - floorAt( at ) ), 0, r.when == PASSES );
		if ( r.spreads > 0 ) { g.born += out / r.spreads; }

	}
	let down = 1 - 2 * r.opens * last.x;
	let turned = 2 * PI * last.y;
	let across = sqrt( max( 1 - down * down, 0 ) );
	let way = axes[ 0 ] * down + axes[ 1 ] * ( across * cos( turned ) ) + axes[ 2 ] * ( across * sin( turned ) );
	g.goes = way * fast;
	g.age = time - g.born;
	g.there = g.age >= 0 && g.age < r.lives;
	return g;

}

/** Which of the places one comes from. */
fn placeOf( r: Release, i: u32 ) -> u32 { return r.places.x + min( u32( chances( vec3u( i, 5, r.seed ), 0 ).x * f32( r.places.y ) ), r.places.y - 1 ); }

/** One of a release as it is at a second, wherever it comes from: from the event itself, or from another that flies or has landed, and
 * that one perhaps from a third. `until`: how far it is followed itself, not beyond `time`. */
fn oneOf( n: u32, i: u32, time: f32, until: f32 ) -> Grain {

	const DEEP = 4;
	let none = Grain( vec3f( 0 ), 0, vec3f( 0 ), 0, vec3f( 0 ), - 1, vec3f( 0 ), NEVER, NEVER, false );
	var line: array<vec2u, DEEP>;
	var k = 0;
	line[ 0 ] = vec2u( n, i );
	while ( k < DEEP - 1 && releases[ line[ k ].x ].parent >= 0 ) {

		let r = releases[ line[ k ].x ];
		line[ k + 1 ] = vec2u( u32( r.parent ), line[ k ].y / r.each );
		k ++;

	}
	let first = releases[ line[ k ].x ];
	var at = first.at;
	var wide = first.wide;
	var begins = first.begins;
	if ( first.places.y > 0 ) {

		let place = places[ placeOf( first, line[ k ].y ) ];
		at = place.at;
		wide = place.wide;

	}
	var g = none;
	for ( ; k >= 0; k -- ) {

		let r = releases[ line[ k ].x ];
		let j = line[ k ].y;
		g = letGo( r, j, at, wide, begins, time );
		if ( r.when == FLIES || r.when == PASSES ) {

			g.born = begins;
			g.age = time - begins;
			g.there = g.age >= 0 && g.age < r.lives;

		}
		// (what came of one that was let go once outlasts it)
		if ( ! g.there && ! ( k > 0 && g.age >= r.lives && r.ends - begins <= r.lives ) ) { return g; }
		if ( k == 0 ) {

			if ( until < g.born ) { return none; }
			g = flown( r, g.at, g.goes, g.size, g.born, until );
			if ( r.when == ROOM ) {

				let side = 2 * vec3f( r.wide, r.high, r.wide );
				g.at = at + ( fract( ( g.at - at ) / side + 0.5 ) - 0.5 ) * side;

			}
			return g;

		}
		let next = releases[ line[ k - 1 ].x ];
		if ( g.size < next.over ) { return none; }
		var then_ = time;
		let flying = next.when == FLIES || next.when == PASSES;
		if ( flying ) {

			// (one after another along its way, each at its own moment; and again and again, where it flies for longer than one of them is there)
			let turn = ( f32( line[ k - 1 ].y % next.each ) + chances( vec3u( line[ k - 1 ].y, 7, next.seed ), 0 ).x ) / f32( next.each );
			var flies = r.lives;
			if ( r.bounces >= 0 ) { flies = min( flown( r, g.at, g.goes, g.size, g.born, g.born + r.lives ).struck - g.born, r.lives ); }
			then_ = g.born + turn * flies;
			if ( flies > next.lives ) { then_ = g.born + next.lives * ( floor( ( time - g.born ) / next.lives - turn ) + turn ); }
			if ( then_ < g.born || then_ > time ) { return none; }

		}
		g = flown( r, g.at, g.goes, g.size, g.born, then_ );
		// (what comes of its landing comes where and when it first strikes; what it leaves behind, only as long as it flies)
		if ( ( next.when == LANDS && g.struck > time ) || ( flying && g.landed <= then_ ) ) { return none; }
		begins = select( then_, g.struck, next.when == LANDS );
		at = select( g.at, g.hit, next.when == LANDS );
		wide = next.wide;

	}
	return g;

}

/** How far a line is torn aside so far along: straight from kink to kink, and each stretch torn again, half as far. */
fn torn( along: f32, who: vec2u ) -> vec3f {

	var by = vec3f( 0 );
	var much = 1.0;
	var often = 1.0;
	for ( var o = 0u; o < 6; o ++ ) {

		let q = along * often;
		let i = u32( q );
		by += much * ( mix( chances( vec3u( i, who.x * 8 + o, who.y ), 0 ), chances( vec3u( i + 1, who.x * 8 + o, who.y ), 0 ), fract( q ) ) - 0.5 );
		much *= 0.55;
		often *= 2;

	}
	return by * min( along * 4, 1 );

}

/** Where what grain `j` of its parent's left behind so long ago is by now: it lay on that one's way, and has gone with the air since. */
fn traceAt( r: Release, j: u32, ago: f32, time: f32 ) -> Grain {

	var was = oneOf( u32( r.parent ), j, time, time - ago );
	if ( ! was.there ) { return was; }
	if ( r.frays > 0 ) { was.at += torn( distance( was.at, was.began ) / ( 3 * r.frays ), vec2u( j, releases[ r.parent ].seed ) ) * r.frays; }
	return flown( r, was.at, vec3f( 0 ), r.finest, time - ago, time );

}

/** How much of it is there: it comes and goes gently, and what has landed lies for a while. */
fn thereOf( r: Release, g: Grain, time: f32 ) -> f32 {

	let comes = smoothstep( 0.0, min( 0.02 * r.lives, 0.3 ), g.age + 0.004 );
	let goes = 1 - smoothstep( 0.7, 1.0, g.age / r.lives );
	return comes * goes * ( 1 - smoothstep( 0.7 * r.lies, r.lies, time - g.landed ) );

}
