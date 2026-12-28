// needs: common.wgsl, shape.wgsl, curled.wgsl, lumps.wgsl, power.wgsl
// What wind is seen by: films of smoke as thin as silk, each of many lines side by side, that go along a shape. Most stay smooth, for
// what is fast is in order. Where the air shears, at the outer edge, they roll up: whirls stand across the way they go, one behind
// the other, and all films that pass one are turned by it.
//
// Nothing is kept from frame to frame and nothing is summed up over time. A whirl here ends at its own edge and turns what is in it by
// an angle that hangs only on how far that is from its middle. Such a turn neither squeezes nor stretches the air
// (every ring in it stays a ring), so where a whirl has turned a film to by a second is written down at once.

/** An energy of wind beside what every energy says (power.wgsl `Power`). */
struct Blowing {
	form: u32,        // which shape holds it, and which energy it is
	first: u32,       // the first of its films, how many stay with the shape, and how many are flung off it as it goes
	many: u32,
	flung: u32,
	rolls: f32,       // how wide its whirls are, from the middle to the edge, metres
	turns: f32,       // how often the middle of one has turned when the film is gone
	thick: f32,       // how much light the thickest lines stop
	gauze: f32,       // and how much what lies between its lines does, over that
	flat_: f32,       // how flat films lie on the shape: 1 flat, 0 every way
	orbits: f32,      // what part of its films go round the shape, not along its lines, and how far those climb for each metre that they go
	climbs: f32,
	leaves: f32,      // how many leaves it carries, and how long the largest is, metres
	leaf: f32,
	dust: f32,        // and how many grains of dust, and how large the largest is, metres
	grit: f32,
	rolled: f32,      // what part of the films go along outside and roll up
	trails: f32,      // how far the tail of a film has come off the shape, over how long the film is
	glows: f32,       // how brightly it shines by itself
	streams: f32,     // how many main streams most films keep to; 0: they are all over it
	mains: f32,       // how many go all along the shape, side by side, broader in line and brighter than the others
	airs: f32,        // what part of the films are the body of air between the others: broad, even and faint
	lies: f32,        // more than 0: what goes round a ball goes round upright, as wide as that is, and so far below its middle, metres
	tips: f32,        // 1: what rolls up does so at the ends of an open shape
	edge: f32,        // how closely lines crowd to the edge of the shape that lies toward its own x, and are bright there: 0 not at all
	low: f32,         // where the shape begins along the way the event goes, metres, and how long it is that way
	tall: f32,
	least: f32,       // how narrow its lines may turn, metres
	bones: f32,       // how many films beside those go along the lines that bear a wing
	path: f32,        // how many seconds of a path the shape is; 0: it is none
}
/** One film as it is just now. */
struct Film {
	form: u32,
	line_: u32,
	copy: u32,
	own: u32,         // a number of its own, another each time it comes again
	begins: f32,      // where on its line it began, 0 to 1, and how far it has gone since, metres
	ahead: f32,
	stands: f32,      // the second whose shape it goes along
	age: f32,         // seconds since it began
	orbits: f32,      // 1: it goes round, not along a line
	climbs: f32,      // round a body: how far it climbs for each metre; where on the way round it is, and how far above that; where the body begins and how tall it is
	phase: f32,
	high: f32,
	low: f32,
	tall: f32,
	lies: f32,        // in a ball: how far below its middle; 0: aslant about it
	even: f32,        // 1: its lines are all alike
	edge: f32,        // more than 0: it hangs back from an edge, and how closely its lines crowd there
	past: f32,        // how far past the end of an open shape it is seen, over how long that is
	beats: f32,       // how much farther than it has gone what one sees run along its lines has, metres
	flies: f32,       // how far it has flown off since it was let go, metres; 0: it stays
	arms: f32,        // and how much farther out its tail goes round, for each turn that it is behind
	much: f32,        // how much of it there is; 0: it is not there
	half: f32,        // half how long it is, and half how broad, metres
	broad: f32,
	lean: f32,        // how far it is turned about the way it goes, radians, from flat on the shape
	slant: f32,       // how far aside a whirl begins on one edge of it from where it begins on the other, metres
	lift: f32,        // how far it is off the shape, and how much farther its tail
	trail: f32,
	winding: f32,     // how far the whirls have turned it, radians
	wide: f32,        // how wide those are
	among: f32,       // where among them its middle is, counted from whirl to whirl, and after how many they are the same again
	round: f32,
	whole: f32,       // how long the way is that it goes along, metres
	gauze: f32,       // how much what lies between its lines stops, over what they do
	rough: f32,       // how far it is from flat before anything turns it, over how wide the whirls are
	frays: f32,       // how much broader it is where an open shape begins: there it goes apart
	glows: f32,       // how brightly it shines by itself
	stout: f32,       // how broad its lines are, over how broad they are in the others
	main_: f32,       // 1: it is one of the few that go all along the shape, and which of them, from - 1 on one side to 1 on the other; 2: it goes along what bears a wing
	strand: f32,
	least: f32,       // how narrow its lines may turn, metres
	parts: f32,       // how far along its way round it leaves that, metres; 0: never
	grows: f32,       // 1: the line that it goes along is a path that is not all gone yet, and what part of that was before the event
	starts: f32,
}

/** Lines of a film from edge to edge, places along each, and places where it is asked how much light falls on it. */
const ROWS = 44u;
const ALONG = 193u;
const ASKED = 16u;

/** How places are strewn over a whirl: closer together toward its middle, where what goes through it is bent the most. */
const STREWN = 1.35;
fn strewn( q: f32, by: f32 ) -> f32 { let i = floor( q ); let w = 2 * ( q - i ) - 1; return i + 0.5 + 0.5 * sign( w ) * pow( abs( w ), by ); }

/** Where along the film one of its places lies, 0 its foot to 1 its head; metres from its middle. */
fn placeAlong( film: Film, x: f32 ) -> f32 {

	let reach = 0.5 * film.half / film.wide;
	let q = mix( strewn( film.among - reach, 1 / STREWN ), strewn( film.among + reach, 1 / STREWN ), x );
	return ( strewn( q, STREWN ) - film.among ) * 2 * film.wide;

}

/** What a whirl does to a place: `d` from its middle, `wide` to its edge. The middle turns the farthest, the edge not at all. */
fn whirled( d: vec2f, wide: f32, turned: f32 ) -> vec2f {

	let q = dot( d, d ) / ( wide * wide );
	if ( q >= 1 ) { return d; }
	let a = turned * ( 1 - q ) * ( 1 - q ) / ( 1 + 5 * q );
	return vec2f( d.x * cos( a ) - d.y * sin( a ), d.x * sin( a ) + d.y * cos( a ) );

}

/** Where a place of the film has been turned to: how far along from its middle, and how far off its own plane. `along`: where it was when it was flat; `across`: - 1 to 1 from edge to edge. */
fn rolled( film: Film, along: f32, across: f32 ) -> vec2f {

	let wide = film.wide;
	let q = film.among + 0.5 * ( along + film.slant * across ) / wide;
	let cell = floor( q );
	// (which whirl it is; the first comes again after the last of a round shape)
	let whirl = vec3u( u32( cell - floor( cell / film.round ) * film.round + 4096 ), film.form, 5 );
	let lot = chances( whirl, 0 );
	let more = chances( whirl, 1 );
	var d = vec2f( ( 2 * ( q - cell ) - 1 ) * wide, 0 );
	// (it is not quite flat to begin with)
	d.y += film.rough * wide * lumpsAt( vec3f( along / wide * 0.055, across * 0.05, f32( film.own % 977 ) * 0.137 ) ).x;
	// a small whirl in each third of a large one, that is carried round by it; and the large one
	let third = clamp( floor( ( d.x / wide + 1 ) * 1.5 ), 0, 2 );
	let small = chances( whirl + vec3u( 0, 0, 1 + u32( third ) ), film.own % 3 );
	let middle = vec2f( ( ( third + 0.5 ) / 1.5 - 1 ) * wide, ( small.x - 0.5 ) * 0.3 * wide );
	d = middle + whirled( d - middle, wide / 3, film.winding * 0.3 * ( small.y - 0.25 ) );
	let far = wide * mix( 0.8, 1, lot.x );
	let off = vec2f( ( lot.y - 0.5 ) * 2 * ( wide - far ), ( more.x - 0.35 ) * 0.7 * far );
	d = off + whirled( d - off, far, film.winding * mix( 0.5, 1.2, lot.z ) * ( 1 - 0.45 * across * across ) );
	return vec2f( ( ( cell + 0.5 - film.among ) * 2 ) * wide - film.slant * across + d.x, d.y );

}

/** How near what goes round a body keeps to its feet, and how much farther out it is for each metre higher, both over how tall that is. */
const TIGHT = 0.08;
const OPENS = 0.17;

/** How much wider what has left a round turns for each metre that it goes, and how much broader a film is then, for each radius of the shape. */
const LOOSENS = 0.6;
const PARTED = 0.5;
fn partedAt( film: Film, run: f32 ) -> f32 { return select( 0.0, max( run - film.parts, 0 ), film.parts > 0 ); }

/** How long a line is, metres; 1 if it is a path that the event has only begun to go; and what part of it lies before that. There is no wind there; and as a line is measured by its first piece (shape.wgsl `longOf`), which may be far off then, it is held to be as long as it will be when it is all gone. `path`: how many seconds of the way it is, 0: it is no path. */
fn goneOf( f: Form, line_: u32, copy: u32, second: f32, path: f32 ) -> vec3f {

	let part = select( 1.0, ( second - f.begins ) / max( path, 1e-6 ), path > 0 );
	if ( part >= 1 ) { return vec3f( longOf( f, line_, copy, second ), 0, 0 ); }
	return vec3f( longOf( f, line_, copy, f.begins + path ), 1, clamp( 1 - part, 0, 0.99 ) );

}

/** The place on a line so many metres from where a film began on it. */
fn placeOn( film: Film, f: Form, line_: u32, run: f32 ) -> Spot {

	if ( film.grows == 0 ) { return spotOf( f, line_, film.begins, run, film.copy, film.stands ); }
	let k = film.begins + run / film.whole;
	let on = clamp( k, 0, 1 );
	return spotOf( f, line_, on, ( k - on ) * film.whole, film.copy, film.stands );

}

/** A place on the way of a film, so many metres from where that began: along a line of its shape; or round what it goes round. */
fn wayAt( film: Film, f: Form, e: Power, run: f32 ) -> Spot {

	if ( film.main_ == 1 ) {

		// Down the middle of what the lines go round, side by side: they draw apart a little where it bends, and close again.
		let across = ( film.line_ + f.lines / 2 ) % f.lines;
		var at = vec3f( 0 );
		var ways: array<vec3f, 3>;
		for ( var i = 0; i < 3; i ++ ) {

			let by = run + f32( i - 1 ) * 0.3 * f.size;
			let a = placeOn( film, f, film.line_, by );
			let b = placeOn( film, f, across, by );
			at += select( 0.25, 0.5, i == 1 ) * 0.5 * ( a.at + b.at );
			ways[ i ] = normalize( a.along + b.along + vec3f( 0, 1e-5, 0 ) );

		}
		let way = normalize( ways[ 0 ] + 2 * ways[ 1 ] + ways[ 2 ] );
		let bends = min( length( ways[ 2 ] - ways[ 0 ] ) / 0.6, 1.5 );
		let side = normalize( cross( way, select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( way.y ) > 0.95 ) ) );
		let out = normalize( side + 0.8 * cross( side, way ) );
		// (and each strays a little as it goes)
		let strays = 0.1 * f.size * lumpsAt( vec3f( ( run - film.beats ) * 0.22, film.strand * 0.61, film.stands * 0.1 ) ).xy;
		return Spot( at + out * ( film.strand * f.size * ( 0.06 + 0.12 * bends + 0.12 * youngOf( film ) ) + strays.x ) + cross( way, out ) * strays.y, out, way, vec3f( 0 ) );

	}

	if ( film.orbits == 0 ) {

		var s = placeOn( film, f, film.line_, run );
		if ( f.round > 0 ) { return s; }
		// (what is fast cuts corners)
		let a = placeOn( film, f, film.line_, run - 0.3 * f.size );
		let b = placeOn( film, f, film.line_, run + 0.3 * f.size );
		s.at = 0.25 * ( a.at + 2 * s.at + b.at );
		s.off = normalize( a.off + 2 * s.off + b.off );
		s.along = normalize( a.along + 2 * s.along + b.along );
		return s;

	}
	let now = standing( f, film.copy, film.stands );
	let middle = vec3f( now[ 0 ].w, now[ 1 ].w, now[ 2 ].w );
	let axis = axisOf( e, film.lies );
	if ( f.round == 0 ) {

		// Round a body: one way that winds up it from its feet, wider and wider.
		let high = film.climbs * ( film.begins * film.whole + run );
		let far = max( TIGHT * film.tall + OPENS * high, 0.5 * TIGHT * film.tall );
		let a = film.phase + log( far / ( TIGHT * film.tall ) ) / ( OPENS * film.climbs );
		let x = normalize( cross( axis, select( vec3f( 0, 0, 1 ), vec3f( 1, 0, 0 ), abs( axis.z ) > 0.8 ) ) );
		let z = cross( axis, x );
		let off = x * cos( a ) + z * sin( a );
		return Spot( middle + axis * ( film.low + high + film.high ) + off * far, off, normalize( z * cos( a ) - x * sin( a ) + axis * film.climbs + off * ( OPENS * film.climbs ) ), vec3f( 0 ) );

	}
	// In a ball: round and round, always as far from its middle.
	var s = spotOf( f, film.line_, film.begins, 0, film.copy, film.stands );
	let out = s.at - middle;
	var high = dot( out, axis );
	var aside = out - axis * high;
	if ( film.lies > 0 ) {

		// (on the ground: all as far out as the farthest, for there is the front of it)
		aside *= length( out ) / max( length( aside ), 1e-6 );
		high = 0.12 * abs( high ) - film.lies;

	}
	let far = roundAt( length( aside ), f );
	let parted = partedAt( film, run ) / far;
	if ( parted > 0 ) {

		// It leaves the round the way it was going, and turns less and less: how wide it turns grows evenly as it goes, which is a
		// logarithmic spiral.
		let from_ = film.parts / far;
		let wide = length( aside );
		let out0 = ( aside * cos( from_ ) + cross( axis, aside ) * sin( from_ ) ) / wide;
		let on = cross( axis, out0 );
		let w = 1 + LOOSENS * parted;
		let turned = log( w ) / LOOSENS;
		let p = vec2f( w * cos( turned ) - 1, w * sin( turned ) );
		s.at = middle + axis * high + out0 * wide + ( on * ( p.x + p.y / LOOSENS ) - out0 * ( p.y - p.x / LOOSENS ) ) * ( wide * LOOSENS / ( 1 + LOOSENS * LOOSENS ) );
		s.along = on * cos( turned ) - out0 * sin( turned );
		s.off = normalize( cross( s.along, axis ) * wide + axis * high );
		return s;

	}
	let a = run / far;
	// (it winds inward: so its tail stands off as an arm, and one sees which way it turns)
	let arm = select( 1.0, - 0.35, film.lies > 0 ) * film.arms * pow( min( max( film.ahead + 0.6 * film.half - run, 0 ) / far, 9 ), 1.25 );
	let round = ( aside * cos( a ) + cross( axis, aside ) * sin( a ) ) * max( 1 + arm, 0.3 );
	s.at = middle + axis * ( high * ( 1 - 0.35 * clamp( arm, 0, 1 ) ) ) + round;
	s.off = normalize( round + axis * high );
	s.along = normalize( cross( axis, round ) );
	return s;

}
/** How far is once round in a ball, over a full turn: at its middle it turns as one, farther out more and more slowly. */
fn roundAt( aside: f32, f: Form ) -> f32 { return sqrt( aside * aside + 0.36 * f.size * f.size ); }

/** What such films go round: the way the event goes; in most balls aslant, so that one sees into them. */
fn axisOf( e: Power, lies: f32 ) -> vec3f { return normalize( e.toward + select( 1.4, 0.0, lies > 0 ) * ( chances( vec3u( 83, 1, e.seed ), 0 ) - 0.5 ) ); }

/** How long something went along with a shape that moves, of so many seconds that it is there: after that it is left where it is. */
fn clung( age: f32, clings: f32 ) -> f32 { return select( clings * ( 1 - exp( - age / clings ) ), age, clings > 1e3 ); }

/** Which of the lines a film goes along, or which way round a body, 0 to 1: most films keep to the main streams, close together in their middle and loose at their edges. */
fn gathered( b: Blowing, lot: vec2f ) -> f32 {

	if ( b.streams == 0 || lot.y > 0.9 ) { return lot.x; }
	let k = floor( lot.x * b.streams );
	let aside = 2 * ( lot.x * b.streams - k ) - 1;
	return fract( ( k + 0.5 + 0.24 * aside * abs( aside ) ) / b.streams );

}

/** How far along an open shape a place of it is, 0 where that begins to 1: along what of it is gone, if it is a path. */
fn wentOf( film: Film, along: f32 ) -> f32 { return ( film.begins + ( film.ahead + along ) / film.whole - film.starts ) / ( 1 - film.starts ); }

/** 1 while a path has only begun, 0 when it is all gone. */
fn youngOf( film: Film ) -> f32 { return smoothstep( 0.0, 0.3, film.starts ); }

/** How much of a main strand there is at a place of it: the most in its middle, and it runs out into a hair at both ends; of one that bears a wing the most at the shoulder. */
fn swellOf( film: Film, along: f32 ) -> f32 {

	if ( film.main_ == 0 ) { return 1; }
	let went = clamp( wentOf( film, along ), 0.0, 1.0 );
	return select( max( sin( PI * went ), 0.0 ), 1 - went * went, film.main_ == 2 );

}

/** How narrow a line of a film turns at a place of it, metres: the circle through three places of it. They are not so close that a ripple of no height counts, nor, along a line of a shape, one of the corners between the pieces that it is made of. */
fn turnsAt( film: Film, e: Power, along: f32, across: f32 ) -> f32 {

	let pieces = select( film.whole / f32( formOf( film.form ).long - 1 ), 0.0, film.orbits > 0 || film.rough > 0.1 );
	let by = min( max( 0.3 * film.least, pieces ), 0.5 * film.half );
	let middle = clamp( along, by - film.half, film.half - by );
	let a = filmAt( film, e, middle - by, across );
	let b = filmAt( film, e, middle, across );
	let c = filmAt( film, e, middle + by, across );
	return distance( a, b ) * distance( b, c ) * distance( a, c ) / max( 2 * length( cross( b - a, c - a ) ), 1e-9 );

}

/** Where a place of a film is in the world. */
fn filmAt( film: Film, e: Power, along: f32, across: f32 ) -> vec3f {

	let f = formOf( film.form );
	let to = rolled( film, along, across );
	let run = film.ahead + to.x;
	let s = wayAt( film, f, e, run );
	let side = cross( s.along, s.off );
	let c = cos( film.lean );
	let l = sin( film.lean );
	let over = side * c + s.off * l;
	let up = s.off * c - side * l;
	// (where the air is fast its lines lie close together: it is drawn in and let out again on its way)
	let drawn = 1 + 0.6 * lumpsAt( vec3f( ( film.begins * 7.31 + run ) * 0.16, f32( film.line_ ) * 0.071, film.stands * 0.04 ) ).y;
	// (what is thrown off is what has been there the longest: its tail)
	let behind = clamp( 0.5 - 0.5 * along / film.half, 0, 1 );
	let apart = 1 + film.frays * ( 1 - smoothstep( 0.0, 0.45, wentOf( film, along ) ) );
	var aside = across * film.broad * drawn * apart * mix( 0.1, 1, swellOf( film, along ) ) * ( 1 + PARTED * partedAt( film, run ) / f.size );
	var stands = film.lift + film.trail * behind * behind;
	// (from an edge it hangs back: that cuts, and what comes off it is left behind)
	if ( film.edge > 0 ) {

		aside = ( across - 1 ) * film.broad * drawn;
		stands = - stands;

	}
	var at = s.at + over * aside + up * to.y + s.off * stands;
	// (what is let go flies on the way it was going, and eddies take hold of it)
	let loose = film.flies > 0;
	if ( loose ) { at += normalize( s.along + 0.35 * s.off ) * film.flies; }
	let wide = max( min( f.size, 1.6 ), select( 0.0, 6 * film.least, loose ) );
	let q = at - f.flow * ( e.runs * film.age );
	at += curled( q / ( 1.3 * wide ) + vec3f( 0, 0.21 * film.stands, 0 ) ) * ( 0.17 * select( e.curls, 1.2, loose ) * wide * ( 1 - exp( - 1.6 * film.age / sqrt( wide ) ) ) );
	return at;

}
