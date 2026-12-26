// nearest.wgsl: from a picture of how far things are, the same coarser and coarser: in each square the nearest thing and the farthest, so that a ray across the picture passes at
// one step over all that it cannot meet ( mirrored.wgsl; Uludag, "Hi-Z screen-space cone-traced reflections", GPU Pro 5, 2014 ).
// Both are inverses of a distance, as eye.wgsl's `clip` leaves them: the nearer the larger, 0 where nothing is.

@group( 0 ) @binding( 0 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 1 ) var into: texture_storage_2d<rg32float, write>;
@group( 0 ) @binding( 2 ) var fine: texture_2d<f32>;

@compute @workgroup_size( 8, 8 )
fn first( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( into ) ) ) { return; }
	// (the picture is made up to a whole number of the largest squares, with nothing)
	textureStore( into, id.xy, vec4f( vec2f( select( 0.0, textureLoad( depth, id.xy, 0 ), all( id.xy < textureDimensions( depth ) ) ) ), 0.0, 0.0 ) );

}

@compute @workgroup_size( 8, 8 )
fn halve( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( id.xy >= textureDimensions( into ) ) ) { return; }

	let p = id.xy * 2u;
	let a = textureLoad( fine, p, 0 ).xy;
	let b = textureLoad( fine, p + vec2u( 1u, 0u ), 0 ).xy;
	let c = textureLoad( fine, p + vec2u( 0u, 1u ), 0 ).xy;
	let d = textureLoad( fine, p + 1u, 0 ).xy;
	textureStore( into, id.xy, vec4f( max( max( a.x, b.x ), max( c.x, d.x ) ), min( min( a.y, b.y ), min( c.y, d.y ) ), 0.0, 0.0 ) );

}
