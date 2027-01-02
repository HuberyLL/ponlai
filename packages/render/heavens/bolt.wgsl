// bolt.wgsl: a stroke of lightning as the eye sees its line: every piece of it dimmed by the cloud and the rain before it, and as wide as
// a lens draws so thin a thing.
//!use nets.wgsl

struct Bolt {
	right: vec4f, up: vec4f, ahead: vec4f,	// half the picture's breadth and height at distance 1, and where it looks
	eye: vec4f,				// w: 1/m for a gram of cloud in a cubic metre
	light: vec4f,			// all of the light that it sends one way; w: how long its way is, m
	size: vec2u,
	many: u32,				// places
	pad: u32,
};

@group( 0 ) @binding( 0 ) var<uniform> B: Bolt;
@group( 0 ) @binding( 1 ) var<storage, read> line: array<vec4f>;			// m; w: how bright the piece to the next place is, 0 where another line begins
@group( 0 ) @binding( 2 ) var<storage, read_write> pieces: array<vec4f>;	// where each begins in the picture, px, and how bright a px of it is
@group( 0 ) @binding( 3 ) var grams: texture_3d<f32>;
@group( 0 ) @binding( 5 ) var out: texture_storage_2d<rgba16float, write>;

const STEPS = 160u;
const KEEN = 0.6;			// px of 960: how wide the lens draws it, and the glow close about it
const SOFT = 2.2;
const ENDS = 4.0;			// so many times as far as the glow is wide nothing is left of it

fn lies( p: vec3f ) -> vec3f {

	let v = p - B.eye.xyz;
	let deep = dot( v, B.ahead.xyz );
	return vec3f( ( vec2f( dot( v, B.right.xyz ) / dot( B.right.xyz, B.right.xyz ), - dot( v, B.up.xyz ) / dot( B.up.xyz, B.up.xyz ) ) / max( deep, 1.0 ) * 0.5 + 0.5 ) * vec2f( B.size ), deep );

}

@compute @workgroup_size( 32 )
fn dimmed( @builtin( global_invocation_id ) g: vec3u ) {

	let i = g.x;
	if ( i >= B.many ) { return; }
	let p = line[ i ].xyz;
	let at = lies( p );
	if ( line[ i ].w <= 0.0 || at.z < 10.0 || i + 1u == B.many ) { pieces[ i ] = vec4f( at.xy, 0.0, 0.0 ); return; }

	let v = p - B.eye.xyz;
	let far = length( v );
	var m = 0.0;
	for ( var k = 0u; k < STEPS; k ++ ) {

		let w = risen( B.eye.xyz + v * ( ( f32( k ) + 0.5 ) / f32( STEPS ) ) );
		let net = net_of( w );
		if ( net < NETS ) { m += in_net( grams, net, w ).x; }

	}

	// half of the light a drop turns goes on nearly straight, so the cloud is half as thick for it
	let left = exp( - 0.5 * B.eye.w * m * far / f32( STEPS ) );
	let next = line[ i + 1u ].xyz;
	let px = 2.0 * length( B.right.xyz ) / f32( B.size.x );
	pieces[ i ] = vec4f( at.xy, line[ i ].w * left * distance( p, next ) / B.light.w / ( far * far * px * px * max( distance( at.xy, lies( next ).xy ), 1e-3 ) ), 0.0 );

}

fn erf( x: f32 ) -> f32 {

	let q = x * x;
	return sign( x ) * sqrt( 1.0 - exp( - q * ( 1.2732395 + 0.147 * q ) / ( 1.0 + 0.147 * q ) ) );

}

// What a piece of a line, blurred by so many px, gives to a place `along` it and `off` it.
fn blurred( along: f32, off: f32, long: f32, wide: f32 ) -> f32 {

	return exp( - off * off / ( 2.0 * wide * wide ) ) / ( 2.5066283 * wide ) * 0.5 * ( erf( ( long - along ) / ( 1.4142136 * wide ) ) + erf( along / ( 1.4142136 * wide ) ) );

}

// What one piece gives to a place in the picture.
fn given( i: u32, at: vec2f, keen: f32, soft: f32 ) -> f32 {

	let a = pieces[ i ];
	let v = pieces[ i + 1u ].xy - a.xy;
	let long = max( length( v ), 1e-3 );
	let q = at - a.xy;
	let along = dot( q, v ) / long;
	let off = ( q.x * v.y - q.y * v.x ) / long;
	if ( along < - ENDS * soft || along > long + ENDS * soft || abs( off ) > ENDS * soft ) { return 0.0; }
	return a.z * ( 0.75 * blurred( along, off, long, keen ) + 0.25 * blurred( along, off, long, soft ) );

}

// The pieces that come near a square of eight by eight: its 64 places look for them together, each among others. Where a great knot of them lies, each place goes through all.
const MOST = 128u;
var<workgroup> found: atomic<u32>;
var<workgroup> about: array<u32, MOST>;

@compute @workgroup_size( 8, 8 )
fn draw( @builtin( global_invocation_id ) g: vec3u, @builtin( workgroup_id ) square: vec3u, @builtin( local_invocation_index ) own: u32 ) {

	let scale = f32( B.size.x ) / 960.0;
	let keen = max( KEEN * scale, 0.45 );
	let soft = max( SOFT * scale, 1.0 );
	let mid = vec2f( square.xy * 8u ) + 4.0;
	let near = sqrt( 2.0 ) * ( ENDS * soft + 4.0 );
	for ( var i = own; i + 1u < B.many; i += 64u ) {

		let a = pieces[ i ];
		if ( a.z <= 0.0 ) { continue; }
		let v = pieces[ i + 1u ].xy - a.xy;
		if ( distance( mid, a.xy + v * clamp( dot( mid - a.xy, v ) / max( dot( v, v ), 1e-6 ), 0.0, 1.0 ) ) > near ) { continue; }
		let n = atomicAdd( &found, 1u );
		if ( n < MOST ) { about[ n ] = i; }

	}
	workgroupBarrier();
	if ( any( g.xy >= B.size ) ) { return; }

	let at = vec2f( g.xy ) + 0.5;
	let many = atomicLoad( &found );
	var s = 0.0;
	if ( many <= MOST ) { for ( var k = 0u; k < many; k ++ ) { s += given( about[ k ], at, keen, soft ); } }
	else { for ( var i = 0u; i + 1u < B.many; i ++ ) { if ( pieces[ i ].z > 0.0 ) { s += given( i, at, keen, soft ); } } }
	textureStore( out, g.xy, vec4f( B.light.xyz * s, 1.0 ) );

}
