// covers.wgsl: where land, trees and water stand before the sky no look at the clouds is needed: how deep the picture lies at most in every
// square of eight by eight texels of the clouds' own ( Sight.ts ). And how much of it is open sky: between leaves fewer looks do.
//!use common.wgsl
//!use sight.wgsl

@group( 0 ) @binding( 0 ) var depths: texture_depth_2d;								// 1 at the nearest, 0 where nothing stands
@group( 0 ) @binding( 1 ) var<storage, read_write> covers_out: array<vec2f>;

@compute @workgroup_size( 8, 8 )
fn covers( @builtin( global_invocation_id ) g: vec3u ) {

	let size = textureDimensions( depths );
	let across = ( E.size.x + 7u ) / 8u;
	if ( g.x >= across || g.y >= ( E.size.y + 7u ) / 8u ) { return; }
	// ( what stands before them may be drawn finer than they are )
	let wide = vec2f( size ) / vec2f( E.size ) * 8.0;
	let first = vec2u( floor( vec2f( g.xy ) * wide ) );
	let last = min( vec2u( ceil( vec2f( g.xy + 1u ) * wide ) ), size ) - 1u;
	var least = 1.0;
	var open = 0.0;
	for ( var y = first.y; y <= last.y; y ++ ) { for ( var x = first.x; x <= last.x; x ++ ) {

		let depth = textureLoad( depths, vec2u( x, y ), 0 );
		least = min( least, depth );
		open += select( 0.0, 1.0, depth <= 0.0 );

	} }
	let many = last + 1u - first;
	covers_out[ g.y * across + g.x ] = vec2f( least, open / f32( many.x * many.y ) );

}
