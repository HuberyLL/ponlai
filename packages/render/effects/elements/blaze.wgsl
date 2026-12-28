// needs: common.wgsl, floor.wgsl, shape.wgsl, curled.wgsl, power.wgsl, speck.wgsl, blazetold.wgsl
// Where every tongue of a blaze is at a second. Its middle line is what one place of a shape has let go in a short while, as a thread
// is (../threads.wgsl): its tip left first and has gone farthest. Round that lies its skin, and the eddies draw both out of their way,
// so that the skin folds.
//
// Nothing is kept from picture to picture: where a place is follows from the second alone.
@group( 0 ) @binding( 0 ) var<storage, read_write> places: array<Place>;
@group( 0 ) @binding( 1 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 2 ) var<storage, read> tongues: array<Tongue>;
@group( 0 ) @binding( 3 ) var<uniform> now: vec4f;      // x: the second; yzw: where the wind carries what is light, metres a second
@group( 0 ) @binding( 4 ) var<storage, read_write> skins: array<Skin>;
@group( 0 ) @binding( 5 ) var<storage, read_write> airs: array<Speck>;
@group( 0 ) @binding( 7 ) var<storage, read> burnings: array<Burning>;
@group( 0 ) @binding( 8 ) var<storage, read_write> drawnOut: array<vec4f>;      // the places on its threads, w: how hot; less than 0: there is nothing of it
@group( 0 ) @binding( 6 ) var<uniform> smokes: vec4f;   // x: the first tongue that is smoke; y: how many are

/** A way by chance, evenly to all sides. */
fn anyWay( lot: vec2f ) -> vec3f {

	let y = 2 * lot.x - 1;
	let a = 2 * PI * lot.y;
	return vec3f( sqrt( max( 1 - y * y, 0 ) ) * cos( a ), y, sqrt( max( 1 - y * y, 0 ) ) * sin( a ) );

}

/** How far eddies have drawn a place out of its way after so many seconds (as in ../threads.wgsl): small ones at once and a little, large ones later and far. */
fn eddied( widest: f32, q: vec3f, age: f32, frays: f32 ) -> vec3f {

	var by = vec3f( 0 );
	var wide = widest;
	var much = 1.0;
	for ( var o = 0u; o < 5; o ++ ) {

		// (what is eight times as small turns over in a quarter of the time: Kolmogorov, 1941)
		let turns = 1.1 * pow( wide, - 0.667 );
		by += ( much * wide * ( 1 - exp( - age * turns ) ) ) * curled( q / wide + vec3f( 0.31, - 0.17, 0.23 ) * ( 0.3 * turns * now.x + 7.7 * f32( o ) ) );
		wide *= 0.47;
		much *= mix( 0.45, 1, frays );

	}
	return 0.17 * by;

}

/** How far what is hot has gone up after so many seconds: faster and faster, until the air holds it back. */
fn risen( e: Power, age: f32 ) -> f32 {

	let slow = FASTEST / max( e.rises, 1e-3 );
	return FASTEST * ( age - slow * ( 1 - exp( - age / slow ) ) );

}
/** So many of what is thrown go together. */
const CLAN = 5u;
/** The fastest that hot air goes up, metres a second. */
const FASTEST = 1.6;

/** How high a place is, past the ground: what would go into that spreads over it and rolls up a little. */
fn overGround( s: Tongue, p: vec3f ) -> f32 {

	var ground = s.ground;
	if ( burnings[ s.which ].hugs > 0 ) { ground = floorAt( p ); }
	let high = p.y - s.ground;
	return ground + 0.375 * high + 0.625 * sqrt( high * high + 0.002 );

}

/** The middle of a ring: where it would be without eddies, where that is in the air that goes along with it; the two ways its ring lies, as long as the ring is wide; how old it is, and what part of its life that is, more than 1 once it has burnt away; how much of it is there, how hot it is, and how many lives its tongue has had. */
struct Middle { at: vec3f, q: vec3f, side: vec3f, up: vec3f, age: f32, part: f32, there: f32, heat: f32, turn: f32 }

/** Ring `x` of the way from a tongue's tip to its foot. */
fn middleOf( e: Power, f: Form, s: Tongue, x: f32 ) -> Middle {

	let first = chances( vec3u( s.own, 21 + s.flow, e.seed ), 0 );
	let share = ( f32( s.own ) + first.x ) / f32( s.many );
	let since = now.x - f.begins;
	var long = e.long * mix( 0.5, 1.5, first.y );
	var life = e.lives * mix( 0.6, 1.4, first.z );
	var turn = 0.0;
	var leaves = 0.0;      // when this ring leaves the shape, or comes to it, seconds since the event began
	var rate = 0.0;
	let smoke = s.flow == SMOKES;
	if ( smoke ) {

		life = 4 * mix( 0.6, 1.4, first.z ) * e.lives;
		long *= 1.6;

	}
	if ( s.flow == STAYS || smoke ) {

		// one after another, as long as there is any of it
		let period = select( OUTLASTS, 1, smoke ) * life + long;
		turn = floor( since / period + first.x );
		leaves = ( turn - first.x ) * period + x * long;

	} else {

		let d = dueAt( f, s.flow == GOES, share );
		rate = d.y;
		if ( s.flow == GOES ) {

			long *= 0.5 / ( 0.6 + 0.4 * rate );
			life *= 1 + 1.6 / ( 1 + rate );

		} else { long = max( 0.6 * long, 0.6 * e.arrives ); }
		leaves = d.x + x * long;

	}
	let who = vec3u( s.own, 41 + s.flow + 8 * u32( max( turn, 0 ) ), e.seed );
	// (lots of one draw with other numbers go along with each other (common.wgsl): these must not, or what is high on a line would be fast, too)
	var a = chances( who, 0 );
	let b = chances( who + vec3u( 0, 4096, 0 ), 0 );
	let c = chances( who + vec3u( 0, 8192, 0 ), 0 );
	let g = chances( who + vec3u( 0, 12288, 0 ), 0 );
	// (what is thrown goes a few together)
	let near = vec3u( s.own / CLAN, 67 + s.flow, e.seed );
	if ( s.flow == GOES ) { a = mix( chances( near, 0 ), a, vec3f( 0, 0.1, 0 ) ); }
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let way = anyWay( b.xy );
	// (what has not left yet lies together where it will leave from: the skin grows out of the shape)
	let age = select( max( since - leaves, 0 ), clamp( leaves - since, 0, e.arrives ), s.flow == COMES );
	// a few are large and many small; pointed at the tip, and narrow at the foot
	let wide = e.broad * mix( 0.4, 1.7, c.x * c.x ) * 2.1 * pow( x, 0.62 ) * pow( 1 - x, 0.5 );
	let flat_ = mix( 0.3, 0.85, g.x );
	// (smoke begins where the flame ends)
	let old = age + select( 0, 0.6 * e.lives, smoke );
	var at = vec3f( 0 );
	var q = vec3f( 0 );
	var goes = vec3f( 0 );      // which way it goes just then
	var off = vec3f( 0 );
	var part = age / life;
	var there = smoothstep( 0.0, 0.05, age );
	// (it burns on for a while, and once it is burnt it soon cools)
	var heat = 1 / ( 1 + pow( age / ( 1.2 * e.cools ), 2.6 ) );
	var grown = mix( 0.55, 1, smoothstep( 0.0, 0.35, part ) );
	if ( s.flow == COMES ) {

		part = age / e.arrives;
		let p = spotOf( f, line_, a.y, 0, copy, now.x );
		let from_ = normalize( 0.8 * p.off + way );
		let round = e.whirls * age;
		let bent = from_ * cos( round ) + cross( e.toward, from_ ) * sin( round ) + e.toward * ( dot( e.toward, from_ ) * ( 1 - cos( round ) ) );
		at = p.at + bent * ( e.reach * mix( 0.35, 1.5, c.y ) * pow( part, 1.5 ) );
		goes = - bent;
		off = p.off;
		q = at;
		heat = 1.0 - 0.8 * part;
		there = smoothstep( 1.0, 0.5, part ) * smoothstep( 0.0, 0.03, age );
		grown = 0.5;

	} else if ( s.flow == GOES ) {

		// it is thrown, the faster the more goes at once, and the air holds it back; a few go one way and at one speed, and curl over to one side
		let loose = smoothstep( 0.8, 3.0, rate );
		let its = chances( near, 1 );
		let more = chances( near + vec3u( 0, 4096, 0 ), 0 );
		let p = spotOf( f, line_, a.y, 0, copy, f.begins + leaves );
		let flies = normalize( mix( p.off, p.along, e.fling ) + 0.5 * anyWay( its.xy ) + 0.22 * way );
		let v = clamp( its.z + 0.3 * ( c.y - 0.5 ), 0, 1 );
		// (its tip goes farther than its foot, or all of it would come to rest in one place)
		let far = e.throws * pow( rate, 0.72 ) * mix( 0.32, 1, v * v ) * mix( 1, mix( 0.6, 0.9, g.y ), x ) * ( 1 - exp( - 2.4 * age ) ) / 2.4;
		let axis = normalize( cross( flies, anyWay( more.xy ) + vec3f( 0.01, 0, 0.02 ) ) );
		let bend = mix( 0.3, 2.2, more.z ) * loose * ( 1 - x ) * min( age / e.lives, 1 );
		at = p.at + ( flies * cos( bend ) + cross( axis, flies ) * sin( bend ) ) * far + vec3f( 0, risen( e, age ), 0 ) + now.yzw * ( age - 1 + exp( - age ) );
		goes = flies * ( 0.2 + e.throws * exp( - 2.4 * age ) ) + vec3f( 0, e.rises * age, 0 );
		off = p.along;
		q = at;
		grown *= mix( 1, mix( 0.6, 3.2, c.z * c.z * c.z ), loose ) * mix( 1, 1.5, loose * min( 2 * part, 1 ) );

	} else {

		// it stays: it runs along the shape and comes off it
		let runs = e.runs * mix( 0.5, 1.5, b.x );
		let run = runs * select( 1, exp( - age / e.lives ), smoke );
		let with_ = f.begins + leaves + old * exp( - old / e.clings );
		let lifts = e.lifts * mix( 0.2, 1.8, c.y );
		let ahead = select( runs * age, runs * e.lives * ( 1.6 - exp( - age / e.lives ) ), smoke );
		let p = spotOf( f, line_, a.y, ahead, copy, with_ );
		at = p.at + p.off * ( 0.01 + lifts * old ) + vec3f( 0, risen( e, old ), 0 ) + now.yzw * ( old - 1 + exp( - old ) );
		goes = p.along * run + p.off * lifts + vec3f( 0, e.rises * age, 0 );
		off = p.off;
		// (the eddies go along with what they are in: up a body, round a ring)
		q = at;
		if ( f.round > 0 ) { q = spotOf( f, line_, a.y, ahead - e.runs * since, copy, with_ ).at + ( at - p.at ); } else { q -= f.flow * ( e.runs * since ); }
		let much = muchAt( f, leaves ).x;
		there *= sqrt( much );
		grown *= mix( 0.5, 1, much );
		if ( burnings[ s.which ].hugs > 0 ) {

			// (what burns on the ground is not thrown: it goes out in one place after the other, and is low where it is last)
			let patch_ = chances( vec3u( line_ / 4, 61, e.seed ), 0 ).x;
			there *= smoothstep( 0.0, 0.15, much - 0.8 * patch_ );

		}
		let ages = burnings[ s.which ].ages;
		if ( ages != 0 && f.round == 0 ) {

			// (what an open line has let go long ago is cooler, burns away sooner and has gaps)
			let on = clamp( a.y + ahead / longOf( f, line_, copy, with_ ), 0, 1 );
			let older = max( ages * ( 1 - on ), - ages * on );
			// (where it ends in a tip its tongues get smaller toward that, down to threads)
			grown *= select( 1, mix( 1.8, 0.5, on ), ages < 0 );
			heat *= 1 - 0.32 * older;
			part *= 1 + 0.3 * older;
			there *= step( 0.35 * min( older * older, 1 ), g.y );

		}
		if ( smoke ) {

			heat = 0;
			grown = 1.6 + 2 * part;
			there *= smoothstep( 0.0, 0.25, part );

		}

	}
	let along = normalize( goes + vec3f( 0, 1e-5, 0 ) );
	let across = cross( along, off );
	let side = select( normalize( cross( along, vec3f( 0.6, 0.1, 0.8 ) ) ), across / max( length( across ), 1e-6 ), length( across ) > 1e-3 );
	return Middle( at, q, side * ( wide * grown ), cross( side, along ) * ( wide * grown * flat_ ), old, part, there, heat, turn );

}

// (in groups of 256: with fewer in each, one bird that is let go needs more groups than WebGPU takes at once)
@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= u32( smokes.x + smokes.y ) * ROUND * LONG ) { return; }
	let s = tongues[ id.x / ( ROUND * LONG ) ];
	let k = id.x % ( ROUND * LONG );
	let x = f32( k / ROUND ) / f32( LONG - 1 );
	let turned = 2 * PI * f32( k % ROUND ) / f32( ROUND );
	let e = powers[ s.power ];
	let m = middleOf( e, formOf( e.form ), s, x );
	let ring = m.side * cos( turned ) + m.up * sin( turned );
	var at = m.at + ring;
	if ( m.part < 1 ) { at += eddied( s.eddy, m.q + ring, m.age, e.frays ) * e.curls; }
	at.y = overGround( s, at );
	places[ id.x ] = Place( at, min( m.heat, 1 ) + 2 * ( max( m.turn, 0 ) % LIVES ) );
	skins[ id.x ].there = pack2x16float( vec2f( m.there, m.part ) );

}

/** Threads that the tip of a tongue is drawn out into: torn off, they go on a hand's breadth, break and are dark. */
@compute @workgroup_size( 64 ) fn strands( @builtin( global_invocation_id ) id: vec3u ) {

	let line_ = id.x / DRAWN;
	let s = tongues[ line_ / STRANDS ];
	let e = powers[ s.power ];
	let along = f32( id.x % DRAWN ) / f32( DRAWN - 1 );
	let first = chances( vec3u( s.own * STRANDS + line_ % STRANDS, 71 + s.flow, e.seed ), 0 );
	let m = middleOf( e, formOf( e.form ), s, 0.3 * first.x + drawnFar( burnings[ s.which ].combed ) * along );
	let own = vec2u( s.own * STRANDS + line_ % STRANDS, e.seed + 97 * u32( max( m.turn, 0 ) ) + 7 * s.flow );
	let lot = chances( vec3u( own, 71 ), 0 );
	let part = m.part / OUTLASTS;
	// (it breaks where it is weakest)
	let knots = along * mix( 1.5, 4, lot.y );
	let weak = mix( chances( vec3u( own, 80 + u32( knots ) ), 0 ).x, chances( vec3u( own, 81 + u32( knots ) ), 0 ).x, smoothstep( 0.0, 1.0, fract( knots ) ) );
	let holds = m.there * smoothstep( 0.0, 0.3, weak - 1.4 * part + 0.45 ) * smoothstep( 0.0, 0.15, along ) * smoothstep( 1.0, 0.7, along ) * smoothstep( 1.0, 0.7, part );
	var out = vec4f( m.at, - 1 );
	if ( holds > 0 && part < 1 ) {

		let turned = 2 * PI * lot.x + 2.5 * ( lot.z - 0.5 ) * along;
		let ring = ( m.side * cos( turned ) + m.up * sin( turned ) ) * ( 1 + m.part * m.part * lot.z );
		out = vec4f( m.at + ring + eddied( s.eddy, m.q + ring, m.age, 0.75 * e.frays ) * e.curls, m.heat * holds );
		out.y = overGround( s, out.xyz );

	}
	drawnOut[ id.x ] = out;

}

/** Asks what light falls on each tongue of smoke: a speck in the middle of it (Specks.ts), which the light then lights. */
@compute @workgroup_size( 64 ) fn asks( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &airs ) ) { return; }
	var out: Speck;
	let which = u32( smokes.x ) + id.x;
	if ( id.x < u32( smokes.y ) ) {

		let k = which * ( ROUND * LONG ) + LONG / 2 * ROUND;
		let at = 0.5 * ( places[ k ].at + places[ k + ROUND / 2 ].at );
		out = Speck( at, 1e-3, at, 1, vec3f( 0 ), 1, 0.55, 0.45, id.x, 0 );

	}
	airs[ id.x ] = out;

}

/** Which way the skin faces at each of its places, once all are found. */
@compute @workgroup_size( 256 ) fn faced( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= u32( smokes.x + smokes.y ) * ROUND * LONG ) { return; }
	let first = id.x / ( ROUND * LONG ) * ( ROUND * LONG );
	let i = id.x % ROUND;
	let j = id.x % ( ROUND * LONG ) / ROUND;
	let round = places[ first + j * ROUND + ( i + 1 ) % ROUND ].at - places[ first + j * ROUND + ( i + ROUND - 1 ) % ROUND ].at;
	let along = places[ first + min( j + 1, LONG - 1 ) * ROUND + i ].at - places[ first + ( max( j, 1 ) - 1 ) * ROUND + i ].at;
	let n = cross( round, along );
	skins[ id.x ].faces = faceOf( select( vec3f( 0, 1, 0 ), n / max( length( n ), 1e-12 ), length( n ) > 1e-12 ) );

}
