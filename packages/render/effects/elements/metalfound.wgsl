// needs: common.wgsl, shape.wgsl, power.wgsl, lumps.wgsl, speck.wgsl, metal.wgsl
// Where every scale and every blade is at a second. Those that lie on the shape open and shut as a wave goes by, one after
// the other; blades fly beside it, and roll as a shoal does when it turns. A piece comes in on an arc, faster and faster, and stops dead;
// one that is let go flies on with what speed the shape had, and falls. Behind each blade hangs what light it has just drawn.
struct Found { root: vec3f, wide: f32, ahead: vec3f, long: f32, off: vec3f, shines: f32, blade: f32, shut: f32, lot: f32, bend: f32, sharp: f32, outward: u32, heat: f32, locks: f32, dark: f32, swept: f32, own: u32, more_: f32 }

@group( 0 ) @binding( 0 ) var<uniform> now: Now;
@group( 0 ) @binding( 1 ) var<storage, read> keen: array<Keen>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read> pieces: array<Piece>;
@group( 0 ) @binding( 4 ) var<storage, read_write> found: array<Found>;
@group( 0 ) @binding( 5 ) var<storage, read_write> filings: array<Speck>;
@group( 0 ) @binding( 6 ) var<uniform> edges: array<vec4f, 2>;

/** Metres a second each second: a little less than a stone falls, for steel this thin planes. */
const FALLS = 7.0;
/** How far a scale is tilted that lies over the next one's root, radians. */
const LAPS = 0.09;

/** On what is locked, how far it is from one light that runs over it to the next, metres (metaldrawn.wgsl). */
const BAND = 1.3;

/** What a wave does as it goes by: 0 before and after, 1 at its crest. */
fn crest( phase: f32 ) -> f32 {

	let c = 0.5 + 0.5 * cos( 2 * PI * phase );
	let q = c * c * c;
	return q * q;

}

/** How a piece is held at a second, while the shape has it: where its root is, and which way it lies. `open`: how far it stands off its neighbours. */
struct Held_ { l: Lies, open: f32, crest: f32, outward: vec3f, heat: f32 }
fn heldPiece( k: Keen, f: Form, p: Piece, blade: bool, long: f32, a: vec3f, b: vec3f, second: f32 ) -> Held_ {

	let t = second - f.begins;
	let runs = select( 0, long * ( 0.35 * sin( t * ( 0.5 + 0.6 * a.x ) + 6.3 * a.y ) ), blade );
	var l = heldAt( k, f, p, runs, second );
	let outward = select( l.z, vec3f( 0 ), k.darts > 0 );
	if ( k.darts > 0 ) {

		// (one behind the other on their way, and not all in one front)
		let goes = normalize( l.at - heldAt( k, f, p, runs, second - 0.02 ).at + 1e-5 * l.z );
		let x = normalize( cross( goes, l.y + 0.01 * l.x ) );
		l = Lies( l.at - goes * ( k.away * 2 * a.y ), x, goes * k.heads, cross( x, goes * k.heads ) );

	}
	// (what lies side by side is moved alike: a shoal has places where it is loose, and they wander through it)
	let zone = lumpsAt( l.at * ( 0.24 / max( f.size, 0.1 ) ) + vec3f( 0, 0.05 * t, 0.04 * t ) );
	// (waves run from where the shape heads to its end)
	let phase = p.on * k.waves + t * k.pace + 0.12 * zone.y;
	let high = crest( phase + 0.03 * ( a.x - 0.5 ) );
	// (all that lie side by side turn by the same wave, each a few degrees after the one before it and hardly any on its own: so what light they turn back is one band that goes over them)
	let rolls = sin( 2 * PI * 0.7 * phase );
	// (where a crest goes by a few scrape on one another, each time others: their edges are hot, and soon cold again)
	let scrapes = chances( vec3u( ownOf( p ), 83, u32( floor( phase ) + 64 ) ), 0 ).x;
	let heat = select( 0.0, exp( - 9 * fract( phase ) / max( k.pace, 0.05 ) ), scrapes < mix( 0.08, 0.03, k.darts ) );
	var ahead = l.y * k.heads;
	var side = l.x * k.heads;
	// (toward its end it comes apart, and what is left of it there flies by itself)
	let frays = max( 1 - select( 1 - p.on, p.on, k.heads > 0 ) / max( k.frays, 1e-3 ), 0 );
	l.at += l.z * ( frays * frays * k.away * ( 0.5 + 2.5 * a.z ) ) + side * ( frays * k.away * 2 * ( b.y - 0.5 ) );
	var open = 1.0;
	var tilt: f32;
	var roll: f32;
	if ( k.locks > 0 ) {

		open = 0;
		tilt = 0;
		roll = 0;

	} else if ( blade ) {

		// a shoal: all beside one another, and each rolls a little after the one before it
		roll = 0.75 * rolls + 0.08 * ( b.x - 0.5 );
		tilt = 0.09 + 0.05 * ( b.z - 0.5 ) + 0.1 * sin( 2 * PI * 0.9 * phase + 1 );
		let yaw = 0.14 * ( b.y - 0.5 ) + 0.04 * sin( t * ( 2.1 + b.z ) + 6.3 * b.x );
		ahead = normalize( ahead + side * yaw );
		let off = clamp( 0.3 + 0.9 * zone.x, 0, 1 );
		l.at += l.z * ( 0.012 * f.size + k.away * ( 0.6 * off * off + 0.6 * a.z * a.z ) );

	} else {

		// shut, one lies over the next; as it opens it stands up; and wide open it leaves its place and swims
		open = clamp( k.opens * ( 1 + 2 * zone.x ) + k.swells * high * smoothstep( - 0.55, 0.25, zone.z ), 0, 1 );
		let loose = smoothstep( 0.3, 1.0, open );
		tilt = LAPS + 0.04 * ( a.y - 0.5 ) + 0.06 * sin( 2 * PI * 1.3 * phase ) + open * ( 1 - 0.8 * loose ) * ( 0.55 + 0.15 * a.z );
		roll = 0.05 * ( b.x - 0.5 ) + 0.14 * sin( 2 * PI * 0.9 * phase + 1 ) + loose * ( 0.55 * rolls + 0.1 * ( b.x - 0.5 ) );
		l.at += l.z * ( 0.05 * k.row + loose * k.away * ( 0.1 + 0.9 * a.z * a.z ) ) + ahead * ( loose * long * 1.4 * ( a.x - 0.5 ) ) + side * ( loose * k.wide * 1.6 * ( b.y - 0.5 ) );

	}
	// (what flies straight ahead spins about its way)
	roll += k.darts * 2 * PI * ( t * ( 1.0 + 2.0 * a.z ) + b.x );
	let off = l.z * cos( roll ) + side * sin( roll );
	let up = ahead * cos( tilt ) + off * sin( tilt );
	let faces = normalize( off - up * dot( off, up ) );
	// (told from its root on; it lies about its middle)
	return Held_( Lies( l.at - up * ( 0.5 * long ), cross( up, faces ), up, faces ), open, high, outward, heat );

}

/** All of one piece at a second; it is 0 wide where there is none of it. */
fn pieceAt( p: Piece, k: Keen, second: f32 ) -> Found {

	var none: Found;
	let f = formOf( k.form );
	let e = powers[ k.form ];
	let blade = isBlade( p );
	let who = vec3u( ownOf( p ), 81, e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	let since = second - f.begins;

	// how large it is: of blades few are long
	var long = 2.2 * k.row * p.size * mix( 0.94, 1.1, a.x );
	var wide = 0.6 * k.wide * p.size * f32( p.of_ >> 24 ) / 255;
	if ( k.locks > 0 ) { long = 2.2 * k.row; }
	if ( blade ) {

		long = k.blade * mix( 0.6, 1, a.y );
		wide = long * mix( 0.055, 0.085, a.x );

	}

	// when it comes, and when it goes: one after the other along the shape, a few out of turn
	let turn_ = clamp( mix( p.on, c.x, select( select( 0.22, 0.6, blade ), 0.0, k.locks > 0 ) ), 0, 1 );
	if ( c.z < 0.75 * ( 1 - select( 1 - p.on, p.on, k.heads > 0 ) / max( k.frays, 1e-3 ) ) ) { return none; }
	var due = - 1e3;
	if ( f.comes > 0.02 ) { due = dueAt( f, false, turn_ * 0.999 ).x; }
	var ends = 1e6;
	if ( f.goes > 0.02 ) { ends = dueAt( f, true, clamp( mix( p.on, c.y, 0.5 ), 0, 0.999 ) ).x; }
	let comes = ( since - due ) / k.arrives + 1;
	let gone = since - ends;
	if ( comes <= 0 || gone >= k.lives ) { return none; }

	var h = heldPiece( k, f, p, blade, long, a, b, select( second, f.begins + ends, gone > 0 ) );
	// (what swims is slim, as a fish is; what lies shut has to cover)
	if ( ! blade ) { let loose = smoothstep( 0.3, 1.0, h.open ); wide *= 1 - 0.45 * loose; long *= 1 + 0.35 * loose; }
	var shines = 0.4 + 0.9 * h.crest;
	var heat = h.heat;
	if ( comes < 1 && gone <= 0 ) {

		// on its way in: along the shape and down onto it
		let left = 1 - pow( comes, 2.3 );
		let from_ = ( h.l.y * ( - 0.75 ) + h.l.z * ( 0.35 + 0.5 * b.z ) + h.l.x * ( 0.9 * ( c.z - 0.5 ) ) ) * ( k.reach * ( 0.6 + 0.4 * a.z ) );
		h.l.at += round_( from_, h.l.y, 1.6 * left ) * left;
		let tumbles = left * ( 2 + 5 * a.z );
		h.l = Lies( h.l.at, round_( h.l.x, h.l.y, tumbles ), h.l.y, round_( h.l.z, h.l.y, tumbles ) );
		wide *= smoothstep( 0.0, 0.3, comes );
		long *= smoothstep( 0.0, 0.2, comes );
		heat = 0;
		h.open = 1;

	} else if ( gone <= 0 ) {

		// (it stops hard: it rings for a moment, and its edge is bright)
		let rests = since - due;
		let ring = 0.22 * exp( - 13 * rests ) * sin( 75 * rests );
		h.l = Lies( h.l.at, h.l.x, h.l.y * cos( ring ) + h.l.z * sin( ring ), h.l.z * cos( ring ) - h.l.y * sin( ring ) );
		heat = max( heat, exp( - 9 * rests ) );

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
		shines = 1 - smoothstep( 0.6, 1.0, old );
		heat = select( 0.0, exp( - 7 * gone ), c.x < 0.4 );
		h.open = 1;

	}
	// (one light runs over all that is locked: here is how far on of it the root of this one is)
	// (and where one band of light goes over scales, here is how far that is from this one, in whole ways)
	var bend = select( 0.3 * ( b.z - 0.5 ), ( p.on * k.way - 0.5 * long ) / BAND - since * k.pace, k.locks > 0 );
	let swept = k.sweeps > 0 && ! blade && k.locks == 0;
	if ( swept ) { bend = p.on / k.upTo + 0.05 * ( b.z - 0.5 ) - since / k.sweeps; }
	return Found( h.l.at, wide, h.l.y, long, h.l.z, shines * k.edge * select( 0.3, 1.0, k.locks > 0 ), select( 0.0, 1.0, blade ), 1 - h.open, a.z, bend, k.sharp, pack4x8snorm( vec4f( h.outward, select( 0.0, 1.0, ! blade && k.blades > 0 ) ) ), heat * k.edge, k.locks * select( 1.0, 2.0, p.on > 0.99 ), smoothstep( 0.0, 0.2, k.dark - fract( a.z * 13.7 ) ), select( 0.0, 1.0, swept ), ownOf( p ), 0 );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= min( arrayLength( &found ), arrayLength( &pieces ) ) ) { return; }
	let p = pieces[ id.x ];
	found[ id.x ] = pieceAt( p, keen[ p.of_ & 255 ], now.time );

}

/** So many pieces to the light behind a blade, and over how long a time it was drawn, seconds. */
const DRAWN_OUT = 6u;
const LASTS = 0.13;

@compute @workgroup_size( 64 ) fn trails( @builtin( global_invocation_id ) id: vec3u ) {

	for ( var i = 0u; i < u32( now.metals ); i ++ ) {

		let k = keen[ i ];
		let begins = k.filings + k.many;
		if ( id.x < begins || id.x >= begins + k.blades * DRAWN_OUT ) { continue; }
		let own = id.x - begins;
		let p = pieces[ k.first + k.scales + own / DRAWN_OUT ];
		let part = f32( own % DRAWN_OUT );
		let step_ = LASTS / f32( DRAWN_OUT );
		let a = pieceAt( p, k, now.time - part * step_ );
		let b = pieceAt( p, k, now.time - ( part + 1 ) * step_ );
		let left = 1 - ( part + 0.5 ) / f32( DRAWN_OUT );
		var out: Speck;
		if ( a.wide > 0 && b.wide > 0 ) { out = Speck( a.root, 0.06 * a.wide * left, b.root, left * left, edges[ 0 ].rgb * k.trail, 0.2, 0, 0, id.x, 0 ); }
		filings[ id.x ] = out;
		return;

	}

}
