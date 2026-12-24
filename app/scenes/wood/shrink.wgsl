// needs: common.wgsl, volume.wgsl
// A sum of frames as their mean, each colour in 32 bits: small enough to send a whole clip.
@group( 0 ) @binding( 0 ) var<uniform> frames: vec4f;     // x: how many
@group( 0 ) @binding( 1 ) var<storage, read> sum: array<vec4f>;
@group( 0 ) @binding( 2 ) var<storage, read_write> small: array<u32>;

@compute @workgroup_size( 64 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( id.x < arrayLength( &small ) ) { small[ id.x ] = squeezed( sum[ id.x ].rgb / frames.x ); }

}
