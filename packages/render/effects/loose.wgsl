// needs: common.wgsl, floor.wgsl, breeze.wgsl, air.wgsl, curled.wgsl, worn.wgsl, shape.wgsl, flight.wgsl, events.wgsl, speck.wgsl
// What is seen but too small to show its shape: grains, drops, sparks, dust that catches the light, tufts
// hair by hair. Each block of 64 belongs to one release.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var<storage, read_write> specks: array<Speck>;

/** How much one hides that stands for a throng too close to be told apart: it is spread so wide that no more is left, and they are seen as a veil. */
const VEIL = 0.05;

/** How bright a thing is that has cooled from one heat to another, over what it was, red, green and blue (Wien's law). */
fn cooled( from_: f32, to: f32 ) -> vec3f { return exp( vec3f( 23590, 26160, 30940 ) * ( 1 / from_ - 1 / max( to, 300 ) ) ); }

/** What one shines with itself after so many seconds. */
fn shining( r: Release, size: f32, age: f32, own: f32 ) -> vec3f {

	var light = mix( r.last, r.glows, select( 1, exp( - age / max( r.fades, 1e-3 ) ), r.fades > 0 ) );
	if ( r.hot > 0 ) {

		// (it burns as long as there is something of it, brighter and darker as it turns in the draught, and then cools)
		let since = max( age - r.burns * size * 1000, 0 );
		light *= cooled( r.hot, 300 + ( r.hot - 300 ) * exp( - 0.405 * since / max( r.cools * size * 1000, 1e-3 ) ) ) * ( 0.7 + 0.3 * sin( ( 14 + 22 * own ) * age + 40 * own ) );

	}
	return light;

}

/** One hair of a tuft: from where to where, from its middle, at rest; hairs stand out to all sides, or over a stalk like the ribs of an umbrella. */
struct Hair { foot: vec3f, tip: vec3f, wide: f32, cover: f32, soft: f32 }
fn hairOf( k: u32, many: u32, size: f32, lot: vec3f, lone: bool ) -> Hair {

	if ( lone ) {

		if ( k == many - 1 ) { return Hair( vec3f( 0, - 0.6, 0 ) * size, vec3f( 0, - 0.4, 0 ) * size, 0.033 * size, 0.85, 0 ); }
		if ( k == many - 2 ) { return Hair( vec3f( 0, - 0.4, 0 ) * size, vec3f( 0, 0.3, 0 ) * size, 0.0047 * size, 0.85, 0 ); }
		let round = 2 * PI * ( f32( k ) + 0.4 * lot.x ) / f32( many - 2 );
		let lift = 0.25 + 0.3 * lot.y;
		let foot = vec3f( 0, 0.3, 0 ) * size;
		return Hair( foot, foot + vec3f( cos( round ) * cos( lift ), sin( lift ), sin( round ) * cos( lift ) ) * ( 0.5 * size * ( 0.85 + 0.3 * lot.z ) ), 0.0047 * size, 0.85, 0 );

	}
	let y = 2 * lot.x - 1;
	let round = 2 * PI * lot.y;
	let out = vec3f( sqrt( 1 - y * y ) * cos( round ), 0.75 * y, sqrt( 1 - y * y ) * sin( round ) );
	// (where its hairs lie closest they are too many to tell apart)
	if ( k < 3 ) { return Hair( out * 0.1 * size, out * 0.1 * size, mix( 0.1, 0.18, lot.z ) * size, 0.4, 1 ); }
	let foot = out.zxy * ( 0.1 * size * lot.z );
	return Hair( foot, foot + out * ( size * mix( 0.14, 0.5, lot.z * lot.z ) ), 0.0047 * size, 0.85, 0 );

}

/** Three axes that turn slowly; `own`: three numbers from 0 to 1. */
fn turning( own: vec3f, fast: f32, time: f32 ) -> mat3x3f {

	let a = 2 * PI * own.x + fast * ( own.y - 0.5 ) * time;
	let tilt = 0.9 * sin( 2 * PI * own.z + 0.7 * fast * time ) + 0.5 * own.y;
	let up = normalize( vec3f( sin( tilt ) * cos( a ), cos( tilt ), sin( tilt ) * sin( a ) ) );
	let u = normalize( cross( up, vec3f( sin( a ), 0.1, - cos( a ) ) ) );
	return mat3x3f( u, up, cross( u, up ) );

}

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u, @builtin( workgroup_id ) block: vec3u ) {

	let n = blocks[ block.x ];
	let r = releases[ n ];
	specks[ id.x ].cover = 0;
	if ( id.x < r.first || id.x >= r.first + r.count ) { return; }
	if ( r.when == TRACES ) {

		// a stretch of a line that something draws as it flies
		let k = ( id.x - r.first ) % r.each;
		let j = ( id.x - r.first ) / r.each;
		let a = f32( k ) / f32( r.each );
		let b = f32( k + 1 ) / f32( r.each );
		let one = traceAt( r, j, a * r.lives, now.moment );
		let two = traceAt( r, j, b * r.lives, now.moment );
		if ( ! one.there || ! two.there || distance( one.at, two.at ) < 1e-5 ) { return; }
		let end = 0.5 * ( a + b );
		let own_ = chances( vec3u( j, 9, r.seed ), 0 );
		specks[ id.x ] = Speck( one.at, 0.5 * r.finest, two.at, smoothstep( 0.0, 0.05, end ) * ( 1 - end ) * ( 1 - end ), shining( r, r.finest, end * r.lives, own_.x ), r.soft, r.ahead, 0, id.x, 0 );
		return;

	}
	let many = max( u32( r.burr ), 1 );
	let i = ( id.x - r.first ) / many;
	let g = oneOf( n, i, now.moment, now.moment );
	if ( ! g.there ) { return; }
	let clip = eye.toClip * vec4f( g.at, 1 );
	if ( clip.w < 0.15 || any( abs( clip.xy ) > vec2f( 1.15 * clip.w + 0.1 ) ) ) { return; }
	let there = thereOf( r, g, now.moment );
	if ( there <= 0 ) { return; }
	let own = chances( vec3u( i, 9, r.seed ), 0 );
	// (light goes through a single grain and is turned ahead; a lump turns it back)
	let single = g.size <= r.grain;
	let white = select( r.white, r.single, single );
	let most = max( white.x, max( white.y, white.z ) );
	let hides = max( r.shows, 0.25 * PI * g.size * g.size );
	let throng = smoothstep( 300.0, 1500.0, 4 * hides / ( PI * g.size * g.size ) );
	let wide = mix( 0.5 * g.size, sqrt( hides / ( PI * VEIL ) ), throng );
	var s = Speck( g.at - g.goes * ( 0.5 * now.open ), wide, g.at + g.goes * ( 0.5 * now.open ), there * hides / ( PI * wide * wide ), shining( r, g.size, g.age, own.x ), mix( r.soft, 1, throng ), select( - 0.35, r.ahead, single ), most, id.x, pack4x8unorm( vec4f( white / max( most, 1e-6 ), 1 ) ) );
	if ( many > 1 ) {

		let k = ( id.x - r.first ) % many;
		let lone = i % 8 > 5;
		let axes = turning( own, select( 0.9, 0.5, lone ), now.moment );
		let h = hairOf( k, many, g.size, chances( vec3u( id.x, 8, r.seed ), 0 ), lone );
		s.from_ = g.at + axes * h.foot;
		s.to = g.at + axes * h.tip;
		s.wide = h.wide;
		s.cover *= h.cover;
		s.soft = h.soft;

	}
	if ( r.places.y > 0 ) { s.light *= places[ placeOf( r, i ) ].light; }
	specks[ id.x ] = s;

}
