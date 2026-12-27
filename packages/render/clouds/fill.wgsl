// fill.wgsl: sets the clouds into the nets, a block of cells at a time, and only the blocks that may hold some.
//!use shape.wgsl
//!use bricks.wgsl
//!use nets.wgsl

@group( 0 ) @binding( 11 ) var<storage, read> todo: array<vec4u>;	// for each block: which it is and in which net, and in the highest bit whether the light in its clear air is wanted; where its clouds begin in the list; how many; how many sheets and showers
@group( 0 ) @binding( 12 ) var<storage, read_write> cells: array<u32>;	// half floats, two in each

fn cell_of( k: u32, c: vec3u, parts: Parts ) -> f32 {

	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let looks = select( 2u, 4u, size.x > 150.0 );		// along each side: a far cell is wider than many a cloud
	var s = 0.0;

	for ( var i = 0u; i < looks * looks * looks; i ++ ) {

		let o = ( vec3f( vec3u( i % looks, ( i / looks ) % looks, i / ( looks * looks ) ) ) + 0.5 ) / f32( looks );
		s += density( N[ k ].lo + ( vec3f( c ) + o ) * size, max( size.x, size.z ) / f32( looks ), parts );

	}

	return s / f32( looks * looks * looks );

}

@compute @workgroup_size( 4, 8, 8 )
fn fill( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u ) {

	let b = todo[ which.x ];
	if ( b.z == 0u && b.w == 0u ) { return; }		// clear air, whose light is wanted
	let k = ( b.x >> 24u ) & 7u;
	let c = vec3u( b.x & 0xffu, ( b.x >> 8u ) & 0xffu, ( b.x >> 16u ) & 0xffu ) * BLOCK + vec3u( 2u * l.x, l.yz );
	let parts = Parts( b.y, b.z, b.w & 0xffffu, b.w >> 16u );
	cells[ ( ( ( k * HIGH + c.z ) * ACROSS + c.y ) * ACROSS + c.x ) / 2u ] = pack2x16float( vec2f( cell_of( k, c, parts ), cell_of( k, c + vec3u( 1u, 0u, 0u ), parts ) ) );

}
