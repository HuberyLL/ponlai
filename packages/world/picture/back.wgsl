// needs: frame.wgsl, soft.wgsl, rcas.wgsl ( of the upscaler )
// What the upscaler has gathered of the softened light ( went.wgsl ), sharpened, as light again.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var upscaled: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var gathered: texture_storage_2d<rgba16float, write>;

fn tap( at: vec2i ) -> vec3f { return textureLoad( upscaled, clamp( at, vec2i( 0 ), vec2i( textureDimensions( upscaled ) ) - 1 ), 0 ).rgb; }

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) id: vec3u ) {

	if ( any( vec2f( id.xy ) >= frame.shown.xy ) ) { return; }
	textureStore( gathered, id.xy, vec4f( min( hard( max( sharpened( vec2i( id.xy ) ), vec3f( 0 ) ) / frame.sunlight.w ), vec3f( 65504 ) ), 1 ) );

}
