// noise.wgsl: the turning of air that the grown clouds are too coarse to hold, as a block that repeats in every direction. A cloud
// is looked up a little to the side of where one asks, by this much: that folds its edge as real eddies do, and leaves the inside
// and the flat base as they were. It is no picture of clouds; without a cloud there is nothing for it to fold.
//
// x y z: a swirl without sources ( the curl of a potential ), finer and finer, an eddy half as wide shifting things by a share
// FALL as far. w: round knobs, for the heads that push up. Lengths are shares of the block's side.
//!use common.wgsl

const FALL = 0.63;			// 2 ^ -2/3: how a front roughened by eddies looks across scales
const FIRST = 4u;			// the widest eddies across the block
const TIMES = 5u;			// how many sizes

struct Block { n: u32, seed: u32, still: f32, level: u32 };

@group( 0 ) @binding( 0 ) var<uniform> B: Block;
@group( 0 ) @binding( 1 ) var block_out: texture_storage_3d<rgba16float, write>;
@group( 0 ) @binding( 2 ) var block_in: texture_3d<f32>;

fn corner( c: vec3i, period: i32, salt: u32 ) -> vec3f {

	let q = vec3u( ( c % period + period ) % period );
	return normalize( unit3( q + vec3u( salt * 131u + B.seed, salt * 57u, salt * 719u ) ) * 2.0 - 0.9999 );

}

// Gradient noise and its slope ( x y z ), with the value last ( w ).
fn slope_noise( p: vec3f, period: i32, salt: u32 ) -> vec4f {

	let i = vec3i( floor( p ) );
	let f = p - floor( p );
	let u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	let du = 30.0 * f * f * ( f * ( f - 2.0 ) + 1.0 );
	var v = 0.0;
	var g = vec3f( 0.0 );

	for ( var k = 0; k < 8; k ++ ) {

		let c = vec3i( k & 1, ( k >> 1 ) & 1, k >> 2 );
		let r = f - vec3f( c );
		let h = corner( i + c, period, salt );
		let d = dot( h, r );
		let w = select( 1.0 - u, u, c == vec3i( 1 ) );
		let dw = select( - du, du, c == vec3i( 1 ) );
		let a = w.x * w.y * w.z;
		v += a * d;
		g += a * h + d * vec3f( dw.x * w.y * w.z, w.x * dw.y * w.z, w.x * w.y * dw.z );

	}

	return vec4f( g, v );

}

// The height of round knobs packed side by side: 1 on their tops, falling to creases between.
fn knobs( p: vec3f, period: i32, salt: u32 ) -> f32 {

	let i = vec3i( floor( p ) );
	let f = p - floor( p );
	var d = 9.0;

	for ( var z = - 1; z <= 1; z ++ ) { for ( var y = - 1; y <= 1; y ++ ) { for ( var x = - 1; x <= 1; x ++ ) {

		let c = vec3i( x, y, z );
		let q = vec3u( ( ( i + c ) % period + period ) % period );
		let r = vec3f( c ) + unit3( q + vec3u( salt * 17u + B.seed, salt * 911u, salt * 5u ) ) - f;
		d = min( d, dot( r, r ) );

	} } }

	return 1.0 - d;

}

@compute @workgroup_size( 4, 4, 4 )
fn make( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( B.n ) ) ) { return; }

	let p = ( vec3f( g ) + 0.5 ) / f32( B.n );
	var d = vec3f( 0.0 );
	var h = 0.0;
	var size = 1.0;

	for ( var k = 0u; k < TIMES; k ++ ) {

		let c = FIRST << k;
		let q = p * f32( c );
		let a = slope_noise( q, i32( c ), 3u * k + 1u );
		let b = slope_noise( q + 0.37, i32( c ), 3u * k + 2u );
		let e = slope_noise( q + 0.71, i32( c ), 3u * k + 3u );
		d += size * vec3f( e.y - b.z, a.z - e.x, b.x - a.y );
		h += size * ( knobs( q, i32( c ), k + 40u ) - 0.62 );
		size *= FALL;

	}

	textureStore( block_out, g, vec4f( d, h ) / f32( FIRST ) );

}

// The next coarser copy, for places too far to see the fine ones.
@compute @workgroup_size( 4, 4, 4 )
fn halve( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= vec3u( B.n ) ) ) { return; }

	var s = vec4f( 0.0 );
	for ( var k = 0u; k < 8u; k ++ ) { s += textureLoad( block_in, vec3i( 2u * g + vec3u( k & 1u, ( k >> 1u ) & 1u, k >> 2u ) ), 0 ); }
	textureStore( block_out, g, s / 8.0 );

}
