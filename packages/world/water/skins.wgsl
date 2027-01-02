// needs: frame.wgsl, liquids.wgsl, sea.wgsl
// What lies on a liquid as its own skin: the crust of lava, the cream of milk, scum. It is drawn as foam is, as so much of a pixel, and stands out of what it
// lies on. All of it goes along as one piece, so nothing in it is ever pulled apart; what changes is where it is thick, for that goes another way than it does.

struct Skin { much: f32, slope: vec2f, rough: f32 }

/** How much of it there is where the pattern stands at `uv`: a rank, 0 to 1, that as much of the plane lies under as it says. */
fn skinRank( uv: vec2f, dx: vec2f, dy: vec2f, cracked: f32 ) -> f32 {

	let a = textureSampleGrad( patterns, again, uv, dx, dy );
	let b = textureSampleGrad( patterns, again, uv.yx * 3.3 + 0.37, dx.yx * 3.3, dy.yx * 3.3 );
	// ( no plate is without a torn edge, nor a swirl without finer ones )
	return mix( a.r * 0.82 + b.r * 0.18, a.g * 0.8 + min( b.g, b.r + 0.4 ) * 0.2, cracked );

}
/** How much of a pattern is left where a pixel is so much of its tile: none where the eye would take in many tiles side by side. */
fn alone( pixel: f32 ) -> f32 { return 1 - smoothstep( 0.005, 0.025, pixel ); }
/** `p`: metres in a frame of its own that goes along with it; `more`: how much more of it is covered here than elsewhere. */
fn skinOn( l: LiquidFace, p: vec2f, dx: vec2f, dy: vec2f, more: f32 ) -> Skin {

	let time = frame.eye.w;
	// ( of plates the tile holds eight a side, of swirls about five )
	let side = l.size * mix( 5.0, 8.0, l.cracked );
	let wide = max( length( dx ), length( dy ) );
	let ex = dx / side;
	let ey = dy / side;
	let even = sqrt( length( ex ) * length( ey ) );
	// what only hangs in a sea is stirred by all of it, in swirls up to a kilometre wide. From high up these are seen, and no longer the small ones, that would be seen to repeat there
	let loose = 1 - smoothstep( 0.0, 0.25, l.stiff );
	// what is stirred turns over slowly: it is looked for beside where it is, and that wanders
	let slow = time * mix( 0.009, 0.004, l.stiff );
	let push = vec2f( patternIn( again, p / side * 0.43 + vec2f( slow, 0.3 * slow ), even * 0.43 ).r, patternIn( again, p / side * 0.43 + vec2f( 0.5 - 0.4 * slow, 0.5 + slow ), even * 0.43 ).r ) - 0.5;
	let uv = p / side + push * mix( 0.22, 0.05, l.cracked );
	// where it is thick and where thin, over many plates
	let patch_ = ( patternIn( again, p / side * 0.29 + vec2f( -0.6 * slow, 0.8 * slow ), even * 0.29 ).r - 0.5 ) * mix( 1.0, alone( wide / side * 0.29 ), loose );
	// ( and over a whole lake: here it lies open, there it has closed )
	let lake = patternIn( again, p.yx / side * 0.041 + 0.23, even * 0.041 ).r - 0.5;
	var broad = 0.0;
	if ( loose > 0 ) { broad = loose * ( patternIn( again, vec2f( p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8 ) / side * 0.0067 + 0.61, even * 0.0067 ).r - 0.5 ); }
	let much = clamp( l.covers + more + ( patch_ * 0.6 + lake * 0.7 * max( l.stiff, loose ) + broad * 0.9 ) * min( 2 * l.covers, 1.0 ), 0.0, 1.0 );
	// ( from afar a pixel holds many plates: of all of them as much is covered as of one )
	let seen = min( 1 - smoothstep( 0.1, 0.6, wide / l.size ), mix( 1.0, alone( wide / side ), loose ) );
	let soft = 0.5 * l.soft + 0.02;
	let from_ = 1 - much * ( 1 + 2 * soft );
	let e = max( wide, 0.03 * l.size ) / side;
	var here = much;
	if ( seen > 0 ) { here = smoothstep( from_, from_ + 2 * soft, skinRank( uv, ex, ey, l.cracked ) ); }
	var o = Skin( mix( much, here, seen ), vec2f( 0 ), 0 );
	if ( l.relief > 0 && seen > 0 ) {

		// it lies in folds, as what is thick does that is pushed together
		let fold = 1.9 * l.size;
		let at = p / fold + 0.6 * push;
		let near_ = max( wide, 0.012 * fold ) / fold;
		let small = even * side / fold;
		let high = patternIn( again, at, small ).r;
		let folds = vec2f( patternIn( again, at + vec2f( near_, 0 ), small ).r, patternIn( again, at + vec2f( 0, near_ ), small ).r ) - high;
		// ( what cools has a thin skin already where it still lies open: so no two places of it are as hot )
		o.much = max( o.much, mix( 0.24, clamp( 0.75 * high * high + 0.5 * patch_ + 0.35 * lake + 0.06, 0.0, 0.6 ), seen ) * l.cracked * l.stiff );

		let along = smoothstep( from_, from_ + 2 * soft, skinRank( uv + vec2f( e, 0 ), ex, ey, l.cracked ) );
		let across = smoothstep( from_, from_ + 2 * soft, skinRank( uv + vec2f( 0, e ), ex, ey, l.cracked ) );
		o.slope = clamp( l.relief * ( vec2f( along - here, across - here ) / ( e * side ) + folds / ( near_ * fold ) * mix( 1.0, here, l.cracked ) ), vec2f( -1.2 ), vec2f( 1.2 ) ) * seen;
		// ( and on a crust lies what broke off it )
		if ( l.cracked > 0 && wide < 0.12 ) {

			let grain = vec2f( uneven( p * 5, 31 ) - uneven( p * 5 + vec2f( 0.35, 0 ), 31 ), uneven( p * 5, 31 ) - uneven( p * 5 + vec2f( 0, 0.35 ), 31 ) ) + 0.5 * vec2f( uneven( p * 13, 32 ) - uneven( p * 13 + vec2f( 0.35, 0 ), 32 ), uneven( p * 13, 32 ) - uneven( p * 13 + vec2f( 0, 0.35 ), 32 ) );
			o.slope += grain * 1.1 * l.cracked * here * smoothstep( 0.12, 0.04, wide );

		}

	}
	o.rough = l.relief * l.relief / ( l.size * l.size ) * 6 * ( 1 - seen ) + 0.22 * l.cracked * o.much;
	return o;

}

/** Bubbles that come up, stand as domes and burst: which way the face leans there, and how much of its skin they have torn. */
struct Bubble { slope: vec2f, torn: f32 }
fn bubblesAt( p: vec2f, much: f32, wide: f32 ) -> Bubble {

	const CELL = 1.7;
	var o = Bubble( vec2f( 0 ), 0 );
	if ( much <= 0 || wide > 0.35 ) { return o; }
	let i = vec2i( floor( p / CELL ) );
	for ( var v = -1; v <= 1; v ++ ) { for ( var u = -1; u <= 1; u ++ ) {

		let c = i + vec2i( u, v );
		let lasts = mix( 1.8, 4.5, lot2( c, 61 ) );
		let t = frame.eye.w / lasts + lot2( c, 62 );
		let one = i32( floor( t ) );
		if ( lot2( c, 1000 + one ) > much ) { continue; }
		let f = t - floor( t );
		let most = mix( 0.1, 0.42, lot2( c, 3000 + one ) * lot2( c, 63 ) );
		let d = p - ( vec2f( c ) + vec2f( 0.25 ) + 0.5 * vec2f( lot2( c, 5000 + one ), lot2( c, 7000 + one ) ) ) * CELL;
		let r = length( d );
		if ( f < 0.7 ) {

			let R = most * sqrt( f / 0.7 );
			if ( r < R ) { o.slope -= 0.7 * d / sqrt( max( R * R - r * r, 0.04 * R * R ) ); o.torn = max( o.torn, smoothstep( R, 0.2 * R, r ) * f ); }

		} else {

			// ( where it was a ring runs out )
			let g = ( f - 0.7 ) / 0.3;
			let x = ( r - most * ( 0.8 + 1.6 * g ) ) / ( 0.3 * most );
			o.slope += 0.5 * ( 1 - g ) * -x * exp( -x * x ) * d / max( r, 0.02 );
			o.torn = max( o.torn, ( 1 - g ) * smoothstep( most, 0.5 * most, r ) );

		}

	} }
	let near = smoothstep( 0.35, 0.15, wide );
	return Bubble( o.slope * near, o.torn * near );

}
