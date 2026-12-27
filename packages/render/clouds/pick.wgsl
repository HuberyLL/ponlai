// pick.wgsl: where a picture has only just come into sight, one look at a tile is too few: it says which tiles get more in this frame.
//!use common.wgsl
//!use sight.wgsl

@group( 0 ) @binding( 58 ) var<storage, read_write> rays: array<atomic<u32>>;		// glance.wgsl
@group( 0 ) @binding( 60 ) var far0: texture_2d<f32>;								// fuse.wgsl; z: how much is known there
@group( 0 ) @binding( 61 ) var<storage, read_write> crowded: array<u32>;			// for every tile: whether it gets more

const KNOWN = 1.2;

@compute @workgroup_size( 8, 8 )
fn pick( @builtin( global_invocation_id ) g: vec3u ) {

	if ( any( g.xy >= E.tiles ) ) { return; }
	// by its four quarters: at the picture's side only one of them may be new
	var known = 1e9;
	for ( var k = 0u; k < 4u; k ++ ) {

		let q = ( vec2f( g.xy ) + 0.25 + 0.5 * vec2f( f32( k & 1u ), f32( k >> 1u ) ) ) * f32( SIDE );
		// ( the same place in a picture that may have had another size )
		let there = textureLoad( far0, min( vec2u( ( q + 0.5 ) * vec2f( E.size0 ) / vec2f( E.size ) ), E.size0 - 1u ), 0 );
		let uv = was_at( E.eye.xyz + way_at( q ) * select( SKY, 1000.0 * there.x / max( there.y, 1e-6 ), there.y > 0.02 ), u32( there.w / max( there.y, 1e-6 ) + 0.5 ) );
		var here = 0.0;
		if ( inside( uv ) ) { here = textureLoad( far0, min( vec2u( uv * vec2f( E.size0 ) ), E.size0 - 1u ), 0 ).z; }
		known = min( known, here );

	}

	let i = g.y * E.tiles.x + g.x;
	crowded[ i ] = 0u;
	if ( known >= KNOWN ) { return; }
	let n = atomicAdd( &rays[ 1 ], FEW - 1u );
	if ( n + FEW - 1u > E.most ) { return; }
	crowded[ i ] = 1u;
	for ( var k = 1u; k < FEW; k ++ ) { atomicStore( &rays[ 1u + n + k ], i | ( k << 30u ) ); }

}
