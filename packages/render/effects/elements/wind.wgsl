// needs: common.wgsl, shape.wgsl, curled.wgsl, lumps.wgsl, power.wgsl, volume.wgsl, speck.wgsl, windflow.wgsl
// Finds the films of wind as they are at a second: which there are, where each place of them is, and how thick they are there.
struct Woven { at: vec3f, faces: u32, thick: f32, along: f32, across: f32, spare: f32 }

@group( 0 ) @binding( 0 ) var<uniform> now: vec4f;                      // x: the second; y: how many energies there are; z: how long the frame is open
@group( 0 ) @binding( 1 ) var<storage, read> blowings: array<Blowing>;
@group( 0 ) @binding( 2 ) var<storage, read> powers: array<Power>;
@group( 0 ) @binding( 3 ) var<storage, read_write> films: array<Film>;
@group( 0 ) @binding( 4 ) var<storage, read_write> places: array<vec4f>;     // w: how far along the film it was when that was flat
@group( 0 ) @binding( 5 ) var<storage, read_write> woven: array<Woven>;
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
		var life = e.lives * mix( 0.7, 1.3, first.x );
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
		// Some are veils, broad and thin, and roll up. The most are combs: narrower, all in lines, and hardly turned. And some
		// are no more than a thread or two, that run ahead of the others.
		let sort = chances( who, 42 ).x;
		let veil = sort < b.veils;
		let thread = sort > 0.78;
		var film: Film;
		film.form = b.form;
		film.own = k * 1031 + u32( turn + 1 ) * 7919 + e.seed * 131;
		film.age = age;
		film.orbits = select( 0.0, 1.0, chances( who, 43 ).x < b.orbits );
		film.climbs = b.climbs;
		film.stands = f.begins + born + age * exp( - age / e.clings );
		film.copy = min( u32( a.x * f32( f.copies ) ), f.copies - 1 );
		film.begins = a.y;
		film.line_ = min( u32( c.y * f32( f.lines ) ), f.lines - 1 );
		var whole = longOf( f, film.line_, film.copy, film.stands );
		if ( film.orbits > 0 ) {

			// of a few places the one that lies farthest out: a whirl is hollow; but round a body the one next to its middle, not a hand
			let now_ = standing( f, film.copy, film.stands );
			let middle = vec3f( now_[ 0 ].w, now_[ 1 ].w, now_[ 2 ].w );
			var most = - 1e6;
			for ( var t = 0u; t < 4; t ++ ) {

				let line_ = min( u32( chances( who, 3 + t ).x * f32( f.lines ) ), f.lines - 1 );
				let out = spotOf( f, line_, film.begins, 0, film.copy, film.stands ).at - middle;
				let aside = length( out - axisOf( e ) * dot( out, axisOf( e ) ) );
				let far = select( - aside, length( out ), f.round > 0 );
				if ( far > most ) {

					most = far;
					film.line_ = line_;
					whole = 2 * PI * aside;

				}

			}

		}
		let run = e.runs * mix( 0.8, 1.2, c.x ) * select( 1.0, 1.25, thread );
		film.half = min( 0.5 * run * e.long * mix( 0.7, 1.4, c.z ), select( 0.47, 0.8, film.orbits > 0 ) * whole );
		// (an open line is passed by as many at its foot as at its end)
		let closed = f.round > 0 || film.orbits > 0;
		film.ahead = run * ( age - select( 0.5 * life, 0, closed ) );
		film.broad = e.broad * select( select( mix( 0.25, 0.6, d.y ), mix( 0.02, 0.08, d.y ), thread ), mix( 0.6, 1, d.y ), veil );
		film.lean = ( d.x * 2 - 1 ) * mix( PI, 0.4, b.flat_ ) * abs( d.x * 2 - 1 );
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
		let behind = select( mix( 1.3, 0.25, clamp( film.begins + film.ahead / whole, 0, 1 ) ), 1, closed );
		film.winding = - 2 * PI * b.turns * smoothstep( 0.0, 1.1, part ) * behind * select( mix( 0.1, 0.45, more.x ), mix( 0.6, 1.2, more.x ), veil );
		film.lift = 0.01 + e.lifts * age * mix( 0.3, 1.7, more.y );
		film.trail = 2 * film.half * b.trails * mix( 0.2, 1.5, more.z * more.z ) * smoothstep( 0.0, 0.6, part );
		if ( goes ) { film.lift += e.throws * pow( rate, 0.72 ) * mix( 0.15, 1, c.x ) * ( 1 - exp( - 2.4 * age ) ) / 2.4; }
		film.glows = b.glows;
		film.combed = select( 0.97, b.combed, veil );
		// (a few are thick and many hardly there)
		let lot = chances( who, 41 ).x;
		film.much = b.thick * there * mix( 0.2, 2, lot * lot * lot ) * select( select( 1.3, 3.0, thread ), 0.6, veil ) * smoothstep( 0.0, 0.25, part ) * smoothstep( 1.0, 0.55, part );
		films[ id.x ] = film;
		return;

	}

}

/** Where each place of them is. */
@compute @workgroup_size( 64 ) fn spreads( @builtin( global_invocation_id ) id: vec3u ) {

	let which = id.x / ( ROWS * ALONG );
	let film = films[ which ];
	if ( film.much <= 0 ) { return; }
	let row = id.x / ALONG % ROWS;
	let along = placeAlong( film, f32( id.x % ALONG ) / f32( ALONG - 1 ) );
	places[ id.x ] = vec4f( filmAt( film, powers[ film.form ], along, 2 * f32( row ) / f32( ROWS - 1 ) - 1 ), along );

}

/** Which way they face there, and how thick they are: what is drawn out grows thin. */
@compute @workgroup_size( 64 ) fn faces( @builtin( global_invocation_id ) id: vec3u ) {

	let which = id.x / ( ROWS * ALONG );
	let film = films[ which ];
	if ( film.much <= 0 ) { return; }
	let row = id.x / ALONG % ROWS;
	let k = id.x % ALONG;
	let left = places[ select( id.x - 1, id.x, k == 0 ) ];
	let right = places[ select( id.x + 1, id.x, k == ALONG - 1 ) ];
	let below = places[ select( id.x - ALONG, id.x, row == 0 ) ];
	let above = places[ select( id.x + ALONG, id.x, row == ROWS - 1 ) ];
	let area = cross( right.xyz - left.xyz, above.xyz - below.xyz );
	let large = max( length( area ), 1e-12 );
	let rows = select( 2.0, 1.0, row == 0 || row == ROWS - 1 );
	let was = max( right.w - left.w, 1e-6 ) * rows * 2 * film.broad / f32( ROWS - 1 );
	// (not as thin as it would be: what is drawn out so has drawn in smoke from beside it)
	let thin = pow( clamp( was / large, 0.05, 3.0 ), 0.6 );
	let at = places[ id.x ];
	woven[ id.x ] = Woven( at.xyz, pack2x16snorm( folded( area / large ) ), film.much * thin, at.w, 2 * f32( row ) / f32( ROWS - 1 ) - 1, 0 );

}

/** And where the light on them is asked for: it goes on to the eye the more, the less it has to turn (airlit.wgsl). */
@compute @workgroup_size( 64 ) fn asks( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= arrayLength( &asked ) ) { return; }
	var out: Speck;
	let film = films[ id.x / ASKED ];
	if ( film.much > 0 ) {

		let at = filmAt( film, powers[ film.form ], film.half * ( 2 * ( f32( id.x % ASKED ) + 0.5 ) / f32( ASKED ) - 1 ), 0 );
		let e = powers[ film.form ];
		out = Speck( at, 1e-3, at, 1, e.hot * film.glows, 1, 0.7, 1, id.x, 0 );

	}
	asked[ id.x ] = out;

}

/** A way in two numbers from - 1 to 1 (common.wgsl `unfolded` is the way back). */
fn folded( n: vec3f ) -> vec2f {

	let p = n.xy / ( abs( n.x ) + abs( n.y ) + abs( n.z ) );
	return select( ( 1 - abs( p.yx ) ) * select( vec2f( - 1 ), vec2f( 1 ), p >= vec2f( 0 ) ), p, n.z >= 0 );

}
