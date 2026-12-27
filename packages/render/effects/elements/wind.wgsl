// needs: common.wgsl, shape.wgsl, curled.wgsl, lumps.wgsl, power.wgsl, volume.wgsl, speck.wgsl, windflow.wgsl
// Finds the films of wind as they are at a second: which there are, and where each place of their lines is.
@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                      // x: the second; y: how many energies there are; z: how long the frame is open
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
		if ( id.x < b.first || id.x >= b.first + b.many + b.flung ) { continue; }
		let k = id.x - b.first;
		let goes = k >= b.many;
		let e = powers[ b.form ];
		let f = formOf( b.form );
		let since = now.x - f.begins;
		let first = chances( vec3u( k, 81, e.seed ), 0 );
		let share = select( ( f32( k ) + 0.5 ) / f32( b.many ), ( f32( k - b.many ) + first.y ) / f32( max( b.flung, 1u ) ), goes );
		// (what is let go is gone soon)
		var life = select( e.lives, 0.5, goes ) * mix( 0.7, 1.3, first.x );
		var turn = 0.0;
		var born = 0.0;
		var rate = 0.0;
		if ( goes ) {

			let d = dueAt( f, true, share );
			born = d.x;
			rate = d.y;

		} else {

			turn = floor( since / life + first.z );
			born = ( turn - first.z ) * life;

		}
		let age = since - born;
		if ( age <= 0 || age >= life || born < 0 ) { return; }
		// (there are as many as there is of it when they begin)
		let there = select( smoothstep( 0.0, 0.1, muchAt( f, born ).x - 0.9 * share ), 1, goes );
		if ( there <= 0 ) { return; }
		let who = vec3u( k, 82 + 8 * u32( turn + 1 ), e.seed );
		let a = chances( who, 0 );
		let c = chances( who, 1 );
		let d = chances( who, 2 );
		let part = age / life;
		// Some go along outside of the others, where the air shears, and roll up into a row of whirls. The most are longer and
		// hardly turned; and some of those are narrow and fast, and run ahead.
		let sort = chances( who, 42 ).x;
		let rolls = goes || sort < b.rolled;
		let thread = sort > 0.75;
		var film: Film;
		film.form = b.form;
		film.own = k * 1031 + u32( turn + 1 ) * 7919 + e.seed * 131;
		film.age = age;
		let kept = chances( who, 43 );
		film.orbits = select( 0.0, 1.0, kept.x < b.orbits );
		film.climbs = b.climbs;
		film.low = b.low;
		film.tall = b.tall;
		film.stands = f.begins + born + age * exp( - age / e.clings );
		film.copy = min( u32( a.x * f32( f.copies ) ), f.copies - 1 );
		film.begins = a.y;
		let main_ = gathered( b, vec2f( c.y, kept.y ) );
		film.phase = 2 * PI * main_;
		film.high = 0.07 * b.tall * ( kept.z - 0.5 );
		film.line_ = min( u32( main_ * f32( f.lines ) ), f.lines - 1 );
		var whole = longOf( f, film.line_, film.copy, film.stands );
		if ( film.orbits > 0 && f.round == 0 ) { whole = 1.02 * b.tall / b.climbs; }
		if ( film.orbits > 0 && f.round > 0 ) {

			// of a few places the one that lies farthest out: a whirl is hollow
			let now_ = standing( f, film.copy, film.stands );
			let middle = vec3f( now_[ 0 ].w, now_[ 1 ].w, now_[ 2 ].w );
			var most = 0.0;
			for ( var t = 0u; t < 4; t ++ ) {

				let line_ = min( u32( chances( who, 3 + t ).x * f32( f.lines ) ), f.lines - 1 );
				let out = spotOf( f, line_, film.begins, 0, film.copy, film.stands ).at - middle;
				if ( length( out ) > most ) {

					most = length( out );
					film.line_ = line_;
					whole = 2 * PI * roundAt( length( out - axisOf( e, f ) * dot( out, axisOf( e, f ) ) ), f );

				}

			}

		}
		let run = e.runs * mix( 0.8, 1.2, c.x ) * select( 1.0, 1.25, thread );
		film.half = min( select( 0.5 * run * e.long, 6 * b.rolls, rolls ) * mix( 0.7, 1.4, c.z ), select( 0.47, 0.8, film.orbits > 0 && f.round > 0 ) * whole );
		film.whole = whole;
		if ( goes ) { film.half = min( film.half, 0.12 * whole ); }
		// (an open line is passed by as many at its foot as at its end)
		let closed = f.round > 0;
		film.ahead = run * ( age - select( 0.5 * life, 0, closed ) );
		film.broad = e.broad * select( select( mix( 0.45, 1, d.y ), mix( 0.12, 0.32, d.y ), thread ), mix( 0.25, 0.45, d.y ), rolls );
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
		film.winding = 2 * PI * b.turns * smoothstep( 0.0, 0.7, part ) * behind * select( mix( 0.01, 0.03, more.x ), mix( 0.6, 1.2, more.x ), rolls );
		film.lift = 0.016 * f.size + e.lifts * age * mix( 0.3, 1.7, more.y ) * select( 1.0, 2.0, rolls ) + select( 0.0, film.wide, rolls );
		let trails = b.trails * mix( 0.2, 1.5, more.z * more.z );
		film.trail = select( 2 * film.half * trails * smoothstep( 0.0, 0.6, part ), 0, closed );
		film.arms = select( 0, trails, closed && ! goes );
		if ( film.orbits > 0 && ! closed ) { film.lift += 0.05 * b.tall * more.z; }
		if ( goes ) {

			// A piece of it breaks away and flies off straight, goes apart, and is rolled up on its way.
			film.ahead = 0;
			film.flies = 0.01 + max( e.throws * pow( rate, 0.72 ) * mix( 0.4, 1, c.x ), run ) * ( 1 - exp( - 2.4 * age ) ) / 2.4;
			film.broad *= 1 + 2 * part;

		}
		film.glows = b.glows;
		film.gauze = b.gauze * select( 1.0, 2.0, rolls );
		film.rough = select( 0.02, 0.3, rolls );
		film.frays = select( 1.0, 0.0, closed || film.orbits > 0 );
		// (a few are thick and many hardly there)
		let lot = chances( who, 41 ).x;
		film.much = b.thick * there * mix( 0.15, 1, lot * lot * lot ) * select( select( 1.0, 0.5, thread ), 2.0, rolls );
		if ( goes ) { film.much *= smoothstep( 0.0, 0.08, part ) * smoothstep( 1.0, 0.1, part ); }
		else { film.much *= smoothstep( 0.0, 0.25, part ) * smoothstep( 1.0, 0.55, part ) * smoothstep( 0.1, 0.8, muchAt( f, since ).x ); }
		films[ id.x ] = film;
		return;

	}

}

/** Where each place of their lines is, and how much of the line there is there. */
@compute @workgroup_size( 64 ) fn spreads( @builtin( global_invocation_id ) id: vec3u ) {

	let which = id.x / ( ROWS * ALONG );
	if ( which >= arrayLength( &films ) ) { return; }
	let film = films[ which ];
	if ( film.much <= 0 ) { return; }
	let row = id.x / ALONG % ROWS;
	let lot = chances( vec3u( film.own, row, 87 ), 0 );
	let along = placeAlong( film, f32( id.x % ALONG ) / f32( ALONG - 1 ) );
	// They do not lie evenly: they draw together into locks and part again.
	var across = ( f32( row ) + 0.5 + 0.9 * ( lot.x - 0.5 ) ) / f32( ROWS ) * 2 - 1;
	across += 0.5 * lumpsAt( vec3f( across * 0.3 + f32( film.own % 1013 ) * 0.61803, along * 0.12 / sqrt( film.half ), 0.3 ) ).w;
	// It has a head and a long tail, so one sees which way it goes; and its lines do not all begin and end at one place. Few of them are strong.
	let behind = 0.5 - 0.5 * along / film.half - 0.6 * lot.y;
	var much = film.much * mix( 0.06, 1, pow( lot.z, 4 ) ) * smoothstep( 0.0, 0.35, behind ) * smoothstep( 0.95 - 0.3 * lot.y, 0.1, behind );
	// None is alike all along: here and there are gaps between them, and on each go stretches that are bright at their head and
	// fade toward their tail. Those go with it: by them one sees that it runs.
	let more = chances( vec3u( film.own, row, 87 ), 1 );
	let gaps = lumpsAt( vec3f( across * 0.45, along * 0.1 / sqrt( film.half ), f32( film.own % 911 ) * 0.383 ) );
	let beat = fract( along / ( film.half * mix( 0.45, 0.8, more.x ) ) + 0.75 * more.y + 1.5 * gaps.x );
	let head = smoothstep( 0.0, 0.85, beat );
	much *= smoothstep( - 0.2, 0.12, gaps.z ) * ( 0.2 + 2.3 * head * head * smoothstep( 1.0, 0.9, beat ) );
	let f = formOf( film.form );
	if ( f.round == 0 ) {

		// (an open shape is thin where it begins, and its lines do not all end at one place)
		let went = wentOf( film, along ) + 0.3 * more.z * more.z;
		much *= smoothstep( - 0.05, 0.25, went - 0.3 * more.x * more.x ) * smoothstep( 1.04, 0.85, went );
		// (nor does it hide a face)
		if ( film.orbits > 0 ) { much *= mix( 1, 0.12, smoothstep( 0.68, 0.92, went ) ); }

	}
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
