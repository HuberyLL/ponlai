// needs: common.wgsl, shape.wgsl, curled.wgsl, power.wgsl, waterknots.wgsl, water.wgsl
// Water that winds round somebody: a few streams that come in over the ground, go up round the legs and the trunk, and end on
// an arm and at the shoulders. Each goes along a sleeve (WaterWays.ts), a skin that stands some way off the body and whose
// lines wind; there it wanders, so that two are now far apart and now one, with a curtain of water between them.

/** Each point of the sleeves: beside which point of the shape it lies, and where, along that one's line, off it and to the side; or that it lies on the ground (WaterWays.ts `Sleeves`). */
@group( 0 ) @binding( 5 ) var<storage, read> sleeves: array<vec4f>;
const ROUND = 16u;
const LONG = 128u;
const SLEEVES = 2u;

/** A point of a sleeve as the body is at one of its moments, in the shape's own room. */
fn sleeved( f: Form, n: u32, moment: u32 ) -> vec3f {

	let q = sleeves[ n ];
	let base = f.points + moment * f.lines * f.long + u32( select( q.x, - 1 - q.x, q.x < 0 ) );
	let a = beadOf( base );
	if ( q.x < 0 ) { return vec3f( a.at.x + q.y, q.z, a.at.z + q.w ); }
	let along = normalize( beadOf( base + 1 ).at - a.at );
	let up = normalize( a.off - along * dot( a.off, along ) );
	return a.at + along * q.y + up * q.z + cross( along, up ) * q.w;

}

/** The middle of the head then, and how far it is from there to its top, metres. */
fn headAt( w: Poured, f: Form, second: f32 ) -> vec4f {

	let n = w.sleeve + SLEEVES * ROUND * LONG;
	let moment = u32( clamp( ( second - f.from_ ) / max( f.moment, 1e-6 ), 0, f32( f.moments - 1 ) ) );
	let stands = standing( f, 0, second );
	let middle = vec4f( sleeved( f, n, moment ), 1 ) * stands;
	return vec4f( middle, distance( middle, vec4f( beadOf( f.points + moment * f.lines * f.long + u32( sleeves[ n ].x ) ).at, 1 ) * stands ) );

}

/** A place on one of an energy's sleeves, so far round it and along it, both from 0 to 1, and which way is off that. */
struct On { at: vec3f, off: vec3f }
fn sleeveAt( w: Poured, f: Form, which: u32, round_: f32, along: f32, copy: u32, second: f32 ) -> On {

	let r = fract( round_ ) * f32( ROUND );
	let l = clamp( along, 0, 1 ) * f32( LONG - 1 );
	let i = u32( r ) % ROUND;
	let k = min( u32( l ), LONG - 2 );
	let first = w.sleeve + which * ROUND * LONG;
	let m = clamp( ( second - f.from_ ) / max( f.moment, 1e-6 ), 0, f32( f.moments - 1 ) );
	var p: array<vec3f, 4>;
	for ( var c = 0u; c < 4; c ++ ) {

		let n = first + ( i + c / 2 ) % ROUND * LONG + k + c % 2;
		p[ c ] = sleeved( f, n, u32( m ) );
		if ( fract( m ) > 0 && u32( m ) + 1 < f.moments ) { p[ c ] = mix( p[ c ], sleeved( f, n, u32( m ) + 1 ), fract( m ) ); }

	}
	let stands = standing( f, copy, second );
	let u = fract( r );
	let v = l - f32( k );
	let at = mix( mix( p[ 0 ], p[ 1 ], v ), mix( p[ 2 ], p[ 3 ], v ), u );
	let off = cross( mix( p[ 2 ] - p[ 0 ], p[ 3 ] - p[ 1 ], v ), mix( p[ 1 ] - p[ 0 ], p[ 3 ] - p[ 2 ], u ) );
	return On( vec4f( at, 1 ) * stands, normalize( vec4f( off, 0 ) * stands ) );

}

/** How long the way of a stream is, metres. */
fn wound( w: Poured, f: Form, stream: u32, copy: u32, second: f32 ) -> f32 {

	let now = standing( f, copy, second );
	return select( w.far, w.farther, stream % 2 == 1 ) * length( vec3f( now[ 0 ].x, now[ 1 ].x, now[ 2 ].x ) );

}

/** Smooth ups and downs along something, - 1 to 1. */
fn wanders( x: f32, own: f32 ) -> f32 { return 0.6 * sin( 2 * PI * ( x + own ) ) + 0.4 * sin( 2 * PI * ( 1.93 * x + 2.7 * own ) + 1.3 * sin( 2 * PI * ( 0.71 * x - own ) ) ); }

/** How far round its sleeve a stream is, `x` metres on. The third goes with the first and is now beside it and now across from it, and so the fourth with the second. */
fn roundOf( e: Power, stream: u32, x: f32, since: f32 ) -> f32 {

	let a = chances( vec3u( stream % 2, 111, e.seed ), 0 );
	let own = a.x + 0.1 * wanders( 0.23 * x - 0.24 * since, a.y );
	if ( stream < 2 ) { return own; }
	let b = chances( vec3u( stream, 111, e.seed ), 1 );
	return own + 0.04 + 0.4 * smoothstep( - 0.35, 0.75, wanders( 0.2 * x - 0.27 * since, b.y ) );

}

/** A place in the middle of a stream: where, which way is off the body and which way the stream goes there; how far along it is, 0 to 1, and how long it is, metres. */
struct Coil { at: vec3f, off: vec3f, goes: vec3f, along: f32, far: f32 }
fn coilAt( w: Poured, e: Power, f: Form, stream: u32, x: f32, copy: u32, second: f32 ) -> Coil {

	const STEP = 0.025;
	let far = wound( w, f, stream, copy, second );
	let since = second - f.begins;
	let k = clamp( x, 0, far );
	var p: array<On, 3>;
	for ( var i = 0u; i < 3; i ++ ) { let y = k + ( f32( i ) - 1 ) * STEP; p[ i ] = sleeveAt( w, f, stream % 2, roundOf( e, stream, y, since ), y / far, copy, second ); }
	// (now nearer to the body and now farther off, and most where it turns fastest)
	let lifts = 0.035 * f.size * wanders( 0.55 * k - 0.6 * since, 0.37 * f32( stream ) );
	let goes = normalize( p[ 2 ].at - p[ 0 ].at );
	return Coil( p[ 1 ].at + p[ 1 ].off * lifts + goes * ( x - k ), p[ 1 ].off, goes, k / far, far );

}

/** Half how thick a stream is there, and how much farther it goes to its sides: here a rope as thick as an arm, there one of two fingers, and there a film as broad as a hand; all that runs along with the water. The first is the thickest, and all get thinner toward their ends, which are drawn out to a point. */
fn sectionOf( w: Poured, e: Power, stream: u32, x: f32, along: f32, since: f32 ) -> vec2f {

	let own = 0.27 * f32( stream );
	let ran = x - e.runs * since;
	let lumps = clamp( 0.66 + 0.55 * w.swells * ( 0.6 * wanders( 0.9 * ran, 0.21 + own ) + 0.4 * wanders( 2.3 * ran - 0.8 * since, 0.43 + own ) ), 0.34, 1.2 );
	let large = array( 1.0, 0.85, 0.55, 0.5 )[ min( stream, 3 ) ] * mix( 1.1, 0.75, along ) * smoothstep( 0.0, 0.13, along ) * smoothstep( 1.0, 0.86, along );
	let flat_ = smoothstep( 0.1, 0.6, wanders( 0.52 * ran + 0.12 * since, 0.63 + own ) );
	return vec2f( w.thick * lumps * mix( 1, 0.22, flat_ ), w.broad * mix( 0.75, 1.25, lumps ) * flat_ ) * large;

}

/** What part of a stream has come by then at a place on its way: its head climbs, and what goes with it is not there before. */
fn reached( f: Form, along: f32, since: f32 ) -> f32 { return select( 1.0, smoothstep( 0.0, 0.16, since - dueAt( f, false, clamp( along, 0, 1 ) ).x ), f.comes > 0.02 ); }

/** What `wayOf` is for it: a place on the skin of a stream, for a line of the shape. */
fn onCoil( w: Poured, e: Power, f: Form, line_: u32, along: f32, run: f32, copy: u32, second: f32 ) -> Spot {

	let stream = line_ % w.bodies;
	let x = along * wound( w, f, stream, copy, second ) + run;
	let c = coilAt( w, e, f, stream, x, copy, second );
	let turn = 2 * PI * ( 0.618034 * f32( line_ ) + 0.5 * w.twists * x );
	let side = cross( c.goes, c.off );
	let section = sectionOf( w, e, stream, x, c.along, second - f.begins );
	return Spot( c.at + c.off * ( cos( turn ) * section.x ) + side * ( sin( turn ) * ( section.x + section.y ) ), c.off * cos( turn ) + side * sin( turn ), c.goes, c.off );

}

/** Knot `n` of a stream. */
fn streamAt( w: Poured, e: Power, f: Form, stream: u32, n: u32 ) -> Knot {

	let since = now.time - f.begins;
	let along = ( f32( n ) - 0.5 ) / f32( w.parts * PIECES );
	let l = lifeOf( f, clamp( along, 0, 1 ), 0, NEVER, NEVER, 1.1 );
	if ( l.left <= 0 ) { return NOTHING; }
	let held = min( since, l.lets );
	let loose = max( since - l.lets, 0 );
	let second = f.begins + held;
	let far = wound( w, f, stream, 0, second );
	let x = along * far;
	let c = coilAt( w, e, f, stream, x, 0, second );
	let ran = x - e.runs * held;
	let first = curled( vec3f( ran, 3.7 * f32( stream ), 0.5 * held ) / w.eddy );
	let second_ = curled( vec3f( 2.3 * ran, 7.7 * f32( stream ), 0.9 * held ) / w.eddy + 5.3 );
	let section = sectionOf( w, e, stream, x, c.along, held );
	var wide = section.x * smoothstep( 0.0, 0.35, l.came ) * sqrt( l.left );
	var broad = section.y * smoothstep( 0.0, 0.5, l.came );
	var at = c.at + w.sways * ( first + 0.5 * second_ );
	// (it lies on the body where it is broad, and stands up from it a little to one side and to the other)
	let turned = 0.55 * first.y + 0.5 * wanders( 0.4 * ran, 0.3 * f32( stream ) );
	var side = cross( c.goes, c.off ) * cos( turned ) + c.off * sin( turned );
	var parted = 0.8 * smoothstep( 0.95, 1.0, c.along );
	if ( loose > 0 ) {

		// it has lost what bore it, here sooner and there later: it hangs down in folds, is drawn out, tears, and lies on the ground for a moment
		let falls = max( loose - 0.13 * clamp( 0.5 + 0.7 * first.x + 0.5 * second_.y, 0, 1 ), 0 );
		let was = coilAt( w, e, f, stream, x - 0.02 * e.runs, 0, second - 0.02 );
		at += ( ( c.at - was.at ) * ( w.keeps / 0.02 ) + 0.4 * e.lifts * ( second_ + 0.4 * c.off ) ) * loose - vec3f( 0, 4.9 * w.weighs * falls * falls, 0 );
		parted = max( parted, 0.95 * smoothstep( 0.15, 0.55, loose + 0.15 * first.z ) );
		wide *= mix( 1, 0.7, smoothstep( 0.0, 0.5, loose ) );
		broad *= smoothstep( 0.25, 0.0, loose );
		let floor_ = standsAt( f, 0, now.time ).y - w.lands + 0.012;
		if ( w.lands > 0 && at.y < floor_ ) {

			// (so long it has lain there)
			let lain = ( floor_ - at.y ) / max( 9.8 * w.weighs * falls, 1 );
			let left = smoothstep( 0.3, 0.05, lain );
			at.y = floor_;
			broad = 1.6 * wide * sqrt( left ) * smoothstep( 0.0, 0.05, lain );
			wide *= 0.4 * left;
			side = normalize( vec3f( c.goes.z, 0, - c.goes.x ) + vec3f( 1e-5, 0, 0 ) );
			parted *= smoothstep( 0.05, 0.0, lain );

		}

	}
	let pull = pullAt( w, e, f, stream, along, 0, 0, second );
	return Knot( at, wide, side, broad, 4 * x / ( APART * w.thick ), parted, w.froths * broken( pull, c.off, first.z + 0.5 * second_.z ), 0.1 * w.airs * smoothstep( - 0.2, 0.9, second_.y ), ran, w.ripples + 0.5 * smoothstep( 0.0, 0.15, loose ), 0, PIERCED );

}

/** The curtain between a stream and the one that goes with it: it is there where the two are near to one another, and its rims are in them. */
fn curtainAt( w: Poured, e: Power, f: Form, own: u32, n: u32 ) -> Knot {

	let since = now.time - f.begins;
	let along = ( f32( n ) - 0.5 ) / f32( w.parts * PIECES );
	let l = lifeOf( f, clamp( along, 0, 1 ), 0, NEVER, NEVER, 0.15 );
	if ( l.left <= 0 || since > l.lets ) { return NOTHING; }
	let far = wound( w, f, own, 0, now.time );
	let x = along * far;
	let one = coilAt( w, e, f, own, x, 0, now.time );
	let two = coilAt( w, e, f, own + 2, x, 0, now.time );
	let wide = distance( one.at, two.at );
	let ran = x - e.runs * since;
	let near = smoothstep( 0.3, 0.2, wide / f.size + 0.05 * wanders( 1.7 * ran, 0.6 ) ) * smoothstep( 0.05, 0.12, along ) * smoothstep( 0.95, 0.88, along ) * smoothstep( 0.3, 0.8, l.came );
	let off = normalize( one.off + two.off );
	let first = curled( vec3f( ran, 11.3, 0.6 * since ) / w.eddy );
	return Knot( mix( one.at, two.at, 0.5 ) + off * ( 0.12 * wide * near ) + 0.6 * w.sways * first, 0.9 * w.fine * near, normalize( two.at - one.at + vec3f( 0, 1e-5, 0 ) ), 0.5 * wide * sqrt( near ), 0, 0, 0.6 * w.froths * smoothstep( 0.0, 0.8, first.y ) * near, 0, ran, w.ripples, 0, PIERCED );

}
