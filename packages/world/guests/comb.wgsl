// needs: frame.wgsl, guest.wgsl, body.wgsl, render/people/strands.wgsl
// What the strands of hair look like that a picture shows, worked out once for each pixel that shows one.
@group( 0 ) @binding( 20 ) var ids: texture_2d<u32>;
@group( 0 ) @binding( 21 ) var rests: texture_2d<u32>;
@group( 0 ) @binding( 22 ) var colours: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 23 ) var facing: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 24 ) var<storage, read_write> bodies: array<vec4u>;

@compute @workgroup_size( 8, 8 ) fn comb( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( ids );
	if ( any( id.xy >= size ) || textureLoad( ids, id.xy, 0 ).x != GUEST_IDS + u32( sees.whats.z ) ) { return; }
	let told = textureLoad( rests, id.xy, 0 );
	if ( ( told.z >> 8 ) != u32( sees.flats.z ) ) { return; }
	let looks = strandLooks( told.y | ( ( told.z & 255 ) << 16 ), f32( told.w & 8191 ) / 8191 * 7, f32( told.w >> 13 ) );
	textureStore( colours, id.xy, vec4f( sqrt( looks.hands ), looks.mirrors ) );
	textureStore( facing, id.xy, vec4f( flat8( looks.faces ), looks.open, toldOf( 0, 1 ) ) );
	bodies[ id.y * size.x + id.x ] = hairWords( looks.strand );

}
