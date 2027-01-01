// needs: common.wgsl
// The shapes that hold an energy (Shape.ts), and how it rises and falls (Course.ts). Whatever a shape is, it is told
// here in one way: as lines that run over it, so that any place on it knows where it is, which way is off it and which
// way is along it. All of it lies in one buffer: a few numbers for each event, and what they point to.
struct Form {
	points: u32,      // where the points of its lines begin
	lines: u32,       // how many lines there are, and points to each
	long: u32,
	moments: u32,     // how many times it is told, one moment after the other
	frames: u32,      // where its frames begin, three rows to each: how it stands in the world
	copies: u32,      // how many of it there are, each with frames of its own, and how many those are
	framed: u32,
	round: u32,       // 1: its lines close on themselves
	from_: f32,       // the second of the first frame and the first moment, and how many lie between
	frame: f32,
	moment: f32,
	size: f32,        // how large it is, metres
	flow: vec3f,      // the way its lines go on the whole
	course: u32,      // where its course begins
	lasts: f32,       // how long that is, seconds; from when until when it waits
	holds: f32,
	until: f32,
	goes: f32,        // how much is let go on the whole
	drawn: u32,       // where the lines of its own begin, and how many there are
	draws: u32,
	begins: f32,      // the second the event begins
	comes: f32,       // how much comes on the whole
	lives: bool,      // its moments are the last there were, and which of those it keeps is the oldest (Live.ts)
	first: u32,
}
const FORM = 6u;
/** So many parts a course is reckoned in (Course.ts `PARTS`). */
const MOMENTS = 512u;

@group( 0 ) @binding( 15 ) var<storage, read> forms: array<vec4u>;

fn formOf( n: u32 ) -> Form {

	let a = forms[ n * FORM ];
	let b = forms[ n * FORM + 1 ];
	let c = bitcast<vec4f>( forms[ n * FORM + 2 ] );
	let d = forms[ n * FORM + 3 ];
	let e = bitcast<vec4f>( forms[ n * FORM + 4 ] );
	let g = forms[ n * FORM + 5 ];
	return Form( a.x, a.y, a.z, a.w, b.x, b.y, b.z, b.w & 1, c.x, c.y, c.z, c.w, bitcast<vec3f>( d.xyz ), d.w, e.x, e.y, e.z, e.w, g.x, g.y, bitcast<f32>( g.z ), bitcast<f32>( g.w ), ( b.w & 2 ) > 0, b.w >> 2 );

}

/** A place on a shape: where, which way is off it, and which way is along it; and where it is in the shape's own room, as that is told first. */
struct Spot { at: vec3f, off: vec3f, along: vec3f, own: vec3f }

struct Bead { at: vec3f, off: vec3f }
fn beadOf( n: u32 ) -> Bead { let q = forms[ n ]; return Bead( bitcast<vec3f>( q.xyz ), unfolded( unpack2x16snorm( q.w ) ) ); }

/** Where the points begin that a line has at a moment, by how many moments lie before that. */
fn lineOf( f: Form, line_: u32, m: u32 ) -> u32 { return f.points + ( ( f.first + m ) % f.moments * f.lines + line_ ) * f.long; }

/** How a copy of it stands at a second: three rows, a place in its own room to one in the world. */
fn standing( f: Form, copy: u32, second: f32 ) -> mat3x4f {

	let k = clamp( ( second - f.from_ ) / max( f.frame, 1e-6 ), 0, f32( f.framed - 1 ) );
	let i = u32( k );
	let a = f.frames + ( copy * f.framed + i ) * 3;
	let b = select( a, a + 3, i + 1 < f.framed );
	let t = k - f32( i );
	return mat3x4f( mix( bitcast<vec4f>( forms[ a ] ), bitcast<vec4f>( forms[ b ] ), t ), mix( bitcast<vec4f>( forms[ a + 1 ] ), bitcast<vec4f>( forms[ b + 1 ] ), t ), mix( bitcast<vec4f>( forms[ a + 2 ] ), bitcast<vec4f>( forms[ b + 2 ] ), t ) );

}

/** How long one of its lines is at a second, metres. */
fn longOf( f: Form, line_: u32, copy: u32, second: f32 ) -> f32 {

	let now = standing( f, copy, second );
	let base = lineOf( f, line_, u32( clamp( ( second - f.from_ ) / max( f.moment, 1e-6 ), 0, f32( f.moments - 1 ) ) ) );
	return distance( beadOf( base ).at, beadOf( base + 1 ).at ) * f32( f.long - 1 ) * length( vec3f( now[ 0 ].x, now[ 1 ].x, now[ 2 ].x ) );

}

/** The place on a line, `begins` of the way along it from 0 to 1 and `run` metres on from there, as the shape is at a second. One that leaves an open line at its end goes on the way the lines go. */
fn spotOf( f: Form, line_: u32, begins: f32, run: f32, copy: u32, second: f32 ) -> Spot {

	let now = standing( f, copy, second );
	let large = length( vec3f( now[ 0 ].x, now[ 1 ].x, now[ 2 ].x ) );
	var base = f.points + line_ * f.long;
	var blend = 0.0;
	var next = 0u;
	if ( f.moments > 1 ) {

		let m = clamp( ( second - f.from_ ) / max( f.moment, 1e-6 ), 0, f32( f.moments - 1 ) );
		base = lineOf( f, line_, u32( m ) );
		blend = fract( m );
		next = lineOf( f, line_, min( u32( m ) + 1, f.moments - 1 ) );

	}
	let last = f32( f.long - 1 );
	let long = max( distance( beadOf( base ).at, beadOf( base + 1 ).at ) * last * large, 1e-5 );
	var k = begins + run / long;
	var over = 0.0;
	if ( f.round > 0 ) { k = fract( k ); } else {

		over = max( k - 1, 0 ) + min( k, 0 );
		k = clamp( k, 0, 1 );

	}
	let i = min( u32( k * last ), f.long - 2 );
	let t = k * last - f32( i );
	var a = beadOf( base + i );
	var b = beadOf( base + i + 1 );
	if ( blend > 0 ) {

		let c = beadOf( next + i );
		let d = beadOf( next + i + 1 );
		a = Bead( mix( a.at, c.at, blend ), mix( a.off, c.off, blend ) );
		b = Bead( mix( b.at, d.at, blend ), mix( b.off, d.off, blend ) );

	}
	let at = vec4f( mix( a.at, b.at, t ), 1 );
	var own = at.xyz;
	if ( f.moments > 1 ) { own = mix( beadOf( f.points + line_ * f.long + i ).at, beadOf( f.points + line_ * f.long + i + 1 ).at, t ); }
	let off = mix( a.off, b.off, t );
	let along = b.at - a.at;
	var s = Spot( at * now, normalize( vec4f( off, 0 ) * now ), normalize( vec4f( along, 0 ) * now ), own );
	if ( over != 0 ) {

		// (off something that lives it goes on as it left it)
		if ( ! f.lives ) { s.along = normalize( mix( s.along, normalize( vec4f( f.flow, 0 ) * now ), smoothstep( 0.0, 0.3 * f.size, abs( over ) * long ) ) ); }
		s.at += s.along * ( over * long );

	}
	return s;

}

/** When a share of what comes, or of what goes, is due, seconds since the event began, and how fast it comes or goes just then. */
fn dueAt( f: Form, goes: bool, share: f32 ) -> vec2f {

	let q = bitcast<vec4f>( forms[ f.course + u32( clamp( share, 0, 0.9999 ) * f32( MOMENTS ) ) ] );
	return select( q.xy, q.zw, goes );

}

/** How much there is at a second since the event began, and what part of all that ever comes has come by then. */
fn muchAt( f: Form, since: f32 ) -> vec2f {

	let own = select( select( since - f.until + f.holds, f.holds, since < f.until ), since, since < f.holds );
	if ( own < 0 || own > f.lasts ) { return vec2f( 0, select( 0.0, 1.0, own > 0 ) ); }
	let k = own / f.lasts * f32( MOMENTS );
	let i = min( u32( k ), MOMENTS - 1 );
	return mix( bitcast<vec4f>( forms[ f.course + MOMENTS + i ] ).xy, bitcast<vec4f>( forms[ f.course + MOMENTS + i + 1 ] ).xy, k - f32( i ) );

}
