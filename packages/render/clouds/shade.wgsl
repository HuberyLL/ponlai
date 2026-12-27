// shade.wgsl: how much cloud hides the lamp from the cells of some blocks ( glow.wgsl ), for nets that are kept up to date bit by bit.
//!use glow.wgsl

@group( 0 ) @binding( 53 ) var shade_out: texture_storage_3d<r16float, write>;
@group( 0 ) @binding( 29 ) var<uniform> frame: vec4u;		// w: the first of the blocks, z: the one after the last

@compute @workgroup_size( 4, 8, 8 )
fn hide( @builtin( workgroup_id ) which: vec3u, @builtin( local_invocation_id ) l: vec3u ) {

	if ( frame.w + which.x >= frame.z ) { return; }
	let b = todo[ frame.w + which.x ].x;
	let k = ( b >> 24u ) & 7u;
	let block = vec3u( b & 0xffu, ( b >> 8u ) & 0xffu, ( b >> 16u ) & 0xffu );
	let place = stored( k, block );
	let c = block * BLOCK + vec3u( 2u * l.x, l.yz );
	let at = vec3u( place.xy * BLOCK, ( k * BLOCKS.z + place.z ) * BLOCK ) + vec3u( 2u * l.x, l.yz );
	let size = vec3f( N[ k ].cell, N[ k ].cell, N[ k ].tall );
	let d = V.sun.xyz + vec3f( 1.3e-6, 1.1e-6, 1.7e-6 );
	for ( var i = 0u; i < 2u; i ++ ) { textureStore( shade_out, at + vec3u( i, 0u, 0u ), vec4f( towards( N[ k ].lo + ( vec3f( c + vec3u( i, 0u, 0u ) ) + 0.5 ) * size, d ), 0.0, 0.0, 0.0 ) ); }

}
