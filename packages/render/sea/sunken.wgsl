// sunken.wgsl: what lies in the water, as its surface shows it.
//
// Still water bends every ray by the same rule, so each place under it has one spot of the surface through which the eye sees it.
// Everything in the water is drawn once at those spots, by the same camera (`sunken`: the light it sends up; `sunken_far`: how far
// ahead it would be, were the way to it straight). Waves send a ray another way: it is followed on through the same picture until something stands before it.
// So a stone, a fish and the ground are all one, and what a wave uncovers beside a stone is what is there.
// A shader that uses `sunken_at` binds the two pictures and the camera as `E`.
//!use eye.wgsl
//!use fresnel.wgsl

// The spot of the still surface, which stands at `level`, that shows the place p; one over the surface shows itself.
fn window( E: Eye, p: vec3f, level: f32 ) -> vec3f {

	let deep = level - p.z;
	if ( deep <= 0.0 ) { return p; }

	let high = max( E.at.z - level, 1e-3 );
	let q = p.xy - E.at.xy;
	let flat = length( q );
	if ( flat < 1e-6 ) { return vec3f( p.xy, level ); }

	// How far out it lies: Newton's way to the place where the two angles agree. Under water no ray runs flatter than so.
	let least = max( flat - 1.1215 * deep, 0.0 );
	var s = clamp( flat / ( 1.0 + deep / ( WATER * high ) ), least, flat );

	for ( var i = 0; i < 4; i ++ ) {

		let a = inverseSqrt( s * s + high * high );
		let b = inverseSqrt( ( flat - s ) * ( flat - s ) + deep * deep );
		s = clamp( s - ( s * a - WATER * ( flat - s ) * b ) / ( high * high * a * a * a + WATER * deep * deep * b * b * b ), least, flat );

	}

	return vec3f( E.at.xy + q * s / flat, level );

}

// The same as the rasteriser wants it; pad: pixels more on each side.
fn clip_sunken( E: Eye, p: vec3f, pad: f32 ) -> vec4f {

	let s = window( E, p, E.up.w );
	let q = clip( E, s, pad );
	let near = distance( s, E.at.xyz );
	return vec4f( q.xy, NEAR * near / ( near + distance( p, s ) ), q.w );

}

struct Met { light: vec4f, far: f32 };			// far: how much water lies between; below 0: the ray meets nothing

const SUNKEN_STEPS = 16;

// How far behind what the picture shows a place is; below 0: nothing stands before it.
fn behind( p: vec3f, size: vec2f, level: f32 ) -> f32 {

	let s = window( E, p, level );
	let x = seen( E, s );
	let near = distance( s, E.at.xyz );
	let thing = textureLoad( sunken_far, vec2i( clamp( x.xy + 0.5 * ( size - vec2f( E.ahead.w, E.right.w ) ), vec2f( 0.0 ), size - 1.0 ) ), 0 );
	return select( - 1.0, near + distance( p, s ) - NEAR / thing * near / x.z, thing > 0.0 );

}

// What still water shows at this spot of its surface.
fn sunken_there( p: vec3f ) -> Met {

	let size = vec2f( textureDimensions( sunken ) );
	let x = seen( E, p );
	let i = vec2i( clamp( x.xy + 0.5 * ( size - vec2f( E.ahead.w, E.right.w ) ), vec2f( 0.0 ), size - 1.0 ) );
	let near = distance( p, E.at.xyz );
	let thing = textureLoad( sunken_far, i, 0 );
	return Met( textureLoad( sunken, i, 0 ), select( - 1.0, max( NEAR / thing * near / x.z - near, 0.0 ), thing > 0.0 ) );

}

// p: where the ray goes in, d: its way, going down; most: how far it is followed; level: that of the still water there.
// What the picture shows behind a place tells how far the ray may go on: about so far, were the ground flat. So it is there in a few steps; none is longer than a
// fifth of the way, for a stone may stand beside it.
fn sunken_at( p: vec3f, d: vec3f, most: f32, level: f32 ) -> Met {

	let size = vec2f( textureDimensions( sunken ) );
	let close = 0.002 * most;
	var a = 0.0;
	var c = 0.0;
	var room = - behind( p, size, level );
	var met_ = room <= 0.0;

	for ( var i = 0; i < SUNKEN_STEPS && ! met_; i ++ ) {

		if ( a >= most ) { return Met( vec4f( 0.0 ), - 1.0 ); }
		c = min( a + clamp( 0.9 * room, close, 0.2 * most ), most );
		let over = behind( p + d * c, size, level );

		if ( over > 0.0 ) {

			// Between the last step and this one it went in: where? On ground that runs on evenly the two tell it; at the edge of a stone only halving does.
			var e = c;
			var high = over;
			for ( var k = 0; k < 5 && e - a > close; k ++ ) {

				let m = mix( a, e, select( 0.5, clamp( room / ( room + high ), 0.05, 0.95 ), ( k & 1 ) == 0 ) );
				let o = behind( p + d * m, size, level );
				if ( o > 0.0 ) { e = m; high = o; } else { a = m; room = - o; }

			}
			c = e;
			met_ = true;

		} else {

			a = c;
			room = - over;
			met_ = room < close;

		}

	}

	if ( ! met_ ) { return Met( vec4f( 0.0 ), - 1.0 ); }
	let x = seen( E, window( E, p + d * c, level ) ).xy + 0.5 * ( size - vec2f( E.ahead.w, E.right.w ) );
	return Met( textureLoad( sunken, vec2i( clamp( x, vec2f( 0.0 ), size - 1.0 ) ), 0 ), c );

}
