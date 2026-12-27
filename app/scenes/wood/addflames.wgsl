// Adds the flames of one frame to a picture's sum.
@group( 0 ) @binding( 0 ) var flames: texture_2d<f32>;
@group( 0 ) @binding( 1 ) var<storage, read_write> sum: array<vec4f>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( flames );
	if ( any( id.xy >= size ) ) { return; }
	sum[ id.y * size.x + id.x ] += vec4f( textureLoad( flames, id.xy, 0 ).rgb, 0 );

}
