// needs: frame.wgsl
// How the water lies at a place and a moment: the open sea's waves, smaller where it is shallow; near a coast the swell that
// comes in, turned towards the shore as it slows, steepens, breaks and runs up the sand; and rivers.
//
// `coast` holds, for places over the whole world, how many seconds the swell takes to get there ( tools/world/tides.mjs ) and how
// much of it does. Lines of the same second are crests, so they bend round headlands by themselves.
struct Tides { tiles: array<vec4f, 5>, period: f32, high: f32, spare: vec2f }       // the waves' tiles, the longest first: side, turn; the swell at the coast: seconds from one to the next, how high it comes in
@group( 0 ) @binding( 30 ) var<uniform> tides: Tides;
@group( 0 ) @binding( 31 ) var waves: texture_2d_array<f32>;
@group( 0 ) @binding( 32 ) var slopes: texture_2d_array<f32>;
@group( 0 ) @binding( 33 ) var coast: texture_2d<f32>;
@group( 0 ) @binding( 34 ) var grounds: texture_2d<f32>;                 // how high the ground lies, over the whole world
@group( 0 ) @binding( 35 ) var again: sampler;                            // repeats
@group( 0 ) @binding( 36 ) var evenly: sampler;
@group( 0 ) @binding( 37 ) var highs: texture_2d_array<f32>;              // and near the eye, three times ( Lawn.ts )
@group( 0 ) @binding( 38 ) var<uniform> nears: array<vec4f, 3>;           // where those lie and how wide they are

fn turnedBy( v: vec2f, a: f32 ) -> vec2f { let c = cos( a ); let s = sin( a ); return vec2f( c * v.x - s * v.y, s * v.x + c * v.y ); }
fn lot1( n: f32 ) -> f32 { return fract( sin( n * 91.345 + 7.13 ) * 47453.545 ); }
fn soft1( x: f32, k: f32 ) -> f32 { let i = floor( x ); let f = x - i; return mix( lot1( i + k * 57 ), lot1( i + 1 + k * 57 ), f * f * ( 3 - 2 * f ) ); }

/** how high the ground is under a place, as finely as it is known there: towards its edge each picture goes over into the next, that no line goes over the water with the eye */
fn groundUnder( at: vec2f ) -> f32 {

	var high = 0.0;
	var left = 1.0;
	for ( var k = 0; k < 3; k ++ ) {

		let uv = ( at - nears[ k ].xy ) / ( 2 * nears[ k ].z ) + 0.5;
		let off = max( abs( uv.x - 0.5 ), abs( uv.y - 0.5 ) );
		if ( off >= 0.48 ) { continue; }
		let h = textureSampleLevel( highs, evenly, uv, k, 0 ).x;
		if ( h <= -5000 ) { continue; }
		let part = left * smoothstep( 0.48, 0.36, off );
		high += part * h;
		left -= part;
		if ( left <= 0 ) { return high; }

	}
	return high + left * textureSampleLevel( grounds, evenly, at / ( 2 * frame.world.x ) + 0.5, 0 ).x;

}

/** The same without the edges that the ground is made of, so that the water's end is one line and not many straight ones; as far as it is seen so closely. */
fn softly( at: vec2f, own: f32 ) -> f32 {

	const E = 0.75;
	let near = smoothstep( 200.0, 140.0, distance( at, frame.eye.xz ) ) * smoothstep( 1.4, 1.0, frame.lens.w - own );
	if ( near == 0 ) { return own; }
	return mix( own, ( own * 2 + groundUnder( at + vec2f( E, 0.3 ) ) + groundUnder( at + vec2f( -0.3, E ) ) + groundUnder( at + vec2f( -E, -0.3 ) ) + groundUnder( at + vec2f( 0.3, -E ) ) ) / 6, near );

}

/** The swell at the coast: how high it stands, how much of it is broken, how high the last one has run up, and how much of its foam is left. */
struct Surf { high: f32, broken: f32, ran: f32, left: f32 }
fn surfAt( at: vec2f, deep: f32, time: f32 ) -> Surf {

	let uv = at / ( 2 * frame.world.x ) + 0.5;
	let c = textureSampleLevel( coast, evenly, uv, 0 );
	var o = Surf( 0, 0, 0, 0 );
	if ( c.y < 0.02 || any( abs( uv - 0.5 ) > vec2f( 0.499 ) ) ) { return o; }
	// ( no crest is straight for long, and none is like the last )
	let along = ( at.x * 0.7 + at.y * 0.71 ) / 46.0;
	let late = ( soft1( along, 1 ) - 0.5 ) * 2.6 + ( soft1( along * 3.1, 2 ) - 0.5 ) * 0.9;
	let t = ( time - c.x + late ) / tides.period + 400;
	let i = floor( t );
	let q = t - i;
	let size = tides.high * c.y * mix( 0.5, 1.25, lot1( i ) ) * mix( 0.6, 1.2, soft1( along * 1.7, 3 + i % 7 ) );
	// ( Green: a wave grows as the water gets shallow, until it is over half as high as it is deep )
	let d = max( deep, 0.03 );
	let grown = size * clamp( pow( 6.0 / d, 0.25 ), 0.8, 2.4 ) * smoothstep( 14.0, 4.0, d );
	let most = 0.62 * d;
	let broke = smoothstep( 0.8, 1.15, grown / most );
	let high = min( grown, most );
	// a steep front, a long back: the crest comes at q = 0.12
	let front = smoothstep( 0.0, mix( 0.12, 0.05, broke ), q );
	let back = exp( -max( q - 0.1, 0.0 ) * mix( 9.0, 6.0, broke ) );
	o.high = high * ( front * back - 0.16 );
	// what has broken trails its foam behind it
	o.broken = broke * ( front * exp( -max( q - 0.06, 0.0 ) * 3.4 ) ) * smoothstep( 0.05, 0.2, size );
	o.left = smoothstep( 0.05, 0.3, size ) * smoothstep( 0.0, 0.08, q ) * exp( -q * 3.4 );
	// up the beach like a ball thrown up a slope, and down again; the last one may still be running down when the next comes
	for ( var k = 0.0; k < 2; k += 1 ) {

		let s = ( q + k ) * tides.period / 6.4;
		let own = tides.high * c.y * mix( 0.5, 1.25, lot1( i - k ) ) * mix( 0.6, 1.2, soft1( along * 1.7, 3 + ( i - k ) % 7 ) ) * mix( 0.75, 1.2, soft1( along * 6, 5 ) );
		o.ran = max( o.ran, own * 1.35 * 4 * s * max( 1 - s, 0.0 ) );

	}
	return o;

}

/** how much of a tile's waves is left in water so deep */
fn leftOf( k: i32, deep: f32 ) -> f32 {

	const NONE = array<f32, 5>( 0.4, 0.2, 0.06, 0.0, 0.0 );
	const ALL = array<f32, 5>( 14.0, 5.0, 1.6, 0.35, 0.1 );
	return smoothstep( NONE[ k ], ALL[ k ], deep );

}

/** The sea's surface over a place: how far a point of it is moved. `wide`: how far the points lie apart. */
fn seaAt( moved: texture_2d_array<f32>, at: vec2f, wide: f32, deep: f32 ) -> vec3f {

	var o = vec3f( 0 );
	for ( var k = 0; k < 4; k ++ ) {

		let t = tides.tiles[ k ];
		let s = textureSampleLevel( moved, again, turnedBy( at, -t.y ) / t.x, k, log2( max( 1.0, wide * 1.4 / t.x * 512 ) ) );
		o += vec3f( s.x, s.z, s.y ) * leftOf( k, deep );

	}
	return o;

}
