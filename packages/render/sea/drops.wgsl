// drops.wgsl: the water in the air that is seen drop by drop (spray.wgsl): balls of white water, drawn out along their way while the
// shutter is open, since each pass finds them at another moment of it.
//!use common.wgsl
//!use eye.wgsl
//!use air.wgsl
//!use lit.wgsl
//!use sunlit.wgsl
//!use lands.wgsl

struct Drops {
	white: vec4f,			// their colour; no drop is smaller than this, metres
	shutter: f32,			// how long a picture is lit, s
	pass_now: u32,
	slack: vec2f,
};

struct Drop {
	at: vec3f,
	size: f32,				// its radius; 0: no drop
	speed: vec3f,
	age: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> E: Eye;
@group( 0 ) @binding( 1 ) var<uniform> A: Air;
@group( 0 ) @binding( 2 ) var<uniform> D: Drops;
@group( 0 ) @binding( 3 ) var<uniform> W: Sunlit;
@group( 0 ) @binding( 4 ) var<storage, read> drops: array<Drop>;
@group( 0 ) @binding( 5 ) var bright: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var smooth_round: sampler;
@group( 0 ) @binding( 7 ) var shade: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var upward: texture_2d<f32>;
@group( 0 ) @binding( 9 ) var<uniform> M: Veil;
@group( 0 ) @binding( 10 ) var crossed: texture_3d<f32>;
@group( 0 ) @binding( 11 ) var aside: texture_3d<f32>;

struct Ball { @builtin( position ) place: vec4f, @location( 0 ) side: vec2f, @location( 1 ) at: vec3f, @location( 2 ) share: f32, @location( 3 ) open: vec2f };

@vertex
fn vs( @builtin( vertex_index ) i: u32, @builtin( instance_index ) k: u32 ) -> Ball {

	let d = drops[ k ];
	let p = d.at + d.speed * D.shutter * ( unit3( vec3u( k, D.pass_now, 91u ) ).x - 0.5 );
	let far = dot( p - E.at.xyz, E.ahead.xyz );
	if ( d.size <= 0.0 || far < NEAR ) { return Ball( vec4f( 0.0, 0.0, 0.0, 1.0 ), vec2f( 0.0 ), p, 0.0, vec2f( 0.0 ) ); }

	// One that is smaller than a pixel is drawn as large as one, and fainter.
	let own = max( d.size, D.white.w ) * E.at.w / far;
	let shown = max( own, 0.75 );
	let side = vec2f( f32( ( 0x32u >> i ) & 1u ), f32( ( 0x2cu >> i ) & 1u ) ) * 2.0 - 1.0;
	var q = clip( E, p, 0.0 );
	q += vec4f( 2.0 * side * shown / vec2f( E.ahead.w, E.right.w ) * q.w, 0.0, 0.0 );
	return Ball( q, side, p, own * own / ( shown * shown ), open_at( p.xy, W.toward.w - p.z ) );

}

@fragment
fn fs( b: Ball ) -> @location( 0 ) vec4f {

	let r = dot( b.side, b.side );
	if ( r > 1.0 ) { discard; }

	// Light goes in and comes out all round, somewhat more on the side that it came from.
	let n = E.right.xyz * b.side.x + E.up.xyz * b.side.y - E.ahead.xyz * sqrt( 1.0 - r );
	let up = vec3f( 0.0, 0.0, 1.0 );
	let mist = veiled( b.at, n );
	let sun = W.sunlight.rgb * b.open.x * mist.x;
	let light = D.white.rgb / PI * ( 0.55 * ( sun * max( dot( n, W.toward.xyz ), 0.0 ) + b.open.y * from_sky( n ) + from_under( b.at, n ) ) + 0.45 * ( 0.25 * sun + 0.5 * ( b.open.y * from_sky( up ) + from_under( b.at, - up ) ) ) + mist.y * W.sunlight.rgb );
	let d = b.at - E.at.xyz;
	return vec4f( through_air( A, light, normalize( d ), length( d ) ), 1.0 ) * b.share;

}
