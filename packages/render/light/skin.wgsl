// needs: common.wgsl, volume.wgsl, points.wgsl
// Sums up for each cell which way its surfaces face (skinned.wgsl).
@group( 0 ) @binding( 5 ) var<storage, read_write> sums: array<atomic<i32>>;    // nine terms for each cell

@compute @workgroup_size( 256 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let p = pointAt( id.xy );
	let at = sumsAt( p.place, 9 );
	if ( p.area == 0 || at < 0 ) { return; }
	let terms = termsOf( p.faces );
	// (a leaf faces both ways: the terms that change with the side cancel)
	let leaf = ( materials[ one.material ].kind & LEAF ) > 0;
	let area = p.area * FINE * select( 1.0, 2.0, leaf );
	for ( var k = 0u; k < 9; k ++ ) { if ( ! leaf || k == 0 || k > 3 ) { atomicAdd( &sums[ u32( at ) + k ], i32( round( terms[ k ] * area ) ) ); } }

}
