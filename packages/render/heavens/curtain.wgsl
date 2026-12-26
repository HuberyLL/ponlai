// curtain.wgsl: coloured light high in the night air, as curtains that hang along the lines of a planet's pull. After Lawlor and Genetti, "Interactive
// Volume Rendering Aurora on the GPU" (2011): where the light comes down, seen from above; how strongly the air glows by height; and the sum of
// both along the line of sight. Kilometres; the eye stands in the middle of the map.
//
// It is kept as a picture of the whole sky round ( drapes.wgsl ) that is made a few texels at a time ( `gaze` ). The map from above is put together
// where a line of sight asks for it: from what of it is smooth ( `bend`: how far slow air has bent the curtains, and the mist about them ) and from
// what goes along each curtain ( `thread` ).
//!use common.wgsl
//!use drapes.wgsl

struct Glow {
	across: f32, many: f32, apart: f32, thin: f32,		// km: the map's side; how many curtains; km between two; km: how thick a sheet is
	fold: vec4f,							// km that the sheets are bent: over 420, 130, 40 and 11 km
	threads: f32, tall: f32, haze: f32, gaps: f32,		// how far the threads stand out; km: how high the light reaches; how much of it lies loose about the sheets; how much of their length is dark
	lean: vec2f, heading: f32, first: f32,	// how far a line of light leans for each km of height; degrees that the curtains run; km ahead of the eye to the nearest
	mass: vec4f,							// a gathering of light: its place, how wide it is, km, how strong
	loose: vec4f,							// a faint light between and about the sheets: how strong, how wide it reaches, km; how far the colour changes from place to place; how much light a gathering has of its own, beside its sheets
	time: f32, seed: f32,					// s
	pad: vec2f,
};

@group( 0 ) @binding( 0 ) var<uniform> G_: Glow;
@group( 0 ) @binding( 1 ) var folds_out: texture_storage_2d<rg32float, write>;		// km that a place lies further along the curtains, and across them, than it stands
@group( 0 ) @binding( 2 ) var mists_out: texture_storage_2d<rgba16float, write>;	// how much of a gathering there is; how uneven the faint light is, and the gathering's own
@group( 0 ) @binding( 3 ) var<storage, read_write> threads_out: array<vec2u>;		// for places along each curtain how bright it is, its colour, how high it reaches, and how bright without its threads
@group( 0 ) @binding( 4 ) var folds: texture_2d<f32>;
@group( 0 ) @binding( 5 ) var mists: texture_2d<f32>;
@group( 0 ) @binding( 6 ) var<storage, read> threads: array<vec2u>;
@group( 0 ) @binding( 7 ) var smooth_: sampler;
@group( 0 ) @binding( 8 ) var sky_out: texture_storage_2d<r32uint, write>;
@group( 0 ) @binding( 9 ) var<uniform> first: vec4u;		// which rows of the bends are made, or which texel of every tile of the sky

const R = 6371.0;
const LOW = 92.0;		// km: no light gets lower
const HIGH = 420.0;
// Strong colours, as the night's colour step keeps what has a colour of its own.
const ROSE = vec3f( 0.3, 0.13, 1.0 );		// the lower edge
const VIOLET = vec3f( 0.32, 0.17, 1.0 );
const AZURE = vec3f( 0.09, 0.27, 1.0 );
const CYAN = vec3f( 0.01, 0.25, 1.0 );			// where it gathers
const PALE = vec3f( 0.04, 0.32, 1.0 );		// and in the midst of that
const CURTAINS = 4u;		// at most,
const PLACES = 16384u;		// and places along each
const ROWS = 64u;
const WINDOW = 60.0;		// km to either side of a sheet that its light reaches
const TILE = 8u;			// texels a side; each has its turn in another frame

fn dots( i: vec3i, f: vec3f, k: u32 ) -> f32 { return dot( unit3( vec3u( i + 65536 ) + vec3u( k * 1009u, k, 0u ) ) * 2.0 - 1.0, f ); }

// Gradient noise, about - 1 to 1, and its three slots of time.
fn drift( p: vec2f, t: f32, k: u32 ) -> f32 {

	let q = vec3f( p, t );
	let i = vec3i( floor( q ) );
	let f = q - floor( q );
	let w = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	var s = 0.0;
	for ( var c = 0u; c < 8u; c ++ ) {

		let o = vec3i( vec3u( c & 1u, ( c >> 1u ) & 1u, c >> 2u ) );
		let v = mix( vec3f( 1.0 ) - w, w, vec3f( o ) );
		s += v.x * v.y * v.z * dots( i + o, f - vec3f( o ), k );

	}
	return s * 1.6;

}

// Along the curtains, and across them, away from the eye.
fn turned_to( p: vec2f ) -> vec2f { let a = cis( G_.heading * PI / 180.0 ); return vec2f( dot( p, a ), dot( p, vec2f( - a.y, a.x ) ) ); }
fn salt() -> u32 { return u32( G_.seed ) * 16u; }

@compute @workgroup_size( 8, 8 )
fn bend( @builtin( global_invocation_id ) g: vec3u ) {

	let n = textureDimensions( folds_out );
	let at = g.xy + vec2u( 0u, first.x * ROWS );
	if ( any( at >= n ) ) { return; }
	let p = ( ( vec2f( at ) + 0.5 ) / vec2f( n ) - 0.5 ) * G_.across;
	let k = salt();

	// bent by slow air: great arcs first, folds in them, curls in those
	let plain = turned_to( p );
	var q = plain;
	let sizes = vec4f( 420.0, 130.0, 40.0, 11.0 );
	let paces = vec4f( 900.0, 400.0, 150.0, 60.0 );
	for ( var j = 0u; j < 4u; j ++ ) {

		let t = G_.time / paces[ j ];
		q += G_.fold[ j ] * vec2f( drift( q / sizes[ j ], t, k + 2u * j ), drift( q / sizes[ j ] + 17.3, t, k + 2u * j + 1u ) ) * vec2f( 0.6, 1.0 );

	}
	textureStore( folds_out, at, vec4f( q - plain, 0.0, 0.0 ) );

	var near = 0.0;
	if ( G_.mass.w > 0.0 ) {

		// not round: its rim is drawn out and torn by the same slow air
		let off = p - G_.mass.xy + 0.45 * G_.mass.z * vec2f( drift( p / ( 0.9 * G_.mass.z ), G_.time / 500.0, k + 21u ), drift( p / ( 0.9 * G_.mass.z ) + 9.1, G_.time / 500.0, k + 22u ) );
		near = exp( - dot( off, off ) / ( G_.mass.z * G_.mass.z ) );

	}
	textureStore( mists_out, at, vec4f( near, max( 1.0 + 0.9 * drift( q / 240.0, G_.time / 800.0, k + 15u ), 0.0 ), 1.0 + 0.5 * drift( p / 30.0, G_.time / 150.0, k + 23u ), 0.0 ) );

}

// km from the middle to the end of what is told along a curtain
fn told_to() -> f32 { return 0.7072 * G_.across + 260.0; }

// How a curtain is along its length: wide stretches, and threads in them that brighten and fade.
@compute @workgroup_size( 64 )
fn thread( @builtin( global_invocation_id ) g: vec3u ) {

	let j = g.x / PLACES;
	if ( j >= min( u32( G_.many ), CURTAINS ) ) { return; }
	let k = salt();
	let own = f32( j ) * 31.7;
	let along = ( ( f32( g.x % PLACES ) + 0.5 ) / f32( PLACES ) * 2.0 - 1.0 ) * told_to() + own * 13.0;
	let wide = smoothstep( - 0.75 + G_.gaps, 0.25 + G_.gaps, drift( vec2f( along / 170.0, own ), G_.time / 300.0, k + 10u ) + 0.4 * drift( vec2f( along / 55.0, own ), G_.time / 120.0, k + 11u ) );
	let fine = 0.8 * drift( vec2f( along / 14.0, own ), G_.time / 60.0, k + 12u ) + drift( vec2f( along / 4.0, own ), G_.time / 35.0, k + 13u ) + 0.9 * drift( vec2f( along / 1.3, own ), G_.time / 22.0, k + 14u );
	let bright = 0.08 + 0.92 * wide;
	let hue = 0.5 + G_.loose.z * ( drift( vec2f( along / 170.0, own + 3.0 ), G_.time / 700.0, k + 15u ) + 0.45 * drift( vec2f( along / 60.0, own + 5.0 ), G_.time / 400.0, k + 15u ) ) + 0.2 * f32( j % 2u );
	let tall = 0.75 + 0.7 * drift( vec2f( along / 60.0, own + 8.0 ), G_.time / 200.0, k + 15u );
	threads_out[ g.x ] = vec2u( pack2x16float( vec2f( bright * max( 1.0 + G_.threads * fine, 0.08 ), hue ) ), pack2x16float( vec2f( tall, bright ) ) );

}

fn along_it( j: u32, x: f32 ) -> vec4f {

	let u = clamp( ( x / told_to() * 0.5 + 0.5 ) * f32( PLACES ) - 0.5, 0.0, f32( PLACES ) - 1.001 );
	let i = j * PLACES + u32( u );
	let a = threads[ i ];
	let b = threads[ i + 1u ];
	return mix( vec4f( unpack2x16float( a.x ), unpack2x16float( a.y ) ), vec4f( unpack2x16float( b.x ), unpack2x16float( b.y ) ), fract( u ) );

}

// ( so far apart in half floats two neighbours would be the same )
fn bent( p: vec2f ) -> vec2f {

	let n = i32( textureDimensions( folds ).x );
	let u = ( p / G_.across + 0.5 ) * f32( n ) - 0.5;
	let i = vec2i( floor( u ) );
	let f = u - floor( u );
	let a = clamp( i, vec2i( 0 ), vec2i( n - 1 ) );
	let b = clamp( i + 1, vec2i( 0 ), vec2i( n - 1 ) );
	return turned_to( p ) + mix( mix( textureLoad( folds, a, 0 ).xy, textureLoad( folds, vec2i( b.x, a.y ), 0 ).xy, f.x ), mix( textureLoad( folds, vec2i( a.x, b.y ), 0 ).xy, textureLoad( folds, b, 0 ).xy, f.x ), f.y );

}

var<private> lines: array<f32, CURTAINS>;	// km from the eye to each curtain
struct Foot { light: f32, hue: f32, tall: f32, q: vec2f, near: f32 };	// q: the place among the curtains; near: km to the next one

// The light that comes down at a place. coarse: 1 if the places that are asked lie too far apart to tell the threads: then their mean is told.
fn foot_at( p: vec2f, coarse: f32 ) -> Foot {

	let q = bent( p );
	let mist = textureSampleLevel( mists, smooth_, p / G_.across + 0.5, 0.0 ).xyz;
	var light = 0.0;
	var hue = 0.0;
	var tall = 0.0;
	var near = 1e9;

	for ( var j = 0u; j < min( u32( G_.many ), CURTAINS ); j ++ ) {

		let off = q.y - lines[ j ];
		near = min( near, abs( off ) );
		if ( abs( off ) > WINDOW ) { continue; }

		// a sheet is sharp towards the eye and lets a little light out behind
		let on = along_it( j, q.x );
		let b = exp( - off * off / ( G_.thin * G_.thin ) ) * on.x + G_.haze * exp( - max( off, 0.0 ) / ( 9.0 * G_.thin ) ) * smoothstep( - 2.0 * G_.thin, G_.thin, off ) * mix( on.x, on.w, coarse );
		light += b;
		hue += b * on.y;
		tall += b * on.z;

	}

	// what is not in a sheet: a dim blue all about them
	let e = ( q.y - G_.first - 0.5 * G_.apart * ( G_.many - 1.0 ) ) / G_.loose.y;
	let dim = G_.loose.x * exp( - e * e ) * mist.y;
	light += dim;
	hue += dim * 0.75;
	tall += dim * 1.5;

	if ( G_.mass.w > 0.0 ) {

		let own = G_.loose.w * mist.x * mist.x * mist.z;
		light = light * ( 1.0 + G_.mass.w * mist.x ) + own;
		hue = hue * ( 1.0 + G_.mass.w * mist.x ) + own * 0.9 + light * 1.5 * mist.x;
		tall = tall * ( 1.0 + G_.mass.w * mist.x ) + own + light * 1.4 * mist.x;

	}
	return Foot( light, hue / max( light, 1e-5 ), tall / max( light, 1e-5 ), q, near );

}

// How the air glows at a height: at once at the lower edge, then less and less; the edge is rose, what stands over it violet or blue. Where the light
// gathers it is cyan all through.
fn glow( h: f32, hue: f32, tall: f32 ) -> vec3f {

	let up = h - 97.0;
	let edge = smoothstep( - 5.0, 3.0, up );
	let low = exp( - max( up, 0.0 ) / ( 0.22 * G_.tall ) );
	let high = exp( - max( up, 0.0 ) / ( G_.tall * clamp( tall, 0.35, 3.2 ) ) );
	let gathers = smoothstep( 1.0, 1.6, hue );
	let body = mix( mix( VIOLET, AZURE, smoothstep( 0.3, 0.75, hue ) ), mix( CYAN, PALE, smoothstep( 1.7, 2.3, hue ) ), gathers );
	return edge * ( mix( ROSE, body, smoothstep( 0.7, 1.5, hue ) ) * low * 1.1 + body * high * 0.8 * ( 1.0 - 0.45 * low ) );

}

// Where a line from the ground is this high over the round world.
fn reaches( d: vec3f, h: f32 ) -> f32 { let b = R * d.z; return sqrt( b * b + 2.0 * R * h + h * h ) - b; }

const MOST = 240u;			// steps along a line of sight

// What comes along some lines of sight: short steps through a sheet and at the lower edge of the light, long ones where it is even.
@compute @workgroup_size( 8, 8 )
fn gaze( @builtin( global_invocation_id ) g: vec3u ) {

	// ( the texels of a tile in an order that leaves no pattern )
	let n = first.x;
	let x = n ^ ( n >> 1u );
	let at = g.xy * TILE + vec2u( ( ( n & 1u ) << 2u ) | ( ( n >> 1u ) & 2u ) | ( ( n >> 4u ) & 1u ), ( ( x & 1u ) << 2u ) | ( ( x >> 1u ) & 2u ) | ( ( x >> 4u ) & 1u ) );
	let size = textureDimensions( sky_out );
	if ( any( at >= size ) ) { return; }
	let d = way_of( ( vec2f( at ) + 0.5 ) / vec2f( size ) );
	for ( var j = 0u; j < CURTAINS; j ++ ) { lines[ j ] = G_.first + G_.apart * ( f32( j ) + 0.35 * drift( vec2f( f32( j ) * 7.7, 0.0 ), 0.5, salt() + 9u ) ); }

	let end = reaches( d, HIGH );
	var t = reaches( d, LOW );
	var stride = 0.0;
	var before = vec3f( 0.0 );
	var q = vec2f( 0.0 );
	var bends = 1.0;		// how many times faster a place moves among the bent curtains than over the ground
	var sum = vec3f( 0.0 );

	for ( var i = 0u; i < MOST; i ++ ) {

		let p = d * t;
		let h = p.z + dot( p.xy, p.xy ) / ( 2.0 * R );
		let foot = p.xy - G_.lean * ( h - 100.0 );
		if ( any( abs( foot ) > vec2f( 0.5 * G_.across ) ) ) { break; }
		let rises = d.z + dot( p.xy, d.xy ) / R;
		let runs = max( length( d.xy - G_.lean * rises ), 0.02 );
		let f = foot_at( foot, smoothstep( 0.6, 2.0, stride * runs * bends ) );
		var now = vec3f( 0.0 );
		if ( f.light > 1e-4 ) { now = f.light * glow( h, f.hue, f.tall ); }
		sum += 0.5 * ( before + now ) * stride;
		if ( t >= end ) { break; }

		if ( i > 0u ) { bends = clamp( distance( f.q, q ) / ( runs * stride ), 1.0, 5.0 ); }
		let free = min( 0.16 * G_.thin + 0.3 * max( f.near - 1.5 * G_.thin, 0.0 ), max( abs( f.near - WINDOW ), 2.0 ) );
		stride = min( free / ( runs * bends ), ( 2.5 + 0.12 * max( h - 100.0, 0.0 ) ) / max( rises, 1e-3 ) );
		stride = clamp( stride, ( end - t ) / f32( MOST - 1u - i ), end - t );
		q = f.q;
		before = now;
		t += stride;

	}
	textureStore( sky_out, at, vec4u( packed( sum / 100.0, unit3( vec3u( at, 7u ) ) ), 0u, 0u, 0u ) );

}
