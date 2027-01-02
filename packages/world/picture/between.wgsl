// needs: frame.wgsl
// A picture in between two that were drawn, made of both ( Between.ts tells the way of it ).
//
// Its three steps, all but the last as large as a picture is drawn:
//   sow     every pixel of either picture goes to where what it shows is in between. Where several come together the nearest stays, and
//           what the newer picture shows before what only the older one does: that fills the places which are covered by the time of the newer
//   lay     for every pixel the way from there back to the older picture and on to the newer, and in which of them it is to be seen
//   paint   both pictures fetched along those ways and laid together, as large as they are shown
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;                               // the newer picture's
@group( 0 ) @binding( 1 ) var<uniform> halfway: Halfway;
@group( 0 ) @binding( 2 ) var fronts: texture_depth_2d;
@group( 0 ) @binding( 3 ) var moves: texture_2d<f32>;                              // how far what is there has gone in the world since the picture before it, metres ( went.wgsl )
@group( 0 ) @binding( 4 ) var fronts_older: texture_depth_2d;
@group( 0 ) @binding( 5 ) var moves_older: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var<storage, read_write> sown: array<atomic<u32>>;       // for each pixel in between who is there: `Seed`
@group( 0 ) @binding( 7 ) var<storage> field: array<u32>;
@group( 0 ) @binding( 8 ) var ways_out: texture_storage_2d<rgba16float, write>;    // to the older picture and to the newer, in pixels of the shown one
@group( 0 ) @binding( 9 ) var seen_out: texture_storage_2d<rgba8unorm, write>;     // how much it is to be seen in each
@group( 0 ) @binding( 10 ) var ways: texture_2d<f32>;
@group( 0 ) @binding( 11 ) var seen: texture_2d<f32>;
@group( 0 ) @binding( 12 ) var older: texture_2d<f32>;
@group( 0 ) @binding( 13 ) var newer: texture_2d<f32>;
@group( 0 ) @binding( 14 ) var smoothly: sampler;
@group( 0 ) @binding( 15 ) var between: texture_storage_2d<rgba8unorm, write>;

struct Halfway {
	mid: mat4x4f,        // from the world into the picture in between
	back: mat4x4f,       // from the older picture, with its shift, into the world
	share: f32,          // how far from the older to the newer it lies
	goes_on: f32,        // how much of its last step what the older picture shows goes in this one: as long as this one is to that
	near: f32,
}

/** Whether the pixels that are sown are the older picture's. */
override OLDER = false;

// A seed is one word, and the larger one wins: whether it comes first, how near it is, whether it is the newer picture's, and how many pixels from here
// the one lies that it comes from. So all that is known of that one is asked where it is needed, and need not be sown.
const ACROSS = 9u;
const DOWN = 8u;
const NEARS = 13u;
const NEWER = 1u << ( ACROSS + DOWN );
const NEAR = ACROSS + DOWN + 1;
const FROM = vec2i( 256, 128 );
/** the steps of nearness in one doubling of how far off it is, and the least that is told apart, as a power of two of metres */
const STEPS = 356.0;
const LEAST = -5.0;
fn nearness( far: f32 ) -> u32 { return u32( clamp( 8191 - ( log2( max( far, 1e-3 ) ) - LEAST ) * STEPS, 1, 8191 ) ); }

/** Where something is in the older picture, in between and in the newer, in parts of the picture, and how far off, metres. */
struct Goes { older: vec3f, mid: vec3f, newer: vec3f }

fn seenAt( clip: vec4f, w: f32 ) -> vec3f { return vec3f( clip.xy / clip.w * vec2f( 0.5, -0.5 ) + 0.5, clip.w / w ); }

/** Where what a pixel of one of the pictures shows is in all three. */
fn goes( at: vec2i, of_older: bool ) -> Goes {

	let uv = ( vec2f( at ) + 0.5 ) * frame.size.zw;
	let clip = uv * vec2f( 2, -2 ) + vec2f( -1, 1 );
	// ( a place with its fourth number, which is 0 for the sky: that is a way without an end. Metres count as many times that )
	if ( of_older ) {

		let p = halfway.back * vec4f( clip, textureLoad( fronts_older, at, 0 ), 1 );
		let told = textureLoad( moves_older, at, 0 );
		let by = select( told.xyz, vec3f( 0 ), told.w > 1700 ) * halfway.goes_on * p.w;
		let w = max( p.w, 1e-7 );
		return Goes( seenAt( frame.before * p, w ), seenAt( halfway.mid * vec4f( p.xyz + by * halfway.share, p.w ), w ), seenAt( frame.still * vec4f( p.xyz + by, p.w ), w ) );

	}
	let p = frame.fromClip * vec4f( clip, textureLoad( fronts, at, 0 ), 1 );
	let told = textureLoad( moves, at, 0 );
	let by = select( told.xyz, vec3f( 0 ), told.w > 1700 ) * p.w;
	let w = max( p.w, 1e-7 );
	return Goes( seenAt( frame.before * vec4f( p.xyz - by, p.w ), w ), seenAt( halfway.mid * vec4f( p.xyz - by * ( 1 - halfway.share ), p.w ), w ), seenAt( frame.still * p, w ) );

}

/** Whether a place lies in the picture. */
fn within( p: vec2f ) -> bool { return all( p >= vec2f( 0 ) ) && all( p < vec2f( 1 ) ); }

@compute @workgroup_size( 8, 8 ) fn sow( @builtin( global_invocation_id ) id: vec3u ) {

	let size = vec2i( frame.size.xy );
	let at = vec2i( id.xy );
	if ( any( at >= size ) ) { return; }
	let g = goes( at, OLDER );
	let mid = g.mid;
	let to = vec2i( floor( mid.xy * frame.size.xy ) );
	let from_ = at - to + FROM;
	// ( what goes farther than a seed can tell is a leap: nobody follows it )
	if ( mid.z <= 0 || any( to < vec2i( 0 ) ) || any( to >= size ) || any( from_ < vec2i( 0 ) ) || any( from_ >= 2 * FROM ) ) { return; }
	// ( what has gone out of the newer picture is not hidden there: it comes first like what that one shows )
	let first = ! OLDER || ! within( g.newer.xy );
	atomicMax( &sown[ to.y * size.x + to.x ], select( 0u, 1u << 31, first ) | ( nearness( mid.z ) << NEAR ) | select( NEWER, 0u, OLDER ) | ( u32( from_.x ) << DOWN ) | u32( from_.y ) );

}

/** how many steps nearer what stands beside a pixel must be for the pixel to go with it: its edge lies half over what is behind it */
const NEARER = 15u;
/** how much nearer than expected, as a part of how far off it is, something must be to hide it */
const HIDES = 0.03;
/** what a picture still counts for right beside something nearer, whose colour has run over the edge there: next to nothing, but where the other has nothing to show */
const BESIDE = 0.06;

/** How much of a place is to be seen in a picture where nothing nearer stands before it. */
fn openAt( fronts: texture_depth_2d, p: vec3f ) -> f32 {

	if ( ! within( p.xy ) ) { return 0; }
	let q = p.xy * frame.size.xy - 0.5;
	let low = vec2i( floor( q ) );
	let part = q - floor( q );
	let last = vec2i( frame.size.xy ) - 1;
	var open = 0.0;
	for ( var k = 0; k < 4; k ++ ) {

		let o = vec2i( k & 1, k >> 1 );
		let far = halfway.near / max( textureLoad( fronts, clamp( low + o, vec2i( 0 ), last ), 0 ), 1e-9 );
		let share = select( 1 - part, part, o == vec2i( 1 ) );
		open += select( 0.0, share.x * share.y, far > p.z * ( 1 - HIDES ) );

	}
	for ( var k = 0; k < 4; k ++ ) {

		let o = vec2i( k & 1, k >> 1 ) * 3 - 1;
		if ( halfway.near / max( textureLoad( fronts, clamp( low + o, vec2i( 0 ), last ), 0 ), 1e-9 ) <= p.z * ( 1 - HIDES ) ) { return open * BESIDE; }

	}
	return open;

}

/** The pixel that a seed found at `at` comes from. */
fn sourceOf( seed: u32, at: vec2i ) -> vec2i { return at + vec2i( i32( ( seed >> DOWN ) & ( ( 1u << ACROSS ) - 1 ) ), i32( seed & ( ( 1u << DOWN ) - 1 ) ) ) - FROM; }

@compute @workgroup_size( 8, 8 ) fn lay( @builtin( global_invocation_id ) id: vec3u ) {

	let size = vec2i( frame.size.xy );
	let at = vec2i( id.xy );
	if ( any( at >= size ) ) { return; }
	let mask = ( 1u << NEARS ) - 1;
	var here = at;
	var best = field[ at.y * size.x + at.x ];
	var near = ( best >> NEAR ) & mask;
	near += select( 0u, NEARER, near > 0 );
	for ( var j = -1; j <= 1; j ++ ) { for ( var i = -1; i <= 1; i ++ ) {

		let q = clamp( at + vec2i( i, j ), vec2i( 0 ), size - 1 );
		let one = field[ q.y * size.x + q.x ];
		let own = ( one >> NEAR ) & mask;
		if ( own > near ) { near = own; best = one; here = q; }

	} }
	// ( where nothing comes to, what the newer picture shows there stands )
	var g: Goes;
	var of_older = false;
	if ( best == 0 ) { g = goes( at, false ); g.mid = g.newer; g.older = g.newer; }
	else {

		of_older = ( best & NEWER ) == 0;
		g = goes( sourceOf( best, here ), of_older );
		// ( beside an edge lies what was behind it in either picture, and laid together from both that hardly shows. Where one of them has
		// no such place, by the side of the picture, it would: there each pixel is its own )
		let own = field[ at.y * size.x + at.x ];
		if ( own != 0 && any( here != at ) && ! ( within( g.older.xy ) && within( g.newer.xy ) ) ) {

			best = own;
			of_older = ( best & NEWER ) == 0;
			g = goes( sourceOf( best, at ), of_older );

		}

	}
	let place = ( vec2f( at ) + 0.5 ) * frame.size.zw;
	let back = g.older - g.mid;
	let on = g.newer - g.mid;
	var open = vec2f( 1 );
	if ( best == 0 ) { open.x = 0; }
	else if ( of_older ) { open.y = openAt( fronts, vec3f( place + on.xy, g.newer.z ) ); }
	else { open.x = openAt( fronts_older, vec3f( place + back.xy, g.older.z ) ); }
	textureStore( ways_out, at, vec4f( back.xy * frame.shown.xy, on.xy * frame.shown.xy ) );
	textureStore( seen_out, at, vec4f( open, 0, 0 ) );

}

/** A picture asked between its pixels, by a curve that keeps it as sharp as it is ( Catmull and Rom's, in five looks: Jimenez 2016 ). */
fn sharpAt( picture: texture_2d<f32>, p: vec2f ) -> vec3f {

	let mid = floor( p - 0.5 ) + 0.5;
	let f = p - mid;
	let w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) );
	let w1 = 1.0 + f * f * ( -2.5 + 1.5 * f );
	let w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) );
	let w3 = f * f * ( -0.5 + 0.5 * f );
	let w12 = w1 + w2;
	let one = frame.shown.zw;
	let t0 = ( mid - 1 ) * one;
	let t12 = ( mid + w2 / w12 ) * one;
	let t3 = ( mid + 2 ) * one;
	var sum = vec4f( textureSampleLevel( picture, smoothly, t12, 0 ).rgb, 1 ) * w12.x * w12.y;
	sum += vec4f( textureSampleLevel( picture, smoothly, vec2f( t12.x, t0.y ), 0 ).rgb, 1 ) * w12.x * w0.y;
	sum += vec4f( textureSampleLevel( picture, smoothly, vec2f( t0.x, t12.y ), 0 ).rgb, 1 ) * w0.x * w12.y;
	sum += vec4f( textureSampleLevel( picture, smoothly, vec2f( t3.x, t12.y ), 0 ).rgb, 1 ) * w3.x * w12.y;
	sum += vec4f( textureSampleLevel( picture, smoothly, vec2f( t12.x, t3.y ), 0 ).rgb, 1 ) * w12.x * w3.y;
	return clamp( sum.rgb / sum.a, vec3f( 0 ), vec3f( 1 ) );

}

/** what goes less than this stands, pixels; and two pictures that differ by no more than their grain are the same */
const STANDS = 0.04;
const GRAIN = 2.5 / 255;

@compute @workgroup_size( 8, 8 ) fn paint( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= frame.shown.xy ) ) { return; }
	let at = vec2f( id.xy ) + 0.5;
	let texel = vec2i( at * frame.shown.zw * frame.size.xy );
	let way = textureLoad( ways, texel, 0 );
	let open = textureSampleLevel( seen, smoothly, at * frame.shown.zw, 0 ).xy;
	let to_older = at + way.xy;
	let to_newer = at + way.zw;
	var a: vec3f;
	var b: vec3f;
	if ( all( abs( way ) < vec4f( STANDS ) ) ) {

		a = textureLoad( older, id.xy, 0 ).rgb;
		b = textureLoad( newer, id.xy, 0 ).rgb;
		if ( all( abs( a - b ) <= vec3f( GRAIN ) ) ) { a = b; }

	} else {

		a = sharpAt( older, to_older );
		b = sharpAt( newer, to_newer );

	}
	var share = open * vec2f( 1 - halfway.share, halfway.share );
	if ( any( to_older < vec2f( 0 ) ) || any( to_older > frame.shown.xy ) ) { share.x = 0; }
	if ( any( to_newer < vec2f( 0 ) ) || any( to_newer > frame.shown.xy ) ) { share.y = 0; }
	let all_ = share.x + share.y;
	textureStore( between, id.xy, vec4f( select( b, ( a * share.x + b * share.y ) / max( all_, 1e-4 ), all_ > 1e-3 ), 1 ) );

}
