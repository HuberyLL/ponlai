// needs: frame.wgsl, guest.wgsl, body.wgsl, render/coat/fur.wgsl
// What the strands of fur look like that a picture shows, worked out once for each pixel that shows one: as comb.wgsl does it for people's hair, for that part of the picture in which one beast stands.
@group( 0 ) @binding( 20 ) var ids: texture_2d<u32>;
@group( 0 ) @binding( 21 ) var rests: texture_2d<u32>;
@group( 0 ) @binding( 22 ) var colours: texture_storage_2d<rgba8unorm, write>;
@group( 0 ) @binding( 23 ) var facing: texture_storage_2d<rgba16float, write>;
@group( 0 ) @binding( 24 ) var<storage, read_write> bodies: array<vec4u>;
@group( 0 ) @binding( 25 ) var<uniform> combs: vec4u;       // the first pixel of that part

@compute @workgroup_size( 8, 8 ) fn comb( @builtin( global_invocation_id ) at: vec3u ) {

	let id = at.xy + combs.xy;
	let size = textureDimensions( ids );
	if ( any( id >= size ) || textureLoad( ids, id, 0 ).x != GUEST_IDS + u32( beast.whats.z ) ) { return; }
	let told = textureLoad( rests, id, 0 );
	if ( ( told.z >> 8 ) != u32( beast.whats.w ) ) { return; }
	let looks = strandLooks( told.y | ( ( told.z & 255 ) << 16 ), f32( told.w & 8191 ) / 8191, f32( told.w >> 13 ) );
	textureStore( colours, id, vec4f( sqrt( looks.hands ), looks.mirrors ) );
	textureStore( facing, id, vec4f( flat8( looks.faces ), looks.open, toldOf( 0, 1 ) ) );
	bodies[ id.y * size.x + id.x ] = hairWords( looks.strand );

}
