// read.wgsl: what is looked at in the moving air: how fast it goes, and how much cloud each cell holds.
//!use moist.wgsl

struct Air {
	n: vec3u,
	seed: u32,
	dx: f32,
	dz: f32,
	step: f32,
	time: f32,
};

struct Level {
	rho: f32,
	rhof: f32,
	p: f32,
	exner: f32,
	h: f32,
	q: f32,
	light: f32,
	calm: f32,
};

@group( 0 ) @binding( 0 ) var<uniform> A: Air;
@group( 0 ) @binding( 1 ) var<storage, read> level: array<Level>;
@group( 0 ) @binding( 2 ) var<storage, read> air: array<f32>;
@group( 0 ) @binding( 3 ) var<storage, read_write> most: array<atomic<u32>, 8>;
@group( 0 ) @binding( 4 ) var<storage, read_write> cloud: array<f32>;

var<workgroup> part: array<vec4f, 64>;

// Largest: crossings of a cell in a second, wind upward, grams of cloud, height of a cloud's top.
@compute @workgroup_size( 4, 4, 4 )
fn fastest( @builtin( global_invocation_id ) g: vec3u, @builtin( local_invocation_index ) li: u32 ) {

	var v = vec4f( 0.0 );

	if ( all( g < A.n ) ) {

		let n = A.n.x * A.n.y * A.n.z;
		let i = ( g.z * A.n.y + g.y ) * A.n.x + g.x;
		let l = level[ g.z ];
		let c = max( excess( air[ 3u * n + i ], air[ 4u * n + i ], l.p, l.exner ), 0.0 );
		let w = air[ 2u * n + i ];
		v = vec4f( ( abs( air[ i ] ) + abs( air[ n + i ] ) ) / A.dx + abs( w ) / A.dz, max( w, 0.0 ), c, select( 0.0, ( f32( g.z ) + 0.5 ) * A.dz, c > 0.02 ) );

	}

	part[ li ] = v;
	workgroupBarrier();

	if ( li == 0u ) {

		for ( var k = 1u; k < 64u; k ++ ) { v = max( v, part[ k ] ); }

		// Numbers over zero stand in the same order as their bits.
		atomicMax( &most[ 0 ], bitcast<u32>( v.x ) );
		atomicMax( &most[ 1 ], bitcast<u32>( v.y ) );
		atomicMax( &most[ 2 ], bitcast<u32>( v.z ) );
		atomicMax( &most[ 3 ], bitcast<u32>( v.w ) );

	}

}

// Grams of cloud in a cubic metre; below zero, how far the air is from having any.
@compute @workgroup_size( 8, 8, 4 )
fn show( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= A.n ) ) { return; }

	let n = A.n.x * A.n.y * A.n.z;
	let i = ( g.z * A.n.y + g.y ) * A.n.x + g.x;
	let l = level[ g.z ];
	cloud[ i ] = excess( air[ 3u * n + i ], air[ 4u * n + i ], l.p, l.exner ) * l.rho;

}
