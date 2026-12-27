// needs: frame.wgsl
// The developed picture in the eight bits of a screen. A grain finer than a step of those hides the steps.
@group( 0 ) @binding( 0 ) var<uniform> frame: Frame;
@group( 0 ) @binding( 1 ) var developed: texture_2d<f32>;
@group( 0 ) @binding( 2 ) var shown: texture_storage_2d<rgba8unorm, write>;

@compute @workgroup_size( 8, 8 ) fn main( @builtin( global_invocation_id ) at: vec3u ) {

	if ( any( vec2f( at.xy ) >= frame.shown.xy ) ) { return; }
	textureStore( shown, at.xy, vec4f( textureLoad( developed, at.xy, 0 ).rgb + ( woven( vec2f( at.xy ), frame.lens.z ) - 0.5 ) / 255, 1 ) );

}
