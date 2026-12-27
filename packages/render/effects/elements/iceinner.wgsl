// needs: common.wgsl, lumps.wgsl, ice.wgsl, and a binding `ice`
// What lies inside a crystal: light goes in, is bent, and is thrown back from face to face until it finds a way out; on
// that way it meets what the ice is white with, wisps of tiny bubbles, sheets of them, and cracks. The crystal is closed by
// flat faces, so each stretch of the way is found exactly.

/** How much slower light is in ice. */
const SLOWS = 1.31;
/** What a metre of it takes of red, green and blue. (Clear ice takes a hundredth of that: this is ice as deep as it looks.) */
const TAKES = vec3f( 8.5, 2.4, 1.15 );
const WHITE = vec3f( 0.92, 0.965, 1.0 );
/** So many times it is thrown back at the most. */
const THROWN = 4;

/** `milk`: the colour that what is white in it turns back; `left`: what comes through; and where it goes out, and which way. */
struct Inner { milk: vec3f, left: vec3f, at: vec3f, toward: vec3f, long: f32 }

/** A place in a crystal's own measures: across it, and along it from its foot, metres. */
fn within( which: u32, p: vec3f ) -> vec3f {

	let axis = ice[ which ].axis;
	let side = ice[ which ].side;
	let q = p - ice[ which ].at;
	return vec3f( dot( q, side ), dot( q, cross( axis, side ) ), dot( q, axis ) );

}

/** How thick the white is at a place in it, for each metre. */
fn whiteAt( which: u32, q: vec3f, lot: vec3f ) -> f32 {

	let long = ice[ which ].long;
	let clear = ice[ which ].clear;
	// (wisps that were drawn out as it grew: long ones, along it)
	let wisps = lumpsAt( vec3f( q.xy * 11, q.z * 2.6 ) + lot );
	let fine = lumpsAt( vec3f( q.xy * 31, q.z * 12 ) + lot.yzx );
	let foot = 1 - smoothstep( 0.0, mix( 0.6, 0.28, clear ) * long, q.z );
	let core = smoothstep( mix( - 0.1, 0.28, clear ), 0.6, wisps.x + 0.35 * fine.y );
	return 34 * foot * foot * clamp( 0.6 + 0.8 * fine.x, 0, 1 ) * mix( 1.0, 0.6, clear ) + 60 * core * mix( 1.0, 0.12, clear );

}

/** One sheet that crosses it: a crack, or bubbles that were caught as it froze. `at`: where along it, `faces`: the way the sheet lies. What part of the light it turns back at a place. */
fn cracksAt( q: vec3f, lot: vec3f ) -> f32 {

	let a = lumpsAt( q * 7 + lot );
	let b = lumpsAt( q * vec3f( 26, 26, 26 ) + lot.zxy );
	// (it runs so far and ends in a ragged edge; ribs lie across it)
	let runs = smoothstep( 0.02, 0.16, a.y + 0.3 * b.x );
	return runs * ( 0.35 + 0.65 * smoothstep( - 0.1, 0.35, b.y + 0.5 * a.z ) );

}

fn inner( which: u32, p: vec3f, n: vec3f, d0: vec3f, turn: f32 ) -> Inner {

	let seed = vec3u( ice[ which ].seed, 7, 3 );
	let lot = chances( seed, 0 );
	let cracked = ice[ which ].cracked;
	let long = ice[ which ].long;
	let foot = ice[ which ].at;
	var out = Inner( vec3f( 0 ), vec3f( 1 ), p, d0, 0 );
	var d = refract( d0, n, 1 / SLOWS );
	for ( var b = 0; b < THROWN; b ++ ) {

		// how far on the next face is
		var far = 1e3;
		var last = 0u;
		for ( var k = 0u; k < 13; k ++ ) {

			let f = ice[ which ].faces[ k ];
			let c = dot( f.xyz, d );
			if ( c < 1e-4 ) { continue; }
			let t = max( f.w - dot( f.xyz, out.at ), 0 ) / c;
			if ( t < far ) { far = t; last = k; }

		}
		// what is white on the way there
		let a = within( which, out.at );
		let z = within( which, out.at + d * far );
		let steps = select( 2, 4, b == 0 );
		let part = far / f32( steps );
		for ( var s = 0; s < steps; s ++ ) {

			let white = whiteAt( which, mix( a, z, ( f32( s ) + turn ) / f32( steps ) ), lot );
			let hides = 1 - exp( - white * part );
			out.milk += out.left * WHITE * hides;
			out.left *= ( 1 - hides ) * exp( - TAKES * part );

		}
		// the sheets that lie across the way
		for ( var j = 0u; j < 4; j ++ ) {

			let own = chances( seed, 3 + j );
			let level = j == 3;                    // (the last is a sheet of bubbles, and lies across the whole)
			let turned = 2 * PI * own.x;
			let slant = select( mix( 0.2, 1.35, own.y ), 0.06, level );
			let faces_ = vec3f( cos( turned ) * sin( slant ), sin( turned ) * sin( slant ), cos( slant ) );
			let mid = vec3f( 0, 0, long * mix( 0.12, 0.8, own.z ) );
			let c = dot( z - a, faces_ );
			let s = dot( mid - a, faces_ ) / select( c, 1e-6, abs( c ) < 1e-6 );
			if ( s <= 0 || s >= 1 ) { continue; }
			let q = mix( a, z, s );
			var much = cracksAt( q, own * 3 );
			// (a crack is a gap of air: the flatter one looks along it, the more it turns back)
			let look = abs( c ) / max( length( z - a ), 1e-6 );
			much *= select( mix( 0.05, 0.8, pow( 1 - look, 3 ) ), 0.16, level );
			// (as it breaks, a crack runs through all of it)
			if ( j == 0 ) { much = max( much, 0.85 * cracked ); }
			out.milk += out.left * WHITE * much;
			out.left *= 1 - much;

		}
		out.at += d * far;
		out.long += far;
		let m = ice[ which ].faces[ last ].xyz;
		let goes = refract( d, - m, SLOWS );
		if ( last < 12 && dot( goes, goes ) > 0 ) {

			out.toward = goes;
			out.left *= 1 - mirrors( SLOWS, dot( goes, m ) );
			return out;

		}
		if ( last == 12 || max( out.left.x, max( out.left.y, out.left.z ) ) < 0.02 ) { break; }
		d = reflect( d, m );

	}
	out.toward = d;
	return out;

}
