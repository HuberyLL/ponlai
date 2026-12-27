// needs: common.wgsl, lumps.wgsl, ice.wgsl, and the bindings `ice` and `eye`
// What lies inside a crystal: light goes in, is bent, and is thrown back from face to face until it finds a way out; on
// that way it meets what the ice is white with, wisps of tiny bubbles, sheets of them, and cracks. The crystal is closed by
// flat faces, so each stretch of the way is found exactly.

/** How much slower light is in ice. */
const SLOWS = 1.31;
/** What a metre of it takes of red, green and blue. (Clear ice takes a hundredth of that: this is ice as deep as it looks.) */
const TAKES = vec3f( 9.0, 2.0, 1.55 );
const WHITE = vec3f( 0.95, 0.97, 0.98 );
/** The colour of the faint light that ice may give of itself. */
const COLD = vec3f( 0.42, 0.78, 1.0 );
/** So many times it is thrown back at the most. */
const THROWN = 4;

/** `milk`: the colour that what is white in it turns back; `left`: what comes through; and where it goes out, and which way. */
struct Inner { milk: vec3f, left: vec3f, at: vec3f, toward: vec3f, long: f32 }

/** How bright what is white in it shines by itself, so high up: hardly anything but its foot does. */
fn shinesAt( which: u32, high: f32 ) -> f32 { return ice[ which ].glows * ( 1 - smoothstep( 0.05, 0.45, high / ice[ which ].long ) ); }

/** A place in a crystal's own measures: across it, and along it from its foot, metres. */
fn within( which: u32, p: vec3f ) -> vec3f {

	let axis = ice[ which ].axis;
	let side = ice[ which ].side;
	let q = p - ice[ which ].at;
	return vec3f( dot( q, side ), dot( q, cross( axis, side ) ), dot( q, axis ) );

}

/** How much of a crystal there is over its foot, 0 to 1: a plate has hardly anything. */
fn standsOf( which: u32 ) -> f32 { return smoothstep( 1.0, 2.0, ice[ which ].long / ice[ which ].wide ); }

/** How thick the white is at a place in it, for each metre. */
fn whiteAt( which: u32, q: vec3f, lot: vec3f ) -> f32 {

	let long = ice[ which ].long;
	let clear = ice[ which ].clear;
	// (wisps that were drawn out as it grew: long ones, along it)
	let wisps = lumpsAt( vec3f( q.xy * 11, q.z * 2.6 ) + lot );
	let fine = lumpsAt( vec3f( q.xy * 31, q.z * 12 ) + lot.yzx );
	// at its foot it is as white as it is thick there, and that thins out into wisps on the way up
	let foot = 1 - smoothstep( 0.0, mix( 0.75, 0.42, clear ), q.z / long + 0.22 * wisps.y + 0.1 * fine.z );
	let core = smoothstep( mix( - 0.1, 0.28, clear ), 0.6, wisps.x + 0.35 * fine.y );
	// (up the middle runs what was frozen last, and it ends before the tip does)
	let seam = ice[ which ].seam * ( 1 - smoothstep( 0.08, 0.32, length( q.xy ) / ice[ which ].wide + 0.12 * wisps.z ) ) * clamp( 0.8 + 1.2 * wisps.w, 0, 1 ) * ( 1 - smoothstep( 0.75, 0.95, q.z / long ) );
	// (a plate is thin, and froze slowly: it is clear)
	let stands_ = mix( 0.04, 1.0, standsOf( which ) );
	return 1.3 / ice[ which ].wide * stands_ * foot * foot * clamp( 0.7 + 0.8 * fine.x, 0.1, 1.2 ) + 60 * core * mix( 1.0, 0.1, clear ) * stands_ + seam;

}

/** A crack, or bubbles that were caught in one sheet as it froze: what part of the light it turns back at a place of its plane; `mid`: the middle of it, `wide`: how far it reaches. */
fn cracksAt( q: vec3f, mid: vec3f, wide: f32, lot: vec3f ) -> f32 {

	let a = lumpsAt( q * 9 + lot );
	let b = lumpsAt( q * vec3f( 34, 34, 34 ) + lot.zxy );
	// (it runs so far and ends in a ragged edge; ribs lie across it, and its rim is whitest)
	let runs = length( q - mid ) / wide + 0.55 * a.y + 0.2 * b.x;
	return ( 1 - smoothstep( 0.92, 1.0, runs ) ) * mix( 0.45, 1.0, max( smoothstep( 0.7, 0.95, runs ), smoothstep( 0.0, 0.35, b.y + 0.5 * a.z ) ) );

}

/** Bubbles that rose one after another as it froze, drawn out along it: what part of the light the one turns back that lies on the way from `a` to `z`. */
fn stringAt( a: vec3f, z: vec3f, wide: f32, long: f32, lot: vec3f ) -> f32 {

	let line = ( lot.xy - 0.5 ) * wide;
	let d = z - a;
	let t = clamp( dot( line - a.xy, d.xy ) / max( dot( d.xy, d.xy ), 1e-9 ), 0, 1 );
	let q = a + d * t;
	let gap = mix( 0.16, 0.34, lot.z ) * wide;
	let n = floor( q.z / gap );
	let own = chances( vec3u( u32( i32( n ) + 999 ), u32( lot.z * 9999 ), 77 ), 0 );
	if ( q.z < 0.15 * long || q.z > mix( 0.5, 0.85, lot.x ) * long || own.x < 0.25 ) { return 0; }
	let round_ = gap * mix( 0.12, 0.42, own.y * own.y );
	let off = length( vec3f( q.xy - line - ( own.yz - 0.5 ) * 0.12 * wide, ( q.z - ( n + 0.5 ) * gap ) * 0.55 ) ) / round_;
	return ( 1 - smoothstep( 0.85, 1.0, off ) ) * mix( 0.25, 0.9, off * off );

}

fn inner( which: u32, p: vec3f, n: vec3f, d0: vec3f, turn: f32 ) -> Inner {

	let seed = vec3u( ice[ which ].seed, 7, 3 );
	let lot = chances( seed, 0 );
	let cracked = ice[ which ].cracked;
	let long = ice[ which ].long;
	let wide = ice[ which ].wide;
	let pales = ice[ which ].pales;
	let stands_ = standsOf( which );
	let pixel = distance( p, eye.at.xyz ) * 2 * length( eye.up.xyz ) / eye.up.w;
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
			// (what froze last is the clearest)
			let high = mix( a.z, z.z, ( f32( s ) + turn ) / f32( steps ) ) / long;
			out.left *= ( 1 - hides ) * exp( - TAKES * ( part * mix( 1.0, mix( 1.5, 0.08, smoothstep( 0.05, 0.85, high ) ), pales ) ) );

		}
		// the sheets that lie across the way
		for ( var j = 0u; j < 4; j ++ ) {

			let own = chances( seed, 3 + j );
			let level = j == 3;                    // (the last is a sheet of bubbles, and lies across the whole)
			let turned = 2 * PI * own.x;
			let slant = select( mix( 0.5, 1.25, own.y ), 0.06, level );
			let faces_ = vec3f( cos( turned ) * sin( slant ), sin( turned ) * sin( slant ), cos( slant ) );
			let mid = vec3f( ( own.xy - 0.5 ) * wide, long * mix( 0.12, 0.7, own.z ) );
			let c = dot( z - a, faces_ );
			let s = dot( mid - a, faces_ ) / select( c, 1e-6, abs( c ) < 1e-6 );
			if ( s <= 0 || s >= 1 ) { continue; }
			let q = mix( a, z, s );
			var much = cracksAt( q, mid, wide * select( mix( 0.7, 1.7, own.y ), 1.2, level ), own * 3 );
			// (a crack is a gap of air: the flatter one looks along it, the more it turns back)
			let look = abs( c ) / max( length( z - a ), 1e-6 );
			much *= select( mix( 0.16, 0.85, pow( 1 - look, 2 ) ), 0.3, level );
			// (in a plate there is one now and then, and no more)
			much *= max( stands_, select( 0.0, 0.6, j == 0 && lot.x < 0.3 ) );
			// (as it breaks, a crack runs through all of it)
			if ( j == 0 ) { much = max( much, 0.85 * cracked ); }
			out.milk += out.left * WHITE * much;
			out.left *= 1 - much;

		}
		// (bubbles are for who stands near enough to tell them apart)
		if ( b < 2 && ice[ which ].seam == 0 && 0.08 * wide > pixel ) { for ( var j = 0u; j < 2; j ++ ) {

			let much = stringAt( a, z, wide, long, chances( seed, 11 + j ) );
			out.milk += out.left * WHITE * much;
			out.left *= 1 - much;

		} }
		out.at += d * far;
		out.long += far;
		let m = ice[ which ].faces[ last ].xyz;
		let goes = refract( d, - m, SLOWS );
		if ( last < 12 && dot( goes, goes ) > 0 ) {

			out.toward = goes;
			out.left *= 1 - mirrors( SLOWS, dot( goes, m ) );
			return out;

		}
		// (under its foot there is more ice, and that is white in part)
		if ( last == 12 ) {

			let deep = ice[ which ].deep;
			// (in some places it froze fast and is white, in others one sees deep into it)
			let hides = ( 1 - exp( - 14 * deep ) ) * mix( 0.12, 0.95, smoothstep( 0.35, 0.65, lot.y + 0.5 * lumpsAt( z * 9 + lot ).x ) );
			out.milk += out.left * exp( - 0.4 * TAKES * deep ) * WHITE * hides;
			out.left *= ( 1 - hides ) * exp( - TAKES * deep );

		}
		if ( last == 12 || max( out.left.x, max( out.left.y, out.left.z ) ) < 0.02 ) { break; }
		d = reflect( d, m );

	}
	out.toward = d;
	return out;

}
