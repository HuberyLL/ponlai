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

fn lot2( p: vec2i, k: i32 ) -> f32 {

	var h = bitcast<u32>( p.x * 73856093 ) ^ bitcast<u32>( p.y * 19349663 ) ^ bitcast<u32>( k * 83492791 );
	h = ( h ^ ( h >> 15 ) ) * 2246822519u;
	h = ( h ^ ( h >> 13 ) ) * 3266489917u;
	return f32( ( h ^ ( h >> 16 ) ) & 0xffff ) / 65535;

}
/** 0 to 1, smooth over the plane; another for each `k` */
fn uneven( p: vec2f, k: i32 ) -> f32 {

	let i = vec2i( floor( p ) );
	let f = p - floor( p );
	let u = f * f * ( 3 - 2 * f );
	return mix( mix( lot2( i, k ), lot2( i + vec2i( 1, 0 ), k ), u.x ), mix( lot2( i + vec2i( 0, 1 ), k ), lot2( i + vec2i( 1, 1 ), k ), u.x ), u.y );

}

/** What of the swell gets to a place: when, how much of it, which way it runs there, and how many seconds later it is a metre on. */
struct Comes { when: f32, much: f32, way: vec2f, slow: f32 }
fn comesTo( at: vec2f ) -> Comes {

	let uv = at / ( 2 * frame.world.x ) + 0.5;
	let c = textureSampleLevel( coast, evenly, uv, 0 );
	if ( c.y < 0.02 || c.x > 4900 || any( abs( uv - 0.5 ) > vec2f( 0.499 ) ) ) { return Comes( 0, 0, vec2f( 0, -1 ), 0.1 ); }
	const E = 5.0;
	let e = E / ( 2 * frame.world.x );
	let t = vec4f( textureSampleLevel( coast, evenly, uv + vec2f( e, 0 ), 0 ).x, textureSampleLevel( coast, evenly, uv - vec2f( e, 0 ), 0 ).x, textureSampleLevel( coast, evenly, uv + vec2f( 0, e ), 0 ).x, textureSampleLevel( coast, evenly, uv - vec2f( 0, e ), 0 ).x );
	// ( what no swell gets to is no slope )
	let g = select( vec2f( t.x - t.y, t.z - t.w ) / ( 2 * E ), vec2f( 0, -0.1 ), any( t > vec4f( 4900 ) ) );
	let slow = max( length( g ), 0.02 );
	return Comes( c.x, c.y, g / slow, slow );

}

/** One wave of the swell at a place: how many seconds ago its crest came by ( below 0: it is still to come ), and how high it was before the shore was felt. */
struct Crest { ago: f32, size: f32 }
/** the last wave whose crest has come by, about; no other is more than one off */
fn crestNow( c: Comes, time: f32 ) -> i32 { return i32( floor( ( time - c.when ) / tides.period + 400 ) ); }
fn crestAt( at: vec2f, c: Comes, n: i32, time: f32 ) -> Crest {

	// ( no crest is straight for long, and none is like the last: each has places where it stands higher, which break first )
	let late = ( uneven( at / 62, n ) - 0.5 ) * 3.4 + ( uneven( at / 17, n + 9001 ) - 0.5 ) * 0.9;
	// ( they come in sets: a few high ones, then a quiet while )
	let sets = 0.72 + 0.34 * sin( f32( n ) * 0.83 ) * sin( f32( n ) * 0.31 + 1 );
	let size = tides.high * c.much * sets * mix( 0.8, 1.2, lot2( vec2i( n, 5 ), 3 ) ) * mix( 0.4, 1.5, uneven( at / 48 + 17, n + 5003 ) );
	return Crest( time - c.when - ( f32( n ) - 400 ) * tides.period + late, size );

}
/** how high that wave has grown in water so deep ( Green ), and how much of it is broken: a wave grows as the water gets shallow, until it is over half as high as that is deep */
fn grownAt( size: f32, deep: f32 ) -> vec2f {

	let d = max( deep, 0.03 );
	let grown = size * clamp( pow( 6.0 / d, 0.25 ), 0.8, 2.4 ) * smoothstep( 15.0, 5.0, d );
	return vec2f( min( grown, 0.62 * d ), smoothstep( 0.8, 1.15, grown / ( 0.62 * d ) ) * smoothstep( 0.04, 0.16, size ) );

}
/** how a wave stands, 0 to 1, so many seconds after its crest: a round hill, or once it is broken a wall with a long back. `blur`: seconds that are seen as one */
fn hill( ago: f32, broke: f32, blur: f32 ) -> f32 {

	let r = 1 / cosh( clamp( ago / ( 1.05 + blur ), -12.0, 12.0 ) );
	let wall = smoothstep( -0.32 - blur, 0.05 + blur, ago ) * exp( -max( ago, 0.0 ) / 1.9 );
	return mix( r * r, wall, broke );

}

/** The swell at the coast: how high the water stands over its rest, how fast it runs which way ( x, z ), how much of it is broken, and how it leans. */
struct Surf { high: f32, broken: f32, runs: vec2f, leans: vec2f }
/** A place, how deep it is there at rest, a second. For whoever asks: the simulated water near the eye takes its waves from this at its edges. */
fn surfAt( at: vec2f, deep: f32, time: f32 ) -> Surf {

	// ( most who ask lie too deep or too dry for it: they cost nothing )
	if ( deep > 15 || deep < -3 ) { return Surf( 0, 0, vec2f( 0 ), vec2f( 0 ) ); }
	return surfOf( at, deep, time, comesTo( at ), 0 );

}
fn surfOf( at: vec2f, deep: f32, time: f32, c: Comes, blur: f32 ) -> Surf {

	var o = Surf( 0, 0, vec2f( 0 ), vec2f( 0 ) );
	if ( c.much <= 0 || deep > 15 ) { return o; }
	let now = crestNow( c, time );
	var rises = 0.0;
	for ( var k = -1; k <= 1; k ++ ) {

		let w = crestAt( at, c, now + k, time );
		if ( abs( w.ago ) > 11 ) { continue; }
		let g = grownAt( w.size, deep );
		let here = hill( w.ago, g.y, blur );
		o.high += g.x * ( here - 0.16 * exp( -w.ago * w.ago / 40 ) );
		rises += g.x * ( hill( w.ago + 0.06, g.y, blur ) - hill( w.ago - 0.06, g.y, blur ) ) / 0.12;
		o.broken = max( o.broken, g.y * smoothstep( -0.3, 0.05, w.ago ) * exp( -max( w.ago, 0.0 ) / 1.2 ) );

	}
	o.high = max( o.high, -0.5 * max( deep, 0.0 ) );
	// ( a wave that runs on: what is higher later lies lower ahead )
	o.runs = c.way * o.high * sqrt( 9.81 / max( deep + max( o.high, 0.0 ), 0.1 ) );
	o.leans = -rises * c.slow * c.way;
	return o;

}

/** How the last waves run up a shore: how high the water's end stands over the sea's level, whether it still goes up ( 1 ) or runs back ( 0 ), and how far that has gone, 0 to 1. */
struct Wash { ran: f32, rises: f32, gone: f32 }
fn washAt( at: vec2f, time: f32, c: Comes ) -> Wash {

	const LONG = 6.6;
	var o = Wash( -1, 0, 1 );
	if ( c.much <= 0 ) { return o; }
	let now = crestNow( c, time );
	for ( var k = -1; k <= 1; k ++ ) {

		// up the beach like a ball thrown up a slope, and down again; the last one may still be running down when the next comes
		let w = crestAt( at, c, now + k, time );
		let s = ( w.ago + 0.3 ) / LONG;
		if ( s < 0 || s > 1 ) { continue; }
		let ran = min( w.size * mix( 0.8, 1.3, uneven( at / 7, now + k + 700 ) ) * 1.3, 1.9 ) * 4 * s * ( 1 - s );
		if ( ran > o.ran ) { o = Wash( ran, smoothstep( 0.56, 0.44, s ), s ); }

	}
	o.ran = max( o.ran, 0.0 );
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
		let s = textureSampleLevel( moved, again, turnedBy( at, -t.y ) / t.x, k, log2( max( 1.0, wide * 1.4 / t.x * f32( textureDimensions( moved ).x ) ) ) );
		o += vec3f( s.x, s.z, s.y ) * leftOf( k, deep );

	}
	return o;

}
