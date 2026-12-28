// needs: common.wgsl, floor.wgsl, shape.wgsl, power.wgsl, lumps.wgsl, ice.wgsl, iceplaced.wgsl
// Ice as it grows on a shape: how each crystal stands at a second, how far it has grown, and how it breaks off and falls.
//
// Tall crystals stand in herds, one that leads and smaller ones that lean away from it; small ones and the flakes of the
// crust cover all of the shape between them.
/** Writes a crystal down with its corners and its faces. `taper`: how much of its width it loses on its way up; `tip`: how long its tip is, over its width; `slants`: how far the tip leans to a side; `thick`: how thick it is at the most, over how wide. */
fn cut( i: u32, c: Crystal, taper: f32, tip: f32, slants: f32, thick: f32 ) {

	let who = vec3u( c.seed, 81, 5 );
	var lots = array<vec3f, 6>( chances( who, 0 ), chances( who, 1 ), chances( who, 2 ), chances( who, 3 ), chances( who, 4 ), chances( who, 5 ) );
	let more = chances( who, 7 );
	let up = cross( c.axis, c.side );
	// (its sides run toward one point, far above it: so each of them is flat)
	let point = c.long / max( taper, 0.02 );
	let flat_ = mix( 0.62, 1.0, more.x ) * thick;
	let leans = 2 * PI * more.y;
	let high = min( tip * c.wide * ( 1 - 0.5 * taper ), 0.92 * c.long );
	let sunk = 0.25 * c.wide;
	var p: array<vec3f, 13>;
	for ( var k = 0u; k < 6; k ++ ) {

		let turn = 2 * PI * ( f32( k ) + 0.42 * ( lots[ k ].x - 0.5 ) ) / 6;
		let far = c.wide * mix( 0.8, 1.12, lots[ k ].y );
		let q = vec2f( cos( turn ), flat_ * sin( turn ) ) * far;
		let shoulder = c.long - high * ( 1 - slants * cos( turn - leans ) + 0.7 * ( lots[ k ].z - 0.5 ) );
		let foot = 1 + sunk / point;
		let top = 1 - clamp( shoulder, 0, 0.98 * c.long ) / point;
		p[ k ] = c.at + ( c.side * q.x + up * q.y ) * foot - c.axis * sunk;
		p[ k + 6 ] = c.at + ( c.side * q.x + up * q.y ) * top + c.axis * clamp( shoulder, 0, 0.98 * c.long );

	}
	let off = c.wide * ( 1 - taper ) * 0.55 * slants;
	p[ 12 ] = c.at + c.axis * c.long + ( c.side * cos( leans ) + up * sin( leans ) * flat_ ) * off;
	for ( var k = 0u; k < 13; k ++ ) { ice[ i ].corners[ k ] = vec4f( p[ k ], 1 ); }
	for ( var k = 0u; k < 6; k ++ ) {

		let next = ( k + 1 ) % 6;
		let side = normalize( cross( p[ next ] - p[ k ], p[ k + 6 ] - p[ k ] ) );
		let slope = normalize( cross( p[ next + 6 ] - p[ k + 6 ], p[ 12 ] - p[ k + 6 ] ) );
		ice[ i ].faces[ k ] = vec4f( side, dot( side, p[ k ] ) );
		ice[ i ].faces[ k + 6 ] = vec4f( slope, dot( slope, p[ 12 ] ) );

	}
	ice[ i ].faces[ 12 ] = vec4f( - c.axis, dot( - c.axis, p[ 0 ] ) );
	ice[ i ].at = c.at;
	ice[ i ].wide = c.wide;
	ice[ i ].axis = c.axis;
	ice[ i ].long = c.long;
	ice[ i ].side = c.side;
	ice[ i ].clear = c.clear;
	ice[ i ].seed = c.seed;
	ice[ i ].glass = c.glass;
	ice[ i ].deep = c.deep;
	ice[ i ].cracked = c.cracked;
	ice[ i ].rime = c.rime;
	ice[ i ].glows = c.glows;
	ice[ i ].open = c.open;
	ice[ i ].seam = c.seam;
	ice[ i ].pales = c.pales;

}

/** A way turned about an axis. */
fn turnedAbout( v: vec3f, axis: vec3f, by: f32 ) -> vec3f { return v * cos( by ) + cross( axis, v ) * sin( by ) + axis * ( dot( axis, v ) * ( 1 - cos( by ) ) ); }

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let i = id.x;
	if ( i >= arrayLength( &ice ) ) { return; }
	ice[ i ].wide = 0;
	var r: Rimed;
	var found = false;
	for ( var n = 0u; n < u32( now.y ); n ++ ) {

		let own = rimed[ n ];
		if ( i >= own.first && i < own.first + own.spires + own.druse + own.crust ) { r = own; found = true; }

	}
	if ( ! found ) { return; }
	let f = formOf( r.form );
	let e = powers[ r.form ];
	let k = i - r.first;
	var c: Crystal;
	var g: Grown;
	var taper = 0.4;
	var tip = 1.4;
	var slants = 0.4;
	var takes = r.grows;
	var thick = 1.0;
	let beat = chances( vec3u( k, 90, e.seed ), 3 ).y;
	let own = vec3u( k, 90, e.seed );
	if ( k < r.spires + r.druse ) {

		// one of a herd: the first leads, the others stand round it, smaller the farther off. Tall ones lean apart; small ones grow side by side, as a bunch
		let tall = k < r.spires;
		let many = select( BUNCH, r.herd, tall );
		let i_ = select( k - r.spires, k, tall );
		g = placed( r, f, i_ / many, select( 2u, 1u, tall ), e.seed );
		let n = i_ % many;
		let herd = vec3u( g.who.x, g.who.y + 7, e.seed + 11 );
		let own_ = vec3u( i_, g.who.y + 13, e.seed + 5 );
		let a = chances( herd, 0 );
		let a2 = chances( herd, 1 );
		let b = chances( own_, 0 );
		let d = chances( own_, 1 );
		let lush = lushAt( f, g.spot );
		var large = select( r.short * mix( 0.22, 1.0, pow( a.x, 1.6 ) ) * mix( 0.3, 1.25, lush ), r.tall * mix( select( 0.5, 0.8, r.thickest[ 0 ].w != 0 || r.herd == 1 || r.leads > 1 ), 1.0, a.x ), tall );
		// (where a place has several herds, the first of them has the longest)
		if ( tall && r.thickest[ 0 ].w != 0 && i_ / many >= placesOf( r ) ) { large *= 0.62; }
		// (neighbours lean the same way)
		let flows = lumpsAt( g.spot.own / clamp( f.size, 0.2, 1.5 ) + 3.1 ).xyz;
		let swept = vec4f( r.sweeps, 0 ) * standing( f, g.copy, now.x );
		let way = astray( normalize( g.spot.off + g.spot.along * select( min( r.leans, 1.2 ), r.leans, tall ) + swept + 0.7 * flows * ( 1 - 0.6 * min( length( r.sweeps ), 1 ) ) ), select( 0.5, 0.2, tall ) * a.y, 2 * PI * a.z );
		let rank = f32( n ) / f32( many );
		let far = sqrt( rank );
		let turn = 2.39996 * f32( n ) + 6 * a2.x;
		let u = normalize( cross( way, select( vec3f( 0, 1, 0 ), vec3f( 1, 0, 0 ), abs( way.y ) > 0.9 ) ) );
		let out = u * cos( turn ) + cross( way, u ) * sin( turn );
		// (some herds are of slender ones, some of stout ones; and the smaller, the stouter)
		let stout = select( mix( 0.13, 0.26, a2.y ), r.slim * mix( mix( 0.7, 0.85, f32( r.leads > 1 ) ), mix( 1.6, 1.2, f32( r.leads > 1 ) ), a2.z ), tall );
		let tapers = 1 - abs( r.tapers ) * select( g.along, 1 - g.along, r.tapers > 0 );
		large *= tapers;
		if ( tall ) {

			// from the one that leads down to those that hide its foot they go without a break: the crust is what the least of them are
			c.long = large * select( mix( 0.95, 0.1, pow( rank, 0.42 ) ) * mix( 0.7, 1.2, b.x ) / r.leads, 1.0, n == 0 );
			// (one that lies along a line ends where that does)
			if ( r.leans > 3 && f.round == 0 ) { c.long = min( c.long, select( 1.2, mix( 0.7, 1.35, d.y ), n > 0 || r.herd == 1 ) * ( 1 - g.along ) * longOf( f, g.line_, g.copy, now.x ) ); }
			c.wide = clamp( c.long * stout * mix( 1.0, 2.4, rank ) * mix( 0.8, 1.25, b.y ), 0.003, 0.09 );
			let apart = large * stout * 0.72 * sqrt( f32( n ) ) / sqrt( r.leads );
			c.axis = astray( normalize( way + out * ( r.splays * ( 0.25 * far + 1.1 * rank ) ) ), 0.16 * b.z, 2 * PI * d.x );
			// (one that lies along the shape lies in it, not on it)
			c.at = g.spot.at + out * apart - way * ( 0.3 * apart ) - c.axis * ( min( 0.1 * c.long, 2 * c.wide ) ) - g.spot.off * ( c.wide * r.flat_ * ( 1 - abs( dot( way, g.spot.off ) ) ) );
			// (the flatter it is, the more it runs out into a point, as a feather or a blade does)
			taper = mix( mix( 0.95, 0.04, r.flat_ ), mix( 0.9, 0.3, r.flat_ ), b.x * b.x );
			tip = mix( 0.7, 2.0, b.z ) / r.flat_;
			slants = mix( 0.35, 0.95, d.z );
			c.glass = select( 0u, 1u, d.x < r.clear + 0.25 * ( 1 - rank ) );
			c.clear = mix( 0.95, 0.15, clamp( rank + 0.4 * ( b.y - 0.5 ), 0, 1 ) );

		} else {

			c.long = large * mix( 0.5, 1.0, b.x ) * ( 1 - 0.5 * far );
			c.wide = c.long * stout * mix( 0.8, 1.3, b.y );
			c.axis = astray( normalize( way + out * ( 0.55 * far ) ), 0.2 * b.z, 2 * PI * d.x );
			c.at = g.spot.at + out * ( large * stout * 0.62 * sqrt( f32( n ) ) ) - c.axis * ( 0.16 * c.long );
			taper = mix( 0.03, 0.3, b.z );
			tip = mix( 0.6, 1.5, d.y );
			slants = mix( 0.3, 1.0, d.z );
			takes *= 0.4;
			c.glass = select( 0u, 1u, d.x < 0.8 * r.clear );
			c.clear = mix( 0.2, 0.85, a2.z * b.y );

		}
		// the small ones are there first; the tall wait for them, and shoot out one after another, the leader of a herd among the last. Later on a new small one comes up here and there
		if ( tall ) {

			g.begins += r.grows * ( 0.25 + 0.15 * ( 1 - rank ) + 0.1 * a.z + select( 0.45, 0.2, r.stays > 0 ) * d.z );
			takes *= 0.55;

		} else {

			g.begins += takes * 0.35 * rank;
			if ( d.y > 0.82 && r.stays == 0 ) { g.begins += r.grows + 4 * d.z; }

		}
		if ( min( covered( f, g.spot, r.bare ), select( thickAt( r, g.spot ), 1.0, tall ) ) < select( 0.1 + 0.8 * a2.z, 0.6, tall ) || ( ! tall && tapers < a2.x ) || ( ! tall && r.dips > 0 && lush < 0.2 + 0.4 * a2.y ) ) { c.long = 0; }

	} else {

		// a plate of the crust: broad and nearly flat, longer the way the shape goes; they lie over one another, and where two meet is an edge
		g = placed( r, f, k, 3, e.seed );
		let a = chances( vec3u( k, g.who.y + 5, e.seed + 9 ), 0 );
		let b = chances( vec3u( k, g.who.y + 5, e.seed + 9 ), 1 );
		let stands_ = r.thick * mix( 0.4, 1.3, a.y ) * mix( 0.6, 2.4, lushAt( f, g.spot ) );
		c.wide = r.plate * mix( 0.3, 1.0, a.x * a.x );
		let sinks = 0.3 * c.wide;
		c.long = sinks + stands_;
		// (those of a thin crust lie flat)
		c.axis = astray( g.spot.off, min( 0.34, 2 * r.thick / r.plate ) * a.z, 2 * PI * b.x );
		c.at = g.spot.at - c.axis * sinks;
		c.side = normalize( cross( cross( c.axis, astray( g.spot.along, 0.5 * b.y, 2 * PI * a.z ) ), c.axis ) );
		c.glass = select( 0u, 1u, b.z < r.clear );
		c.clear = mix( 0.3, 1.0, b.z );
		taper = 0.12;
		tip = 0.6 * stands_ / c.wide;
		slants = mix( 0.2, 1.0, b.y );
		takes *= 0.35;
		if ( min( covered( f, g.spot, r.bare ), thickAt( r, g.spot ) ) < 0.2 + 0.6 * b.y ) { c.long = 0; }

	}
	c.seam = select( 0.0, 1.4 * r.seams / ( c.wide * r.flat_ ), k < r.spires );
	let since = now.x - g.begins;
	let lot = chances( own, 3 );
	if ( ! g.there || since <= 0 || c.long <= 0 ) { return; }
	// (first a needle, then it fills out)
	// (it is most of what it will be soon, and goes on growing step by small step as long as it stands)
	let grown = 0.8 * jerked( since / ( takes * mix( 0.9, 1.1, lot.x ) ), beat ) + 0.2 * slowly( since / 0.7, lot.z );
	c.long *= grown;
	c.wide *= smoothstep( 0.0, 1.0, grown ) * 0.75 + 0.25 * grown;
	if ( grown <= 0.001 ) { return; }
	let across = astray( c.axis, 0.5 * PI, 2 * PI * lot.z );
	if ( k < r.spires + r.druse ) { c.side = across; }
	if ( k < r.spires && r.flat_ < 1 ) {

		c.side = normalize( cross( g.spot.off, c.axis ) );
		thick = r.flat_;

	}
	c.seed = g.who.x * 7 + g.who.y * 131 + g.who.z * 1021 + 1;
	c.rime = r.rime;
	c.glows = r.glows;
	c.pales = r.pales;
	c.open = select( mix( 0.4, 1.0, smoothstep( 0.15, 0.7, lushAt( f, g.spot ) ) ), 1.0, k < r.spires );
	// (a sheet on the ground or on a skin lies on that, and not on more ice)
	c.deep = select( r.deep, 0.0, ( r.roots > 0 || r.thickest[ 0 ].w != 0 ) && k >= r.spires + r.druse );
	// it cracks, breaks off, falls, turns over as it does, and lies there for a moment
	let gone = now.x - g.ends;
	c.cracked = smoothstep( - 0.22, 0.0, gone );
	if ( gone > 0 ) {

		let away = normalize( g.spot.off * 0.7 + astray( vec3f( 0, 1, 0 ), 1.4 * lot.x, 2 * PI * lot.y ) );
		let fast = away * mix( 0.25, 1.1, lot.z * lot.z ) + vec3f( 0, 0.25, 0 );
		let middle = c.at + c.axis * ( 0.45 * c.long );
		let ground_ = floorAt( middle ) + 0.6 * c.wide;
		let over_ = max( middle.y - ground_, 0 );
		let lands = ( fast.y + sqrt( fast.y * fast.y + 2 * FALLS * over_ ) ) / FALLS;
		let t = min( gone, lands );
		let shrinks = 1 - smoothstep( 0.0, LIES, gone - lands );
		if ( shrinks <= 0.01 ) { return; }
		let turns = normalize( cross( away, c.axis ) + 0.3 * across );
		let by = t * mix( 2.0, 11.0, lot.x );
		let at = middle + fast * t - vec3f( 0, 0.5 * FALLS * t * t, 0 );
		c.axis = turnedAbout( c.axis, turns, by );
		c.side = normalize( turnedAbout( c.side, turns, by ) );
		// (a plate goes to pieces as it comes off)
		let breaks = smoothstep( 0.0, 0.1, gone );
		if ( k >= r.spires + r.druse ) {

			c.long = mix( c.long, c.wide * mix( 0.5, 1.1, lot.x ), breaks );
			c.wide *= mix( 1.0, 0.2, breaks );
			taper = mix( taper, 0.6, breaks );
			tip = mix( tip, 2.0, breaks );
			c.glass = 1;
			c.clear = 0.9;
			if ( lot.z > 0.45 ) { c.long *= 1 - breaks; }

		}
		c.long *= shrinks;
		c.wide *= shrinks;
		if ( c.long < 1e-4 ) { return; }
		c.deep = 0;
		c.at = at - c.axis * ( 0.45 * c.long );

	}
	cut( i, c, taper, tip, slants, thick );

}
