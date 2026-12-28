// needs: common.wgsl, shape.wgsl, power.wgsl, lumps.wgsl, speck.wgsl, ice.wgsl, icefern.wgsl, iceplaced.wgsl, icegrown.wgsl
// What is finer than crystals: ferns of frost that lie on the shape and on the crystals' edges, and the dust of ice in the air.
/** How round a skin is where something lies on it, the way that goes and to the left of that: one over how far off the middle of the bend is, a metre. The places where the lines of a body begin lie all over it, and the ways that those near by face tell it. */
fn bendsOf( f: Form, g: Grown, way: vec3f, aside: vec3f ) -> vec2f {

	let stands = standing( f, g.copy, now.x );
	let large = length( vec3f( stands[ 0 ].x, stands[ 1 ].x, stands[ 2 ].x ) );
	let u = ( stands[ 0 ].xyz * way.x + stands[ 1 ].xyz * way.y + stands[ 2 ].xyz * way.z ) / large;
	let v = ( stands[ 0 ].xyz * aside.x + stands[ 1 ].xyz * aside.y + stands[ 2 ].xyz * aside.z ) / large;
	let off = cross( u, v );
	var turned = vec2f( 0 );
	var far = vec2f( 1e-5 );
	for ( var i = 0u; i < f.lines; i ++ ) {

		let near = beadOf( f.points + i * f.long );
		let q = near.at - g.spot.own;
		let away = dot( q, q ) / ( 0.08 * 0.08 );
		let n = normalize( near.off );
		// (not the other side of an arm)
		if ( away > 1 || dot( n, off ) < 0.1 ) { continue; }
		let d = vec2f( dot( q, u ), dot( q, v ) );
		turned += ( 1 - away ) * d * vec2f( dot( n, u ), dot( n, v ) );
		far += ( 1 - away ) * d * d;

	}
	return clamp( turned / far, vec2f( - 5 ), vec2f( 30 ) ) / large;

}

/** Ferns of frost. Most of them creep over the shape ahead of the ice, one with others that branch off it; the others stand on the edges of crystals. */
@compute @workgroup_size( 64 ) fn frosted( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	if ( i >= arrayLength( &ferns ) ) { return; }
	ferns[ i ].long = 0;
	var r: Rimed;
	var found = false;
	for ( var n = 0u; n < u32( now.y ); n ++ ) {

		let own = rimed[ n ];
		if ( i >= own.fern && i < own.fern + own.ferns ) { r = own; found = true; }

	}
	if ( ! found ) { return; }
	let f = formOf( r.form );
	let e = powers[ r.form ];
	let k = i - r.fern;
	var fern: Fern;
	if ( k < r.ferns * 4 / 5 ) {

		let n = k % BRANCHES;
		let g = placed( r, f, k / BRANCHES, 4, e.seed );
		let a = chances( vec3u( g.who.x, g.who.y + 9, e.seed ), 0 );
		let b = chances( vec3u( k, g.who.y + 9, e.seed ), 1 );
		if ( ! g.there || now.x > g.ends || freeAt( r, g.spot ) ) { return; }
		let skin = r.thickest[ 0 ].w != 0;
		let rim = rimAt( r, g.spot );
		if ( skin && ( rim < 0.05 + 0.75 * a.x || thickAt( r, g.spot ) > 0.8 ) ) { return; }
		let turned = 1.1 * ( 2 * a.x - 1 );
		let off = g.spot.off;
		let along = normalize( g.spot.along - off * dot( g.spot.along, off ) );
		let way = along * cos( turned ) + cross( off, along ) * sin( turned );
		let aside = cross( off, way );
		var long = r.frond * mix( 0.35, 1.0, a.y * a.y );
		// it goes on over the bend of what it lies on: on a skin that is known, on another shape a place a little farther on tells it
		var bends: vec2f;
		var sinks = 0.0;
		if ( skin ) {

			bends = bendsOf( f, g, way, aside );
			long = min( long * mix( 0.45, 1.0, rim ), min( 0.8 / max( bends.x, 1.0 ), 1.3 / max( bends.y, 1.0 ) ) );

		} else {

			let on = spotOf( f, g.line_, g.along, 0.3 * long, g.copy, select( now.x, g.begins, r.stays > 0 ) );
			if ( abs( dot( on.off, on.along ) ) > 0.4 ) { return; }
			sinks = select( clamp( dot( on.at - g.spot.at, off ) / ( 0.09 * long ), - 0.9, 0.5 ), 0.0, r.roots > 0 ) * mix( 1.0, 0.4, a.z );

		}
		let since = now.x - g.begins + r.creeps;
		let grown = jerked( since / ( 0.8 * r.grows ), a.z );
		if ( grown <= 0 ) { return; }
		fern = Fern( g.spot.at + off * ( 0.0015 + 0.3 * r.thick * b.x ), long * grown, way, sinks - 0.5 * bends.x * long * grown, normalize( off + select( 0.2, 0.0, skin ) * aside * ( 2 * b.y - 1 ) ), k, bends.y );
		if ( n > 0 ) {

			let s = mix( 0.1, 0.65, f32( n ) / f32( BRANCHES ) );
			if ( grown < s ) { return; }
			let side = select( - 1.0, 1.0, ( n & 1 ) == 1 );
			fern.at += ( way * s + fern.off * ( fern.bends * s * s ) ) * fern.long;
			fern.off = normalize( fern.off + way * ( bends.x * s * fern.long ) );
			fern.ahead = way * 0.5 + aside * ( side * 0.866 ) + off * select( 0.1 * b.z, 0.0, skin );
			fern.ahead = normalize( fern.ahead - fern.off * select( 0.0, dot( fern.ahead, fern.off ), skin ) );
			fern.long = long * 0.75 * ( 1 - s ) * mix( 0.6, 1.1, b.z ) * ( grown - s ) / ( 1 - s );
			// (it goes off slantwise, and bends as what lies that way does)
			if ( skin ) { fern.bends = - 0.5 * dot( bends, vec2f( 0.25, 0.75 ) ) * fern.long; }
			fern.curls = dot( bends, vec2f( 0.75, 0.25 ) );

		}
		fern.off = normalize( fern.off - fern.ahead * dot( fern.off, fern.ahead ) );

	} else {

		// on an edge of a crystal, leaning the way that grew
		let lot = chances( vec3u( k, 5, e.seed ), 0 );
		let more = chances( vec3u( k, 5, e.seed ), 1 );
		let which = r.first + min( u32( lot.x * lot.x * f32( r.spires + r.druse ) ), r.spires + r.druse - 1 );
		if ( ice[ which ].wide <= 0 ) { return; }
		let edge = u32( lot.y * 5.99 );
		let s = lot.z * mix( 0.3, 1.0, more.x );
		let foot = ice[ which ].corners[ edge ].xyz;
		let at = mix( foot, ice[ which ].corners[ edge + 6 ].xyz, s );
		let axis = ice[ which ].axis;
		let q = at - ice[ which ].at;
		let out = normalize( q - axis * dot( q, axis ) );
		let long = min( r.frond * 0.45, 1.1 * ice[ which ].wide + 0.004 ) * mix( 0.3, 1.0, more.y ) * r.rime;
		let ahead = normalize( out * 0.87 + axis * 0.5 );
		let off = normalize( cross( ahead, axis ) );
		fern = Fern( at, long, ahead, 0.15 * ( 2 * more.z - 1 ), off, k, 0 );

	}
	ferns[ i ] = fern;

}

/** Dust of ice that hangs round it and sinks: flat grains that turn over, and flash when they face the light and the eye. */
@compute @workgroup_size( 64 ) fn dusty( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	if ( i >= arrayLength( &motes ) ) { return; }
	motes[ i ].cover = 0;
	var r: Rimed;
	var found = false;
	for ( var n = 0u; n < u32( now.y ); n ++ ) {

		let own = rimed[ n ];
		if ( i >= own.dusts && i < own.dusts + own.dust ) { r = own; found = true; }

	}
	if ( ! found ) { return; }
	let f = formOf( r.form );
	let e = powers[ r.form ];
	let first = chances( vec3u( i, 6, e.seed ), 0 );
	var long = mix( 1.0, 2.6, first.x );
	let round_ = now.x / long + first.y;
	var since = fract( round_ ) * long;
	var who = vec3u( i, 6 + u32( floor( round_ ) ), e.seed );
	// (nearly half of it is let go as the ice breaks, and hangs there when that has long fallen)
	let breaks = first.z < 0.45;
	if ( breaks ) {

		long = mix( 1.2, 3.0, first.x );
		since = now.x - f.begins - dueAt( f, true, first.y ).x;
		who = vec3u( i, 5, e.seed );
		if ( since < 0 || since > long ) { return; }

	}
	let born = now.x - since;
	if ( born < f.begins || ( ! breaks && muchAt( f, born - f.begins ).x < 0.3 ) ) { return; }
	let a = chances( who, 1 );
	let b = chances( who, 2 );
	let c = chances( who, 3 );
	// (behind something that runs on it hangs where the last of the ice was)
	let from_ = spotOf( f, min( u32( a.x * f32( f.lines ) ), f.lines - 1 ), a.y * select( 1.0, 0.55, r.stays > 0 ), 0, min( u32( b.x * f32( f.copies ) ), f.copies - 1 ), born );
	// (thrown out, it is held by the air at once, and sinks)
	let thrown = select( mix( 0.02, 0.22, a.z * a.z ), mix( 0.1, 0.9, a.z ), breaks );
	let slows = 0.3 * ( 1 - exp( - since / 0.3 ) );
	let sinks = mix( 0.05, 0.3, c.x * c.x );
	let sways = 0.012 * vec3f( sin( 5 * since + 6 * b.y ), 0, cos( 4 * since + 6 * b.z ) );
	let at = from_.at + from_.off * ( r.thick + 0.5 * r.short * a.z + thrown * slows ) + vec3f( b.y - 0.5, 0, b.z - 0.5 ) * ( 0.12 * since ) - vec3f( 0, sinks * since, 0 ) + sways;
	let fast = from_.off * ( thrown * exp( - since / 0.3 ) ) - vec3f( 0, sinks, 0 );
	let turns = abs( cos( mix( 3.0, 9.0, c.y ) * now.x + 40 * c.z ) );
	let there = smoothstep( 0.0, 0.15, since ) * ( 1 - smoothstep( 0.7 * long, long, since ) );
	motes[ i ] = Speck( at, mix( 2.5e-4, 1.1e-3, a.z * a.z * c.y ), at + fast * now.z, 0.7 * there, vec3f( 0 ), 0.6, 0.35, 0.6 + 6 * pow( turns, 60 ), i, 0 );

}
