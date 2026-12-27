// ball.wgsl: the great moon as it stands in the sky, a ball that is lit from one side: what comes from any way ( `moon_at` ) and what a pixel of a
// picture sees of it ( `moon_in` ). Its ground is grown in moon.wgsl; lengths are in its half breadths.
//!use common.wgsl

struct Sight {
	right: vec4f, up: vec4f, ahead: vec4f,	// the camera: right and up are half the picture's breadth and height at distance 1; right.w: which of the face's smaller copies suits the picture
	moon: vec4f,							// the way to its middle; w: the sine of half its breadth
	top: vec4f,								// which way its top points; w: the light that its pale land sends, where a white card in the sun sends 1
	size: vec2u, spp: u32, round: f32,		// round 1: the whole sky ( across: from the west by north; down from straight up ) in place of a camera's picture
	glow: vec4f,							// round its edge: how strong and how wide the narrow glow is, and the wide one, in its half breadths
	lamp: vec4f,							// where the light on it comes from: right, up, towards us, as its face lies; w: how strongly that light shows hills and hollows
	dark: vec4f,							// x: the light left on the side turned away, y: how softly the one passes into the other, z: how much of the light comes back flat, as dust sends it, and not round, as chalk does; w: how far its lights and darks are drawn together
};

@group( 0 ) @binding( 20 ) var<uniform> S: Sight;
@group( 0 ) @binding( 21 ) var face: texture_2d<f32>;
@group( 0 ) @binding( 22 ) var still: sampler;
const ROOM = 1.012;			// so wide is the picture of its face

// The axes, on the ball at n, of the chart that the slopes were taken on.
fn frame_at( n: vec3f ) -> mat2x3f {

	let s = n.xy / ( 1.0 + n.z );
	let q = 1.0 / ( 1.0 + dot( s, s ) );
	return mat2x3f( vec3f( 1.0 - s.x * s.x + s.y * s.y, - 2.0 * s.x * s.y, - 2.0 * s.x ) * q, vec3f( - 2.0 * s.x * s.y, 1.0 + s.x * s.x - s.y * s.y, - 2.0 * s.y ) * q );

}

// The light that the ground sends from a place on the disc. A ball reads as one by its shade: one side is bright, the other sinks away, and where
// they meet the light lies so low that every hill and hollow stands out.
fn lit( p: vec2f, g: vec4f ) -> vec3f {

	let k = 1.0 / max( g.w, 0.001 );
	let q = p * min( 1.0, 0.9995 / max( length( p ), 1e-6 ) );
	let n = vec3f( q, sqrt( 1.0 - dot( q, q ) ) );
	let m = normalize( n - frame_at( n ) * ( g.yz * k * S.lamp.w ) );
	let x = dot( m, S.lamp.xyz );
	let sun = 0.5 * ( x + sqrt( x * x + S.dark.y * S.dark.y ) );
	let sent = mix( sun, 2.0 * sun / ( sun + n.z + 0.08 ), S.dark.z ) + S.dark.x;
	let tone = g.x * k;
	return mix( vec3f( 0.94, 0.985, 1.035 ), vec3f( 1.0, 0.99, 0.972 ), smoothstep( 0.25, 0.6, tone ) ) * tone * sent;

}

// By day the sky before it is brighter than all of its dark lands. Only its brightest streaks would show, as cracks in the blue; so its
// lights and darks come closer together, and the whole pale disc stands there.
const PALE = vec3f( 0.155, 0.152, 0.145 );

fn moon_at( d: vec3f ) -> vec4f {

	if ( dot( d, S.moon.xyz ) < 0.0 ) { return vec4f( 0.0 ); }
	let p = vec2f( dot( d, cross( S.moon.xyz, S.top.xyz ) ), dot( d, S.top.xyz ) ) / S.moon.w;
	let far = length( p );
	var c = vec4f( 0.0 );
	if ( far < ROOM ) { let g = textureSampleLevel( face, still, 0.5 + vec2f( p.x, - p.y ) * 0.5 / ROOM, S.right.w ); c = vec4f( mix( lit( p, g ), PALE, S.dark.w ) * g.w, g.w ); }

	// thin mist and the lens spread a little of its light round it and over its dark side, most beside the bright one
	let off = max( far - 1.0, 0.0 );
	let side = smoothstep( - 0.8, 0.6, dot( p / max( far, 1.0 ), S.lamp.xy ) / max( length( S.lamp.xy ), 0.001 ) );
	let glow = ( S.glow.x * exp( - off / S.glow.y ) + S.glow.z * exp( - off / S.glow.w ) ) * mix( 0.22, 1.0, side );
	return vec4f( S.top.w * ( c.xyz + glow ), c.w );

}

// Where a place of the picture looks.
fn looks_to( q: vec2f ) -> vec3f {

	if ( S.round > 0.5 ) { let e = ( 0.5 - q.y ) * PI; return vec3f( cos( e ) * cis( ( 0.5 - q.x ) * TAU ), sin( e ) ); }
	let p = q * 2.0 - 1.0;
	return normalize( S.ahead.xyz + p.x * S.right.xyz - p.y * S.up.xyz );

}

// Its light in a pixel, and how much it hides there of what stands behind it.
fn moon_in( g: vec2u ) -> vec4f {

	let one = 1.0 / vec2f( S.size );
	let mid = looks_to( ( vec2f( g ) + 0.5 ) * one );
	if ( dot( mid, S.moon.xyz ) < 0.0 ) { return vec4f( 0.0 ); }
	// the glow round it is even: one look tells it
	if ( length( cross( mid, S.moon.xyz ) ) > ROOM * S.moon.w + distance( mid, looks_to( ( vec2f( g ) + 1.5 ) * one ) ) ) { return moon_at( mid ); }

	var sum = vec4f( 0.0 );
	var hides = 0.0;
	let k = u32( sqrt( f32( S.spp ) ) + 0.5 );
	for ( var i = 0u; i < k * k; i ++ ) {

		// a bright edge is put together as the eye sees it, or it turns to steps
		let c = moon_at( looks_to( ( vec2f( g ) + ( vec2f( vec2u( i % k, i / k ) ) + 0.5 ) / f32( k ) ) * one ) );
		let w = 1.0 / ( 1.0 + 4.0 * max( c.x, max( c.y, c.z ) ) );
		sum += vec4f( c.xyz * w, w );
		hides += c.w;

	}
	return vec4f( sum.xyz / sum.w, hides / f32( k * k ) );

}
