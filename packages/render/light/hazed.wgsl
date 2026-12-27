// needs: common.wgsl, volume.wgsl, mist.wgsl, slices.wgsl, veil.wgsl
// The light that the mist sends to the eye before what each pixel sees.
@group( 0 ) @binding( 0 ) var<uniform> eye: Eye;
@group( 0 ) @binding( 2 ) var depth: texture_depth_2d;
@group( 0 ) @binding( 3 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( depth );
	if ( any( id.xy >= size ) || mist.thick == 0 ) { return; }
	let far = length( rayOf( eye, id.xy ) ) * eye.at.w / max( textureLoad( depth, id.xy, 0 ), 1e-9 );
	sum[ id.y * size.x + id.x ] += vec4f( veilBefore( eye, id.xy, far ).light, 0 );

}
