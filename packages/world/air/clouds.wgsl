// needs: frame.wgsl, air.wgsl, overcast.wgsl
// Heaps of cloud in a layer over the land: the way of each pixel is followed through them, and at every step it is asked how
// much sun comes there through the rest of the cloud and how much sky. The same is asked for all ways at once, small, for what
// water mirrors, and straight along the sun, for the shadows that clouds throw.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var smoothly: sampler;
@group( 0 ) @binding( 2 ) var again: sampler;
@group( 0 ) @binding( 3 ) var block: texture_3d<f32>;
@group( 0 ) @binding( 4 ) var gathers: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var<storage, read> around: array<vec4f, 10>;
@group( 0 ) @binding( 6 ) var depths: texture_depth_2d;
@group( 0 ) @binding( 7 ) var last: texture_2d<f32>;
@group( 0 ) @binding( 8 ) var clouds: texture_storage_2d<rgba16float, write>;         // light, and what is left of what lies behind
@group( 0 ) @binding( 9 ) var through: texture_2d<f32>;
const LOW = 1350.0;         // where their flat feet are, metres, and how high the tallest stand
const TALL = 1900.0;
const THICK = 0.045;        // what a metre of the densest takes of light
const FARTHEST = 45000.0;

/** over the round of the sea */
fn heightOf( p: vec3f ) -> f32 { let o = p.xz - frame.eye.xz; return p.y + dot( o, o ) / 12720000; }

/** how dense it is at a place; `fine`: with its small billows too */
fn dense( p: vec3f, h: f32, fine: bool ) -> f32 {

	let up = ( h - LOW ) / TALL;
	if ( up <= 0 || up >= 1 ) { return 0; }
	let drift = vec2f( frame.wind.x, frame.wind.y ) * frame.eye.w * 9.0;
	// ( the tops lean with the wind )
	let at = vec3f( p.x - drift.x - frame.wind.x * up * 420, h, p.z - drift.y - frame.wind.y * up * 420 );
	let map = textureSampleLevel( gathers, again, at.xz / 33000, 0 );
	let much = clamp( map.r - 0.62 + frame.world.z * 0.55, 0.0, 1.0 );
	if ( much <= 0 ) { return 0; }
	let tall = mix( 0.28, 1.0, map.g * smoothstep( 0.0, 0.3, much ) );
	let e = up / tall;
	if ( e >= 1 ) { return 0; }
	// flat below, round above
	let form = smoothstep( 0.0, 0.08, e ) * smoothstep( 1.0, 0.25, e );
	let b = textureSampleLevel( block, again, at / 4300, 0 );
	let shape = clamp( ( b.r * form - ( 1 - min( much * 2.6, 0.92 ) ) ) / min( much * 2.6, 0.92 ), 0.0, 1.0 );
	if ( shape <= 0 || ! fine ) { return min( shape * 1.8, 1.0 ); }
	let c = textureSampleLevel( block, again, ( at + b.a * 60 ) / 760, 0 );
	let bite = mix( 1 - c.g, c.b, clamp( e * 4, 0.0, 1.0 ) ) * 0.46;
	// ( a heap ends within some ten metres: it is thick right behind its edge )
	return clamp( ( shape - bite * ( 1 - shape * 0.55 ) ) / ( 1 - bite * 0.8 ) * 2.8, 0.0, 1.0 ) * mix( 0.4, 1.0, clamp( e * 1.6, 0.0, 1.0 ) );

}

fn phase( c: f32, g: f32 ) -> f32 { return ( 1 - g * g ) / ( 4 * PI * pow( 1 + g * g - 2 * g * c, 1.5 ) ); }

/** where a way crosses the layer: from, to */
fn crossing( eye: vec3f, way: vec3f ) -> vec2f {

	let r = 6360.0 + eye.y / 1000;
	let a = toSphere( r, way.y, 6360.0 + LOW / 1000 ) * 1000;
	let b = toSphere( r, way.y, 6360.0 + ( LOW + TALL ) / 1000 ) * 1000;
	if ( eye.y < LOW ) { if ( toSphere( r, way.y, 6360.0 ) > 0 && way.y < 0 ) { return vec2f( 0 ); } return vec2f( a, b ); }
	if ( eye.y > LOW + TALL ) { if ( b < 0 ) { return vec2f( 0 ); } return vec2f( b, select( b * 1.0 + 6000, a, a > 0 ) ); }
	return vec2f( 0, select( b, min( b, a ), a > 0 ) );

}

fn along( eye: vec3f, way: vec3f, turn: f32, steps: f32 ) -> vec4f {

	let c = crossing( eye, way );
	if ( c.y <= c.x || c.x > FARTHEST ) { return vec4f( 0, 0, 0, 1 ); }
	let long = min( c.y - c.x, 14000.0 );
	let sun = frame.sun.xyz;
	let mu = dot( way, sun );
	let lit = around[ 9 ].rgb;
	let above = max( vec3f( 0 ), around[ 0 ].rgb * 0.282095 * 1.15 );        // the sky's mean light
	let below = vec3f( 0.10, 0.10, 0.08 ) * ( lit * max( sun.y, 0.0 ) + above * PI ) / PI;
	var sum = vec3f( 0 );
	var left = 1.0;
	var seen = 0.0;
	var weight = 0.0;
	let step = long / steps;
	var s = c.x + turn * step;
	for ( var k = 0.0; k < steps; k += 1 ) {

		let p = eye + way * s;
		let h = heightOf( p );
		let d = dense( p, h, true );
		if ( d > 0.001 ) {

			// how much cloud lies towards the sun
			var deep = 0.0;
			var o = 0.0;
			var m = 28.0;
			for ( var i = 0; i < 6; i ++ ) { o += m; let q = p + sun * ( o - m * 0.5 ); deep += dense( q, heightOf( q ), i < 3 ) * m; m *= 1.75; }
			deep *= THICK;
			// ( light that has turned many times in the cloud goes farther and forgets where it came from: Wrenninge 2013 )
			var glow = 0.0;
			var a = 1.0;
			for ( var i = 0; i < 4; i ++ ) { glow += a * exp( -deep * a ) * mix( phase( mu, 0.8 * a ), phase( mu, -0.25 * a ), 0.35 ) * mix( 1.0, 0.75, a ); a *= 0.5; }
			// ( and what has turned too often to be followed seeps through even a thick one: a cloud's foot is grey, not dark )
			glow += 0.075 / ( 1 + 0.11 * deep );
			let up = clamp( ( h - LOW ) / TALL, 0.0, 1.0 );
			let give = lit * glow * 1.55 + above * mix( 0.35, 1.0, sqrt( up ) ) * 0.9 + below * ( 1 - up ) * 0.5;
			let takes = d * THICK;
			let kept = exp( -takes * step );
			sum += left * give * ( 1 - kept );
			seen += s * left * ( 1 - kept );
			weight += left * ( 1 - kept );
			left *= kept;
			if ( left < 0.01 ) { left = 0; break; }

		}
		s += step;

	}
	if ( weight <= 0 ) { return vec4f( 0, 0, 0, 1 ); }
	// what the air between takes, and gives instead: far clouds go into the haze
	let far = seen / weight / 1000;
	let thin = exp( -( BLUE * 0.75 + ( DUST + DUST_TAKES ) * frame.world.y * 0.42 ) * far );
	let fade = smoothstep( FARTHEST, FARTHEST * 0.45, seen / weight );
	return vec4f( sum * thin * fade, 1 - ( 1 - left ) * dot( thin, vec3f( 0.3, 0.5, 0.2 ) ) * fade );

}

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	let size = vec2f( textureDimensions( clouds ) );
	if ( any( vec2f( at.xy ) >= size ) ) { return; }
	let uv = ( vec2f( at.xy ) + 0.5 ) / size;
	// ( behind the land they need not be looked for )
	let p = vec2i( uv * frame.size.xy );
	let edge = vec2i( frame.size.xy ) - 1;
	if ( textureLoad( depths, p, 0 ) > 0 && textureLoad( depths, clamp( p + vec2i( 3, 3 ), vec2i( 0 ), edge ), 0 ) > 0 && textureLoad( depths, clamp( p - vec2i( 3, 3 ), vec2i( 0 ), edge ), 0 ) > 0 && textureLoad( depths, clamp( p + vec2i( 3, -3 ), vec2i( 0 ), edge ), 0 ) > 0 && textureLoad( depths, clamp( p + vec2i( -3, 3 ), vec2i( 0 ), edge ), 0 ) > 0 ) { textureStore( clouds, at.xy, vec4f( 0, 0, 0, 1 ) ); return; }
	let way = wayOf( &frame, uv );
	var c = along( frame.eye.xyz, way, fract( woven( vec2f( at.xy ), frame.lens.z ) ), 72 );
	let q = frame.before * vec4f( frame.eye.xyz + way * 9000, 1 );
	let old = q.xy / q.w * vec2f( 0.5, -0.5 ) + 0.5;
	if ( frame.world.w > 0 && q.w > 0 && all( old > vec2f( 0 ) ) && all( old < vec2f( 1 ) ) ) { c = mix( textureSampleLevel( last, smoothly, old, 0 ), c, 0.09 ); }
	textureStore( clouds, at.xy, c );

}

override ONE_IN = 4u;       // of each row and each column of the small square, one in so many is made anew
/** All ways over the horizon on one small square. */
@compute @workgroup_size( 8, 8 ) fn dome( @builtin( global_invocation_id ) at: vec3u ) {

	let n = u32( frame.lens.z );
	let p = at.xy * ONE_IN + vec2u( n % ONE_IN, ( n / ONE_IN ) % ONE_IN );
	let size = textureDimensions( clouds );
	let e = ( vec2f( p ) + 0.5 ) / vec2f( size ) * 2 - 1;
	let x = vec2f( e.x + e.y, e.x - e.y ) / 2;
	let way = normalize( vec3f( x.x, max( 1 - abs( x.x ) - abs( x.y ), 0.004 ), x.y ) );
	let c = along( vec3f( frame.eye.x, 2, frame.eye.z ), way, hash1( p + n ), 40 );
	textureStore( clouds, p, c );

}

/** How much sun is left under the clouds, over a wide square round the eye. */
override STRIPS = 16u;       // in so many pictures all of it is made anew, some rows in each
@compute @workgroup_size( 8, 8 ) fn shade( @builtin( global_invocation_id ) id: vec3u ) {

	let size = vec2f( textureDimensions( clouds ) );
	let at = vec2u( id.x, id.y + u32( frame.lens.z ) % STRIPS * u32( size.y ) / STRIPS );
	let xz = shadeFrom( ( vec2f( at ) + 0.5 ) / size );
	let sun = normalize( vec3f( frame.sun.x, max( frame.sun.y, 0.08 ), frame.sun.z ) );
	var deep = 0.0;
	let long = TALL / sun.y;
	for ( var k = 0.0; k < 20; k += 1 ) { let s = LOW / sun.y + ( k + 0.5 ) / 20 * long; let p = vec3f( xz.x, 0, xz.y ) + sun * s; deep += dense( p, p.y, false ) * long / 20; }
	textureStore( clouds, at, vec4f( max( exp( -deep * THICK * 0.55 ), 0.04 ) ) );

}
