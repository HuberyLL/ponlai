// needs: common.wgsl, shape.wgsl, curled.wgsl, lumps.wgsl, power.wgsl, volume.wgsl, speck.wgsl, windflow.wgsl
// Finds the films of wind as they are at a second: which there are, and where each place of their lines is.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                      // x: the second; y: how many energies there are; z: how long the frame is open; w: how many films there are
@group( 0 ) @binding( 1 ) var<storage, read> blowings: array<Blowing>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> films: array<Film>;
@group( 0 ) @binding( 4 ) var<storage, read_write> places: array<vec4f>;     // w: how much of the line there is there
@group( 0 ) @binding( 6 ) var<storage, read_write> asked: array<Speck>;

/** Which films there are just now. */
@compute @workgroup_size( 64 ) fn begins( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &films ) ) { return; }
	films[ id.x ].much = 0;
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let b = blowings[ i ];
		if ( id.x < b.first || id.x >= b.first + b.many + b.flung + u32( b.bones ) ) { continue; }
		let k = id.x - b.first;
		let bone = k >= b.many + b.flung;
		let goes = k >= b.many && ! bone;
		let e = powers[ b.form ];
		let f = formOf( b.form );
		let since = now.x - f.begins;
		let first = chances( vec3u( k, 81, e.seed ), 0 );
		let share = select( ( f32( k ) + 0.5 ) / f32( b.many ), ( f32( k - b.many ) + first.y ) / f32( max( b.flung, 1u ) ), goes );
		// (what is let go is gone soon)
		let lasts = goes && chances( vec3u( k, 81, e.seed ), 1 ).x > 0.88;       // (but for a few)
		var life = select( select( e.lives, 0.5, goes ), 1.3, lasts ) * mix( 0.7, 1.3, first.x );
		let main = bone || f32( k ) < b.mains;       // (always there, as long as the event is)
		if ( main ) { life = 1e6; }
		var turn = 0.0;
		var born = 0.0;
		var rate = 0.0;
		if ( goes ) {

			let d = dueAt( f, true, share );
			born = d.x;
			rate = d.y;

		} else if ( ! main ) {

			turn = floor( since / life + first.z );
			born = ( turn - first.z ) * life;

		}
		let age = since - born;
		// (the first of it are under way before the event begins, and are drawn in from all round: a few, or all of what is there at once)
		let early = ! goes && born < 0.1 && ( k % 3 == 0 || dueAt( f, false, 0.9 ).x < 0.1 );
		if ( age <= 0 || age >= life || ( born < 0 && ! early ) ) { return; }
		// (there are as many as there is of it when they begin)
		let there = select( smoothstep( 0.0, 0.1, muchAt( f, born ).x - 0.9 * share ), 1, goes || early || main );
		if ( there <= 0 ) { return; }
		let who = vec3u( k, 82 + 8 * u32( turn + 1 ), e.seed );
		let a = chances( who, 0 );
		let c = chances( who, 1 );
		let d = chances( who, 2 );
		let part = select( age / life, 0.4, main );
		// Some go along outside of the others, where the air shears, and roll up into a row of whirls. The most are longer and
		// hardly turned; and some of those are narrow and fast, and run ahead.
		let sort = chances( who, 42 ).x;
		let rolls = ! main && ( goes || sort < b.rolled );
		let air = ! rolls && ! main && chances( who, 45 ).x < b.airs;
		let thread = sort > 0.75 && ! air && ! main;
		// (whirls so narrow that a line in them would turn narrower than it may there are not: what would roll up goes on smoothly, and
		// off a ball it runs away)
		let whirls = rolls && b.rolls >= 2 * b.least;
		var film: Film;
		film.form = b.form;
		film.own = k * 1031 + u32( turn + 1 ) * 7919 + e.seed * 131;
		film.age = age;
		let kept = chances( who, 43 );
		film.orbits = select( 0.0, 1.0, kept.x < b.orbits );
		film.climbs = b.climbs;
		film.least = b.least;
		film.low = b.low;
		film.lies = b.lies;
		film.even = select( select( 0.0, 0.35, main && ! bone ), 1.0, air );
		film.stout = select( select( 1.0, 2.2, main ), 1.3, bone );
		film.main_ = select( select( 0.0, 1.0, main ), 2.0, bone );
		film.strand = select( 0.0, 2 * f32( k ) / max( b.mains - 1, 1 ) - 1, b.mains > 1 );
		film.tall = b.tall;
		// (what has rolled up beside an open shape is left behind where it was, as that goes on)
		let left = rolls && ! goes && f.round == 0 && b.tips == 0 && film.orbits == 0;
		film.stands = f.begins + born + clung( age, select( e.clings, 0.12, left ) );
		film.copy = min( u32( a.x * f32( f.copies ) ), f.copies - 1 );
		film.begins = select( select( a.y, 0.35 + 0.6 * a.y, left ), 0.5, main );
		if ( rolls && b.tips > 0 && f.round == 0 ) {

			film.begins = 1 - 0.25 * a.y;
			film.past = 0.3;

		}
		let which = select( gathered( b, vec2f( c.y, kept.y ) ), fract( ( f32( k ) + 0.5 ) / max( b.streams, 1 ) ), main );
		film.phase = 2 * PI * which;
		film.high = 0.07 * b.tall * ( kept.z - 0.5 );
		film.line_ = min( u32( which * f32( f.lines ) ), f.lines - 1 );
		if ( bone ) {

			// (the last four lines of each side: Shape's wings are told so)
			let n = k - b.many - b.flung;
			film.line_ = ( n % 2 + 1 ) * ( f.lines / 2 ) - 1 - ( n / 2 ) % 4;

		}
		let grown = goneOf( f, film.line_, film.copy, film.stands, b.path );
		var whole = grown.x;
		if ( film.orbits == 0 ) {

			film.grows = grown.y;
			film.starts = grown.z;

		}
		if ( film.orbits > 0 && f.round == 0 ) { whole = 1.02 * b.tall / b.climbs; }
		if ( film.orbits > 0 && f.round > 0 ) {

			// of a few places the one that lies farthest out: a whirl is hollow
			let now_ = standing( f, film.copy, film.stands );
			let middle = vec3f( now_[ 0 ].w, now_[ 1 ].w, now_[ 2 ].w );
			let axis = axisOf( e, b.lies );
			var most = 0.0;
			for ( var t = 0u; t < 4; t ++ ) {

				let line_ = min( u32( chances( who, 3 + t ).x * f32( f.lines ) ), f.lines - 1 );
				let out = spotOf( f, line_, film.begins, 0, film.copy, film.stands ).at - middle;
				if ( length( out ) > most ) {

					most = length( out );
					film.line_ = line_;
					whole = 2 * PI * roundAt( select( length( out - axis * dot( out, axis ) ), most, b.lies > 0 ), f );

				}

			}

		}
		if ( b.edge > 0 ) {

			// of a few lines the one that lies the nearest to the edge
			let there_ = standing( f, film.copy, film.stands );
			let cuts = normalize( vec3f( there_[ 0 ].x, there_[ 1 ].x, there_[ 2 ].x ) );
			var most = 0.5;
			for ( var t = 0u; t < 12; t ++ ) {

				let line_ = min( u32( chances( who, 10 + t ).x * f32( f.lines ) ), f.lines - 1 );
				let off = dot( spotOf( f, line_, 0.5, 0, film.copy, film.stands ).off, cuts );
				if ( off > most ) {

					most = off;
					film.line_ = line_;
					film.edge = b.edge;

				}

			}

		}
		let run = e.runs * mix( 0.8, 1.2, c.x ) * select( 1.0, 1.25, thread ) * select( 1.0, 0.3, left );
		film.half = min( select( 0.5 * run * e.long, 6 * b.rolls, rolls ) * mix( 0.7, 1.4, c.z ), select( 0.47, 0.8, film.orbits > 0 && f.round > 0 ) * whole );
		if ( main ) { film.half = 0.5 * whole; }
		if ( rolls && ! whirls && ! goes && ! early && film.orbits > 0 && f.round > 0 && b.lies == 0 ) {

			film.parts = 0.35 * run * life;
			film.half = 0.6 * run * e.long * mix( 0.7, 1.4, c.z );

		}
		film.whole = whole;
		// (on a path that has only begun it is as it will be on the whole, only smaller: all of it lies on what is gone)
		let gone = 1 - film.starts;
		film.begins = 1 - ( 1 - film.begins ) * gone;
		film.half *= gone;
		if ( goes ) { film.half = min( film.half, 0.12 * whole ); }
		// (an open line is passed by as many at its foot as at its end)
		let closed = f.round > 0;
		// (nor does it leave a short one: it stays, and what one sees run along it goes on as fast)
		let goes_on = select( min( run, 0.6 * whole / life ), run, closed );
		film.ahead = goes_on * ( age - select( 0.5 * life, 0, closed ) ) * gone;
		film.beats = ( run - goes_on ) * age;
		if ( main ) {

			film.ahead = 0;
			film.beats = run * age;

		}
		if ( main && ! bone ) {

			// (and then the main strands are thin, apart, and of lines that are less alike: they would lie on each other as one white band)
			let young = youngOf( film );
			film.even *= 1 - 0.7 * young;
			film.stout *= 1 - 0.4 * young;

		}
		film.broad = e.broad * select( select( mix( 0.45, 1, d.y ), mix( 0.12, 0.32, d.y ), thread ), mix( 0.25, 0.45, d.y ), rolls ) * select( 1.0, 1.7, air );
		film.lean = ( d.x * 2 - 1 ) * mix( PI, 0.4, b.flat_ ) * abs( d.x * 2 - 1 );
		// (round a body they open upward like a funnel: standing straight up they would all turn back at one place)
		if ( film.orbits > 0 && ! closed ) { film.lean -= 0.8; }
		film.slant = 0.5 * ( d.z * 2 - 1 ) * film.broad;
		// the whirls go along more slowly than what goes through them. Round a shape there is a whole number of them
		var each = 2 * b.rolls;
		film.round = 4096;
		if ( closed ) {

			film.round = max( round( whole / each ), 2 );
			each = whole / film.round;

		}
		film.wide = 0.5 * each;
		film.among = ( film.begins * whole + film.ahead - 0.45 * e.runs * since ) / each + f32( film.line_ ) / f32( f.lines ) + 0.12 * a.z;
		let more = chances( who, 40 );
		// (along an open shape they have turned the farther, the farther they are behind its end)
		let behind = select( mix( 1.3, 0.7, clamp( film.begins + film.ahead / whole, 0, 1 ) ), 1, closed );
		film.winding = 2 * PI * b.turns * smoothstep( 0.0, 0.7, part ) * behind * select( mix( 0.01, 0.03, more.x ), mix( 0.6, 1.2, more.x ), whirls );
		film.lift = 0.016 * f.size + e.lifts * min( age, e.lives ) * mix( 0.3, 1.7, more.y ) * select( 1.0, 2.0, rolls ) + select( 0.0, film.wide, rolls );
		let trails = b.trails * mix( 0.2, 1.5, more.z * more.z );
		film.trail = select( 2 * film.half * trails * smoothstep( 0.0, 0.6, part ), 0, closed || main );
		film.arms = select( 0, trails, closed && ! goes && film.parts == 0 );
		// (what comes first comes from farther off, its head before its tail)
		let nears = select( 1 - smoothstep( 0.0, 0.7, since ), 0, goes );
		if ( closed ) { film.arms += 1.2 * nears; } else { film.trail += 0.8 * min( f.size, 1 ) * nears; }
		// (what hangs back from an edge lies in one plane with it)
		if ( film.edge > 0 ) { film.lean = 0.5 * PI + 0.25 * film.lean; }
		if ( film.orbits > 0 && ! closed ) { film.lift += 0.05 * b.tall * more.z; }
		if ( goes ) {

			// A piece of it breaks away and flies off straight, goes apart, and is rolled up on its way.
			let slows = select( 2.4, 0.9, lasts );
			film.ahead = 0;
			film.beats = 0;
			film.flies = 0.01 + max( e.throws * pow( rate, 0.72 ) * mix( 0.4, 1, c.x ), run ) * ( 1 - exp( - age * slows ) ) / slows;
			film.broad *= 1 + 2 * part;

		}
		film.glows = b.glows;
		film.gauze = b.gauze * select( 1.0, 2.0, whirls || air );
		film.rough = select( 0.02, 0.3, whirls );
		film.frays = select( 1.0, 0.0, closed || film.orbits > 0 );
		// (a few are thick and many hardly there)
		let lot = chances( who, 41 ).x;
		film.much = b.thick * there * select( mix( 0.15, 1, lot * lot * lot ) * select( select( 1.0, 0.5, thread ), 2.0, rolls ), mix( 0.06, 0.14, lot ), air );
		if ( main ) {

			film.lift = 0;
			film.much = select( 2 - 0.5 * youngOf( film ), 0.8 * mix( 0.4, 1, lot ), bone ) * b.thick * muchAt( f, since ).x;
			film.broad *= select( 1 - 0.4 * youngOf( film ), 0.6, bone );

		}
		if ( film.orbits > 0 && closed && b.lies == 0 ) {

			// (nor does one go round so narrowly, near the ends of what they all go round)
			let far = whole / ( 2 * PI );
			film.much *= smoothstep( b.least, 1.4 * b.least + 1e-6, sqrt( max( far * far - 0.36 * f.size * f.size, 0 ) ) );

		}
		if ( goes ) { film.much *= smoothstep( 0.0, 0.08, part ) * smoothstep( 1.0, 0.1, part ); }
		else { film.much *= smoothstep( 0.0, 0.25, part ) * smoothstep( 1.0, 0.55, part ) * select( 1, smoothstep( 0.1, 0.8, muchAt( f, since ).x ), since > f.holds ) * smoothstep( 0.0, 0.2, since ); }
		films[ id.x ] = film;
		return;

	}

}

/** Where each place of their lines is, and how much of the line there is there. */
// (in groups of 256: with fewer in each, two birds need more groups than WebGPU takes at once)
@compute @workgroup_size( 256 ) fn spreads( @builtin( global_invocation_id ) id: vec3u ) {

	let which = id.x / ( ROWS * ALONG );
	if ( which >= u32( now.w ) ) { return; }
	let film = films[ which ];
	if ( film.much <= 0 ) { return; }
	let row = id.x / ALONG % ROWS;
	let lot = chances( vec3u( film.own, row, 87 ), 0 );
	let along = placeAlong( film, f32( id.x % ALONG ) / f32( ALONG - 1 ) );
	// They do not lie evenly: they draw together into locks and part again.
	var across = ( f32( row ) + 0.5 + 0.9 * ( lot.x - 0.5 ) ) / f32( ROWS ) * 2 - 1;
	across += 0.5 * lumpsAt( vec3f( across * 0.3 + f32( film.own % 1013 ) * 0.61803, along * 0.12 / sqrt( film.half ), 0.3 ) ).w;
	if ( film.edge > 0 ) { across = 1 - 2 * pow( clamp( 0.5 - 0.5 * across, 0, 1 ), 1 + film.edge ); }
	// It has a head and a long tail, so one sees which way it goes; and its lines do not all begin and end at one place. Few of them are strong.
	let behind = 0.5 - 0.5 * along / film.half - 0.6 * lot.y;
	var much = film.much * mix( mix( 0.06, 1, pow( lot.z, 4 ) ), 1, film.even ) * smoothstep( 0.0, 0.35, behind ) * smoothstep( 0.95 - 0.3 * lot.y, 0.1, behind );
	// None is alike all along: here and there are gaps between them, and on each go stretches that are bright at their head and
	// fade toward their tail. Those go with it: by them one sees that it runs.
	let more = chances( vec3u( film.own, row, 87 ), 1 );
	let runs = along - film.beats;
	let gaps = lumpsAt( vec3f( across * 0.45, runs * 0.1 / sqrt( film.half ), f32( film.own % 911 ) * 0.383 ) );
	let beat = fract( runs / ( film.half * mix( 0.45, 0.8, more.x ) ) + 0.75 * more.y + 1.5 * gaps.x );
	let head = smoothstep( 0.0, 0.85, beat );
	much *= mix( smoothstep( - 0.2, 0.12, gaps.z ) * ( 0.2 + 2.3 * head * head * smoothstep( 1.0, 0.9, beat ) ), 1, 0.7 * film.even );
	if ( film.edge > 0 ) { much *= 0.35 + 2 * pow( clamp( 0.5 + 0.5 * across, 0, 1 ), 6 ); }
	let f = formOf( film.form );
	if ( f.round == 0 ) {

		// (an open shape is thin where it begins, and its lines do not all end at one place)
		let went = wentOf( film, along ) + select( 0.3, 0.12, film.edge > 0 ) * more.z * more.z;
		// (but for what bears a wing: that comes out of the body)
		much *= select( smoothstep( - 0.05, select( 0.4, 0.2, film.edge > 0 ), went - 0.3 * more.x * more.x ), pow( swellOf( film, along ), 0.7 ), film.main_ == 2 ) * smoothstep( 1.04, 0.85, went - film.past );
		// (where a path is gone more slowly than where it began its lines are fainter)
		if ( film.orbits == 0 ) {

			let before = mix( 0.4, 2.4, more.y ) * f.size * ( 1 - film.starts );
			let run = film.ahead + along;
			much *= smoothstep( 0.05, 0.75, distance( placeOn( film, f, film.line_, run ).at, placeOn( film, f, film.line_, run - before ).at ) / before );

		}
		if ( film.main_ == 1 ) {

			// Of a main strand one stretch at a time is bright, and that runs on ahead: its head is short and its tail long.
			let length_ = 1.6;
			let head_ = length_ * fract( 1.3 * film.beats / film.whole / length_ + 0.31 * film.strand + 0.45 ) - 0.1;
			let after = head_ - wentOf( film, along ) + 0.12 * ( more.y - 0.5 );
			much *= pow( swellOf( film, along ), 0.7 ) * ( 0.12 + smoothstep( - 0.1, 0.03, after ) * exp( - 3.2 * max( after, 0 ) ) );

		}
		// (nor does it hide a face)
		if ( film.orbits > 0 ) { much *= mix( 1, 0.12, smoothstep( 0.68, 0.92, went ) ) * ( 1 - film.even * smoothstep( 0.4, 0.62, went ) ); }

	}
	// (what has run off is gone soon)
	much *= 1 - smoothstep( 1.2, 5.0, partedAt( film, film.ahead + along ) / f.size );
	// Wind goes in long bends: where a line would turn narrower than it may, it is not seen.
	if ( film.least > 0 && much > 0 ) { much *= smoothstep( film.least, 1.6 * film.least, turnsAt( film, powers[ film.form ], along, across ) ); }
	places[ id.x ] = vec4f( filmAt( film, powers[ film.form ], along, across ), much );

}

/** And where the light on them is asked for: it goes on to the eye the more, the less it has to turn (airlit.wgsl). */
@compute @workgroup_size( 64 ) fn asks( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &asked ) ) { return; }
	var out: Speck;
	let film = films[ id.x / ASKED ];
	if ( film.much > 0 ) {

		let at = filmAt( film, powers[ film.form ], film.half * ( 2 * f32( id.x % ASKED ) / f32( ASKED - 1 ) - 1 ), 0 );
		let e = powers[ film.form ];
		out = Speck( at, 1e-3, at, 1, e.hot * film.glows, 1, 0.7, 1, id.x, 0 );

	}
	asked[ id.x ] = out;

}
