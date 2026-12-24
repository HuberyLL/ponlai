// press.wgsl: the pressure that keeps the air from piling up. The winds' surplus in every cell is spread sideways into waves
// (fft.wgsl), each wave's column is solved from floor to lid at one go, and the winds are turned by what comes back.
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
@group( 0 ) @binding( 2 ) var<storage, read_write> air: array<f32>;
@group( 0 ) @binding( 3 ) var<storage, read_write> wave: array<vec2f>;
@group( 0 ) @binding( 4 ) var<storage, read_write> ratio: array<f32>;		// the columns' upper factors, worked out once

fn cells() -> u32 { return A.n.x * A.n.y * A.n.z; }

fn at( p: vec3u ) -> u32 { return ( p.z * A.n.y + ( p.y & ( A.n.y - 1u ) ) ) * A.n.x + ( p.x & ( A.n.x - 1u ) ); }

@compute @workgroup_size( 8, 8, 4 )
fn surplus( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= A.n ) ) { return; }

	let n = cells();
	let i = at( g );
	let l = level[ g.z ];
	var up = 0.0;

	if ( g.z + 1u < A.n.z ) { up = level[ g.z + 1u ].rhof * air[ 2u * n + at( g + vec3u( 0u, 0u, 1u ) ) ]; }

	let side = air[ at( g + vec3u( 1u, 0u, 0u ) ) ] - air[ i ] + air[ n + at( g + vec3u( 0u, 1u, 0u ) ) ] - air[ n + i ];
	wave[ i ] = vec2f( l.rho * side / A.dx + ( up - l.rhof * air[ 2u * n + i ] ) / A.dz, 0.0 );

}

// The three numbers of a column's row: to the level under, itself, to the level over.
fn row( k: u32, g: vec2u ) -> vec3f {

	let d = 1.0 / ( A.dz * A.dz );
	let c = cos( TAU * vec2f( g ) / vec2f( A.n.xy ) );
	let side = ( 4.0 - 2.0 * c.x - 2.0 * c.y ) / ( A.dx * A.dx );
	var a = 0.0;
	var b = 0.0;

	if ( k > 0u ) { a = level[ k ].rhof * d; }
	if ( k + 1u < A.n.z ) { b = level[ k + 1u ].rhof * d; }

	var m = - ( a + b ) - level[ k ].rho * side;

	// The mean pressure is free; the lowest level of the mean column holds it.
	if ( k == 0u && all( g == vec2u( 0u ) ) ) { m -= d; }

	return vec3f( a, m, b );

}

@compute @workgroup_size( 8, 8 )
fn ready( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= A.n.xy ) ) { return; }

	var r = 0.0;

	for ( var k = 0u; k < A.n.z; k ++ ) {

		let c = row( k, g.xy );
		r = c.z / ( c.y - c.x * r );
		ratio[ at( vec3u( g.xy, k ) ) ] = r;

	}

}

@compute @workgroup_size( 8, 8 )
fn columns( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= A.n.xy ) ) { return; }

	var d = vec2f( 0.0 );
	var r = 0.0;

	for ( var k = 0u; k < A.n.z; k ++ ) {

		let i = at( vec3u( g.xy, k ) );
		let c = row( k, g.xy );
		d = ( wave[ i ] - c.x * d ) / ( c.y - c.x * r );
		r = ratio[ i ];
		wave[ i ] = d;

	}

	for ( var k = A.n.z - 1u; k > 0u; k -- ) {

		let i = at( vec3u( g.xy, k - 1u ) );
		d = wave[ i ] - ratio[ i ] * d;
		wave[ i ] = d;

	}

}

@compute @workgroup_size( 8, 8, 4 )
fn turn_winds( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g >= A.n ) ) { return; }

	let n = cells();
	let i = at( g );
	let s = 1.0 / f32( A.n.x * A.n.y );
	let p = wave[ i ].x;
	air[ i ] -= s * ( p - wave[ at( g + vec3u( A.n.x - 1u, 0u, 0u ) ) ].x ) / A.dx;
	air[ n + i ] -= s * ( p - wave[ at( g + vec3u( 0u, A.n.y - 1u, 0u ) ) ].x ) / A.dx;

	if ( g.z > 0u ) { air[ 2u * n + i ] -= s * ( p - wave[ at( g - vec3u( 0u, 0u, 1u ) ) ].x ) / A.dz; }

}
