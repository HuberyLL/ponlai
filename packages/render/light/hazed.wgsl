// needs: common.wgsl, volume.wgsl, mist.wgsl, slices.wgsl
// The light that the mist sends to the eye before what each pixel sees: read from the cells before the eye (shafts.wgsl).
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 1 ) var columns: texture_3d<f32>;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;
@group( 0 ) @binding( 4 ) var smooth_: sampler;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) || mist.thick == 0 ) { return; }
	let ray = rayOf( eye, id.xy );
	let span = spanSeen( eye, normalize( ray ), length( ray ) * eye.at.w / max( textureLoad( depth, id.xy, 0 ), 1e-9 ) );
	if ( span.x >= span.y ) { return; }
	// (a cell holds what has come up to its far end: before the first of them nothing has)
	let cells = vec3f( textureDimensions( columns ) );
	let along = partAt( span.y - span.x ) * cells.z;
	sum[ id.y * size.x + id.x ] += vec4f( textureSampleLevel( columns, smooth_, vec3f( ( vec2f( id.xy ) + 0.5 ) / WIDE_CELL, along - 0.5 ) / cells, 0 ).rgb * min( along, 1 ), 0 );

}
