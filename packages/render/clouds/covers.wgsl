// covers.wgsl: where land, trees and water stand before the sky no look at the clouds is needed: how deep the picture lies at most in every
// square of eight by eight of its texels ( Sight.ts ). And how much of it is open sky: between leaves fewer looks do.

@group( 0 ) @binding( 0 ) var depths: texture_depth_2d;								// 1 at the nearest, 0 where nothing stands
@group( 0 ) @binding( 1 ) var<storage, read_write> covers_out: array<vec2f>;

@compute @workgroup_size( 8, 8 )
fn covers( @builtin( global_invocation_id ) g: vec3u ) {

	let size = textureDimensions( depths );
	let across = ( size.x + 7u ) / 8u;
	if ( g.x >= across || g.y >= ( size.y + 7u ) / 8u ) { return; }
	var least = 1.0;
	var open = 0.0;
	for ( var k = 0u; k < 64u; k ++ ) {

		let depth = textureLoad( depths, min( g.xy * 8u + vec2u( k & 7u, k >> 3u ), size - 1u ), 0 );
		least = min( least, depth );
		open += select( 0.0, 1.0 / 64.0, depth <= 0.0 );

	}
	covers_out[ g.y * across + g.x ] = vec2f( least, open );

}
