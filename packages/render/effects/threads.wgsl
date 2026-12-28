// needs: common.wgsl, shape.wgsl, curled.wgsl, volume.wgsl, power.wgsl
// The threads an energy is seen as. One thread is what one place of a shape lets go in a short while, as smoke comes off
// a stick: its foot has just left, its head has gone with the air for as long as it is there. Those side by side
// leave side by side and are drawn apart by the same eddies, so they fold like silk.
//
// Nothing is kept from picture to picture: where a bit is follows from the second alone.
@group( 0 ) @binding( 0 ) var<storage, read_write> bits: array<Bit>;
@group( 0 ) @binding( 1 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 2 ) var<storage, read> skeins: array<Skein>;
@group( 0 ) @binding( 3 ) var<uniform> now: vec4f;      // x: the second; yzw: where the wind carries what is light, metres a second

/** A way by chance, evenly to all sides. */
fn anyWay( lot: vec2f ) -> vec3f {

	let y = 2 * lot.x - 1;
	let a = 2 * PI * lot.y;
	return vec3f( sqrt( max( 1 - y * y, 0 ) ) * cos( a ), y, sqrt( max( 1 - y * y, 0 ) ) * sin( a ) );

}

/** How far eddies have drawn a bit out of its way after so many seconds: small ones at once and a little, large ones later and far. `q`: where it is in the air that goes along with it; `frays`: how much of what the small ones do to smoke they do to it: what they leave alone stays smooth, as silk. */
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

/** Straight from kink to kink, and each stretch torn again, half as far. */
fn torn( along: f32, who: vec2u ) -> vec3f {

	var by = vec3f( 0 );
	var much = 1.0;
	var often = 1.0;
	for ( var o = 0u; o < 7; o ++ ) {

		let q = along * often;
		let i = u32( q );
		by += much * ( mix( chances( vec3u( i, who.x * 8 + o, who.y ), 0 ), chances( vec3u( i + 1, who.x * 8 + o, who.y ), 0 ), fract( q ) ) - 0.5 );
		much *= 0.54;
		often *= 2;

	}
	return by;

}

struct Seen { at: vec3f, light: vec3f }
fn colourOf( e: Power, hot: f32 ) -> vec3f { return mix( e.cool, e.hot, clamp( hot, 0, 1 ) ); }

/** Thread `j` of a skein, `x` of the way from its head to its foot. */
fn threadAt( e: Power, f: Form, s: Skein, j: u32, x: f32 ) -> Seen {

	let none = Seen( vec3f( 0 ), vec3f( 0 ) );
	let first = chances( vec3u( s.own, 21 + s.flow, e.seed ), 0 );
	let hair = chances( vec3u( s.own * THREADS + j, 31 + s.flow, e.seed ), 0 );
	let share = ( f32( s.own ) + first.x ) / f32( s.many );
	let since = now.x - f.begins;
	var long = e.long * mix( 0.5, 1.5, first.y );
	var life = e.lives * mix( 0.6, 1.4, first.z );
	var turn = 0.0;
	var leaves = 0.0;      // when this bit leaves the shape, or comes to it, seconds since the event began
	var rate = 0.0;
	if ( s.flow == STAYS ) {

		// one after another, as long as there is any of it
		let period = life + long;
		turn = floor( since / period + first.x );
		leaves = ( turn - first.x ) * period + x * long;

	} else {

		let d = dueAt( f, s.flow == GOES, share );
		rate = d.y;
		if ( s.flow == GOES ) {

			long *= 0.5 / ( 0.6 + 0.4 * rate );
			life = life * mix( 0.25, 0.9, hair.y * first.y ) * ( 1 + 1.6 / ( 1 + rate ) );

		} else { long = max( 0.6 * long, 0.6 * e.arrives ); }
		leaves = d.x + ( x + 0.1 * hair.y ) * long;

	}
	let age = select( since - leaves, leaves - since, s.flow == COMES );
	let who = vec3u( s.own, 41 + s.flow + 8 * u32( max( turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let b = chances( who, 1 );
	let c = chances( who, 2 );
	// where in its skein it is: some lie close together and some far apart
	let u = ( f32( j ) + 0.5 + ( hair.x - 0.5 ) * ( 1 - s.veil ) ) / f32( THREADS );
	let r = 2 * u - 1 + 0.2 * sin( 2 * PI * ( 1.3 * u + a.x ) );
	let broad = e.broad * mix( 0.12, 1, b.z * b.z );
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let ends = smoothstep( 0.0, 0.1, x ) * smoothstep( 1.0, 0.6, x );
	let uneven = mix( mix( 0.25, 2.6, hair.z * hair.z ), 1, 0.8 * s.veil );
	// (a few are bright and many faint)
	let bright = ( 0.2 + 3.2 * c.x * c.x * c.x ) * uneven * ends;
	let way = anyWay( b.xy );
	let turned = f.begins + since;
	if ( s.flow == COMES ) {

		let part = age / e.arrives;
		if ( age <= 0 || part >= 1 ) { return none; }
		let p = spotOf( f, line_, a.y, 0, copy, turned );
		let side = cross( p.along, p.off );
		// (it comes round in a turn, and lies close together only where it arrives)
		let from_ = normalize( 0.8 * p.off + way + 0.3 * r * side );
		let round = e.whirls * age;
		let axis = e.toward;
		let bent = from_ * cos( round ) + cross( axis, from_ ) * sin( round ) + axis * ( dot( axis, from_ ) * ( 1 - cos( round ) ) );
		var at = p.at + side * ( r * broad ) + bent * ( e.reach * mix( 0.35, 1.5, c.y ) * pow( part, 1.5 ) );
		at += eddied( s.eddy, at, age, 0.3 * e.frays ) * ( 0.7 * e.curls * min( 2 * part, 1 ) );
		// (it is drawn out along so far a way that it would hardly be seen)
		return Seen( at, colourOf( e, 1.1 - part + 0.4 * c.z ) * ( 2.5 * bright * smoothstep( 1.0, 0.5, part ) * smoothstep( 0.0, 0.03, age ) ) );

	}
	if ( age <= 0 || age >= life ) { return none; }
	let part = age / life;
	let fades = exp( - age / e.cools ) * smoothstep( 1.0, 0.6, part );
	if ( s.flow == GOES ) {

		// it is thrown, the faster the more goes at once, and the air holds it back
		// (what goes slowly hangs together like silk; all at once, and every thread goes its own way)
		let loose = smoothstep( 0.8, 3.0, rate );
		let alone = chances( vec3u( s.own * THREADS + j, 61, e.seed ), 0 );
		let p = spotOf( f, line_, fract( a.y + loose * alone.x ), 0, copy, f.begins + leaves );
		let side = cross( p.along, p.off );
		let goes = normalize( mix( p.off, p.along, e.fling ) + 0.55 * mix( way, anyWay( alone.yz ), loose ) + ( 0.35 * r * ( 1 - loose ) ) * side );
		// (those side by side go unevenly far, so that no skein ends in a clean edge)
		let v = clamp( c.y + 0.12 * r + 0.45 * ( hair.x - 0.5 ), 0, 1 );
		// (its head goes farther than its foot, or all of it would come to rest in one place)
		let far = e.throws * pow( rate, 0.72 ) * mix( 0.15, 1, v * v ) * mix( 1, mix( 0.3, 0.85, hair.y ), x ) * ( 1 - exp( - 2.4 * age ) ) / 2.4;
		var at = p.at + side * ( r * broad ) + goes * far + vec3f( 0, 0.5 * e.rises * age * age, 0 ) + now.yzw * ( age - 1 + exp( - age ) );
		at += eddied( s.eddy, at, age, 0.6 * e.frays ) * e.curls;
		// (what was flung shines as long as it is fast)
		return Seen( at, colourOf( e, 1.15 * exp( - age / ( 0.6 * e.cools ) ) - 0.3 * c.z ) * ( bright * fades * exp( - age * ( 0.6 / e.cools + 3 * loose ) ) * smoothstep( 0.0, 0.02, age ) ) );

	}
	// it stays: it runs along the shape and comes off it
	let run = e.runs * mix( 0.5, 1.5, b.x );
	let with_ = f.begins + leaves + age * exp( - age / e.clings );
	// (those side by side do not begin side by side)
	let ahead = run * ( age + ( hair.y - 0.5 ) * 0.6 * long );
	let p = spotOf( f, line_, a.y, ahead, copy, with_ );
	let side = cross( p.along, p.off );
	var at = p.at + side * ( r * broad ) + p.off * ( 0.01 + e.lifts * mix( 0.2, 1.8, c.y ) * age ) + vec3f( 0, 0.5 * e.rises * age * age, 0 ) + now.yzw * ( age - 1 + exp( - age ) );
	// (the eddies go along with what they are in: up a body, round a ring)
	var q = at;
	if ( f.round > 0 ) { q = spotOf( f, line_, a.y, ahead - e.runs * since, copy, with_ ).at + ( at - p.at ); } else { q -= f.flow * ( e.runs * since ); }
	at += eddied( s.eddy, q, age, e.frays ) * e.curls;
	let much = muchAt( f, leaves ).x;
	return Seen( at, colourOf( e, 0.9 * exp( - age / ( 0.7 * e.cools ) ) - 0.25 + 0.6 * c.z * c.z ) * ( much * bright * fades * smoothstep( 0.0, 0.25, part ) ) );

}

/** A torn arc that hops along a shape, or down all of it, and what branches off it. Thread `j` of it, `x` of the way along. */
fn arcAt( e: Power, f: Form, s: Skein, j: u32, x: f32 ) -> Seen {

	let none = Seen( vec3f( 0 ), vec3f( 0 ) );
	let forks = max( u32( e.forks ), 1 );
	let arc = s.own / forks;
	let limb = s.own % forks;      // 0: the arc itself; more: a great branch of it
	let first = chances( vec3u( arc, 21, e.seed ), 0 );
	let since = now.x - f.begins;
	let life = e.lives * mix( 0.5, 1.5, first.y );
	// (one that outlasts the event strikes once, and always in the same place)
	let once = e.lives > f.lasts;
	let turn = select( floor( since / life + first.x ), 0, once );
	let born = select( ( turn - first.x ) * life, 0, once );
	let part = select( ( since - born ) / life, 0, once );
	let who = vec3u( arc, 41 + 8 * u32( max( turn, 0 ) ), e.seed );
	let a = chances( who, 0 );
	let c = chances( who, 1 );
	let line_ = min( u32( a.x * f32( f.lines ) ), f.lines - 1 );
	let copy = min( u32( a.z * f32( f.copies ) ), f.copies - 1 );
	let stands = standing( f, copy, now.x );
	let whole = distance( beadOf( f.points + line_ * f.long ).at, beadOf( f.points + line_ * f.long + 1 ).at ) * f32( f.long - 1 ) * length( vec3f( stands[ 0 ].x, stands[ 1 ].x, stands[ 2 ].x ) );
	var long = e.runs * e.long * mix( 0.5, 1.5, c.y );
	// (what strikes once runs all the way down an open line; what hops about on one keeps to it)
	let all_ = ( once || long >= whole ) && f.round == 0;
	if ( all_ ) { long = whole; }
	let starts = select( a.y, a.y * max( 1 - long / whole, 0 ), f.round == 0 );
	let own = vec2u( arc * 97 + 13, e.seed + u32( max( turn, 0 ) ) * 31 );
	let kink = 0.22 * long;
	let far = e.torn * kink;
	// a place on the arc: it leaves the shape at one end and comes back to it at the other, but for one that has run all the way down
	let ways = vec4f( starts, long, kink, far );
	let much = muchAt( f, since );
	let grown = clamp( much.y / 0.05, 0, 1 );
	var trunk = j < 8;
	var at = vec3f( 0 );
	var gone = 0.0;      // how far along the whole of it this is, for one that is still growing
	var bright = 1.0;
	let along = select( x, ( f32( j ) + x ) / 8, trunk );
	if ( limb == 0 ) {

		if ( trunk ) {

			at = arcSpot( f, ways, line_, copy, along, own, c.z );
			gone = along;

		} else {

			let lot = chances( vec3u( j, own ), 3 );
			let more = chances( vec3u( j, own ), 4 );
			let from_ = arcSpot( f, ways, line_, copy, lot.x, own, c.z );
			let ahead = arcSpot( f, ways, line_, copy, min( lot.x + 0.05, 1 ), own, c.z ) - arcSpot( f, ways, line_, copy, max( lot.x - 0.05, 0 ), own, c.z );
			let reach = long * mix( 0.03, 0.2, lot.y * lot.y );
			at = from_ + normalize( normalize( ahead ) + 0.8 * anyWay( more.xy ) ) * ( reach * x ) + torn( x * 4 + 0.001, vec2u( j * 131 + own.x, own.y ) ) * ( 0.35 * reach * min( 5 * x, 1 ) );
			gone = lot.x + reach / long * x;
			bright = 0.12 * mix( 0.4, 1.6, more.z ) * pow( 1 - x, 1.3 );

		}

	} else {

		// a great branch, and what branches off that
		let root = chances( vec3u( limb, own ), 5 );
		let more = chances( vec3u( limb, own ), 6 );
		let from_ = arcSpot( f, ways, line_, copy, 0.05 + 0.8 * root.x, own, c.z );
		let ahead = arcSpot( f, ways, line_, copy, 0.1 + 0.8 * root.x, own, c.z ) - arcSpot( f, ways, line_, copy, 0.8 * root.x, own, c.z );
		let reach = long * mix( 0.12, 0.45, root.y );
		let goes = normalize( normalize( ahead ) + 1.1 * anyWay( more.xy ) );
		let its = vec2u( limb * 577 + own.x, own.y );
		let bend = 0.45 * reach * e.torn / 0.35;
		if ( trunk ) {

			at = from_ + goes * ( reach * along ) + torn( along * 5 + 0.001, its ) * ( bend * 0.3 * min( 6 * along, 1 ) );
			gone = 0.05 + 0.8 * root.x + reach / long * along;
			bright = 0.3 * pow( 1 - along, 0.9 );

		} else {

			let lot = chances( vec3u( j, its ), 7 );
			let less = chances( vec3u( j, its ), 8 );
			let twig = from_ + goes * ( reach * lot.x ) + torn( lot.x * 5 + 0.001, its ) * ( bend * 0.3 * min( 6 * lot.x, 1 ) );
			let small = reach * mix( 0.06, 0.35, lot.y );
			at = twig + normalize( goes + 0.9 * anyWay( less.xy ) ) * ( small * x ) + torn( x * 4 + 0.001, vec2u( j * 131 + its.x, its.y ) ) * ( 0.35 * small * min( 5 * x, 1 ) );
			gone = 0.05 + 0.8 * root.x + reach / long * lot.x + small / long * x;
			bright = 0.06 * mix( 0.3, 1.7, less.z ) * pow( 1 - x, 1.3 );

		}

	}
	if ( gone > grown ) { return none; }
	// (branches carry no more once the arc has struck: they are seen while it grows and in its first flash)
	var lit = much.x * bright;
	if ( ( once && ! trunk ) || limb > 0 ) { lit *= mix( 1, 0.35, smoothstep( 0.0, 0.12, since - dueAt( f, false, 0.5 ).x ) ); }
	if ( ! once ) {

		// (it flares and is gone, and flickers in between)
		let beat = chances( vec3u( arc, u32( now.x * 47 ), e.seed ), 9 ).x;
		lit *= smoothstep( 0.0, 0.08, part ) * smoothstep( 1.0, 0.4, part ) * mix( 0.35, 1.6, beat ) * ( 0.25 + 2.6 * c.x * c.x * c.x );

	}
	return Seen( at, colourOf( e, select( 0.35, 1.0, trunk && limb == 0 ) * ( 0.4 + 0.6 * much.x ) ) * lit );

}

/** Where an arc is, `x` of the way along it. `ways`: where on the line it starts, how long it is, how long from kink to kink, how far to and fro. */
fn arcSpot( f: Form, ways: vec4f, line_: u32, copy: u32, x: f32, own: vec2u, high: f32 ) -> vec3f {

	let p = spotOf( f, line_, ways.x, ways.y * x, copy, now.x );
	let free = select( min( 5 * min( x, 1 - x ), 1 ), min( min( 1 + 5 * x, 12 * ( 1 - x ) ), 1 ), f.round == 0 && ways.x == 0 );
	return p.at + torn( x * ways.y / ways.z + 0.001, own ) * ( ways.w * free ) + p.off * ( 0.01 + ( 0.05 + 0.25 * high ) * ways.y * 0.35 * sin( PI * x ) * select( 1.0, 0.0, ways.x == 0 ) );

}

// (in groups of 256: with fewer in each, the most skeins there may be are one group more than WebGPU takes at once)
@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let s = skeins[ id.x / ( THREADS * BITS ) ];
	let j = id.x / BITS % THREADS;
	let x = f32( id.x % BITS ) / f32( BITS - 1 );
	let e = powers[ s.power ];
	let f = formOf( e.form );
	var one = Seen( vec3f( 0 ), vec3f( 0 ) );
	if ( s.flow == DRAWS ) {

		// what the shape itself draws: line after line as it fills
		let t = s.own * THREADS + j;
		if ( t < f.draws ) {

			let much = muchAt( f, now.x - f.begins );
			let at = bitcast<vec3f>( forms[ f.drawn + t * BITS + id.x % BITS ].xyz );
			let next = bitcast<vec3f>( forms[ f.drawn + t * BITS + min( id.x % BITS, BITS - 2 ) + 1 ].xyz );
			one.at = vec4f( at, 1 ) * standing( f, 0, now.x );
			let shown = select( 0.0, 1.0, ( f32( t ) + x ) / f32( f.draws ) < much.y );
			let beats = 0.75 + 0.25 * curled( one.at * 9 - vec3f( 0, 1.3 * now.x, 0 ) ).x;
			one.light = colourOf( e, 0.75 + 0.3 * beats ) * ( much.x * shown * max( beats, 0 ) );

		}

	} else if ( e.torn > 0 && s.flow == STAYS ) { one = arcAt( e, f, s, j, x ); } else { one = threadAt( e, f, s, j, x ); }
	bits[ id.x ] = Bit( one.at, squeezed( one.light * ( s.flux * KEPT ) ) );

}
