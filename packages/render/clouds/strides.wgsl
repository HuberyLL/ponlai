// strides.wgsl: how far a line may go from a place of the nets without meeting any cloud ( roam.wgsl ).
//!use nets.wgsl

@group( 0 ) @binding( 57 ) var<storage, read> roams: array<array<vec2u, 4>>;		// how far apart from cloud the grains of a block are

// How far a line goes till it leaves a box that it is in. e: its way over the round earth.
fn leaves( w: vec3f, e: vec3f, lo: vec3f, hi: vec3f ) -> f32 {

	let r = ( select( lo, hi, e > vec3f( 0.0 ) ) - w ) / e;
	return max( min( r.x, min( r.y, r.z ) ), 0.0 );

}

// How far a line may go from a place without coming near a grain at cloud; 0 where it is near one.
fn clear_for( k: u32, w: vec3f, e: vec3f ) -> f32 {

	let cell = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let q = ( w - N[ k ].lo ) / ( 2.0 * cell );
	let g = clamp( vec3i( floor( q ) ), vec3i( 0 ), vec3i( GRAINS ) - 1 );
	let at = block_at( k, stored( k, vec3u( g ) / 4u ) );
	let i = u32( g.x & 3 ) + 4u * u32( g.y & 3 ) + 16u * u32( g.z & 3 );
	let j = i >> 5u;
	let b = i & 31u;
	let n = ( ( roams[ at ][ 0 ][ j ] >> b ) & 1u ) + 2u * ( ( roams[ at ][ 1 ][ j ] >> b ) & 1u ) + 4u * ( ( roams[ at ][ 2 ][ j ] >> b ) & 1u );
	if ( n == 0u ) { return 0.0; }

	// and not beyond what this net tells of
	let edge = vec3f( vec2f( 0.5 * RIM ), 0.0 );
	let far = vec3f( vec2f( 0.5 * ( f32( ACROSS ) - RIM ) ), 0.5 * ( f32( HIGH ) - 1.0 ) );
	let lo = max( vec3f( g + 1 - i32( n ) ), edge );
	let hi = min( vec3f( g + i32( n ) ), far );
	return leaves( w, e, N[ k ].lo + lo * 2.0 * cell, N[ k ].lo + hi * 2.0 * cell ) + 0.002 * cell.x;

}
