// needs: common.wgsl, shape.wgsl, power.wgsl, lumps.wgsl, metal.wgsl
// Where every scale and every blade is at a second. Those that lie on the shape open and shut as a wave goes by, one after
// the other; blades fly beside it, and roll as a shoal does when it turns. A piece comes in on an arc, faster and faster, and stops dead;
// one that is let go flies on with what speed the shape had, and falls.
struct Found { root: vec3f, wide: f32, ahead: vec3f, long: f32, off: vec3f, shines: f32, blade: f32, shut: f32, lot: f32, bend: f32 }

@group( 0 ) @binding( 0 ) var<uniform> now: Now;
@group( 0 ) @binding( 1 ) var<storage, read> keen: array<Keen>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> pieces: array<Piece>;
@group( 0 ) @binding( 4 ) var<storage, read_write> found: array<Found>;

/** Metres a second each second: a little less than a stone falls, for steel this thin planes. */
const FALLS = 7.0;
/** How far a scale is tilted that lies over the next one's root, radians. */
const LAPS = 0.09;

/** What a wave does as it goes by: 0 before and after, 1 at its crest. */
fn crest( phase: f32 ) -> f32 {

	let c = 0.5 + 0.5 * cos( 2 * PI * phase );
	let q = c * c * c;
	return q * q;

}

/** How a piece is held at a second, while the shape has it: where its root is, and which way it lies. `open`: how far it stands off its neighbours. */
struct Held_ { l: Lies, open: f32, crest: f32 }
fn heldPiece( k: Keen, f: Form, p: Piece, blade: bool, long: f32, a: vec3f, b: vec3f, second: f32 ) -> Held_ {

	let t = second - f.begins;
	let runs = select( 0, long * ( 0.35 * sin( t * ( 0.5 + 0.6 * a.x ) + 6.3 * a.y ) ), blade );
	var l = heldAt( k, f, p, runs, second );
	let uneven_ = lumpsAt( l.at * ( 0.22 / max( f.size, 0.1 ) ) + vec3f( 0, 0.07 * t, 0.05 * t ) );
	// (waves run from where the shape heads to its end)
	let phase = p.on * k.waves + t * k.pace + 0.12 * uneven_.y;
	let high = crest( phase + 0.05 * ( a.x - 0.5 ) );
	var ahead = l.y * k.heads;
	var off = l.z;
	var side = l.x * k.heads;
	var open: f32;
	if ( blade ) {

		// a shoal: all beside one another, and each rolls a little after the one before it
		open = 1;
		let roll = 0.75 * sin( 2 * PI * ( phase * 0.7 ) + 0.9 * a.z ) + 0.5 * ( b.x - 0.5 );
		off = l.z * cos( roll ) + side * sin( roll );
		let yaw = 0.14 * ( b.y - 0.5 ) + 0.05 * sin( t * ( 2.1 + b.z ) + 6.3 * b.x );
		ahead = normalize( ahead + side * yaw + l.z * ( 0.12 * ( b.z - 0.5 ) ) );
		l.at += l.z * ( k.away * ( 0.12 + 0.88 * a.z * a.z ) ) + side * ( 0.3 * k.away * ( b.x - 0.5 ) );

	} else {

		open = clamp( k.opens * ( 1 + 0.9 * uneven_.x ) + k.swells * high * smoothstep( - 0.55, 0.25, uneven_.z ), 0, 1 );
		let tilt = LAPS + 0.05 * ( a.y - 0.5 ) + 0.05 * sin( 2 * PI * 2.3 * phase ) + open * ( 0.35 + 0.65 * a.z );
		let roll = ( 0.04 + 0.5 * open ) * ( b.x - 0.5 ) + 0.05 * sin( 2 * PI * 1.7 * phase + 1 );
		off = l.z * cos( roll ) + side * sin( roll );
		let up = ahead * cos( tilt ) + off * sin( tilt );
		off = off * cos( tilt ) - ahead * sin( tilt );
		l.at += l.z * ( 0.05 * k.row + open * open * k.row * ( 0.1 + 0.9 * b.y ) );
		ahead = up;

	}
	// (told from its root on; it lies about its middle)
	l.at -= ahead * ( 0.5 * long );
	return Held_( Lies( l.at, cross( ahead, off ), ahead, off ), open, high );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &found ) ) { return; }
	found[ id.x ].wide = 0;
	if ( id.x >= arrayLength( &pieces ) ) { return; }
	let p = pieces[ id.x ];
	let k = keen[ p.of_ & 255 ];
	let f = formOf( k.form );
	let e = powers[ k.form ];
	let own = id.x - k.first;
	let blade = own >= k.scales;
	let who = vec3u( p.lot, 81, e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let since = now.time - f.begins;

	// how large it is: of blades few are long
	var long = 2.2 * k.row * p.size * mix( 0.94, 1.1, a.x );
	var wide = 0.62 * k.wide * p.size;
	if ( blade ) {

		long = k.blade * mix( 0.38, 1, a.y * a.y );
		wide = long * mix( 0.05, 0.085, a.x );

	}

	// when it comes, and when it goes: one after the other along the shape, a few out of turn
	let turn_ = clamp( mix( p.on, c.x, select( 0.22, 0.6, blade ) ), 0, 1 );
	var due = - 1e3;
	if ( f.comes > 0.02 ) { due = dueAt( f, false, turn_ * 0.999 ).x; }
	var ends = 1e6;
	if ( f.goes > 0.02 ) { ends = dueAt( f, true, clamp( mix( p.on, c.y, 0.5 ), 0, 0.999 ) ).x; }
	let comes = ( since - due ) / k.arrives + 1;
	let gone = since - ends;
	if ( comes <= 0 || gone >= k.lives ) { return; }

	var h = heldPiece( k, f, p, blade, long, a, b, select( now.time, f.begins + ends, gone > 0 ) );
	var shines = 0.35 + 0.9 * h.crest;
	if ( comes < 1 && gone <= 0 ) {

		// on its way in: along the shape and down onto it
		let left = 1 - pow( comes, 2.3 );
		let from_ = ( h.l.y * ( - 0.75 ) + h.l.z * ( 0.35 + 0.5 * b.z ) + h.l.x * ( 0.9 * ( c.z - 0.5 ) ) ) * ( k.reach * ( 0.6 + 0.4 * a.z ) );
		h.l.at += round_( from_, h.l.y, 1.6 * left ) * left;
		let tumbles = left * ( 2 + 5 * a.z );
		h.l = Lies( h.l.at, round_( h.l.x, h.l.y, tumbles ), h.l.y, round_( h.l.z, h.l.y, tumbles ) );
		wide *= smoothstep( 0.0, 0.3, comes );
		long *= smoothstep( 0.0, 0.2, comes );
		shines = 0.6 + left;
		h.open = 1;

	} else if ( gone <= 0 ) {

		// (it stops hard: it rings for a moment, and its edge is bright)
		let rests = since - due;
		let ring = 0.22 * exp( - 13 * rests ) * sin( 75 * rests );
		h.l = Lies( h.l.at, h.l.x, h.l.y * cos( ring ) + h.l.z * sin( ring ), h.l.z * cos( ring ) - h.l.y * sin( ring ) );
		shines += 2.5 * exp( - 8 * rests );

	} else {

		let before = heldAt( k, f, p, 0, f.begins + ends - 0.01 );
		let after = heldAt( k, f, p, 0, f.begins + ends + 0.01 );
		let fast = ( after.at - before.at ) / 0.02 + ( h.l.z * ( 0.35 + 0.65 * a.z ) + h.l.y * ( 0.9 * ( b.y - 0.2 ) ) + h.l.x * ( 0.8 * ( b.z - 0.5 ) ) ) * k.throws;
		h.l.at += h.l.y * ( 0.5 * long ) + fast * ( ( 1 - exp( - 1.1 * gone ) ) / 1.1 ) - vec3f( 0, 0.5 * FALLS * gone * gone, 0 );
		let axis = normalize( h.l.x + 0.7 * ( vec3f( c.x, c.y, a.y ) - 0.5 ) );
		let by = gone * mix( 3.0, 13.0, c.z );
		h.l = Lies( h.l.at, round_( h.l.x, axis, by ), round_( h.l.y, axis, by ), round_( h.l.z, axis, by ) );
		// it is ground away to a line of light, and that goes out
		let old = gone / k.lives;
		wide *= 1 - smoothstep( 0.2, 0.95, old );
		long *= 1 - 0.6 * smoothstep( 0.6, 1.0, old );
		h.l.at -= h.l.y * ( 0.5 * long );
		shines = ( 0.6 + 2 * exp( - 6 * gone ) ) * ( 1 - smoothstep( 0.6, 1.0, old ) );
		h.open = 1;

	}
	found[ id.x ] = Found( h.l.at, wide, h.l.y, long, h.l.z, shines * k.edge, select( 0.0, 1.0, blade ), 1 - h.open, a.z, 0.35 * ( b.z - 0.5 ) );

}
