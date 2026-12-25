// look.wgsl: the clouds as the eye sees them, way by way: what they send, with the air before them, and how much they leave of what is
// behind. The looks go through the clouds' own shapes, not through cells, so an edge is as fine as the picture.
//
// The sky is cut into tiles, and every tile into stretches of distance, each as long as a share of how far away it is; a list tells
// which clouds may stand in it ( Lists.ts ).
//!use shape.wgsl
//!use bricks.wgsl
//!use lamp.wgsl

struct Look {
	right: vec4f, up: vec4f, ahead: vec4f,		// half the picture's breadth and height at distance 1, and where it looks; w of ahead: 1 for the whole sky round the eye instead, finest at the horizon
	size: vec2u,			// texels
	from_: vec2u,			// the first to do, a tile's corner
	across: u32,			// tiles
	spp: u32,
	pass_: u32,
	fine: f32,				// how long a step is: 1 for the finest picture
	stretches: u32,
	first: f32,				// m, how long the first stretch is
	more: f32,				// how many times farther each one ends than the one before
	pad: f32,
};

@group( 0 ) @binding( 23 ) var grams: texture_3d<f32>;		// g/m3, for every cell of the nets
@group( 0 ) @binding( 24 ) var apart: texture_3d<u32>;		// how many grains away the nearest cloud is ( apart.wgsl )
@group( 0 ) @binding( 25 ) var<uniform> K: Look;
@group( 0 ) @binding( 26 ) var<storage, read_write> film: array<vec4f>;		// for every texel its light and what is left of what stands behind; then how far away the clouds are, times how much they hide, the hidden share, and how often it was looked at
override LAMP: bool = true;	// without it only the light inside the clouds is seen, as a stroke of lightning makes it
const WALK = 1.5;			// cells
const STRIDES = 6u;
const TILE = 32u;
const NEAREST = 5.0;		// m, the shortest step
const EVEN = 0.0025;		// a step as a share of the distance
const DIM = 0.002;			// behind so much cloud no light of the clouds shows
const GONE = 1e-6;			// and behind this not even the sun's face

fn way( q: vec2f ) -> vec3f {

	if ( K.ahead.w > 0.0 ) {

		let v = q.y / f32( K.size.y );
		let e = 0.5 * PI * v * v;
		return vec3f( cis( TAU * q.x / f32( K.size.x ) ) * cos( e ), sin( e ) ) + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 );

	}
	let u = q / vec2f( K.size ) * 2.0 - 1.0;
	return normalize( K.ahead.xyz + u.x * K.right.xyz - u.y * K.up.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 ) );

}

fn ends( k: u32 ) -> f32 { return select( K.first * pow( K.more, f32( k ) - 1.0 ), 0.0, k == 0u ); }

// How far a line goes from a place before it may meet a cloud. e: its way over the round earth.
fn free_for( w: vec3f, e: vec3f ) -> f32 {

	let k = net_of( w );
	if ( k == NETS ) { return 0.0; }
	let size = 2.0 * vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let q = ( w - N[ k ].lo ) / size;
	let g = floor( q );
	let n = f32( textureLoad( apart, vec3u( g ) + vec3u( 0u, 0u, k * GRAINS.z ), 0 ).x );
	if ( n == 0.0 ) { return 0.0; }
	let r = ( g + select( vec3f( 1.0 - n ), vec3f( n ), e > vec3f( 0.0 ) ) - q ) * size / e;
	return min( r.x, min( r.y, r.z ) );

}

// Whether the nets know of cloud at a place or in a cell beside it. What they missed has no light in them either, and would be a black speck.
fn known( w: vec3f ) -> bool {

	let k = net_of( w );
	return k == NETS || in_net( grams, smooth_, k, w ).x > 0.0;

}

// How much cloud stands between a place and the lamp. The nets' cells are wider than a cloud's folds, so the first of the way, a cell or
// two, goes through the clouds' own shapes. The lists tell of clouds that far beside a tile too ( Lists.ts ).
fn deep_from( w: vec3f, parts: Parts ) -> f32 {

	let n = N[ min( net_of( w ), NETS - 1u ) ];
	let e = rising( w, lamp() );
	let far = WALK / max( max( abs( e.x ), abs( e.y ) ) / n.cell, abs( e.z ) / n.tall );
	var s = 0.0;
	var a = 0.0;

	for ( var i = 1u; i <= STRIDES; i ++ ) {

		let b = far * f32( i * i ) / f32( STRIDES * STRIDES );
		let p = w + e * mix( a, b, rnd() );
		if ( known( p ) ) { s += ( b - a ) * density( p, b - a, parts ); }
		a = b;

	}

	return V.thick * s + deep_at( w + e * far );

}

@compute @workgroup_size( 8, 8 )
fn look( @builtin( global_invocation_id ) g: vec3u ) {

	let at = K.from_ + g.xy;
	if ( any( at >= K.size ) ) { return; }

	let tile = ( at.y / TILE ) * K.across + at.x / TILE;
	let o = V.eye.xyz;
	state = hash3( vec3u( at, K.pass_ + 900u ) ).x;
	var sum = vec4f( 0.0 );
	var far = vec2f( 0.0 );

	for ( var s = 0u; s < K.spp; s ++ ) {

		let d = way( vec2f( at ) + vec2f( rnd(), rnd() ) );
		let c = dot( d, V.sun.xyz );
		let part = select( 0u, 4u, V.sun.w > 0.0 );
		let turns = vec2f( phase( c, part ), phase( c, select( 2u, 5u, V.sun.w > 0.0 ) ) );
		let stop = meets_sea( o, d );
		var left = 1.0;
		var l = vec3f( 0.0 );
		var before = vec3f( 1.0 );		// what the air leaves of a light at the last stretch's end, and its own light up to there
		var haze = vec3f( 0.0 );

		for ( var k = 0u; k < K.stretches; k ++ ) {

			let a = ends( k );
			let b = min( ends( k + 1u ), stop );
			if ( a >= stop || left < GONE ) { break; }

			let u = air_at( d, b );
			let t_left = textureSampleLevel( air_left, smooth_, u, 0.0 ).xyz;
			let t_light = textureSampleLevel( air_light, smooth_, u, 0.0 ).xyz;
			var open = left;		// how much of this stretch's air the eye sees

			let head = 2u * ( tile * K.stretches + k );
			let parts = Parts( list[ head ], list[ head + 1u ] & 0xffffu, ( list[ head + 1u ] >> 16u ) & 0xffu, list[ head + 1u ] >> 24u );

			if ( parts.many + parts.sheets + parts.showers > 0u ) {

				let mid = max( 0.5 * ( a + b ), 1.0 );
				let steps = ceil( ( b - a ) / ( max( NEAREST, EVEN * mid ) * K.fine ) );
				let h = ( b - a ) / steps;
				var t = a;
				open = 0.0;

				for ( var j = 0.0; j < steps; j += 1.0 ) {

					// through empty air at once
					let start = risen( o + d * t );
					let go = min( floor( free_for( start, rising( start, d ) ) / h ), steps - j );
					if ( go >= 1.0 ) {

						t += go * h;
						open += go * left / steps;
						j += go - 1.0;
						continue;

					}

					let r = t + h * rnd();
					let w = risen( o + d * r );
					t += h;
					open += left / steps;
					if ( ! known( w ) ) { continue; }
					let there = density( w, h, parts );
					if ( there <= 0.0 ) { continue; }

					let gone = left * ( 1.0 - exp( - V.thick * there * h ) );
					if ( left < DIM ) { left -= gone; continue; }
					let q = ( r - a ) / ( b - a );
					var own = glow_at( w ).xyz;
					if ( LAMP ) { own += sunlight( w.z ) * mix( turns.x, turns.y, icy( w.z ) ) * exp( - deep_from( w, parts ) * V.wide ); }
					l += gone * ( mix( haze, t_light, q ) + mix( before, t_left, q ) * own );
					far += gone * vec2f( r, 1.0 );
					left -= gone;

				}

			}

			// the clouds' shade in that air: what it takes from the light of the clear air, and what the grey light under the clouds puts back.
			// ( a stroke of lightning lights the air near it far more than the rest: one place in a stretch would tell little of it )
			let places = select( 6u, 1u, LAMP );
			for ( var j = 0u; j < places; j ++ ) {

				let m = risen( o + d * mix( a, b, ( f32( j ) + rnd() ) / f32( places ) ) );
				let v = through_clouds( m, 0.0 );
				if ( v < 0.999 ) { l += open * ( 1.0 - v ) / f32( places ) * ( max( before - t_left, vec3f( 0.0 ) ) * 0.6 / PI * daylight( m ) - max( t_light - haze, vec3f( 0.0 ) ) ); }

			}

			before = t_left;
			haze = t_light;

		}

		sum += vec4f( l, select( left, 0.0, left < GONE ) );

	}

	let i = 2u * ( at.y * K.size.x + at.x );
	film[ i ] += sum / f32( K.spp );
	film[ i + 1u ] += vec4f( far / f32( K.spp ), 0.0, 1.0 );

}
