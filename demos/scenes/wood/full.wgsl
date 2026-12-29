// needs: common.wgsl, rcas.wgsl ( of the upscaler )
// A picture that was brought to its full size, sharpened, in the light's own numbers again (Larger.ts).
@group( 0 ) @binding( 0 ) var<uniform> bright: vec4f;     // x: as before.wgsl has it
@group( 0 ) @binding( 1 ) var larger: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var<storage, read_write> sum: array<vec4f>;

fn tap( at: vec2i ) -> vec3f { return textureLoad( larger, clamp( at, vec2i( 0 ), vec2i( textureDimensions( larger ) ) - 1 ), 0 ).rgb; }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	let size = textureDimensions( larger );
	if ( all( id.xy < size ) ) { sum[ id.y * size.x + id.x ] = vec4f( sharpened( vec2i( id.xy ) ) / bright.x, 1 ); }

}
