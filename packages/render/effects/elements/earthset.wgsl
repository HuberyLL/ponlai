// needs: common.wgsl, floor.wgsl, shape.wgsl, power.wgsl, earth.wgsl
// Writes down where every stone is, and every lump behind them.
@group( 0 ) @binding( 4 ) var<storage, read_write> sets: array<Set>;
@group( 0 ) @binding( 5 ) var<storage, read> kinds: array<vec4u>;       // of each kind of lump: the first of its sides, and how many it has

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x >= u32( now.z ) ) { return; }
	for ( var i = 0u; i < u32( now.y ); i ++ ) { let k = id.x - earths[ i ].from_; if ( id.x >= earths[ i ].from_ && k < earths[ i ].of_ ) { sets[ id.x ] = stoneAt( i, k, now.x ); return; } }

}

/** Small ones are many: the widths of what breaks go by a power of their number. */
fn lumpOf( e: Earthen, lot: f32 ) -> f32 { return e.lump * pow( mix( 1, 40, lot ), - 0.42 ); }

@compute @workgroup_size( 64 ) fn lumps( @builtin( global_invocation_id ) id: vec3u ) {

	let k = id.x + u32( now.z );
	if ( k >= arrayLength( &sets ) ) { return; }
	var out = nowhere();
	for ( var i = 0u; i < u32( now.y ); i ++ ) {

		let e = earths[ i ];
		if ( id.x < e.first || id.x >= e.first + e.many ) { continue; }
		let p = powers[ e.form ];
		let f = formOf( e.form );
		let n = id.x - e.first;
		let kind = kinds[ id.x % arrayLength( &kinds ) ];
		let lot = chances( vec3u( n, 51, p.seed ), 0 );
		let which = chances( vec3u( n, 52, p.seed ), 0 );
		let wide = lumpOf( e, lot.z );
		let since = now.x - f.begins;
		let left = dueAt( f, true, lot.y ).x;
		var at: vec3f;
		var axes: mat3x3f;
		if ( which.x < e.hangs ) {

			// it hangs about the shape, most of all where that crumbles, and goes slowly along it: out of it, a while beside it, and in again
			let long = mix( 3.0, 6.0, which.y );
			let one = againAt( f, vec2f( lot.x, lot.y ), long, now.x );
			if ( ! one.there || one.age > long ) { break; }
			let who = vec3u( n, 53 + one.turn, p.seed );
			let a = chances( who, 0 );
			let b = chances( who, 1 );
			let first = stoneOf( e, a.x );
			let second = stoneOf( e, a.y );
			let one_ = select( first, second, toldOf( e, second ).ends > toldOf( e, first ).ends );
			let s = toldOf( e, one_ );
			let home = homeOf( f, e, s, copyOf( e, one_ ), now.x );
			let part = one.age / long;
			let out_ = smoothstep( 0.0, 0.3, part ) * smoothstep( 1.0, 0.75, part );
			let far = - log( 1 - 0.96 * b.x ) * e.about * mix( 0.5, 1.0, sqrt( e.lump / wide ) * 0.4 ) * ( 1 + 2 * s.ends );
			at = home.at + home.off * mix( - 1.5 * e.lump, far + wide, out_ ) + cross( home.along, home.off ) * ( far * 1.4 * ( b.y - 0.5 ) * out_ ) + home.along * ( 0.12 * ( a.z - 0.5 ) * one.age * out_ );
			at.y += 0.12 * e.about * sin( 2 * PI * ( now.x / long + a.x ) ) * out_;
			// (and falls, once there is nothing left that holds it)
			if ( since > left ) { at = fallen( at, vec3f( 0 ), since - left, 0.5 * wide, 0.2 ).at; }
			if ( since > left + 2.5 ) { break; }
			axes = spun( anyWay( b ), 6 * a.x + ( 0.4 + 0.9 * a.z ) * sqrt( 0.02 / wide ) * now.x );

		} else {

			// it breaks off a stone that strikes shut: one of a part that had come loose; or of all, as they first close and as they fall
			let long = 1.9;
			var from_ = stoneOf( e, which.y );
			var born = 0.0;
			if ( n % 2 == 0 || e.heaves > 0 ) {

				let s = toldOf( e, from_ );
				let comes = comingOf( from_, s, e, p, f, copyOf( e, from_ ) );
				// (or it is thrown up with what breaks out of the ground)
				born = select( comes.shuts, comes.leaves, e.heaves > 0 );
				if ( since > born + long && e.heaves == 0 ) { born = dueAt( f, true, s.goes ).x; }

			} else {

				let turns = u32( ceil( long * e.often ) );
				let turn = turnOf( e, p.seed, i32( floor( ( since - LOOSE * SHUTS ) * e.often ) ) - i32( ( n / 2 ) % turns ) );
				born = turn.begins + LOOSE * SHUTS + 0.15 * lot.x;
				var tries = 0u;
				let who = vec3u( n, 54 + u32( max( turn.begins, 0 ) * 16 ), p.seed );
				loop {

					from_ = stoneOf( e, chances( who, tries ).x );
					if ( u32( toldOf( e, from_ ).nest ) == turn.nest && toldOf( e, from_ ).feels > 0.3 ) { break; }
					tries ++;
					if ( tries > 6 ) { break; }

				}
				if ( tries > 6 || born > left ) { break; }

			}
			let age = since - born;
			if ( age < 0 || age > long || born < 0 ) { break; }
			let s = toldOf( e, from_ );
			let a = chances( vec3u( n, 55, p.seed ), 0 );
			let b = chances( vec3u( n, 56, p.seed ), 0 );
			let copy = copyOf( e, from_ );
			var home = homeOf( f, e, s, copy, f.begins + born );
			let before = homeOf( f, e, s, copy, f.begins + born - 0.02 );
			var goes = ( home.at - before.at ) / 0.02;
			if ( e.heaves > 0 ) {

				let stands = standing( f, copy, now.x );
				let out = normalize( vec3f( home.at.x - stands[ 0 ].w, 0, home.at.z - stands[ 2 ].w ) + vec3f( 1e-4, 0, 0 ) );
				home.at.y = floorAt( home.at );
				goes = ( vec3f( 0, 1, 0 ) * mix( 0.5, 1.3, a.x ) + out * mix( 0.1, 0.9, b.x ) ) * sqrt( 2 * GRAVITY * e.heaves );

			}
			let ring = 2 * PI * a.y;
			let fell = fallen( home.at + ( home.along * cos( ring ) + cross( home.along, home.off ) * sin( ring ) ) * s.wide, goes * ( select( 0.6, 1.0, e.heaves > 0 ) * min( 1, select( 3.0, 8.0, e.heaves > 0 ) / max( length( goes ), 1e-3 ) ) ) + home.off * 0.3 * a.x + anyWay( b ) * 0.25, age, 0.5 * wide, 0.28 );
			at = fell.at;
			at.y -= 2 * wide * smoothstep( 0.75, 1.0, age / long );
			axes = spun( anyWay( b ), 6 * a.x + ( 3 + 9 * a.z ) * fell.flew );

		}
		out = Set( vec4f( axes[ 0 ].x, axes[ 1 ].x, axes[ 2 ].x, at.x ), vec4f( axes[ 0 ].y, axes[ 1 ].y, axes[ 2 ].y, at.y ), vec4f( axes[ 0 ].z, axes[ 1 ].z, axes[ 2 ].z, at.z ), 7 * which + vec3f( 0, 0, f32( n % 64 ) ), wide, vec3f( 0 ), 1e3, kind.x, kind.y, wide, i, anyWay( which.yzx ), 0.98 * which.y, vec3f( 0 ), 0, 0, 0, 0, 0 );
		break;

	}
	sets[ k ] = out;

}
