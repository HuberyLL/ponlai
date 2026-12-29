// needs: wind.wgsl
// Where the wind takes a ball with all that lies in it: its middle goes as a thing there does, and it grows by as much as any other place in
// it may go otherwise. So of a leaf on a tall tree, that leans by a hand's breadth or two with all round it, only the little is not known that it moves in itself.
// `sways`: the least and the most that anything in it is bent by ( the first of a corner's sway ).
//
// Each wave of wind.wgsl is told by its strength at the least and at the most of that, for the middle by the mean of both. A place so far from the
// middle is behind it or before it by no more than the wave's steepest slope times as much, and no two places differ by more than twice its height.
fn carried( rest: vec3f, reach: f32, sways: vec2f ) -> vec4f {

	let far = distance( rest, wind.eye.xyz );
	let sees = wind.eye.w > 0;
	let seen = vec2f( select( 1e6, wind.eye.w / max( far + reach, 0.01 ), sees ), select( 1e6, wind.eye.w / max( far - reach, 0.01 ), sees ) );
	let sway = max( sways, vec2f( 0 ) );
	if ( wind.strength == 0 || sway.y == 0 ) { return vec4f( rest, reach ); }
	let tall = min( sway / 13, vec2f( 1 ) );
	let some = min( sway, vec2f( 1 ) );
	let leans = 0.16 * tall * sqrt( tall ) + 0.02 * some;
	let lean = leans * smoothstep( vec2f( 0.25 ), vec2f( 0.5 ), leans * wind.strength * seen );
	let along = dot( rest.xz, wind.toward );
	let gust = wind.strength * ( 0.65 + 0.35 * sin( 0.33 * along - 1.05 * wind.time ) );
	var out = rest + vec3f( wind.toward.x, 0, wind.toward.y ) * ( ( lean.x + lean.y ) / 2 * gust * ( 0.4 + 0.6 * sin( 0.45 * along - 1.9 * wind.time ) ) );
	// ( 0.386: 0.35 x 0.33 of the gust and 0.6 x 0.45 of the leaning in it )
	var more = min( ( lean.y - lean.x ) / 2 + 0.386 * lean.y * reach, 1.2 * lean.y );
	let bends = smoothstep( vec2f( 0.25 ), vec2f( 0.5 ), 0.034 * wind.strength * seen ) * ( 0.024 * smoothstep( vec2f( 2.5 ), vec2f( 9 ), sway ) + 0.01 * some );
	if ( bends.y > 0 ) {

		for ( var w = 0u; w < 3; w ++ ) { out += BOUGHS[ w ].moves * ( ( bends.x + bends.y ) / 2 * gust * sin( dot( BOUGHS[ w ].along, rest ) - BOUGHS[ w ].fast * wind.time + BOUGHS[ w ].begins ) ); }
		// ( 3 waves as high as `bends`, and 8.2: their slopes and the gust's together )
		more += min( 1.5 * ( bends.y - bends.x ) + 8.2 * bends.y * reach, 6 * bends.y );

	}
	// ( leaves tremble by themselves, each otherwise than the next )
	more += 0.0151 * smoothstep( 0.25, 0.5, 0.005 * wind.strength * seen.y ) * min( sway.y / 0.25, 1 );
	return vec4f( out, reach + wind.strength * more + 1e-4 );

}
